/**
 * In-memory registry of live connections with Socket.IO room helpers.
 * MongoDB remains the source of truth; this store gives O(1) routing.
 */

// socketId -> { studentMongoId, studentId, name, room }
const studentsBySocket = new Map();
// studentId (business id) -> socketId
const socketByStudentId = new Map();
// set of admin socket ids
const adminSockets = new Set();

export const ADMIN_ROOM = 'admins';

export function studentRoom(studentId) {
  return `student:${studentId}`;
}

export const liveStore = {
  registerStudent(socketId, info, socket = null) {
    const room = info.studentId ? studentRoom(info.studentId) : null;
    studentsBySocket.set(socketId, { ...info, room });
    if (info.studentId) socketByStudentId.set(info.studentId, socketId);
    if (socket && room) socket.join(room);
  },

  removeStudentBySocket(socketId, socket = null) {
    const info = studentsBySocket.get(socketId);
    if (info?.room && socket) socket.leave(info.room);
    if (info?.studentId) socketByStudentId.delete(info.studentId);
    studentsBySocket.delete(socketId);
    return info;
  },

  getStudentBySocket(socketId) {
    return studentsBySocket.get(socketId);
  },

  getSocketIdByStudentId(studentId) {
    return socketByStudentId.get(studentId);
  },

  addAdmin(socketId, socket = null) {
    adminSockets.add(socketId);
    if (socket) socket.join(ADMIN_ROOM);
  },

  removeAdmin(socketId, socket = null) {
    adminSockets.delete(socketId);
    if (socket) socket.leave(ADMIN_ROOM);
  },

  counts() {
    return {
      students: studentsBySocket.size,
      admins: adminSockets.size,
    };
  },

  /** Emit to a specific student room (falls back to direct socketId). */
  emitToStudent(io, studentId, event, payload) {
    const room = studentRoom(studentId);
    io.to(room).emit(event, payload);
    const sid = socketByStudentId.get(studentId);
    if (sid) io.to(sid).emit(event, payload);
  },
};

export default liveStore;
