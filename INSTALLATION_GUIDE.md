# ProctorAI — Installation Guide

## Prerequisites

| Component | Version | Purpose |
|-----------|---------|---------|
| Node.js | 18+ LTS | Server, dashboard, student app |
| MongoDB | 6+ Community or Atlas | Persistent storage |
| npm | 9+ | Package management |
| Windows 10/11 | — | Primary target (Electron student app) |

Optional: Git, Nginx/Caddy (production TLS), MongoDB Compass (DB inspection).

---

## 1. Clone / Extract Project

```
Admin/
├── server/              # Express + Socket.IO backend
├── admin-dashboard/     # React admin UI
└── student-integration/ # Electron student client (reference modules)
```

---

## 2. MongoDB

**Local (development / LAN exam):**
```powershell
mongod --dbpath D:\data\db
```

**Atlas (remote):**
Create cluster → copy connection string → use in `MONGO_URI`.

---

## 3. Backend Server

```powershell
cd Admin\server
copy .env.example .env
```

Edit `.env` (minimum):
```env
PORT=5055
MONGO_URI=mongodb://127.0.0.1:27017/proctoring
JWT_SECRET=<generate-a-long-random-secret>
ADMIN_EMAIL=admin@proctor.io
ADMIN_PASSWORD=<strong-password>
CLIENT_ORIGINS=http://localhost:5173
STUDENT_API_KEY=<optional-shared-secret>
PROTECT_UPLOADS=true
SCALE_TIER=100
```

```powershell
npm install
npm run seed
npm run dev
```

Verify: `GET http://localhost:5055/api/health` → `{ "status": "ok" }`

---

## 4. Admin Dashboard

```powershell
cd Admin\admin-dashboard
```

Create `.env`:
```env
VITE_API_URL=http://localhost:5055/api
VITE_SOCKET_URL=http://localhost:5055
```

```powershell
npm install
npm run dev
```

Open `http://localhost:5173` → login with seeded admin credentials.

**Production build:**
```powershell
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

---

## 5. Student Client (Reference)

The `student-integration` package provides proctoring modules. A full renderer UI must wire them.

```powershell
cd Admin\student-integration
npm install
```

Before `npm start`, ensure:
- `renderer/index.html` exists (create per `proctorCapture.js` docs)
- TensorFlow.js + BlazeFace CDN scripts in renderer
- `SERVER_URL` points to admin server IP

For demo without Electron:
```powershell
cd Admin\server
npm run simulate
```

Stress test (100+ students):
```powershell
npm run stress -- --count 100 --duration 30 --report ./reports/stress-100.json
```

---

## 6. LAN Deployment (Exam Day)

1. Admin laptop: MongoDB + server on `0.0.0.0:5055`
2. Set `CLIENT_ORIGINS=http://<ADMIN_LAN_IP>:5173` (or preview port)
3. Dashboard `.env`: use LAN IP instead of localhost
4. Student machines: point socket to `http://<ADMIN_LAN_IP>:5055`
5. Approve students from **Student Requests** page

See [DEPLOYMENT.md](./DEPLOYMENT.md) for remote/VPS setup.

---

## 7. Troubleshooting

| Issue | Fix |
|-------|-----|
| Port 5055 in use | Change `PORT` or stop other process |
| CORS error | Add dashboard URL to `CLIENT_ORIGINS` |
| Socket disconnects | Check firewall; allow port 5055 |
| MongoDB timeout | Start `mongod` or verify Atlas IP whitelist |
| 401 on API | Re-login; check `JWT_SECRET` unchanged |

---

## 8. Verify Installation

- [ ] `/api/health` returns `ok`
- [ ] Admin login works
- [ ] Socket shows **Connected** in header
- [ ] `npm run simulate` creates student request
- [ ] Approve student → monitoring events appear
