/**
 * ProctorAI Student — renderer entry point.
 * Connects to the admin server and emits `student-connect` so the admin
 * dashboard receives a pending request in real time.
 */

const form = document.getElementById('connect-form');
const statusEl = document.getElementById('status');
const connectBtn = document.getElementById('connect-btn');
const serverInput = document.getElementById('server-url');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
const studentIdInput = document.getElementById('student-id');

const STORAGE_KEY = 'proctorai_student_profile';

let socket = null;
let approvedOnce = false;
let proctorStop = null;
let webcamStop = null;

function setStatus(text, tone = 'warn') {
  statusEl.textContent = text;
  statusEl.className = `status ${tone}`;
}

function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (saved.serverUrl) {
      serverInput.value = saved.serverUrl.replace(':5000', ':5055');
    }
    if (saved.name) nameInput.value = saved.name;
    if (saved.email) emailInput.value = saved.email;
    if (saved.studentId) studentIdInput.value = saved.studentId;
  } catch {
    /* ignore corrupt storage */
  }
}

function saveProfile() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      serverUrl: serverInput.value.trim(),
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      studentId: studentIdInput.value.trim(),
    })
  );
}

function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}

function ipcAdapter() {
  return {
    invoke(channel, ...args) {
      if (channel === 'get-screen-source' && window.proctorApi?.getScreenSource) {
        return window.proctorApi.getScreenSource();
      }
      if (channel === 'save-recording') {
        console.log('[student] recording saved locally (stub)', args[0]?.studentId);
        return Promise.resolve(`recordings/${args[0]?.studentId || 'session'}.webm`);
      }
      return Promise.resolve(null);
    },
  };
}

async function startWebcamOnly(studentId) {
  try {
    const { startWebcamStream } = await import('../webcamStream.js');
    webcamStop = await startWebcamStream({
      socket,
      studentId,
      onStatus: (msg) => setStatus(msg, 'ok'),
    });
  } catch (err) {
    console.warn('[student] camera access denied:', err);
    setStatus('Approved — allow webcam access when prompted for face monitoring.', 'warn');
  }
}

async function startMonitoring(studentId) {
  try {
    const { startProctorCapture } = await import('../proctorCapture.js');
    const capture = await startProctorCapture({
      socket,
      studentId,
      ipcRenderer: ipcAdapter(),
    });
    proctorStop = capture?.stop;
    setStatus('Approved — screen + webcam monitoring active. Do not close this window.', 'ok');
  } catch (err) {
    console.warn('[student] proctor capture unavailable:', err);
    await startWebcamOnly(studentId);
    if (webcamStop) {
      proctorStop = () => webcamStop?.();
      setStatus('Approved — webcam streaming active (screen capture unavailable).', 'ok');
    } else {
      setStatus('Approved — allow camera and screen permissions for full monitoring.', 'warn');
    }
  }
}

function connectStudent() {
  const serverUrl = serverInput.value.trim().replace(/\/$/, '');
  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const studentId = studentIdInput.value.trim();

  if (!serverUrl || !name || !email || !studentId) {
    setStatus('Please fill in all fields.', 'err');
    return;
  }

  saveProfile();
  disconnectSocket();
  connectBtn.disabled = true;
  setStatus(`Connecting to ${serverUrl}…`, 'warn');

  socket = io(serverUrl, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
  });

  socket.on('connect', () => {
    connectBtn.disabled = false;
    setStatus('Connected — sending request to administrator…', 'warn');
    if (approvedOnce) {
      socket.emit('student-reconnect', { studentId });
    } else {
      socket.emit('student-connect', {
        name,
        email,
        studentId,
        serverIp: serverUrl,
        deviceName: navigator.platform || 'Student Device',
        os: navigator.userAgent,
      });
    }
  });

  socket.on('disconnect', () => {
    setStatus('Disconnected from server. Reconnecting…', 'warn');
  });

  socket.on('connect_error', (err) => {
    connectBtn.disabled = false;
    setStatus(`Connection failed: ${err.message}. Check the server URL and that the server is running.`, 'err');
  });

  socket.on('request-received', () => {
    setStatus('Request sent. Waiting for administrator approval…', 'warn');
  });

  socket.on('request-error', (payload) => {
    setStatus(payload?.message || 'Request rejected by server.', 'err');
  });

  socket.on('reconnect-ack', (payload) => {
    if (payload.status === 'approved') {
      approvedOnce = true;
      startMonitoring(studentId);
    } else if (payload.status === 'pending') {
      setStatus('Reconnected — still waiting for administrator approval…', 'warn');
    }
  });

  socket.on('reconnect-error', (payload) => {
    setStatus(payload?.message || 'Reconnection failed.', 'err');
  });

  socket.on('student-approved', async (payload) => {
    approvedOnce = true;
    setStatus(payload?.message || 'Approved by administrator.', 'ok');
    await startMonitoring(studentId);
  });

  socket.on('admin-approved', async (payload) => {
    approvedOnce = true;
    setStatus(payload?.message || 'Approved by administrator.', 'ok');
    await startMonitoring(studentId);
  });

  socket.on('student-rejected', (payload) => {
    setStatus(`Rejected: ${payload?.reason || 'Contact your administrator.'}`, 'err');
  });

  socket.on('admin-rejected', (payload) => {
    setStatus(`Rejected: ${payload?.reason || 'Contact your administrator.'}`, 'err');
  });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  connectStudent();
});

loadProfile();
