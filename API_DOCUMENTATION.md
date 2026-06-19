# ProctorAI — API Documentation

**Base URL:** `http://<host>:5055/api`  
**Auth:** Bearer JWT (`Authorization: Bearer <token>`) on protected routes  
**Socket.IO:** Same host, port 5055 — auth via handshake `{ role: 'admin', token }` or `{ role: 'student' }`

---

## Authentication

| Method | Path | Auth | Body | Response |
|--------|------|------|------|----------|
| POST | `/auth/login` | Public | `{ email, password }` | `{ token, admin }` |
| POST | `/auth/logout` | JWT | — | `{ message }` |
| GET | `/auth/me` | JWT | — | Admin profile |

Rate limit: 20 login attempts / 15 min.

---

## Health

| Method | Path | Auth | Response |
|--------|------|------|----------|
| GET | `/health` | Public | `{ status, database, socketio, connectedSockets, activeStudents, uptime }` |
| GET | `/health/performance` | JWT | RAM, CPU, connections, scale tier, throughput |

---

## Dashboard & Students

| Method | Path | Description |
|--------|------|-------------|
| GET | `/stats` | Dashboard overview counts |
| GET | `/students` | List all students |
| GET | `/students/pending` | Pending approval queue |
| GET | `/students/active` | Approved + monitoring |
| GET | `/students/:id` | Single student (Mongo `_id`) |
| POST | `/students/:id/approve` | Approve student |
| POST | `/students/:id/reject` | Reject `{ reason }` |

---

## Monitoring

| Method | Path | Query params |
|--------|------|--------------|
| GET | `/logs` | `limit`, `studentId`, `type` |
| GET | `/warnings` | `limit`, `studentId`, `severity` |
| POST | `/warnings/:id/ack` | Acknowledge warning |
| GET | `/violations` | `limit`, `studentId`, `type` |
| GET | `/ai-violations` | AI tool detections |
| GET | `/monitoring/stats` | Today's monitoring summary |

---

## Sessions & Reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/sessions` | All exam sessions |
| GET | `/sessions/:id` | Session detail |
| GET | `/reports` | Generated PDF metadata |
| GET | `/reports/:studentId` | Live report preview |
| GET | `/reports/detail/:id` | Report by ID |
| GET | `/reports/file/:id/download` | PDF download URL |
| POST | `/reports/:studentId/generate` | Generate PDF report |

---

## Evidence

| Method | Path | Description |
|--------|------|-------------|
| GET | `/screenshots` | List screenshots |
| GET | `/screenshots/latest` | Latest per student |
| GET | `/recordings` | Recording metadata |
| GET | `/recordings/:id` | Single recording |
| POST | `/recordings` | ⚠ Unauthenticated — save metadata |
| GET | `/timeline/:studentId` | Chronological timeline |

---

## Identity & Face (Phase 7–8)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/identity` | All verifications |
| GET | `/identity/:studentId` | Student verification |
| POST | `/identity/reference` | Submit reference image |
| POST | `/identity/verify` | Live verification |
| GET | `/face/events` | Face event log |
| GET | `/face/monitoring` | Live face board |
| GET | `/face/student/:studentId` | Student face status |

---

## AI Vision (Phase 9)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/ai/detections` | AI detection log (`category`, `riskLevel`) |
| GET | `/ai/monitoring` | AI risk board + events |
| GET | `/ai/student/:studentId` | Student AI history |

---

## Analytics (Phase 10)

| Method | Path | Query |
|--------|------|-------|
| GET | `/analytics` | `days`, `period=daily\|weekly\|monthly` |
| GET | `/analytics/insights` | Cross-cutting insights |
| GET | `/analytics/rankings` | `sortBy=risk\|violations\|warnings`, `limit` |
| GET | `/analytics/activity` | `period` |
| GET | `/analytics/violations` | Top violation types |
| GET | `/analytics/export/pdf` | Analytics PDF download |

---

## Exams & Assignments

| Method | Path | Description |
|--------|------|-------------|
| GET/POST | `/exams` | List / create exam |
| GET/PUT/DELETE | `/exams/:id` | CRUD |
| GET/POST | `/assignments` | Assign student to exam |
| PUT/DELETE | `/assignments/:id` | Update / unassign |

---

## Export (CSV)

| Path | Content |
|------|---------|
| `/export/reports.csv` | Generated reports |
| `/export/sessions.csv` | Exam sessions |
| `/export/warnings.csv` | Warnings |
| `/export/violations.csv` | Violations |
| `/export/rankings.csv` | Student rankings (`sortBy`) |
| `/export/analytics-summary.csv` | Dashboard metrics |

---

## Admin Audit

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin-logs` | Admin action trail |

---

## Socket.IO Events

### Student → Server

| Event | Payload (key fields) |
|-------|---------------------|
| `student-connect` | `{ name, email, studentId, deviceName, os }` |
| `student-reconnect` | `{ studentId }` |
| `browser-activity` / `student-log` | `{ studentId, eventType, url, title }` |
| `warning-detected` / `violation-detected` | Monitoring signals |
| `tab-switch` / `fullscreen-exit` | Integrity events |
| `face-detected` / `face-missing` / `multiple-faces` | Face monitoring |
| `ai-detection` / `head-pose` / `gaze-event` | AI vision |
| `phone-detected` / `person-detected` | Object detection |
| `student-screenshot` | `{ studentId, image (base64), eventType }` |
| `screen-frame` | Live frame relay (not persisted) |
| `recording-status` | Recording lifecycle |
| `exam-ended` / `session-end` | End session |

### Server → Admin

| Event | Description |
|-------|-------------|
| `stats-update` | Dashboard counters |
| `student-request` | New pending student |
| `student-updated` / `student-status-update` | State changes |
| `activity-log` | New log entry |
| `new-warning` / `new-violation` | Integrity alerts |
| `screen-frame` / `screenshot-captured` | Live evidence |
| `face-detected` / `new-face-alert` | Face events |
| `ai-alert` / `ai-risk-update` | AI monitoring |
| `verification-status` | Identity result |
| `session-started` / `session-ended` | Session lifecycle |
| `report-generated` | PDF ready |

### Admin → Server

| Event | Payload |
|-------|---------|
| `admin:approve` | `{ id }` (Mongo student `_id`) |
| `admin:reject` | `{ id, reason }` |
| `admin:request-stats` | Force stats refresh |

---

## Error Responses

```json
{ "message": "Error description" }
```

HTTP codes: `400` validation, `401` unauthorized, `404` not found, `429` rate limit, `500` server error.

---

## Environment Variables

See `server/.env.example` and [INSTALLATION_GUIDE.md](./INSTALLATION_GUIDE.md).
