import {
  listAiDetections,
  getAiMonitoringBoard,
} from '../services/aiMonitoring.service.js';

export async function listDetections(req, res) {
  const detections = await listAiDetections(req.query);
  res.json(detections);
}

export async function monitoringBoard(req, res) {
  const board = await getAiMonitoringBoard();
  res.json(board);
}

export async function studentDetections(req, res) {
  const detections = await listAiDetections({
    studentId: req.params.studentId,
    limit: 100,
  });
  res.json(detections);
}
