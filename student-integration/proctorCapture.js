/**
 * Proctor Capture (Student-side reference module)
 * ===============================================
 * Drop-in helper for the Electron Student Desktop Application that implements
 * the Phase 4 evidence-collection requirements:
 *
 *   - Full-screen recording with Electron `desktopCapturer` + `MediaRecorder`
 *   - Automatic screenshots every 30s and on key events
 *   - Emits the socket events the Admin backend already understands
 *
 * This file is provided as REFERENCE for the student-app team. It does NOT
 * modify the existing student application — copy/import it into the renderer
 * process and call `startProctorCapture(...)` once the admin approves.
 *
 * Renderer prerequisites (main process):
 *   // main.js
 *   const { desktopCapturer, ipcMain } = require('electron');
 *   ipcMain.handle('get-screen-source', async () => {
 *     const sources = await desktopCapturer.getSources({ types: ['screen'] });
 *     return sources[0]?.id;          // primary screen
 *   });
 *
 * Renderer usage (server now runs on port 5055):
 *   import { io } from 'socket.io-client';
 *   import { startProctorCapture } from './proctorCapture.js';
 *
 *   const SERVER_URL = 'http://<ServerIP>:5055'; // e.g. http://192.168.1.50:5055
 *   const socket = io(SERVER_URL);
 *   socket.on('connect', () => console.log('[STUDENT] Connected to Port 5055'));
 *   socket.on('student-approved', () => {
 *     startProctorCapture({ socket, studentId, ipcRenderer });
 *   });
 */

const AI_DOMAINS = [
  'chat.openai.com',
  'chatgpt.com',
  'gemini.google.com',
  'claude.ai',
  'copilot.microsoft.com',
  'perplexity.ai',
  'deepseek.com',
];

