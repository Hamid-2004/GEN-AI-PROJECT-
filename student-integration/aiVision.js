/**
 * Phase 9 AI Vision — head pose, gaze, phone, and person detection.
 * Uses BlazeFace landmarks + optional COCO-SSD for object detection.
 *
 * Renderer prerequisites:
 *   <script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs"></script>
 *   <script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/blazeface"></script>
 *   <script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd"></script>
 */

import { detectFacesWithConfidence, captureFrame } from './faceDetection.js';

const CHECK_INTERVAL_MS = 2500;
let cocoModel = null;

async function loadCocoSsd() {
  if (cocoModel) return cocoModel;
  if (typeof cocoSsd === 'undefined') return null;
  cocoModel = await cocoSsd.load();
  return cocoModel;
}

/**
 * Estimate head pose from BlazeFace prediction landmarks.
 * landmarks: [rightEye, leftEye, nose, mouth, rightEar, leftEar]
 */
export function estimateHeadPose(prediction, videoEl) {
  if (!prediction?.landmarks?.length) return { pose: 'LOOKING_AWAY', confidence: 60 };

  const [rightEye, leftEye, nose] = prediction.landmarks;
  const topLeft = prediction.topLeft;
  const bottomRight = prediction.bottomRight;
  const faceW = bottomRight[0] - topLeft[0];
  const faceH = bottomRight[1] - topLeft[1];
  const centerX = topLeft[0] + faceW / 2;
  const centerY = topLeft[1] + faceH / 2;

  const offsetX = (nose[0] - centerX) / faceW;
  const offsetY = (nose[1] - centerY) / faceH;

  const eyeDist = Math.abs(leftEye[0] - rightEye[0]);
  const eyeAsym = Math.abs((nose[0] - rightEye[0]) - (leftEye[0] - nose[0])) / eyeDist;

  if (offsetY > 0.14) return { pose: 'LOOKING_DOWN', confidence: Math.min(95, 60 + offsetY * 120) };
  if (offsetX < -0.14) return { pose: 'LOOKING_LEFT', confidence: Math.min(95, 55 + Math.abs(offsetX) * 100) };
  if (offsetX > 0.14) return { pose: 'LOOKING_RIGHT', confidence: Math.min(95, 55 + Math.abs(offsetX) * 100) };
  if (eyeAsym > 0.35 || Math.abs(offsetX) > 0.22) {
    return { pose: 'LOOKING_AWAY', confidence: Math.min(92, 50 + eyeAsym * 80) };
  }

  return { pose: 'CENTER', confidence: 88 };
}

/**
 * Derive gaze focus from head pose.
 */
export function estimateGaze(headPose) {
  if (headPose.pose === 'CENTER') {
    return { detectionType: 'SCREEN_FOCUS', confidence: headPose.confidence };
  }
  return { detectionType: 'AWAY_FROM_SCREEN', confidence: headPose.confidence };
}

/**
 * Detect phone and extra persons using COCO-SSD.
 */
export async function detectObjects(videoEl) {
  const model = await loadCocoSsd();
  if (!model) return { phone: false, personCount: 0, confidence: 0 };

  const canvas = document.createElement('canvas');
  canvas.width = videoEl.videoWidth || 640;
  canvas.height = videoEl.videoHeight || 480;
  canvas.getContext('2d').drawImage(videoEl, 0, 0);
  const predictions = await model.detect(canvas);

  const phones = predictions.filter((p) => p.class === 'cell phone' && p.score > 0.45);
  const persons = predictions.filter((p) => p.class === 'person' && p.score > 0.5);

  return {
    phone: phones.length > 0,
    phoneConfidence: phones.length ? Math.round(phones[0].score * 100) : 0,
    personCount: persons.length,
    personConfidence: persons.length ? Math.round(Math.max(...persons.map((p) => p.score)) * 100) : 0,
  };
}

function emitDetection(socket, studentId, detectionType, { confidence, image, message, meta }) {
  socket.emit('ai-detection', {
    studentId,
    detectionType,
    confidence,
    image,
    message,
    meta,
  });
}

/**
 * Start continuous AI vision monitoring loop.
 */
export async function startAiVisionMonitoring({
  socket,
  studentId,
  videoEl,
  intervalMs = CHECK_INTERVAL_MS,
  onDetection,
}) {
  let running = true;
  let lastPose = 'CENTER';
  let awayStreak = 0;

  const tick = async () => {
    if (!running) return;
    try {
      const { count, confidence: faceConf, predictions } = await detectFacesWithConfidence(videoEl);
      const image = captureFrame(videoEl);

      if (count === 0) return;

      const primary = predictions?.[0];
      const headPose = estimateHeadPose(primary, videoEl);
      const gaze = estimateGaze(headPose);

      if (headPose.pose !== 'CENTER' && headPose.pose !== lastPose) {
        emitDetection(socket, studentId, headPose.pose, {
          confidence: Math.round(headPose.confidence),
          image,
          message: `Head pose: ${headPose.pose.replace(/_/g, ' ')}`,
        });
        socket.emit('head-pose', {
          studentId,
          pose: headPose.pose.toLowerCase().replace(/_/g, '-'),
          confidence: headPose.confidence,
          image,
        });
        lastPose = headPose.pose;
      }

      if (gaze.detectionType === 'AWAY_FROM_SCREEN') {
        awayStreak += 1;
        if (awayStreak >= 2) {
          emitDetection(socket, studentId, 'AWAY_FROM_SCREEN', {
            confidence: gaze.confidence,
            image,
            message: 'Student looking away from screen',
          });
          socket.emit('gaze-event', { studentId, focused: false, confidence: gaze.confidence, image });
          awayStreak = 0;
        }
      } else {
        awayStreak = 0;
        socket.emit('gaze-event', { studentId, focused: true, confidence: gaze.confidence });
      }

      const objects = await detectObjects(videoEl);
      if (objects.phone) {
        emitDetection(socket, studentId, 'MOBILE_PHONE_DETECTED', {
          confidence: objects.phoneConfidence,
          image,
          message: 'Mobile phone detected in frame',
        });
        socket.emit('phone-detected', {
          studentId,
          confidence: objects.phoneConfidence,
          image,
        });
      }

      if (objects.personCount > 1) {
        const unauthorized = objects.personCount > 1;
        const detectionType = unauthorized ? 'UNAUTHORIZED_PRESENCE' : 'ADDITIONAL_PERSON';
        emitDetection(socket, studentId, detectionType, {
          confidence: objects.personConfidence,
          image,
          message: `${objects.personCount} persons detected in frame`,
        });
        socket.emit('person-detected', {
          studentId,
          personCount: objects.personCount,
          unauthorized,
          confidence: objects.personConfidence,
          image,
        });
      }

      onDetection?.({ headPose, gaze, objects, faceCount: count, faceConfidence: faceConf });
    } catch (err) {
      console.error('[aiVision] tick error:', err.message);
    }
  };

  await tick();
  const timer = setInterval(tick, intervalMs);
  return () => {
    running = false;
    clearInterval(timer);
  };
}

export default {
  estimateHeadPose,
  estimateGaze,
  detectObjects,
  startAiVisionMonitoring,
};
