import { Recording, Student } from '../models/index.js';

export async function listRecordings(req, res) {
  const { studentId } = req.query;
  const filter = {};
  if (studentId) filter.studentId = studentId;
  const recordings = await Recording.find(filter).sort({ createdAt: -1 }).lean();
  res.json(recordings);
}

export async function getRecording(req, res) {
  const recording = await Recording.findById(req.params.id).lean();
  if (!recording) return res.status(404).json({ message: 'Recording not found' });
  res.json(recording);
}

/**
 * REST fallback for uploading recording metadata (the student app can POST
 * here instead of, or in addition to, emitting the `recording-status` socket
 * event). The media file itself is stored on the student machine.
 */
export async function saveRecordingMetadata(req, res) {
  const { studentId, recordingName, filePath, startTime, endTime, duration, status } = req.body;
  if (!studentId) return res.status(400).json({ message: 'studentId is required' });

  const student = await Student.findOne({ studentId });

  const recording = await Recording.create({
    student: student?._id,
    studentId,
    studentName: student?.name,
    recordingName: recordingName || '',
    filePath: filePath || '',
    path: filePath || '',
    fileName: recordingName || '',
    status: status || 'completed',
    durationSeconds: duration || 0,
    startedAt: startTime ? new Date(startTime) : new Date(),
    endedAt: endTime ? new Date(endTime) : new Date(),
  });

  const io = req.app.get('io');
  if (io) io.to('admins').emit('recording-status', recording.toObject());

  res.status(201).json(recording.toObject());
}
