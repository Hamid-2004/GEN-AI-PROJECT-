import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import config from '../config/index.js';

/** Security headers via Helmet */
export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
});

/** Global API rate limiter */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 500),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});

/** Stricter limiter for login attempts */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 20),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts, please try again later' },
});

/** CORS origin validator */
export function corsOptionsDelegate(req, callback) {
  if (config.allowAnyOrigin) {
    return callback(null, { origin: true, credentials: true });
  }

  const origin = req.header('Origin');
  if (!origin || config.clientOrigins.includes(origin)) {
    return callback(null, { origin: true, credentials: true });
  }
  return callback(new Error('CORS policy: origin not allowed'), { origin: false });
}

export default { securityHeaders, apiLimiter, loginLimiter, corsOptionsDelegate };
