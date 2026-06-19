import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5055';

function portOf(url) {
  try {
    return new URL(url).port || '(default)';
  } catch {
    return '?';
  }
}

let socket = null;

/**
 * Create (or return the existing) authenticated admin socket connection.
 */
export function connectSocket(token) {
  if (socket?.connected) return socket;
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  socket = io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    auth: { role: 'admin', token },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
    timeout: 20000,
  });
  socket.on('connect', () => {
    console.log(`[ADMIN] Connected to Port ${portOf(SOCKET_URL)} (${SOCKET_URL})`);
    socket.emit('admin:request-stats');
  });
  socket.io.on('reconnect', () => {
    console.log('[ADMIN] Socket reconnected — refreshing stats');
    socket.emit('admin:request-stats');
  });
  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
