/**
 * Lightweight request body validation helpers (no extra dependencies).
 */

export function validateLogin(req, res, next) {
  const { email, password } = req.body || {};
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ message: 'Valid email is required' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }
  req.body.email = email.toLowerCase().trim();
  return next();
}

export function validateIdentityBody(req, res, next) {
  const { studentId, image } = req.body || {};
  if (!studentId || typeof studentId !== 'string') {
    return res.status(400).json({ message: 'studentId is required' });
  }
  if (!image || typeof image !== 'string' || image.length < 100) {
    return res.status(400).json({ message: 'Valid base64 image is required' });
  }
  return next();
}

export function sanitizeStudentId(req, res, next) {
  if (req.body?.studentId) {
    req.body.studentId = req.body.studentId.toString().trim().slice(0, 64);
  }
  if (req.params?.studentId) {
    req.params.studentId = req.params.studentId.toString().trim().slice(0, 64);
  }
  return next();
}

export default { validateLogin, validateIdentityBody, sanitizeStudentId };
