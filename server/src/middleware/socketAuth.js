import { verifyToken } from '../utils/jwt.js';
import { Admin } from '../models/index.js';
import config from '../config/index.js';

/**
 * Socket.IO authentication middleware.
 * Admins: JWT required. Students: optional API key (production).
 */
export function socketAuthMiddleware(socket, next) {
  const { role, token, studentApiKey } = socket.handshake.auth || {};

  if (role === 'admin') {
    if (!token) return next(new Error('Admin token required'));
    return verifyAdminSocket(token, socket, next);
  }

  if (config.studentApiKey && studentApiKey !== config.studentApiKey) {
    return next(new Error('Invalid student API key'));
  }

  socket.data.role = 'student';
  return next();
}

async function verifyAdminSocket(token, socket, next) {
  try {
    const decoded = verifyToken(token);
    const admin = await Admin.findById(decoded.id);
    if (!admin) return next(new Error('Admin not found'));
    socket.data.role = 'admin';
    socket.data.adminId = admin._id.toString();
    return next();
  } catch {
    return next(new Error('Invalid or expired admin token'));
  }
}

export default socketAuthMiddleware;
