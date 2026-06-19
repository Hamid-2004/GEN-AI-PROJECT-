import fs from 'fs';
import path from 'path';
import config from '../config/index.js';

/**
 * Local file storage helper for evidence (screenshots) and generated PDF
 * reports. Files are written under the uploads directory and exposed through
 * the static `/uploads` route so the admin dashboard can render them.
 */
const ROOT = path.resolve(process.cwd(), config.uploadsDir);

export function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function initStorage() {
  ensureDir(path.join(ROOT, 'screenshots'));
  ensureDir(path.join(ROOT, 'evidence'));
  ensureDir(path.join(ROOT, 'evidence', 'ai'));
  ensureDir(path.join(ROOT, 'reports'));
  ensureDir(path.join(ROOT, 'recordings'));
  console.log(`[storage] uploads directory ready at ${ROOT}`);
}

/**
 * Persist a base64 data-URL (or raw base64) image to disk.
 * @returns {{ publicUrl:string, absolutePath:string, fileName:string, sizeBytes:number }}
 */
export function saveBase64Image(base64, { studentId, eventType = 'INTERVAL' }) {
  const match = /^data:(image\/\w+);base64,(.+)$/.exec(base64 || '');
  const data = match ? match[2] : base64;
  if (!data) throw new Error('Empty image payload');

  const buffer = Buffer.from(data, 'base64');
  const dir = ensureDir(path.join(ROOT, 'screenshots', sanitize(studentId)));
  const fileName = `${eventType}_${Date.now()}.png`;
  const absolutePath = path.join(dir, fileName);
  fs.writeFileSync(absolutePath, buffer);

  return {
    publicUrl: `/${config.uploadsDir}/screenshots/${sanitize(studentId)}/${fileName}`,
    absolutePath,
    fileName,
    sizeBytes: buffer.length,
  };
}

/**
 * Persist violation evidence screenshot under uploads/evidence.
 * @returns {{ publicUrl:string, absolutePath:string, fileName:string, sizeBytes:number }}
 */
export function saveEvidenceImage(base64, { studentId, eventType = 'VIOLATION' }) {
  const match = /^data:(image\/\w+);base64,(.+)$/.exec(base64 || '');
  const data = match ? match[2] : base64;
  if (!data) throw new Error('Empty image payload');

  const buffer = Buffer.from(data, 'base64');
  const dir = ensureDir(path.join(ROOT, 'evidence', sanitize(studentId)));
  const fileName = `${eventType}_${Date.now()}.png`;
  const absolutePath = path.join(dir, fileName);
  fs.writeFileSync(absolutePath, buffer);

  return {
    publicUrl: `/${config.uploadsDir}/evidence/${sanitize(studentId)}/${fileName}`,
    absolutePath,
    fileName,
    sizeBytes: buffer.length,
  };
}

export function reportFilePath(fileName) {
  const dir = ensureDir(path.join(ROOT, 'reports'));
  return {
    absolutePath: path.join(dir, fileName),
    publicUrl: `/${config.uploadsDir}/reports/${fileName}`,
  };
}

export const uploadsRoot = ROOT;

function sanitize(value = 'unknown') {
  return value.toString().replace(/[^a-zA-Z0-9_-]/g, '_');
}