export async function startProctorCapture({ socket, studentId, ipcRenderer, screenshotIntervalMs = 30000 }) {
  const state = { recorder: null, chunks: [], stream: null, timers: [], startedAt: Date.now() };

  // ---------------------------------------------------------------------
  // 1. SCREEN RECORDING (desktopCapturer + MediaRecorder)
  // ---------------------------------------------------------------------
  try {
    const sourceId = await ipcRenderer.invoke('get-screen-source');
    state.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sourceId,
          maxWidth: 1920,
          maxHeight: 1080,
          maxFrameRate: 15,
        },
      },
    });

    state.recorder = new MediaRecorder(state.stream, { mimeType: 'video/webm; codecs=vp9' });
    state.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.chunks.push(e.data);
    };
    state.recorder.onstop = async () => {
      const blob = new Blob(state.chunks, { type: 'video/webm' });
      // Persist locally via the main process (recommended) then report metadata.
      const filePath = await ipcRenderer.invoke('save-recording', {
        studentId,
        buffer: await blob.arrayBuffer(),
      });
      socket.emit('recording-status', {
        studentId,
        status: 'stopped',
        recordingName: `${studentId}.webm`,
        filePath,
        duration: Math.round((Date.now() - state.startedAt) / 1000),
      });
    };

    state.recorder.start(1000); // gather 1s chunks
    socket.emit('recording-status', {
      studentId,
      status: 'recording',
      recordingName: `${studentId}.webm`,
    });
  } catch (err) {
    console.error('[proctor] recording failed to start:', err);
  }

  // ---------------------------------------------------------------------
  // 2. SCREENSHOT HELPER (captures a frame from the recording stream)
  // ---------------------------------------------------------------------
  async function captureScreenshot(eventType = 'INTERVAL') {
    try {
      if (!state.stream) return;
      const track = state.stream.getVideoTracks()[0];
      // ImageCapture is the cleanest path; fall back to a <video> + <canvas>.
      let bitmap;
      if (window.ImageCapture) {
        bitmap = await new ImageCapture(track).grabFrame();
      } else {
        bitmap = await grabViaCanvas(state.stream);
      }
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const image = canvas.toDataURL('image/png');

      socket.emit('student-screenshot', { studentId, image, eventType });
      // Also feed the low-latency live preview
      socket.emit('screen-frame', { studentId, image });
    } catch (err) {
      console.error('[proctor] screenshot failed:', err);
    }
  }

  // Periodic screenshots every 30 seconds
  state.timers.push(setInterval(() => captureScreenshot('INTERVAL'), screenshotIntervalMs));

  // ---------------------------------------------------------------------
  // 3. ACTIVITY MONITORING -> student-log (+ event screenshot)
  // ---------------------------------------------------------------------
  function logEvent(eventType, extra = {}) {
    socket.emit('student-log', { studentId, eventType, ...extra });
    captureScreenshot(eventType);
  }

  window.addEventListener('blur', () => logEvent('WINDOW_BLUR', { description: 'Window lost focus' }));
  window.addEventListener('focus', () => logEvent('FOCUS_GAINED', { description: 'Window regained focus' }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      socket.emit('tab-switch', { studentId, message: 'Tab/window hidden' });
      logEvent('TAB_SWITCH', { description: 'Tab/window hidden' });
    }
  });

  // Fullscreen exit detection
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      socket.emit('fullscreen-exit', { studentId, message: 'Exited fullscreen mode' });
      captureScreenshot('FULLSCREEN_EXIT');
    }
  });

  // Multiple-monitor detection
  if (window.screen && window.screen.isExtended) {
    socket.emit('violation-detected', {
      studentId,
      type: 'MULTIPLE_MONITOR',
      message: 'Multiple displays detected',
    });
    logEvent('MULTI_MONITOR', { description: 'Multiple displays detected' });
  }

  // Idle detection (no input for 60s)
  let idleTimer;
  const resetIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => logEvent('IDLE', { description: 'No activity for 60s' }), 60000);
  };
  ['mousemove', 'keydown', 'mousedown'].forEach((evt) => window.addEventListener(evt, resetIdle));
  resetIdle();

  // Phase 7: Face detection + identity verification (requires faceDetection.js + BlazeFace in renderer)
  let video = null;
  try {
    video = document.createElement('video');
    video.style.display = 'none';
    document.body.appendChild(video);
    const { startFaceMonitoring } = await import('./faceDetection.js');
    const { runIdentityVerificationFlow } = await import('./identityVerification.js');
    await runIdentityVerificationFlow({ socket, studentId, videoEl: video });
    state.faceStop = await startFaceMonitoring({ socket, studentId, videoEl: video });
    const { startAiVisionMonitoring } = await import('./aiVision.js');
    state.aiVisionStop = await startAiVisionMonitoring({ socket, studentId, videoEl: video });

    // Live webcam frames for admin face monitoring (~2 FPS, same camera stream)
    const webcamCanvas = document.createElement('canvas');
    const emitWebcamFrame = () => {
      if (!video?.videoWidth) return;
      webcamCanvas.width = 320;
      webcamCanvas.height = 240;
      webcamCanvas.getContext('2d').drawImage(video, 0, 0, 320, 240);
      socket.emit('webcam-frame', {
        studentId,
        image: webcamCanvas.toDataURL('image/jpeg', 0.65),
        timestamp: Date.now(),
      });
    };
    emitWebcamFrame();
    state.timers.push(setInterval(emitWebcamFrame, 500));
  } catch (err) {
    console.warn('[proctor] face/AI monitoring unavailable:', err.message);
    // Fallback: webcam-only stream when face modules fail
    try {
      const { startWebcamStream } = await import('./webcamStream.js');
      state.webcamStop = await startWebcamStream({ socket, studentId });
    } catch (webcamErr) {
      console.warn('[proctor] webcam stream unavailable:', webcamErr.message);
    }
  }

  // Navigation / AI tool detection (for embedded webviews)
  function reportNavigation(url, title) {
    const isAi = AI_DOMAINS.some((d) => (url || '').includes(d));
    logEvent(isAi ? 'UNAUTHORIZED_WEBSITE' : 'BROWSER_SWITCH', { url, title, description: title || url });
  }

  // ---------------------------------------------------------------------
  // 4. STOP / EXAM END
  // ---------------------------------------------------------------------
  function stop() {
    state.timers.forEach(clearTimeout);
    state.timers.forEach(clearInterval);
    if (state.faceStop) state.faceStop();
    if (state.aiVisionStop) state.aiVisionStop();
    if (state.webcamStop) state.webcamStop();
    if (state.recorder && state.recorder.state !== 'inactive') state.recorder.stop();
    if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
    socket.emit('session-end', { studentId });
  }

  return { captureScreenshot, logEvent, reportNavigation, stop };
}

// Fallback frame grab when ImageCapture is unavailable
function grabViaCanvas(stream) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.play();
    video.onloadeddata = () => resolve(video);
  });
}

export default startProctorCapture;
