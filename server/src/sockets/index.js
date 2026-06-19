import { verifyToken } from '../utils/jwt.js';
import {
  Admin,
  Student,
  ActivityLog,
  Warning,
  AiViolation,
  Recording,
  ExamSession,
  Screenshot,
} from '../models/index.js';
import { detectAiTool } from '../utils/aiTools.js';
import { liveStore, ADMIN_ROOM } from '../realtime/store.js';
import { makeEmitters } from '../realtime/emitters.js';
import { addTimelineEntry, TIMELINE_EVENTS } from '../services/timeline.service.js';
import {
  startMonitoringSession,
  endMonitoringSession,
} from '../services/session.service.js';
import { evaluateWarning } from '../services/warningEngine.js';
import { saveBase64Image } from '../services/storage.service.js';
import {
  handleMonitoringSignal,
  updateStudentProctorState,
} from '../services/monitoring.service.js';
import { handleFaceEvent, handleIdentityVerified } from '../services/face.service.js';
import { handleAiDetection } from '../services/aiMonitoring.service.js';
import { captureReference } from '../services/identity.service.js';
import { socketAuthMiddleware } from '../middleware/socketAuth.js';

function humanize(value = '') {
  return value
    .toString()
    .replace(/[_-]/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Wires up all Socket.IO behaviour. Returns a `handlers` object whose
 * approve/reject methods are also reused by the REST controllers.
 */
export function initSockets(io) {
  const emit = makeEmitters(io);

  io.use(socketAuthMiddleware);

  // --- write an activity log and broadcast it ---------------------------
  async function logActivity({ student, studentId, studentName, type, message, meta }) {
    const log = await ActivityLog.create({
      student,
      studentId,
      studentName,
      type,
      message,
      meta: meta || {},
    });
    emit.activityLog(log.toObject());
    return log;
  }

  // --- write a timeline entry and broadcast it --------------------------
  async function timeline(args) {
    const entry = await addTimelineEntry(args);
    emit.timeline(entry);
    return entry;
  }

  // --- canonical event-type normalization -------------------------------
  const ALLOWED_LOG_TYPES = new Set([
    'BROWSER_SWITCH',
    'WINDOW_MINIMIZED',
    'WINDOW_BLUR',
    'FOCUS_LOST',
    'FOCUS_GAINED',
    'TAB_SWITCH',
    'APP_SWITCH',
    'UNAUTHORIZED_WEBSITE',
    'MULTI_MONITOR',
    'IDLE',
    'INFO',
  ]);

  const TIMELINE_WORTHY = new Set([
    'TAB_SWITCH',
    'FOCUS_LOST',
    'WINDOW_MINIMIZED',
    'WINDOW_BLUR',
    'APP_SWITCH',
    'UNAUTHORIZED_WEBSITE',
    'MULTI_MONITOR',
    'IDLE',
  ]);

  function normalizeEventType(raw = '') {
    const key = raw.toString().toUpperCase().replace(/[\s-]+/g, '_');
    const map = {
      TAB_SWITCH: 'TAB_SWITCH',
      FOCUS_LOST: 'FOCUS_LOST',
      FOCUS_LOSS: 'FOCUS_LOST',
      FOCUS_GAINED: 'FOCUS_GAINED',
      BLUR: 'WINDOW_BLUR',
      WINDOW_BLUR: 'WINDOW_BLUR',
      MINIMIZE: 'WINDOW_MINIMIZED',
      WINDOW_MINIMIZE: 'WINDOW_MINIMIZED',
      WINDOW_MINIMIZED: 'WINDOW_MINIMIZED',
      BROWSER_SWITCH: 'BROWSER_SWITCH',
      BROWSER_CHANGE: 'BROWSER_SWITCH',
      NAVIGATE: 'BROWSER_SWITCH',
      APP_SWITCH: 'APP_SWITCH',
      APPLICATION_SWITCH: 'APP_SWITCH',
      UNAUTHORIZED_WEBSITE: 'UNAUTHORIZED_WEBSITE',
      MULTI_MONITOR: 'MULTI_MONITOR',
      MULTIPLE_MONITORS: 'MULTI_MONITOR',
      MULTIPLE_MONITOR: 'MULTI_MONITOR',
      IDLE: 'IDLE',
      IDLE_TIME: 'IDLE',
    };
    return map[key] || null;
  }

  // --- AI tool detection + flagging (shared) ----------------------------
  async function detectAndFlagAi(student, { url = '', title = '', description = '' }) {
    const detected = detectAiTool(url, `${title} ${description}`);
    if (!detected) return false;
    const sid = student.studentId;

    const violation = await AiViolation.create({
      student: student._id,
      studentId: sid,
      studentName: student.name,
      type: 'AI_TOOL_DETECTED',
      tool: detected.tool,
      website: detected.website,
      severity: 'HIGH',
      detail: `${detected.tool} detected at ${url}`,
    });

    const warning = await Warning.create({
      student: student._id,
      studentId: sid,
      studentName: student.name,
      type: 'AI_TOOL_DETECTED',
      severity: 'HIGH',
      website: detected.website,
      message: `AI tool detected: ${detected.tool} (${detected.website})`,
    });

    student.aiViolationCount += 1;
    student.warningCount += 1;
    await student.save();
    await ExamSession.updateOne(
      { studentId: sid, status: 'in-progress' },
      { $inc: { aiViolations: 1, warningEvents: 1 } }
    );

    await logActivity({
      student: student._id,
      studentId: sid,
      studentName: student.name,
      type: 'AI_TOOL_DETECTED',
      message: `AI tool detected: ${detected.tool}`,
      meta: { website: detected.website, url },
    });
    await timeline({
      student: student._id,
      studentId: sid,
      studentName: student.name,
      event: `${detected.tool} detected`,
      category: 'AI',
      severity: 'HIGH',
    });

    emit.aiViolation(violation.toObject());
    emit.warning(warning.toObject());
    emit.studentUpdated(student.toObject());
    await emit.debouncedPushStats();
    return true;
  }

  // --- unified monitoring event recorder --------------------------------
  async function recordStudentEvent(socket, payload = {}) {
    const info = liveStore.getStudentBySocket(socket.id);
    const sid = payload.studentId || info?.studentId;
    if (!sid) return;

    const student = await Student.findOne({ studentId: sid });
    if (!student) return;

    const { url = '', title = '', action, eventType, description } = payload;
    const canonical = normalizeEventType(eventType || action || '');
    const logType = canonical && ALLOWED_LOG_TYPES.has(canonical) ? canonical : 'BROWSER_SWITCH';
    const text =
      description || payload.message || `${student.name}: ${title || url || humanize(logType)}`.trim();

    const now = new Date();
    student.lastActivity = now;
    student.lastActivityType = logType;
    student.lastSeen = now;
    await student.save();

    await logActivity({
      student: student._id,
      studentId: sid,
      studentName: student.name,
      type: logType,
      message: text,
      meta: { url, title, action, eventType },
    });

    // session counters
    const inc = {};
    if (logType === 'TAB_SWITCH') inc.tabSwitches = 1;
    if (logType === 'FOCUS_LOST') inc.focusLossEvents = 1;
    if (logType === 'WINDOW_MINIMIZED') inc.windowMinimizeEvents = 1;
    const sessionUpdate = {};
    if (Object.keys(inc).length) sessionUpdate.$inc = inc;
    if (url) sessionUpdate.$addToSet = { websitesVisited: url };
    if (Object.keys(sessionUpdate).length) {
      await ExamSession.updateOne({ studentId: sid, status: 'in-progress' }, sessionUpdate);
    }

    // timeline for notable events
    if (TIMELINE_WORTHY.has(logType)) {
      await timeline({
        student: student._id,
        studentId: sid,
        studentName: student.name,
        event: humanize(logType),
        category: 'ACTIVITY',
      });
    }

    emit.studentUpdated(student.toObject());

    // --- Warning engine (LOW / MEDIUM / HIGH escalation) ---
    const warning = await evaluateWarning({ student, logType, url, title });
    if (warning) {
      student.warningCount += 1;
      await student.save();
      await ExamSession.updateOne(
        { studentId: sid, status: 'in-progress' },
        { $inc: { warningEvents: 1 } }
      );
      await logActivity({
        student: student._id,
        studentId: sid,
        studentName: student.name,
        type: 'WARNING_RAISED',
        message: warning.message,
        meta: { severity: warning.severity, type: warning.type },
      });
      await timeline({
        student: student._id,
        studentId: sid,
        studentName: student.name,
        event: warning.message,
        category: 'WARNING',
        severity: warning.severity,
      });
      emit.warning(warning);
      emit.studentUpdated(student.toObject());
    }

    // --- AI detection ---
    await detectAndFlagAi(student, { url, title, description: text });
    await emit.debouncedPushStats();
  }

  // --- approve / reject (shared with REST) ------------------------------
  async function approveStudent(mongoId, adminName = 'Administrator') {
    const student = await Student.findById(mongoId);
    if (!student) return null;

    const now = new Date();
    student.status = 'approved';
    student.approvedAt = now;
    student.examStartedAt = now;
    student.monitoringStatus = 'active';
    student.examStatus = 'in-progress';
    student.proctorState = 'MONITORING';
    student.lastActivity = now;
    await student.save();

    const session = await startMonitoringSession(student, { emit });

    const socketId = liveStore.getSocketIdByStudentId(student.studentId);
    if (socketId) {
      const payload = {
        studentId: student.studentId,
        message: 'Your request has been approved. You may begin the exam.',
        sessionId: session._id,
      };
      io.to(socketId).emit('admin-approved', payload);
      io.to(socketId).emit('student-approved', payload);
    }

    await logActivity({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      type: 'STUDENT_APPROVED',
      message: `${student.name} approved by ${adminName}`,
    });
    await timeline({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      session: session._id,
      event: TIMELINE_EVENTS.APPROVAL,
      category: 'SYSTEM',
    });

    emit.studentUpdated(student.toObject());
    await emit.debouncedPushStats();
    return student.toObject();
  }

  async function rejectStudent(mongoId, reason = 'Rejected by administrator', adminName = 'Administrator') {
    const student = await Student.findById(mongoId);
    if (!student) return null;

    student.status = 'rejected';
    student.rejectedAt = new Date();
    student.rejectionReason = reason;
    student.monitoringStatus = 'inactive';
    await student.save();

    const socketId = liveStore.getSocketIdByStudentId(student.studentId);
    if (socketId) {
      const payload = { studentId: student.studentId, reason };
      io.to(socketId).emit('admin-rejected', payload);
      io.to(socketId).emit('student-rejected', payload);
    }

    await logActivity({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      type: 'STUDENT_REJECTED',
      message: `${student.name} rejected by ${adminName} (${reason})`,
    });
    await timeline({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      event: `Rejected: ${reason}`,
      category: 'SYSTEM',
    });

    emit.studentUpdated(student.toObject());
    await emit.debouncedPushStats();
    return student.toObject();
  }

  // ----------------------------------------------------------------------
  io.on('connection', async (socket) => {
    const { role, token } = socket.handshake.auth || {};

    // ============================ ADMIN ===============================
    if (role === 'admin') {
      try {
        const decoded = verifyToken(token);
        const admin = await Admin.findById(decoded.id);
        if (!admin) throw new Error('admin not found');

        socket.join(ADMIN_ROOM);
        liveStore.addAdmin(socket.id, socket);
        console.log(`[socket] admin connected: ${admin.email} (${socket.id})`);

        await emit.pushStats(true);

        const pendingStudents = await Student.find({ status: 'pending' })
          .sort({ connectionTime: -1 })
          .lean();
        pendingStudents.forEach((s) => socket.emit('student-request', s));
        if (pendingStudents.length) {
          console.log(
            `[socket] replayed ${pendingStudents.length} pending request(s) to admin ${admin.email}`
          );
        }

        socket.on('admin:approve', async ({ id }) => {
          await approveStudent(id, admin.name);
        });
        socket.on('admin:reject', async ({ id, reason }) => {
          await rejectStudent(id, reason, admin.name);
        });
        socket.on('admin:request-stats', async () => {
          await emit.pushStats(true);
        });

        socket.on('disconnect', () => {
          liveStore.removeAdmin(socket.id, socket);
          console.log(`[socket] admin disconnected: ${socket.id}`);
        });
      } catch (err) {
        console.warn('[socket] admin auth failed:', err.message);
        socket.emit('auth-error', { message: 'Invalid or expired admin token' });
        socket.disconnect(true);
      }
      return;
    }

    // ============================ STUDENT =============================
    console.log(`[socket] student socket connected: ${socket.id}`);

    const rawIp =
      socket.handshake.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      socket.handshake.address ||
      'N/A';

    const handleStudentRequest = async (payload = {}) => {
      try {
        const { email, studentId, deviceName, os } = payload;
        const name = payload.name || payload.studentName || studentId;
        const ipAddress = payload.ip || payload.ipAddress || rawIp;
        const serverIp = payload.serverIp || payload.serverIP || '';

        if (!email || !studentId) {
          socket.emit('request-error', { message: 'email and studentId are required' });
          return;
        }

        const now = new Date();
        let student = await Student.findOne({ studentId });
        if (!student) student = new Student({ name, email, studentId });
        student.name = name;
        student.email = email;
        student.deviceName = deviceName || 'Unknown Device';
        student.os = os || 'Unknown OS';
        student.serverIp = serverIp;
        student.ipAddress = ipAddress;
        student.socketId = socket.id;
        student.status = 'pending';
        student.online = true;
        student.connectionTime = now;
        student.loginTime = now;
        student.lastActivity = now;
        student.lastSeen = now;
        student.proctorState = 'ONLINE';
        await student.save();

        liveStore.registerStudent(socket.id, {
          studentMongoId: student._id.toString(),
          studentId: student.studentId,
          name: student.name,
        }, socket);

        socket.emit('request-received', {
          message: 'Your request has been sent to the administrator. Please wait for approval.',
          studentId: student.studentId,
        });

        await logActivity({
          student: student._id,
          studentId: student.studentId,
          studentName: student.name,
          type: 'STUDENT_CONNECTED',
          message: `${student.name} (${student.studentId}) connected from ${ipAddress} · ${student.os}`,
          meta: { ip: ipAddress, deviceName: student.deviceName, os: student.os },
        });
        await timeline({
          student: student._id,
          studentId: student.studentId,
          studentName: student.name,
          event: TIMELINE_EVENTS.LOGIN,
          category: 'SYSTEM',
        });

        emit.studentRequest(student.toObject());
        console.log(
          `[SERVER] Student Request Broadcasted -> '${ADMIN_ROOM}' room | event=student-request | studentId=${student.studentId} | name=${student.name} | admins online=${liveStore.counts().admins}`
        );
        await emit.debouncedPushStats();
      } catch (err) {
        console.error('[socket] student-request error:', err.message);
        socket.emit('request-error', { message: 'Could not process request' });
      }
    };

    /** Phase 11: resume session after network drop without re-pending approval */
    const handleStudentReconnect = async (payload = {}) => {
      try {
        const { studentId } = payload;
        if (!studentId) {
          socket.emit('reconnect-error', { message: 'studentId is required' });
          return;
        }

        const student = await Student.findOne({ studentId });
        if (!student) {
          socket.emit('reconnect-error', { message: 'Student not found' });
          return;
        }

        if (student.status === 'rejected') {
          socket.emit('reconnect-error', { message: 'Student was rejected' });
          return;
        }

        const now = new Date();
        student.socketId = socket.id;
        student.online = true;
        student.lastSeen = now;
        student.lastActivity = now;
        student.connectionTime = now;

        if (student.status === 'approved') {
          student.proctorState =
            student.monitoringStatus === 'active' ? 'MONITORING' : 'ONLINE';
        } else {
          student.proctorState = 'ONLINE';
        }

        await student.save();

        liveStore.registerStudent(socket.id, {
          studentMongoId: student._id.toString(),
          studentId: student.studentId,
          name: student.name,
        }, socket);

        socket.emit('reconnect-ack', {
          studentId: student.studentId,
          status: student.status,
          proctorState: student.proctorState,
          monitoringStatus: student.monitoringStatus,
          message: 'Session restored',
        });

        emit.studentUpdated(student.toObject());
        await emit.debouncedPushStats();
      } catch (err) {
        console.error('[socket] student-reconnect error:', err.message);
        socket.emit('reconnect-error', { message: 'Reconnection failed' });
      }
    };

    socket.on('student-request', handleStudentRequest);
    socket.on('student-connect', handleStudentRequest);
    socket.on('student-reconnect', handleStudentReconnect);

    // Live screen frame relay (low-latency, not persisted)
    socket.on('screen-frame', (payload = {}) => {
      const info = liveStore.getStudentBySocket(socket.id);
      const studentId = payload.studentId || info?.studentId;
      if (!studentId) return;
      emit.screenFrame({
        studentId,
        studentName: info?.name,
        image: payload.image,
        timestamp: Date.now(),
      });
    });

    // Live webcam frame relay for admin face monitoring (not persisted)
    socket.on('webcam-frame', (payload = {}) => {
      const info = liveStore.getStudentBySocket(socket.id);
      const studentId = payload.studentId || info?.studentId;
      if (!studentId || !payload.image) return;
      emit.webcamFrame({
        studentId,
        studentName: info?.name,
        image: payload.image,
        timestamp: payload.timestamp || Date.now(),
      });
    });

    // Persisted evidence screenshot
    const handleScreenshot = async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const sid = payload.studentId || info?.studentId;
        if (!sid) return;
        const student = await Student.findOne({ studentId: sid });
        if (!student) return;

        const eventType = (payload.eventType || 'INTERVAL').toString().toUpperCase();
        let publicUrl = payload.screenshotPath || '';
        let fileName = '';
        let sizeBytes = 0;

        if (payload.image) {
          const saved = saveBase64Image(payload.image, { studentId: sid, eventType });
          publicUrl = saved.publicUrl;
          fileName = saved.fileName;
          sizeBytes = saved.sizeBytes;
        }

        const activeSession = await ExamSession.findOne({ studentId: sid, status: 'in-progress' });

        const shot = await Screenshot.create({
          student: student._id,
          studentId: sid,
          studentName: student.name,
          session: activeSession?._id,
          screenshotPath: publicUrl,
          fileName,
          eventType,
          sizeBytes,
          timestamp: new Date(),
        });

        student.lastScreenshot = publicUrl;
        student.lastScreenshotAt = new Date();
        student.screenshotCount += 1;
        student.lastSeen = new Date();
        await student.save();
        await ExamSession.updateOne(
          { studentId: sid, status: 'in-progress' },
          { $inc: { screenshotCount: 1, screenshots: 1 } }
        );

        await logActivity({
          student: student._id,
          studentId: sid,
          studentName: student.name,
          type: 'SCREENSHOT_CAPTURED',
          message: `Screenshot captured (${humanize(eventType)}) for ${student.name}`,
          meta: { eventType, url: publicUrl },
        });

        if (eventType !== 'INTERVAL') {
          await timeline({
            student: student._id,
            studentId: sid,
            studentName: student.name,
            event: `Screenshot captured on ${humanize(eventType)}`,
            category: 'SCREENSHOT',
          });
        }

        emit.screenshotCaptured(shot.toObject());
        emit.studentUpdated(student.toObject());
        await emit.debouncedPushStats();
      } catch (err) {
        console.error('[socket] screenshot error:', err.message);
      }
    };

    socket.on('student-screenshot', handleScreenshot);
    socket.on('screenshot', handleScreenshot);

    // Monitoring events
    const handleMonitoringEvent = async (payload = {}) => {
      try {
        await recordStudentEvent(socket, payload);
      } catch (err) {
        console.error('[socket] monitoring-event error:', err.message);
      }
    };

    socket.on('browser-activity', handleMonitoringEvent);
    socket.on('student-log', handleMonitoringEvent);

    // Explicit warning from the student monitor
    const handleWarning = async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;

        const warning = await Warning.create({
          student: student._id,
          studentId,
          studentName: student.name,
          type: payload.type || 'SUSPICIOUS_ACTIVITY',
          severity: payload.severity || 'MEDIUM',
          website: payload.website,
          message: payload.message || '',
        });

        student.warningCount += 1;
        student.lastActivity = new Date();
        student.lastActivityType = warning.type;
        await student.save();
        await ExamSession.updateOne(
          { studentId, status: 'in-progress' },
          { $inc: { warningEvents: 1 } }
        );

        await logActivity({
          student: student._id,
          studentId,
          studentName: student.name,
          type: 'WARNING_RAISED',
          message: warning.message || `Warning: ${warning.type}`,
          meta: { severity: warning.severity, type: warning.type },
        });
        await timeline({
          student: student._id,
          studentId,
          studentName: student.name,
          event: warning.message || humanize(warning.type),
          category: 'WARNING',
          severity: warning.severity,
        });

        emit.warning(warning.toObject());
        emit.studentUpdated(student.toObject());
        await emit.debouncedPushStats();
      } catch (err) {
        console.error('[socket] warning-event error:', err.message);
      }
    };

    socket.on('warning-event', handleWarning);
    socket.on('student-warning', handleWarning);

    // Phase 5: AI monitoring & cheating detection events
    const MONITORING_EVENTS = [
      'warning-detected',
      'violation-detected',
      'tab-switch',
      'fullscreen-exit',
    ];

    const FACE_EVENTS = ['face-detected', 'face-missing', 'multiple-faces'];

    const handlePhase5Monitoring = async (eventName, payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;

        await handleMonitoringSignal({ student, eventName, payload, emit });
      } catch (err) {
        console.error(`[socket] ${eventName} error:`, err.message);
      }
    };

    MONITORING_EVENTS.forEach((eventName) => {
      socket.on(eventName, (payload) => handlePhase5Monitoring(eventName, payload));
    });

    const handleFaceMonitoring = async (eventName, payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;
        await handleFaceEvent({ student, eventName, payload, emit });
      } catch (err) {
        console.error(`[socket] ${eventName} error:`, err.message);
      }
    };

    FACE_EVENTS.forEach((eventName) => {
      socket.on(eventName, (payload) => handleFaceMonitoring(eventName, payload));
    });

    socket.on('identity-reference', async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId || !payload.image) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;
        const record = await captureReference({ student, image: payload.image });
        emit.verificationStatus({
          studentId: student.studentId,
          studentName: student.name,
          status: 'PENDING',
          verificationStatus: 'PENDING',
          confidenceScore: 0,
        });
        emit.identityUpdate(record);
        emit.studentUpdated((await Student.findOne({ studentId }))?.toObject());
      } catch (err) {
        console.error('[socket] identity-reference error:', err.message);
      }
    });

    socket.on('identity-verify', async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId || !payload.image) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;
        const { record } = await handleIdentityVerified({ student, payload, emit });
        socket.emit('identity-verified-ack', record);
      } catch (err) {
        console.error('[socket] identity-verify error:', err.message);
      }
    });

    socket.on('identity-verified', async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId || !payload.image) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;
        await handleIdentityVerified({ student, payload, emit });
      } catch (err) {
        console.error('[socket] identity-verified error:', err.message);
      }
    });

    // Phase 9: AI vision detections
    const AI_VISION_EVENTS = [
      'ai-detection',
      'head-pose',
      'gaze-event',
      'phone-detected',
      'person-detected',
    ];

    const HEAD_POSE_MAP = {
      'looking-left': 'LOOKING_LEFT',
      'looking-right': 'LOOKING_RIGHT',
      'looking-down': 'LOOKING_DOWN',
      'looking-away': 'LOOKING_AWAY',
    };

    const handleAiVision = async (eventName, payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;

        let enriched = { ...payload, studentId };

        if (eventName === 'head-pose') {
          const pose = (payload.pose || payload.direction || '').toLowerCase();
          enriched.detectionType = HEAD_POSE_MAP[pose] || payload.detectionType || 'LOOKING_AWAY';
        } else if (eventName === 'gaze-event') {
          enriched.detectionType = payload.focused ? 'SCREEN_FOCUS' : 'AWAY_FROM_SCREEN';
        } else if (eventName === 'phone-detected') {
          enriched.detectionType = 'MOBILE_PHONE_DETECTED';
        } else if (eventName === 'person-detected') {
          enriched.detectionType = payload.unauthorized
            ? 'UNAUTHORIZED_PRESENCE'
            : 'ADDITIONAL_PERSON';
        }

        await handleAiDetection({ student, payload: enriched, emit });
      } catch (err) {
        console.error(`[socket] ${eventName} error:`, err.message);
      }
    };

    AI_VISION_EVENTS.forEach((eventName) => {
      socket.on(eventName, (payload) => handleAiVision(eventName, payload));
    });

    // Recording lifecycle
    socket.on('recording-status', async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;

        const { status, path, filePath, fileName, recordingName, duration } = payload;
        const resolvedPath = filePath || path || '';

        if (status === 'recording' || status === 'started') {
          const recording = await Recording.create({
            student: student._id,
            studentId,
            studentName: student.name,
            status: 'recording',
            recordingName: recordingName || fileName || '',
            path: resolvedPath,
            filePath: resolvedPath,
            fileName: fileName || recordingName || '',
            startedAt: new Date(),
          });
          student.recordingStatus = 'recording';
          await student.save();
          await logActivity({
            student: student._id,
            studentId,
            studentName: student.name,
            type: 'RECORDING_STARTED',
            message: `Recording started for ${student.name}`,
          });
          await timeline({
            student: student._id,
            studentId,
            studentName: student.name,
            event: 'Recording started',
            category: 'RECORDING',
          });
          emit.recordingStatus(recording.toObject());
        } else if (status === 'stopped' || status === 'completed') {
          const recording = await Recording.findOneAndUpdate(
            { studentId, status: 'recording' },
            {
              status: 'completed',
              path: resolvedPath || undefined,
              filePath: resolvedPath || undefined,
              fileName: fileName || undefined,
              recordingName: recordingName || undefined,
              durationSeconds: duration || 0,
              endedAt: new Date(),
            },
            { new: true, sort: { createdAt: -1 } }
          );
          student.recordingStatus = 'stopped';
          await student.save();
          await logActivity({
            student: student._id,
            studentId,
            studentName: student.name,
            type: 'RECORDING_STOPPED',
            message: `Recording stopped for ${student.name}`,
            meta: { duration },
          });
          await timeline({
            student: student._id,
            studentId,
            studentName: student.name,
            event: 'Recording stopped',
            category: 'RECORDING',
          });
          if (recording) {
            emit.recordingStatus(recording.toObject());
            await ExamSession.updateOne(
              { studentId, status: 'in-progress' },
              { recording: recording._id, recordingPath: resolvedPath || recording.filePath || '' }
            );
          }
        }
        emit.studentUpdated(student.toObject());
        await emit.debouncedPushStats();
      } catch (err) {
        console.error('[socket] recording-status error:', err.message);
      }
    });

    // Exam ended / session-end
    const handleExamEnded = async (payload = {}) => {
      try {
        const info = liveStore.getStudentBySocket(socket.id);
        const studentId = payload.studentId || info?.studentId;
        if (!studentId) return;
        const student = await Student.findOne({ studentId });
        if (!student) return;

        student.examStatus = 'completed';
        student.monitoringStatus = 'inactive';
        if (student.recordingStatus === 'recording') student.recordingStatus = 'stopped';
        student.lastActivity = new Date();
        await student.save();

        // Finalize any still-open recording
        await Recording.updateOne(
          { studentId, status: 'recording' },
          { status: 'completed', endedAt: new Date() }
        );

        const session = await endMonitoringSession(studentId, { emit });

        await logActivity({
          student: student._id,
          studentId,
          studentName: student.name,
          type: 'EXAM_ENDED',
          message: `${student.name} ended the exam`,
        });
        await timeline({
          student: student._id,
          studentId,
          studentName: student.name,
          session: session?._id,
          event: TIMELINE_EVENTS.SESSION_END,
          category: 'SYSTEM',
        });

        emit.examEnded({ studentId, studentName: student.name });
        emit.studentUpdated(student.toObject());
        await emit.debouncedPushStats();
      } catch (err) {
        console.error('[socket] exam-ended error:', err.message);
      }
    };

    socket.on('exam-ended', handleExamEnded);
    socket.on('session-end', handleExamEnded);

    const handleDisconnect = async () => {
      const info = liveStore.removeStudentBySocket(socket.id, socket);
      if (!info) return;
      try {
        const student = await Student.findById(info.studentMongoId);
        if (student) {
          student.online = false;
          student.lastSeen = new Date();
          student.proctorState = 'DISCONNECTED';
          if (student.status === 'approved' && student.examStatus !== 'completed') {
            student.monitoringStatus = 'paused';
          }
          await student.save();
          emit.studentStatusUpdate({
            studentId: student.studentId,
            studentName: student.name,
            proctorState: student.proctorState,
            warningCount: student.warningCount,
            violationCount: student.violationCount,
          });
          await logActivity({
            student: student._id,
            studentId: student.studentId,
            studentName: student.name,
            type: 'STUDENT_DISCONNECTED',
            message: `${student.name} disconnected`,
          });
          emit.studentUpdated(student.toObject());
          await emit.debouncedPushStats();
        }
      } catch (err) {
        console.error('[socket] disconnect handler error:', err.message);
      }
    };

    socket.on('student-disconnect', handleDisconnect);
    socket.on('disconnect', handleDisconnect);
  });

  return { approveStudent, rejectStudent, emit };
}

export default initSockets;
