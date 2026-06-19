import { verifyToken } from '../utils/jwt.js';
import { Admin } from '../models/index.js';

/**
 * Protect static upload downloads (reports, evidence) with Bearer token.
 */
export async function protectUploads(req, res, next) {
  if (process.env.PROTECT_UPLOADS !== 'true') return next();

  try {
    const header = req.headers.authorization || '';
    const queryToken = req.query.token;
    const token = header.startsWith('Bearer ') ? header.slice(7) : queryToken;
    if (!token) return res.status(401).json({ message: 'Authentication required' });

    const decoded = verifyToken(token);
    const admin = await Admin.findById(decoded.id);
    if (!admin) return res.status(401).json({ message: 'Not authorized' });

    req.admin = admin;
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export default protectUploads;
