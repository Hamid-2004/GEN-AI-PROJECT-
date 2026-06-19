import config from '../config/index.js';

import { ADMIN_ROOM, liveStore } from './store.js';

import { getCachedDashboardStats } from '../services/statsCache.service.js';

import { recordSocketEvent } from '../services/performance.service.js';



/**

 * Admin broadcast helpers with debounced stats to reduce DB load under

 * high concurrency (100–1000+ students).

 */

export function makeEmitters(io) {

  const toAdmins = (event, payload) => {

    recordSocketEvent();

    io.to(ADMIN_ROOM).emit(event, payload);

  };



  let statsTimer = null;

  let statsPending = false;



  async function flushStats() {

    statsTimer = null;

    if (!statsPending) return;

    statsPending = false;

    const stats = await getCachedDashboardStats();

    const live = liveStore.counts();

    toAdmins('stats-update', { ...stats, liveStudents: live.students });

  }



  function debouncedPushStats() {

    statsPending = true;

    if (statsTimer) return Promise.resolve();

    const delay = config.statsDebounceMs;

    return new Promise((resolve) => {

      statsTimer = setTimeout(() => {

        flushStats().then(resolve).catch(resolve);

      }, delay);

    });

  }



  return {

    toAdmins,



    async pushStats(force = false) {

      const stats = await getCachedDashboardStats(force);

      const live = liveStore.counts();

      toAdmins('stats-update', { ...stats, liveStudents: live.students });

    },



    debouncedPushStats,



    activityLog(log) {

      toAdmins('activity-log', log);

    },



    warning(warning) {

      toAdmins('warning-event', warning);

    },



    aiViolation(violation) {

      toAdmins('ai-violation', violation);

    },



    newWarning(warning) {

      toAdmins('new-warning', warning);

    },



    newViolation(violation) {

      toAdmins('new-violation', violation);

    },



    studentStatusUpdate(status) {

      toAdmins('student-status-update', status);

    },



    studentRequest(student) {

      toAdmins('student-request', student);

    },



    studentUpdated(student) {

      toAdmins('student-updated', student);

    },



    screenFrame(frame) {

      toAdmins('screen-frame', frame);

    },



    webcamFrame(frame) {

      toAdmins('webcam-frame', frame);

    },



    screenshotCaptured(screenshot) {

      toAdmins('screenshot-captured', screenshot);

    },



    timeline(entry) {

      toAdmins('timeline-event', entry);

    },



    recordingStatus(recording) {

      toAdmins('recording-status', recording);

    },



    reportReady(report) {

      toAdmins('report-ready', report);

    },



    reportGenerated(report) {

      toAdmins('report-generated', report);

    },



    sessionStarted(session) {

      toAdmins('session-started', session);

    },



    sessionEnded(session) {

      toAdmins('session-ended', session);

    },



    violationAdded(payload) {

      toAdmins('violation-added', payload);

    },



    faceDetected(payload) {

      toAdmins('face-detected', payload);

    },



    faceMissing(payload) {

      toAdmins('face-missing', payload);

    },



    multipleFaces(payload) {

      toAdmins('multiple-faces', payload);

    },



    identityUpdate(record) {

      toAdmins('identity-update', record);

    },



    newFaceAlert(payload) {

      toAdmins('new-face-alert', payload);

    },



    verificationStatus(payload) {

      toAdmins('verification-status', payload);

    },



    aiAlert(payload) {

      toAdmins('ai-alert', payload);

    },



    aiRiskUpdate(payload) {

      toAdmins('ai-risk-update', payload);

    },



    examEnded(payload) {

      toAdmins('exam-ended', payload);

    },

  };

}



export default makeEmitters;

