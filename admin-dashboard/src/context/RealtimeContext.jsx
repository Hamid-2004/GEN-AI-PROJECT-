import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { connectSocket, getSocket } from '../services/socket.js';
import { dataApi } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';

const RealtimeContext = createContext(null);

const CAP = 500;
const prepend = (list, item) => [item, ...list].slice(0, CAP);

function upsertStudent(list, student) {
  const idx = list.findIndex((s) => s._id === student._id || s.studentId === student.studentId);
  if (idx === -1) return [student, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...student };
  return next;
}

export function RealtimeProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const [connected, setConnected] = useState(false);
  const [stats, setStats] = useState({
    totalConnected: 0,
    pendingRequests: 0,
    activeMonitoring: 0,
    warningEvents: 0,
    aiViolations: 0,
    recordingsAvailable: 0,
    screenshots: 0,
    liveStudents: 0,
    totalViolations: 0,
    criticalAlerts: 0,
  });
  const [monitoringStats, setMonitoringStats] = useState({
    totalWarnings: 0,
    totalViolations: 0,
    activeMonitoring: 0,
    criticalAlerts: 0,
  });
  const [students, setStudents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [violations, setViolations] = useState([]);
  const [aiViolations, setAiViolations] = useState([]);
  const [frames, setFrames] = useState({});
  const [webcamFrames, setWebcamFrames] = useState({});
  const [screenshots, setScreenshots] = useState({});
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState([]);
  const [faceAlerts, setFaceAlerts] = useState([]);
  const [faceEvents, setFaceEvents] = useState([]);
  const [faceBoard, setFaceBoard] = useState([]);
  const [aiDetections, setAiDetections] = useState([]);
  const [aiBoard, setAiBoard] = useState([]);
  const [aiRiskDistribution, setAiRiskDistribution] = useState({});

  const loadedRef = useRef(false);

  const refreshAiBoard = useCallback(async () => {
    try {
      const data = await dataApi.aiMonitoring();
      setAiBoard(data.board || []);
      setAiDetections(data.events || []);
      setAiRiskDistribution(data.riskDistribution || {});
    } catch (err) {
      console.error('Failed to load AI board', err);
    }
  }, []);

  const refreshFaceBoard = useCallback(async () => {
    try {
      const data = await dataApi.faceMonitoring();
      setFaceBoard(data.students || []);
      setFaceEvents(data.events || []);
    } catch (err) {
      console.error('Failed to load face board', err);
    }
  }, []);

  const loadSessions = useCallback(async () => {
    try {
      const [sess, reps] = await Promise.all([dataApi.sessions(), dataApi.reports()]);
      setSessions(sess);
      setReports(reps);
    } catch (err) {
      console.error('Failed to load sessions', err);
    }
  }, []);

  const loadSnapshot = useCallback(async () => {
    try {
      const [s, st, lg, wn, vio, ai, shots, monStats] = await Promise.all([
        dataApi.stats(),
        dataApi.students(),
        dataApi.logs({ limit: 200 }),
        dataApi.warnings({ limit: 200 }),
        dataApi.violations({ limit: 200 }),
        dataApi.aiViolations({ limit: 200 }),
        dataApi.latestScreenshots(),
        dataApi.monitoringStats(),
      ]);
      setStats((prev) => ({ ...prev, ...s }));
      setMonitoringStats(s.monitoringStats || monStats);
      setStudents(st);
      setLogs(lg);
      setWarnings(wn);
      setViolations(vio);
      setAiViolations(ai);
      const map = {};
      shots.forEach((sh) => {
        map[sh.studentId] = sh;
      });
      setScreenshots(map);
      await loadSessions();
      await refreshFaceBoard();
      await refreshAiBoard();
    } catch (err) {
      console.error('Failed to load snapshot', err);
    }
  }, [loadSessions, refreshFaceBoard, refreshAiBoard]);

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;
    const socket = connectSocket(token);

    if (!loadedRef.current) {
      loadedRef.current = true;
      loadSnapshot();
    }

    const onConnect = () => {
      setConnected(true);
      if (loadedRef.current) loadSnapshot();
    };
    const onDisconnect = () => setConnected(false);
    setConnected(socket.connected);

    const onStats = (payload) => {
      setStats((prev) => ({ ...prev, ...payload }));
      if (payload.monitoringStats) setMonitoringStats(payload.monitoringStats);
    };
    const onStudentRequest = (student) => {
      setStudents((prev) => upsertStudent(prev, student));
    };
    const onStudentUpdated = (student) => setStudents((prev) => upsertStudent(prev, student));
    const onActivityLog = (log) => setLogs((prev) => prepend(prev, log));
    const onWarning = (w) => setWarnings((prev) => prepend(prev, w));
    const onNewViolation = (v) => setViolations((prev) => prepend(prev, v));
    const onStudentStatusUpdate = (status) => {
      setStudents((prev) =>
        prev.map((s) =>
          s.studentId === status.studentId
            ? {
                ...s,
                proctorState: status.proctorState,
                warningCount: status.warningCount ?? s.warningCount,
                facePresent: status.facePresent ?? s.facePresent,
                faceCount: status.faceCount ?? s.lastFaceCount,
                faceStatus: status.faceStatus ?? s.faceStatus,
                verificationStatus: status.verificationStatus ?? s.verificationStatus,
                lastVerificationScore: status.confidenceScore ?? s.lastVerificationScore,
                aiRiskScore: status.aiRiskScore ?? s.aiRiskScore,
                aiRiskLevel: status.aiRiskLevel ?? s.aiRiskLevel,
                lastAiDetectionType: status.lastDetection ?? s.lastAiDetectionType,
              }
            : s
        )
      );
    };
    const onAiViolation = (v) => setAiViolations((prev) => prepend(prev, v));
    const onScreenFrame = (frame) => setFrames((prev) => ({ ...prev, [frame.studentId]: frame }));
    const onWebcamFrame = (frame) => setWebcamFrames((prev) => ({ ...prev, [frame.studentId]: frame }));
    const onScreenshot = (shot) =>
      setScreenshots((prev) => ({ ...prev, [shot.studentId]: shot }));
    const onSessionStarted = (session) => setSessions((prev) => prepend(prev, session));
    const onSessionEnded = (session) =>
      setSessions((prev) => {
        const idx = prev.findIndex((s) => s._id === session._id);
        if (idx === -1) return prepend(prev, session);
        const next = [...prev];
        next[idx] = { ...next[idx], ...session };
        return next;
      });
    const onReportGenerated = (report) => setReports((prev) => prepend(prev, report));
    const onViolationAdded = (payload) => {
      if (payload?.violation) setViolations((prev) => prepend(prev, payload.violation));
    };

    const onFaceEvent = (payload) => {
      setFaceAlerts((prev) => prepend(prev, { ...payload, at: Date.now() }));
      if (payload._id || payload.eventType) {
        setFaceEvents((prev) => prepend(prev, payload));
      }
      setFaceBoard((prev) => {
        const idx = prev.findIndex((b) => b.studentId === payload.studentId);
        const row = {
          studentId: payload.studentId,
          studentName: payload.studentName,
          faceStatus: payload.faceStatus || (payload.facePresent ? 'PRESENT' : 'MISSING'),
          faceCount: payload.faceCount ?? 0,
          verificationStatus: payload.verificationStatus,
          confidenceScore: payload.confidenceScore ?? 0,
          lastFaceCheckAt: payload.timestamp || new Date(),
        };
        if (idx === -1) return [row, ...prev];
        const next = [...prev];
        next[idx] = { ...next[idx], ...row };
        return next;
      });
    };
    const onVerificationStatus = (payload) => {
      setStudents((prev) =>
        prev.map((s) =>
          s.studentId === payload.studentId
            ? {
                ...s,
                verificationStatus: payload.status || payload.verificationStatus,
                lastVerificationScore: payload.confidenceScore ?? payload.similarityScore,
                lastVerifiedAt: payload.verifiedAt,
              }
            : s
        )
      );
      setFaceBoard((prev) =>
        prev.map((b) =>
          b.studentId === payload.studentId
            ? {
                ...b,
                verificationStatus: payload.status || payload.verificationStatus,
                confidenceScore: payload.confidenceScore ?? payload.similarityScore,
              }
            : b
        )
      );
    };
    const onIdentityUpdate = (record) => {
      setStudents((prev) =>
        prev.map((s) =>
          s.studentId === record.studentId
            ? { ...s, verificationStatus: record.status, lastVerificationScore: record.similarityScore }
            : s
        )
      );
    };

    const onAiAlert = (payload) => {
      setAiDetections((prev) => prepend(prev, payload));
      setAiBoard((prev) => {
        const idx = prev.findIndex((b) => b.studentId === payload.studentId);
        const row = {
          studentId: payload.studentId,
          studentName: payload.studentName,
          aiRiskScore: payload.cumulativeRisk?.score ?? payload.riskScore ?? 0,
          aiRiskLevel: payload.cumulativeRisk?.level ?? payload.riskLevel ?? 'LOW',
          lastDetection: payload.detectionType,
          lastAiDetectionAt: payload.timestamp || new Date(),
          confidence: payload.confidence ?? 0,
        };
        if (idx === -1) return [row, ...prev];
        const next = [...prev];
        next[idx] = { ...next[idx], ...row };
        return next;
      });
    };

    const onAiRiskUpdate = (payload) => {
      setStudents((prev) =>
        prev.map((s) =>
          s.studentId === payload.studentId
            ? {
                ...s,
                aiRiskScore: payload.aiRiskScore,
                aiRiskLevel: payload.aiRiskLevel,
                lastAiDetectionType: payload.lastDetection,
                lastAiConfidence: payload.confidence,
              }
            : s
        )
      );
      setAiBoard((prev) =>
        prev.map((b) =>
          b.studentId === payload.studentId
            ? {
                ...b,
                aiRiskScore: payload.aiRiskScore,
                aiRiskLevel: payload.aiRiskLevel,
                lastDetection: payload.lastDetection,
                confidence: payload.confidence ?? b.confidence,
                lastAiDetectionAt: new Date(),
              }
            : b
        )
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('stats-update', onStats);
    socket.on('student-request', onStudentRequest);
    socket.on('student-updated', onStudentUpdated);
    socket.on('activity-log', onActivityLog);
    socket.on('warning-event', onWarning);
    socket.on('new-warning', onWarning);
    socket.on('new-violation', onNewViolation);
    socket.on('student-status-update', onStudentStatusUpdate);
    socket.on('ai-violation', onAiViolation);
    socket.on('screen-frame', onScreenFrame);
    socket.on('webcam-frame', onWebcamFrame);
    socket.on('screenshot-captured', onScreenshot);
    socket.on('session-started', onSessionStarted);
    socket.on('session-ended', onSessionEnded);
    socket.on('report-generated', onReportGenerated);
    socket.on('report-ready', onReportGenerated);
    socket.on('violation-added', onViolationAdded);
    socket.on('face-detected', onFaceEvent);
    socket.on('face-missing', onFaceEvent);
    socket.on('multiple-faces', onFaceEvent);
    socket.on('identity-update', onIdentityUpdate);
    socket.on('new-face-alert', onFaceEvent);
    socket.on('verification-status', onVerificationStatus);
    socket.on('ai-alert', onAiAlert);
    socket.on('ai-risk-update', onAiRiskUpdate);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('stats-update', onStats);
      socket.off('student-request', onStudentRequest);
      socket.off('student-updated', onStudentUpdated);
      socket.off('activity-log', onActivityLog);
      socket.off('warning-event', onWarning);
      socket.off('new-warning', onWarning);
      socket.off('new-violation', onNewViolation);
      socket.off('student-status-update', onStudentStatusUpdate);
      socket.off('ai-violation', onAiViolation);
      socket.off('screen-frame', onScreenFrame);
      socket.off('webcam-frame', onWebcamFrame);
      socket.off('screenshot-captured', onScreenshot);
      socket.off('session-started', onSessionStarted);
      socket.off('session-ended', onSessionEnded);
      socket.off('report-generated', onReportGenerated);
      socket.off('report-ready', onReportGenerated);
      socket.off('violation-added', onViolationAdded);
      socket.off('face-detected', onFaceEvent);
      socket.off('face-missing', onFaceEvent);
      socket.off('multiple-faces', onFaceEvent);
      socket.off('identity-update', onIdentityUpdate);
      socket.off('new-face-alert', onFaceEvent);
      socket.off('verification-status', onVerificationStatus);
      socket.off('ai-alert', onAiAlert);
      socket.off('ai-risk-update', onAiRiskUpdate);
    };
  }, [isAuthenticated, token, loadSnapshot, refreshFaceBoard, refreshAiBoard]);

  const approve = useCallback(async (student) => {
    const socket = getSocket();
    if (socket) socket.emit('admin:approve', { id: student._id });
    setStudents((prev) =>
      upsertStudent(prev, {
        ...student,
        status: 'approved',
        monitoringStatus: 'active',
        proctorState: 'MONITORING',
      })
    );
  }, []);

  const reject = useCallback(async (student, reason = 'Rejected by administrator') => {
    const socket = getSocket();
    if (socket) socket.emit('admin:reject', { id: student._id, reason });
    setStudents((prev) => upsertStudent(prev, { ...student, status: 'rejected' }));
  }, []);

  const value = {
    connected,
    stats,
    monitoringStats,
    students,
    requests: students.filter((s) => s.status === 'pending'),
    activeStudents: students.filter((s) => s.status === 'approved'),
    logs,
    warnings,
    violations,
    aiViolations,
    frames,
    webcamFrames,
    screenshots,
    sessions,
    reports,
    faceAlerts,
    faceEvents,
    faceBoard,
    aiDetections,
    aiBoard,
    aiRiskDistribution,
    approve,
    reject,
    refresh: loadSnapshot,
    refreshSessions: loadSessions,
    refreshFaceBoard,
    refreshAiBoard,
  };

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used within RealtimeProvider');
  return ctx;
}
