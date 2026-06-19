# Phase 11 — Performance & Scale Guide

## Scale Tiers

Set `SCALE_TIER` in the server `.env` to match your deployment target:

| Tier | Env Value | Recommended Max | Stats Debounce |
|------|-----------|-----------------|----------------|
| 100+ students | `SCALE_TIER=100` | 150 | 2000ms (default) |
| 500+ students | `SCALE_TIER=500` | 750 | 3000ms |
| 1000+ students | `SCALE_TIER=1000` | 1500 | 5000ms |

Additional tuning:

```env
STATS_CACHE_TTL_MS=5000
STATS_DEBOUNCE_MS=2000
LOG_LEVEL=info
```

## Socket.IO Optimizations

- **Room management:** Admins join `admins` room; each student joins `student:{studentId}`
- **Debounced stats:** High-frequency events batch `stats-update` broadcasts (reduces 14 DB queries per event)
- **Reconnection:** Students emit `student-reconnect` with `{ studentId }` to resume without re-pending approval
- **Admin reconnect:** Dashboard reloads snapshot on socket reconnect

## MongoDB Indexes

Compound indexes are created automatically on server startup via `ensurePerformanceIndexes()`.

Hot paths optimized:
- `{ studentId, status }` on ExamSession, Recording
- `{ severity, timestamp }` on Violation
- `{ createdAt }` on Warning, ActivityLog

## Stress Testing

### Run stress test

```bash
cd server

# 100 students, 30 seconds
npm run stress -- --count 100 --duration 30 --report ./reports/stress-100.json

# 500 students
SCALE_TIER=500 npm run stress -- --count 500 --duration 60 --report ./reports/stress-500.json

# 1000 students
SCALE_TIER=1000 npm run stress -- --count 1000 --duration 90 --report ./reports/stress-1000.json
```

### Generate markdown report

```bash
npm run stress:report -- ./reports/stress-100.json
```

### Manual approval during stress test

The stress simulator sends `student-connect` events. Approve students in the admin dashboard **Requests** page while the test runs to measure full monitoring throughput.

## System Health Dashboard

Open **System Health** in the admin sidebar (`/system-health`) to monitor:

- RAM usage (RSS, heap)
- CPU load average
- Active socket connections
- Active students / admins
- Events per second
- Database status

API: `GET /api/health/performance` (authenticated)

## Production Checklist

- [ ] Set `SCALE_TIER` for expected student count
- [ ] Verify indexes on startup (check server logs)
- [ ] Run stress test at target scale before exam day
- [ ] Monitor System Health during live exams
- [ ] Use `SIGTERM` for graceful shutdown (connections closed cleanly)
