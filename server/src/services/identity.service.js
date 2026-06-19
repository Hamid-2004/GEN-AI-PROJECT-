import fs from 'fs';
import path from 'path';
import { IdentityVerification, Student } from '../models/index.js';
import { saveBase64Image, uploadsRoot } from './storage.service.js';

const VERIFY_THRESHOLD = Number(process.env.IDENTITY_VERIFY_THRESHOLD || 62);

function publicUrlToAbsolute(publicUrl = '') {
  const rel = publicUrl.replace(/^\/uploads\//, '');
  if (!rel || rel === publicUrl) return null;
  return path.join(uploadsRoot, rel);
}

function decodeBufferToGrayscale(buffer, size = 64) {
  if (!buffer?.length) return null;
  const step = Math.max(1, Math.floor(buffer.length / (size * size)));
  const pixels = [];
  for (let i = 0; i < buffer.length; i += step) {
    pixels.push(buffer[i]);
    if (pixels.length >= size * size) break;
  }
  while (pixels.length < size * size) pixels.push(0);
  return pixels;
}

function compareBuffers(a, b) {
  const ref = decodeBufferToGrayscale(a);
  const live = decodeBufferToGrayscale(b);
  if (!ref || !live) return 0;
  let diff = 0;
  for (let i = 0; i < ref.length; i++) diff += Math.abs(ref[i] - live[i]);
  return Math.max(0, Math.min(100, Math.round((1 - diff / (ref.length * 255)) * 100)));
}

/**
 * Compare two on-disk image files and return similarity 0–100.
 */
export function compareImageFiles(refPath, livePath) {
  try {
    const a = fs.readFileSync(refPath);
    const b = fs.readFileSync(livePath);
    return compareBuffers(a, b);
  } catch {
    return 0;
  }
}

export async function captureReference({ student, image }) {
  const saved = saveBase64Image(image, { studentId: student.studentId, eventType: 'REFERENCE' });

  let record = await IdentityVerification.findOne({ studentId: student.studentId }).sort({ createdAt: -1 });
  if (!record) {
    record = new IdentityVerification({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
    });
  }

  record.referenceImage = saved.publicUrl;
  record.status = 'PENDING';
  record.message = 'Reference image captured — awaiting live verification';
  await record.save();

  student.verificationStatus = 'PENDING';
  student.referenceImage = saved.publicUrl;
  await student.save();

  return record.toObject();
}

export async function verifyIdentity({ student, image, faceCount = 1 }) {
  const record = await IdentityVerification.findOne({ studentId: student.studentId }).sort({ createdAt: -1 });
  if (!record?.referenceImage) throw new Error('No reference image on file');

  const saved = saveBase64Image(image, { studentId: student.studentId, eventType: 'VERIFY' });
  const refPath = publicUrlToAbsolute(record.referenceImage);
  const livePath = saved.absolutePath;

  let score = 0;
  if (refPath && livePath) score = compareImageFiles(refPath, livePath);

  const verified = score >= VERIFY_THRESHOLD && faceCount === 1;
  const status = verified ? 'VERIFIED' : 'UNVERIFIED';

  record.liveImage = saved.publicUrl;
  record.similarityScore = score;
  record.faceCount = faceCount;
  record.status = status;
  record.verifiedAt = new Date();
  record.message = verified
    ? `Identity verified (${score}% match)`
    : `Identity not verified (${score}% match, ${faceCount} face(s))`;
  await record.save();

  student.verificationStatus = status;
  student.lastVerificationScore = score;
  student.lastVerifiedAt = record.verifiedAt;
  await student.save();

  return record.toObject();
}

export default { compareImageFiles, captureReference, verifyIdentity, VERIFY_THRESHOLD };
