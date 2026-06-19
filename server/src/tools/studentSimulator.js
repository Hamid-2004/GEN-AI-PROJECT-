/**
 * Student Simulator
 * -----------------
 * Mimics the real Student Desktop Application so the Admin Dashboard can be
 * demonstrated on a single machine. Connects as a student, sends a
 * `student-connect`, then (once approved) streams monitoring events, evidence
 * screenshots, a recording lifecycle and finally ends the session.
 *
 * Usage:
 *   node src/tools/studentSimulator.js "Jane Doe" jane@uni.edu STU-1024
 */
import { io } from 'socket.io-client';

const SERVER = process.env.SERVER_URL || 'http://localhost:5055';
const SERVER_PORT = (() => {
  try {
    return new URL(SERVER).port || '(default)';
  } catch {
    return '?';
  }
})();

const name = process.argv[2] || 'Demo Student';
const email = process.argv[3] || 'demo.student@university.edu';
const studentId = process.argv[4] || `STU-${Math.floor(1000 + Math.random() * 9000)}`;

// 1x1 transparent PNG placeholder used as a fake "screenshot"
const FAKE_IMG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const socket = io(SERVER, {
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1500,
});

socket.on('connect', () => {
  console.log(`[STUDENT] Connected to Port ${SERVER_PORT} (${SERVER})`);
  console.log(`[student] connected (${socket.id}) as ${name} / ${studentId}`);
  if (approvedOnce) {
    socket.emit('student-reconnect', { studentId });
  } else {
    socket.emit('student-connect', {
      name,
      email,
      studentId,
      serverIp: SERVER,
      deviceName: 'Sim-Laptop',
      os: 'Windows 11 (x64)',
    });
  }
});

socket.on('reconnect-ack', (d) => console.log('[student] <- session restored:', d.message));

socket.on('request-received', (d) => console.log('[student] <- request-received:', d.message));

socket.on('admin-rejected', (d) => {
  console.log('[student] <- REJECTED:', d.reason);
  process.exit(0);
});

let approvedOnce = false;
function onApproved() {
  if (approvedOnce) return; // server emits both admin-approved + student-approved
  approvedOnce = true;
  console.log('[student] <- APPROVED. Starting simulated exam activity…');

  socket.emit('recording-status', {
    studentId,
    status: 'recording',
    recordingName: `${studentId}.webm`,
    filePath: `C:/recordings/${studentId}.webm`,
  });

  // Interval screenshots (every 5s in the sim; real app uses 30s)
  const shots = setInterval(() => {
    socket.emit('student-screenshot', { studentId, image: FAKE_IMG, eventType: 'INTERVAL' });
  }, 5000);

  // Monitoring events that also trigger event-based screenshots
  const events = [
    { eventType: 'BROWSER_SWITCH', url: 'https://moodle.university.edu/exam', title: 'Online Exam', description: 'Opened exam portal' },
    { eventType: 'TAB_SWITCH', url: 'https://www.google.com/search?q=essay', title: 'Google', description: 'Switched to Google search' },
    { eventType: 'TAB_SWITCH', url: 'https://en.wikipedia.org', title: 'Wikipedia', description: 'Switched tab again' },
    { eventType: 'TAB_SWITCH', url: 'https://stackoverflow.com', title: 'Stack Overflow', description: 'Switched tab again' },
    { eventType: 'AI_TOOL', url: 'https://chat.openai.com/', title: 'ChatGPT', description: 'Visited ChatGPT' },
    { eventType: 'FOCUS_LOST', title: 'Desktop', description: 'Window lost focus' },
    { eventType: 'AI_TOOL', url: 'https://gemini.google.com/app', title: 'Gemini', description: 'Visited Gemini' },
    { eventType: 'FOCUS_GAINED', url: 'https://moodle.university.edu/exam', title: 'Online Exam', description: 'Returned to exam' },
  ];

  let i = 0;
  const activity = setInterval(() => {
    if (i >= events.length) {
      clearInterval(activity);
      return;
    }
    const ev = events[i++];
    console.log('[student] -> student-log:', ev.eventType, ev.title || '');
    socket.emit('student-log', { studentId, ...ev });
    // event-based screenshot
    socket.emit('student-screenshot', {
      studentId,
      image: FAKE_IMG,
      eventType: ev.eventType === 'AI_TOOL' ? 'AI_TOOL_DETECTED' : ev.eventType,
    });
  }, 2500);

  // End the exam after a while
  setTimeout(() => {
    clearInterval(shots);
    socket.emit('recording-status', {
      studentId,
      status: 'stopped',
      duration: 35,
      recordingName: `${studentId}.webm`,
      filePath: `C:/recordings/${studentId}.webm`,
    });
    socket.emit('session-end', { studentId });
    console.log('[student] session ended. Disconnecting.');
    setTimeout(() => {
      socket.emit('student-disconnect', { studentId });
      process.exit(0);
    }, 1000);
  }, 28000);
}

socket.on('admin-approved', onApproved);
socket.on('student-approved', onApproved);

socket.on('disconnect', () => console.log('[student] disconnected'));
socket.on('connect_error', (e) => console.error('[student] connect_error:', e.message));
