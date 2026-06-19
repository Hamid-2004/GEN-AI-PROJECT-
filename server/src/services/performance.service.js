import os from 'os';
import v8 from 'v8';
import mongoose from 'mongoose';
import config from '../config/index.js';
import { liveStore } from '../realtime/store.js';

const startTime = Date.now();
let eventCounter = 0;
let lastEventRateAt = Date.now();
let eventsPerSecond = 0;

export function recordSocketEvent(count = 1) {
  eventCounter += count;
  const now = Date.now();
  const elapsed = (now - lastEventRateAt) / 1000;
  if (elapsed >= 1) {
    eventsPerSecond = Math.round(eventCounter / elapsed);
    eventCounter = 0;
    lastEventRateAt = now;
  }
}

export function getScaleProfile() {
  const tier = config.scaleTier;
  const profiles = {
    '100': { label: '100+ Students', maxRecommended: 150, statsDebounceMs: 2000 },
    '500': { label: '500+ Students', maxRecommended: 750, statsDebounceMs: 3000 },
    '1000': { label: '1000+ Students', maxRecommended: 1500, statsDebounceMs: 5000 },
  };
  return profiles[tier] || profiles['100'];
}

export function getSystemMetrics(io) {
  const mem = process.memoryUsage();
  const heap = v8.getHeapStatistics();
  const load = os.loadavg();
  const live = liveStore.counts();

  let connectedSockets = 0;
  if (io) {
    connectedSockets = io.engine?.clientsCount ?? io.sockets?.sockets?.size ?? 0;
  }

  const dbState = mongoose.connection.readyState;
  const dbLabels = ['disconnected', 'connected', 'connecting', 'disconnecting'];

  return {
    status: dbState === 1 && io ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    scaleTier: config.scaleTier,
    scaleProfile: getScaleProfile(),
    memory: {
      rssMb: Math.round(mem.rss / 1024 / 1024),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
      externalMb: Math.round(mem.external / 1024 / 1024),
      heapLimitMb: Math.round(heap.heap_size_limit / 1024 / 1024),
    },
    cpu: {
      loadAvg1m: Number(load[0].toFixed(2)),
      loadAvg5m: Number(load[1].toFixed(2)),
      loadAvg15m: Number(load[2].toFixed(2)),
      cores: os.cpus().length,
      usagePercent: Math.min(100, Math.round((load[0] / os.cpus().length) * 100)),
    },
    connections: {
      total: connectedSockets,
      activeStudents: live.students,
      activeAdmins: live.admins,
    },
    database: {
      status: dbLabels[dbState] || 'unknown',
      readyState: dbState,
    },
    socketio: io ? 'up' : 'down',
    throughput: {
      eventsPerSecond,
    },
  };
}

export default { getSystemMetrics, recordSocketEvent, getScaleProfile };
