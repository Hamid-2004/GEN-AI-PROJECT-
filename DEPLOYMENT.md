# ProctorAI — Production Deployment Guide

## Admin Laptop (Same Network)

### 1. MongoDB
```powershell
# Install MongoDB Community Server, then:
mongod --dbpath D:\data\db
# Or run as Windows service
```

### 2. Backend Server
```powershell
cd Admin\server
copy .env.example .env
# Edit .env: set JWT_SECRET, CLIENT_ORIGINS to admin dashboard URL
npm install
npm run seed
npm start
```
Server listens on `http://0.0.0.0:5055`.

### 3. Admin Dashboard
```powershell
cd Admin\admin-dashboard
# Create .env with VITE_API_URL=http://<ADMIN_LAN_IP>:5055/api
npm install
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```
Open `http://<ADMIN_LAN_IP>:4173` from the admin browser.

---

## Admin Laptop (Different Network / Remote)

1. Deploy backend on a VPS or cloud VM with public IP.
2. Set `CLIENT_ORIGINS=https://your-dashboard-domain.com`.
3. Use MongoDB Atlas: `MONGO_URI=mongodb+srv://...`
4. Put Nginx/Caddy in front with TLS:
   - Proxy `/api` → `localhost:5055`
   - Proxy `/socket.io` → WebSocket upgrade to `localhost:5055`
5. Build dashboard with `VITE_API_URL=https://your-domain.com/api`.
6. Serve `admin-dashboard/dist` via Nginx static hosting.

---

## Student Laptop

### Development
```powershell
cd Admin\student-integration
npm install
# Set SERVER_URL in renderer to http://<ADMIN_LAN_IP>:5055
npm start
```

### Production Windows .exe
```powershell
cd Admin\student-integration
npm install
npm run build
```
Output: `student-integration/dist/ProctorAI Student Setup.exe`

Configure the student app with:
- `SERVER_URL` = admin server address
- `STUDENT_API_KEY` = same value as server `.env` (if set)

---

## Health Check
```powershell
curl http://localhost:5055/api/health
```
Expected:
```json
{ "status": "ok", "database": "connected", "socketio": "up", "uptime": 123 }
```

---

## Firewall (Same Network)
| Machine | Port | Purpose |
|---------|------|---------|
| Admin | 5055 | API + Socket.IO |
| Admin | 4173 | Dashboard (preview) |
| Admin | 27017 | MongoDB (local only) |
| Student | — | Outbound to 5055 only |

---

## Production Checklist
- [ ] Change `JWT_SECRET` and admin password
- [ ] Set `PROTECT_UPLOADS=true`
- [ ] Set `STUDENT_API_KEY` for student clients
- [ ] Restrict `CLIENT_ORIGINS` (no `*`)
- [ ] Use HTTPS in production
- [ ] MongoDB authentication enabled
