/**
 * Phase 11 Multi-Student Stress Test
 * -----------------------------------
 * Simulates N concurrent student connections with monitoring events.
 *
 * Usage:
 *   node src/tools/stressTest.js --count 100 --duration 30
 *   node src/tools/stressTest.js --count 500 --duration 60 --report ./reports/stress-500.json
 *   SCALE_TIER=500 npm run stress -- --count 500
 *
 * Targets:
 *   100+  students  — baseline tier
 *   500+  students  — medium tier (increase STATS_DEBOUNCE_MS)
 *   1000+ students  — high tier
 */
import { io } from 'socket.io-client';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
function arg(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const SERVER = process.env.SERVER_URL || 'http://localhost:5055';
const COUNT = Math.min(Math.max(Number(arg('count', '50')), 1), 2000);
const DURATION_SEC = Math.min(Math.max(Number(arg('duration', '30')), 5), 600);
const BATCH_SIZE = Number(arg('batch', '25'));
const REPORT_PATH = arg('report', '');

const FAKE_IMG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const report = {
  server: SERVER,
  targetCount: COUNT,
  durationSec: DURATION_SEC,
  startedAt: new Date().toISOString(),
  connected: 0,
  approved: 0,
  errors: 0,
  eventsSent: 0,
  latencies: [],
  disconnects: 0,
  reconnects: 0,
  finishedAt: null,
};

const clients = [];

function percentile(arr, p) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

async function fetchHealth() {
  try {
    const res = await fetch(`${SERVER}/api/health`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function createStudent(index) {
  return new Promise((resolve) => {
    const studentId = `STRESS-${String(index).padStart(4, '0')}`;
    const name = `Stress Student ${index}`;
    const email = `stress${index}@test.local`;
    const t0 = Date.now();

    const socket = io(SERVER, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    const client = { socket, studentId, index, approved: false, timers: [] };

    socket.on('connect', () => {
      report.connected += 1;
      report.latencies.push(Date.now() - t0);
      socket.emit('student-connect', {
        name,
        email,
        studentId,
        deviceName: 'StressTest',
        os: 'Node.js Simulator',
      });
    });

    socket.on('connect_error', () => {
      report.errors += 1;
    });

    socket.on('reconnect', () => {
      report.reconnects += 1;
      socket.emit('student-reconnect', { studentId });
    });

    socket.on('disconnect', () => {
      report.disconnects += 1;
    });

    socket.on('admin-approved', () => {
      if (client.approved) return;
      client.approved = true;
      report.approved += 1;

      const emitEvent = () => {
        socket.emit('browser-activity', {
          studentId,
          eventType: 'TAB_SWITCH',
          url: 'https://example.com',
          title: 'Stress Tab',
        });
        report.eventsSent += 1;
      };

      emitEvent();
      client.timers.push(setInterval(emitEvent, 3000 + Math.random() * 2000));
    });

    socket.on('student-approved', () => {
      if (client.approved) return;
      client.approved = true;
      report.approved += 1;
    });

    clients.push(client);
    resolve(client);
  });
}

async function connectBatch(start, end) {
  const tasks = [];
  for (let i = start; i <= end; i += 1) {
    tasks.push(createStudent(i));
  }
  await Promise.all(tasks);
}

async function run() {
  console.log(`[stress] Server: ${SERVER}`);
  console.log(`[stress] Target: ${COUNT} students for ${DURATION_SEC}s (batch ${BATCH_SIZE})`);

  const healthBefore = await fetchHealth();
  if (healthBefore) {
    console.log(`[stress] Health before: ${healthBefore.status}, sockets=${healthBefore.connectedSockets}`);
  }

  for (let i = 1; i <= COUNT; i += BATCH_SIZE) {
    const end = Math.min(i + BATCH_SIZE - 1, COUNT);
    await connectBatch(i, end);
    console.log(`[stress] Connected batch ${i}-${end} (${report.connected}/${COUNT})`);
    await new Promise((r) => setTimeout(r, 500));
  }

  console.log(`[stress] Running for ${DURATION_SEC}s…`);
  await new Promise((r) => setTimeout(r, DURATION_SEC * 1000));

  for (const c of clients) {
    c.timers.forEach(clearInterval);
    c.socket.disconnect();
  }

  report.finishedAt = new Date().toISOString();
  const healthAfter = await fetchHealth();

  const summary = {
    ...report,
    connectLatencyMs: {
      p50: percentile(report.latencies, 50),
      p95: percentile(report.latencies, 95),
      p99: percentile(report.latencies, 99),
    },
    healthBefore,
    healthAfter,
    successRate: COUNT ? Math.round((report.connected / COUNT) * 100) : 0,
    approvalRate: report.connected ? Math.round((report.approved / report.connected) * 100) : 0,
  };

  console.log('\n[stress] === RESULTS ===');
  console.log(`  Connected:  ${summary.connected}/${COUNT} (${summary.successRate}%)`);
  console.log(`  Approved:   ${summary.approved}`);
  console.log(`  Events:     ${summary.eventsSent}`);
  console.log(`  Errors:     ${summary.errors}`);
  console.log(`  Latency p95: ${summary.connectLatencyMs.p95}ms`);
  if (healthAfter) {
    console.log(`  Server sockets after: ${healthAfter.connectedSockets}`);
    console.log(`  Active students after:  ${healthAfter.activeStudents ?? 'n/a'}`);
  }

  if (REPORT_PATH) {
    const dir = path.dirname(REPORT_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(REPORT_PATH, JSON.stringify(summary, null, 2));
    console.log(`[stress] Report saved: ${REPORT_PATH}`);
  }

  process.exit(summary.successRate >= 90 ? 0 : 1);
}

run().catch((err) => {
  console.error('[stress] Fatal:', err.message);
  process.exit(1);
});
