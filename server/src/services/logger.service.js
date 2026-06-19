import config from '../config/index.js';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const currentLevel = LEVELS[config.logLevel] ?? LEVELS.info;

function stamp() {
  return new Date().toISOString();
}

function write(level, tag, message, meta) {
  if (LEVELS[level] > currentLevel) return;
  const line = `[${stamp()}] [${level.toUpperCase()}] [${tag}] ${message}`;
  if (meta !== undefined) {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    fn(line, meta);
  } else {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    fn(line);
  }
}

export const logger = {
  error: (tag, message, meta) => write('error', tag, message, meta),
  warn: (tag, message, meta) => write('warn', tag, message, meta),
  info: (tag, message, meta) => write('info', tag, message, meta),
  debug: (tag, message, meta) => write('debug', tag, message, meta),
};

export default logger;
