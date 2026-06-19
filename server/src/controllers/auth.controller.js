import { Admin } from '../models/index.js';
import { signToken } from '../utils/jwt.js';
import { auditLog } from '../services/audit.service.js';

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+password');
  if (!admin) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const isMatch = await admin.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  admin.lastLogin = new Date();
  await admin.save();

  await auditLog(admin, 'LOGIN', {
    detail: `${admin.email} signed in`,
    ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip,
  });

  const token = signToken({ id: admin._id, email: admin.email, role: admin.role });

  return res.json({
    token,
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      lastLogin: admin.lastLogin,
    },
  });
}

export async function logout(req, res) {
  await auditLog(req.admin, 'LOGOUT', {
    detail: `${req.admin.email} signed out`,
    ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip,
  });
  res.json({ message: 'Logged out successfully' });
}

export async function me(req, res) {
  return res.json({
    admin: {
      id: req.admin._id,
      name: req.admin.name,
      email: req.admin.email,
      role: req.admin.role,
      lastLogin: req.admin.lastLogin,
    },
  });
}
