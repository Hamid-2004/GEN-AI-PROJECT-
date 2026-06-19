# ProctorAI — Testing Plan (Phase 7)

## 1. Multi-Student Testing

| Step | Action | Expected |
|------|--------|----------|
| 1 | Start server + dashboard | Health `status: ok` |
| 2 | Connect 3 student clients with different `studentId` | 3 pending requests on dashboard |
| 3 | Approve all 3 | 3 active monitoring sessions |
| 4 | Trigger tab-switch on student A only | Violation appears only for A |
| 5 | Generate reports for all 3 | 3 separate PDFs with correct data |

## 2. Admin Approval Testing

| Step | Action | Expected |
|------|--------|----------|
| 1 | Student sends `student-request` | Appears in Student Requests |
| 2 | Admin approves via UI | `session-started` event, student status MONITORING |
| 3 | Admin rejects another student | Student receives rejection, no session created |
| 4 | Check audit logs | `APPROVE_STUDENT` / `REJECT_STUDENT` entries |

## 3. Violation Testing

| Event | Socket emit | Expected |
|-------|-------------|----------|
| Tab switch | `tab-switch` | Warning in dashboard |
| Face missing | `face-missing` | Violation + face alert feed |
| Multiple faces | `multiple-faces` | CRITICAL violation |
| AI tool | Navigate to chatgpt.com | AI violation + warning |

Verify: MongoDB `violations` collection, audit log `VIOLATION_RECORDED`, timeline entry.

## 4. Face Detection Testing

| Step | Action | Expected |
|------|--------|----------|
| 1 | Start student with webcam | Reference image captured |
| 2 | Live verify on approval | `VERIFIED` or `UNVERIFIED` badge on dashboard |
| 3 | Cover webcam for 4+ seconds | `face-missing` events |
| 4 | Two people in frame | `multiple-faces` event |

## 5. Network Failure Testing

| Step | Action | Expected |
|------|--------|----------|
| 1 | Disconnect student Wi-Fi mid-exam | `proctorState: DISCONNECTED` |
| 2 | Stop MongoDB | Health returns `database: disconnected`, `status: degraded` |
| 3 | Restart MongoDB | Health recovers |

## 6. Reconnection Testing

| Step | Action | Expected |
|------|--------|----------|
| 1 | Student disconnects socket | Dashboard shows DISCONNECTED |
| 2 | Student reconnects + re-sends request | New pending or updated student record |
| 3 | Admin dashboard refresh | Snapshot reloads all data |
| 4 | Admin token expires | Redirect to login, socket disconnects |

## 7. Security Testing

| Test | Command/Action | Expected |
|------|----------------|----------|
| No token on API | `GET /api/students` without Bearer | 401 |
| Rate limit login | 25 failed logins in 15 min | 429 |
| Invalid admin socket | Connect without JWT | `auth-error`, disconnect |
| Protected uploads | `GET /uploads/reports/x.pdf` without token (when PROTECT_UPLOADS=true) | 401 |
| Report download audit | Download PDF via dashboard | `REPORT_DOWNLOAD` in admin logs |

## 8. Automated Simulator
```powershell
cd Admin\server
npm run simulate
```
Runs built-in student simulator against local server.
