/**
 * Phase 6 Risk Scoring (violation-count based)
 * --------------------------------------------
 *   0 violations  = SAFE
 *   1–3 violations = LOW
 *   4–7 violations = MEDIUM
 *   8+ violations  = HIGH
 */
export function computeViolationRisk(violationCount = 0) {
  const count = Math.max(0, Number(violationCount) || 0);
  if (count === 0) return { score: 0, level: 'SAFE', violationCount: count };
  if (count <= 3) return { score: count, level: 'LOW', violationCount: count };
  if (count <= 7) return { score: count, level: 'MEDIUM', violationCount: count };
  return { score: count, level: 'HIGH', violationCount: count };
}

/**
 * Legacy weighted risk (activity-based). Kept for backward compatibility.
 */
export const RISK_WEIGHTS = {
  focusLoss: 5,
  tabSwitch: 10,
  browserSwitch: 10,
  aiTool: 25,
};

export function computeRisk({
  focusLossEvents = 0,
  tabSwitches = 0,
  browserSwitches = 0,
  aiViolations = 0,
  violationCount,
} = {}) {
  if (violationCount !== undefined) {
    return computeViolationRisk(violationCount);
  }

  const score =
    focusLossEvents * RISK_WEIGHTS.focusLoss +
    tabSwitches * RISK_WEIGHTS.tabSwitch +
    browserSwitches * RISK_WEIGHTS.browserSwitch +
    aiViolations * RISK_WEIGHTS.aiTool;

  let level = 'LOW';
  if (score > 50) level = 'HIGH';
  else if (score > 20) level = 'MEDIUM';
  else if (score === 0) level = 'SAFE';

  return { score, level, breakdown: { focusLossEvents, tabSwitches, browserSwitches, aiViolations } };
}

export default computeViolationRisk;
