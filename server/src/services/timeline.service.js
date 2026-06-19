import { Timeline } from '../models/index.js';

/**
 * Append a human-readable entry to a student's exam timeline.
 * Returns the created document (plain object).
 */
export async function addTimelineEntry({
  student,
  studentId,
  studentName,
  session,
  event,
  category = 'ACTIVITY',
  severity = 'INFO',
  timestamp = new Date(),
}) {
  const entry = await Timeline.create({
    student,
    studentId,
    studentName,
    session,
    event,
    category,
    severity,
    timestamp,
  });
  return entry.toObject();
}

/** Standard Phase 6 timeline events */
export const TIMELINE_EVENTS = {
  LOGIN: 'Login',
  APPROVAL: 'Approved by administrator',
  TAB_SWITCH: 'Tab Switch',
  FULLSCREEN_EXIT: 'Fullscreen Exit',
  FACE_MISSING: 'Face Missing',
  MULTIPLE_FACES: 'Multiple Faces',
  WARNING: 'Warning Generated',
  SESSION_END: 'Session End',
};

export default addTimelineEntry;
