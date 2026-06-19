import dotenv from 'dotenv';

dotenv.config();

const config = {
  port: process.env.PORT || 5055,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/proctoring',
  jwtSecret: process.env.JWT_SECRET || 'dev_insecure_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  admin: {
    name: process.env.ADMIN_NAME || 'System Administrator',
    email: process.env.ADMIN_EMAIL || 'admin@proctor.io',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  },
  // Comma separated allowed origins. Use "*" to allow any origin (handy on a
  // trusted LAN where the dashboard is served from a dynamic IP).
  clientOrigins: (process.env.CLIENT_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  allowAnyOrigin: (process.env.CLIENT_ORIGINS || '').trim() === '*',
  uploadsDir: process.env.UPLOADS_DIR || 'uploads',
  /** Optional shared secret for student Electron clients (set in production) */
  studentApiKey: process.env.STUDENT_API_KEY || '',
  protectUploads: process.env.PROTECT_UPLOADS === 'true',
  nodeEnv: process.env.NODE_ENV || 'development',
  /** Phase 11: scale tier — 100 | 500 | 1000 */
  scaleTier: ['100', '500', '1000'].includes(process.env.SCALE_TIER)
    ? process.env.SCALE_TIER
    : '100',
  statsCacheTtlMs: Number(process.env.STATS_CACHE_TTL_MS) || 5000,
  statsDebounceMs: Number(process.env.STATS_DEBOUNCE_MS) || 2000,
  logLevel: process.env.LOG_LEVEL || 'info',
};

export default config;
