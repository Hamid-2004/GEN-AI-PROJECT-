/** Per-detection severity weights for cumulative AI risk scoring */
export const AI_RISK_WEIGHTS = {
  LOOKING_LEFT: 5,
  LOOKING_RIGHT: 5,
  LOOKING_DOWN: 6,
  LOOKING_AWAY: 12,
  SCREEN_FOCUS: 0,
  AWAY_FROM_SCREEN: 10,
  MOBILE_PHONE_DETECTED: 28,
  ADDITIONAL_PERSON: 22,
  UNAUTHORIZED_PRESENCE: 35,
};

/** Immediate risk level for a single detection based on type + confidence */
export function detectionRiskLevel(detectionType, confidence = 0) {
  const weight = AI_RISK_WEIGHTS[detectionType] ?? 8;
  const conf = Math.max(0, Math.min(100, Number(confidence) || 0)) / 100;
  const points = Math.round(weight * (0.5 + conf * 0.5));

  if (detectionType === 'SCREEN_FOCUS' || points === 0) {
    return { points: 0, level: 'SAFE' };
  }
  if (points <= 8) return { points, level: 'LOW' };
  if (points <= 18) return { points, level: 'MEDIUM' };
  if (points <= 30) return { points, level: 'HIGH' };
  return { points, level: 'CRITICAL' };
}

/**
 * Compute cumulative AI risk from recent detection point totals.
 * @param {number} totalPoints accumulated weighted score
 */
export function computeAiRisk(totalPoints = 0) {
  const score = Math.max(0, Math.round(Number(totalPoints) || 0));
  if (score === 0) return { score: 0, level: 'SAFE' };
  if (score <= 15) return { score, level: 'LOW' };
  if (score <= 35) return { score, level: 'MEDIUM' };
  if (score <= 60) return { score, level: 'HIGH' };
  return { score, level: 'CRITICAL' };
}

/**
 * Map raw client detection type to category + canonical type.
 */
export function normalizeAiDetection(raw = {}) {
  const type = (raw.detectionType || raw.type || raw.event || '')
    .toString()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  const map = {
    LOOKING_LEFT: { category: 'HEAD_POSE', detectionType: 'LOOKING_LEFT' },
    LOOKING_RIGHT: { category: 'HEAD_POSE', detectionType: 'LOOKING_RIGHT' },
    LOOKING_DOWN: { category: 'HEAD_POSE', detectionType: 'LOOKING_DOWN' },
    LOOKING_AWAY: { category: 'HEAD_POSE', detectionType: 'LOOKING_AWAY' },
    HEAD_POSE_LEFT: { category: 'HEAD_POSE', detectionType: 'LOOKING_LEFT' },
    HEAD_POSE_RIGHT: { category: 'HEAD_POSE', detectionType: 'LOOKING_RIGHT' },
    HEAD_POSE_DOWN: { category: 'HEAD_POSE', detectionType: 'LOOKING_DOWN' },
    HEAD_POSE_AWAY: { category: 'HEAD_POSE', detectionType: 'LOOKING_AWAY' },
    SCREEN_FOCUS: { category: 'GAZE', detectionType: 'SCREEN_FOCUS' },
    AWAY_FROM_SCREEN: { category: 'GAZE', detectionType: 'AWAY_FROM_SCREEN' },
    GAZE_AWAY: { category: 'GAZE', detectionType: 'AWAY_FROM_SCREEN' },
    GAZE_FOCUS: { category: 'GAZE', detectionType: 'SCREEN_FOCUS' },
    MOBILE_PHONE_DETECTED: { category: 'PHONE', detectionType: 'MOBILE_PHONE_DETECTED' },
    PHONE_DETECTED: { category: 'PHONE', detectionType: 'MOBILE_PHONE_DETECTED' },
    ADDITIONAL_PERSON: { category: 'PERSON', detectionType: 'ADDITIONAL_PERSON' },
    UNAUTHORIZED_PRESENCE: { category: 'PERSON', detectionType: 'UNAUTHORIZED_PRESENCE' },
    PERSON_DETECTED: { category: 'PERSON', detectionType: 'ADDITIONAL_PERSON' },
  };

  return map[type] || { category: raw.category || 'HEAD_POSE', detectionType: type || 'LOOKING_AWAY' };
}

export default { computeAiRisk, detectionRiskLevel, normalizeAiDetection, AI_RISK_WEIGHTS };
