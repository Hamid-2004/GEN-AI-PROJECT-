import config from '../config/index.js';
import { getDashboardStats } from './stats.service.js';

let cached = null;
let cachedAt = 0;
let inflight = null;

/**
 * Returns dashboard stats with a short TTL cache to avoid hammering MongoDB
 * when many socket events fire in quick succession (100+ concurrent students).
 */
export async function getCachedDashboardStats(force = false) {
  const ttl = config.statsCacheTtlMs;
  const now = Date.now();

  if (!force && cached && now - cachedAt < ttl) {
    return cached;
  }

  if (inflight) return inflight;

  inflight = getDashboardStats()
    .then((stats) => {
      cached = stats;
      cachedAt = Date.now();
      inflight = null;
      return stats;
    })
    .catch((err) => {
      inflight = null;
      throw err;
    });

  return inflight;
}

export function invalidateStatsCache() {
  cached = null;
  cachedAt = 0;
}

export default { getCachedDashboardStats, invalidateStatsCache };
