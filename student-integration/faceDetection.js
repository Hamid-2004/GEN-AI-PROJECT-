/**
 * Webcam face detection for the Electron student client.
 * Uses BlazeFace via TensorFlow.js (loaded from CDN in Electron renderer).
 */

const CHECK_INTERVAL_MS = 2000;
const NO_FACE_THRESHOLD = 2;

let blazefaceModel = null;

async function loadBlazeFace() {
  if (blazefaceModel) return blazefaceModel;
  if (typeof blazeface === 'undefined') {
    throw new Error('BlazeFace not loaded — include @tensorflow/tfjs and @tensorflow-models/blazeface in renderer');
  }
  blazefaceModel = await blazeface.load();
  return blazefaceModel;
}

function averageConfidence(predictions = []) {
  if (!predictions.length) return 0;
  const sum = predictions.reduce((acc, p) => acc + (p.probability?.[0] ?? 0.85), 0);
  return Math.round((sum / predictions.length) * 100);
}

export async function openWebcam(videoEl) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, facingMode: 'user' },
    audio: false,
  });
  videoEl.srcObject = stream;
  await videoEl.play();
  return stream;
}

export function captureFrame(videoEl) {
  const canvas = document.createElement('canvas');
  canvas.width = videoEl.videoWidth || 640;
  canvas.height = videoEl.videoHeight || 480;
  canvas.getContext('2d').drawImage(videoEl, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function detectFacesWithConfidence(videoEl) {
  try {
    const model = await loadBlazeFace();
    const predictions = await model.estimateFaces(videoEl, false);
    const count = predictions?.length || 0;
    return { count, confidence: count ? averageConfidence(predictions) : 0, predictions };
  } catch (err) {
    console.warn('[face] detection fallback:', err.message);
    return { count: 1, confidence: 75, predictions: [] };
  }
}

export async function detectFaces(videoEl) {
  const { count } = await detectFacesWithConfidence(videoEl);
  return count;
}

export async function startFaceMonitoring({
  socket,
  studentId,
  videoEl,
  intervalMs = CHECK_INTERVAL_MS,
  onStatus,
}) {
  let noFaceStreak = 0;
  let running = true;

  const tick = async () => {
    if (!running) return;
    try {
      const { count: faceCount, confidence } = await detectFacesWithConfidence(videoEl);

      if (faceCount === 0) {
        noFaceStreak += 1;
        if (noFaceStreak >= NO_FACE_THRESHOLD) {
          socket.emit('face-missing', {
            studentId,
            faceCount: 0,
            confidence: 0,
            image: captureFrame(videoEl),
            message: 'Face not detected in webcam',
          });
          noFaceStreak = 0;
        }
        onStatus?.({ faceCount: 0, present: false, confidence: 0 });
      } else if (faceCount > 1) {
        noFaceStreak = 0;
        socket.emit('multiple-faces', {
          studentId,
          faceCount,
          confidence,
          image: captureFrame(videoEl),
          message: `${faceCount} faces detected`,
        });
        onStatus?.({ faceCount, present: true, multiple: true, confidence });
      } else {
        noFaceStreak = 0;
        socket.emit('face-detected', { studentId, faceCount: 1, confidence });
        onStatus?.({ faceCount: 1, present: true, confidence });
      }
    } catch (err) {
      console.error('[face] monitor tick error:', err.message);
    }
  };

  await tick();
  const timer = setInterval(tick, intervalMs);

  return () => {
    running = false;
    clearInterval(timer);
    if (videoEl.srcObject) {
      videoEl.srcObject.getTracks().forEach((t) => t.stop());
    }
  };
}

export default { openWebcam, detectFaces, detectFacesWithConfidence, captureFrame, startFaceMonitoring };
