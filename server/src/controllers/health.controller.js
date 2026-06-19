import mongoose from 'mongoose';
import { getSystemMetrics } from '../services/performance.service.js';

const startTime = Date.now();

export function getHealth(req, res) {
  const io = req.app.get('io');
  const metrics = getSystemMetrics(io);

  res.json({
    status: metrics.status,
    database: metrics.database.status,
    socketio: metrics.socketio,
    connectedSockets: metrics.connections.total,
    activeStudents: metrics.connections.activeStudents,
    activeAdmins: metrics.connections.activeAdmins,
    uptime: metrics.uptimeSeconds,
    timestamp: metrics.timestamp,
  });
}

export function getPerformance(req, res) {
  const io = req.app.get('io');
  res.json(getSystemMetrics(io));
}

export default getHealth;
