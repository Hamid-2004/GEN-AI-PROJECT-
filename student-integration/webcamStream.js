/**
 * Streams compressed webcam JPEG frames to the admin dashboard via `webcam-frame`.
 * Requests camera permission from the student when monitoring starts.
 */

const DEFAULT_FPS = 2;
const JPEG_QUALITY = 0.65;
const OUT_WIDTH = 320;
const OUT_HEIGHT = 240;

export async function startWebcamStream({
  socket,
  studentId,
  fps = DEFAULT_FPS,
  onStatus,
  videoEl: existingVideo,
}) {
  let stream = null;
  let video = existingVideo;
  let ownsVideo = false;

  if (!video) {
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.style.display = 'none';
    document.body.appendChild(video);
    ownsVideo = true;
  }

  if (!video.srcObject) {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    onStatus?.('Camera access granted — admin can view your webcam.');
  }

  const canvas = document.createElement('canvas');
  const intervalMs = Math.max(250, Math.round(1000 / fps));
  let running = true;

  const tick = () => {
    if (!running || !video.videoWidth) return;
    canvas.width = OUT_WIDTH;
    canvas.height = OUT_HEIGHT;
    canvas.getContext('2d').drawImage(video, 0, 0, OUT_WIDTH, OUT_HEIGHT);
    socket.emit('webcam-frame', {
      studentId,
      image: canvas.toDataURL('image/jpeg', JPEG_QUALITY),
      timestamp: Date.now(),
    });
  };

  tick();
  const timer = setInterval(tick, intervalMs);

  return () => {
    running = false;
    clearInterval(timer);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }
    if (ownsVideo && video.parentNode) {
      video.parentNode.removeChild(video);
    }
  };
}

export default { startWebcamStream };
