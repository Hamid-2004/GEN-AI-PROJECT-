/**
 * Identity verification flow for the student Electron client.
 */

import { captureFrame, openWebcam } from './faceDetection.js';

export async function captureReferenceIdentity({ socket, studentId, videoEl }) {
  if (!videoEl?.srcObject) await openWebcam(videoEl);
  const image = captureFrame(videoEl);
  socket.emit('identity-reference', { studentId, image });
  return image;
}

export async function verifyLiveIdentity({ socket, studentId, videoEl, faceCount = 1 }) {
  const image = captureFrame(videoEl);
  socket.emit('identity-verify', { studentId, image, faceCount });
  return image;
}

/**
 * Verify and emit Phase 8 identity-verified event after server processing.
 */
export async function submitIdentityVerified({ socket, studentId, videoEl, faceCount = 1 }) {
  const image = captureFrame(videoEl);
  return new Promise((resolve) => {
    socket.once('verification-status', (payload) => {
      socket.emit('identity-verified', {
        studentId,
        image,
        faceCount,
        status: payload.status,
        confidence: payload.confidenceScore,
      });
      resolve(payload);
    });
    socket.emit('identity-verify', { studentId, image, faceCount });
  });
}

export async function runIdentityVerificationFlow({ socket, studentId, videoEl }) {
  await openWebcam(videoEl);
  await captureReferenceIdentity({ socket, studentId, videoEl });
  await new Promise((r) => setTimeout(r, 1500));
  return submitIdentityVerified({ socket, studentId, videoEl, faceCount: 1 });
}

export default {
  captureReferenceIdentity,
  verifyLiveIdentity,
  submitIdentityVerified,
  runIdentityVerificationFlow,
};
