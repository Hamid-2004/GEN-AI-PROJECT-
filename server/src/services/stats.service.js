import { Student, Warning, AiViolation, Recording, Screenshot, Violation } from '../models/index.js';



/**

 * Computes dashboard summary numbers using optimized aggregation pipelines

 * instead of 14 separate countDocuments calls.

 */

export async function getDashboardStats() {

  const startOfDay = new Date();

  startOfDay.setHours(0, 0, 0, 0);



  const [

    studentCounts,

    warningCounts,

    violationCounts,

    mediaCounts,

  ] = await Promise.all([

    Student.aggregate([

      {

        $facet: {

          total: [{ $count: 'n' }],

          pending: [{ $match: { status: 'pending' } }, { $count: 'n' }],

          approved: [{ $match: { status: 'approved' } }, { $count: 'n' }],

          activeMonitoring: [{ $match: { monitoringStatus: 'active' } }, { $count: 'n' }],

          monitoring: [{ $match: { proctorState: 'MONITORING' } }, { $count: 'n' }],

        },

      },

    ]),

    Warning.aggregate([

      {

        $facet: {

          total: [{ $count: 'n' }],

          today: [{ $match: { createdAt: { $gte: startOfDay } } }, { $count: 'n' }],

        },

      },

    ]),

    Violation.aggregate([

      {

        $facet: {

          total: [{ $count: 'n' }],

          critical: [{ $match: { severity: { $in: ['HIGH', 'CRITICAL'] } } }, { $count: 'n' }],

          today: [{ $match: { timestamp: { $gte: startOfDay } } }, { $count: 'n' }],

          todayCritical: [

            {

              $match: {

                severity: { $in: ['HIGH', 'CRITICAL'] },

                timestamp: { $gte: startOfDay },

              },

            },

            { $count: 'n' },

          ],

        },

      },

    ]),

    Promise.all([

      AiViolation.countDocuments({}),

      Recording.countDocuments({ status: 'completed' }),

      Screenshot.countDocuments({}),

    ]),

  ]);



  const pick = (facet, key) => facet?.[0]?.[key]?.[0]?.n ?? 0;

  const sc = studentCounts[0] || {};

  const wc = warningCounts[0] || {};

  const vc = violationCounts[0] || {};

  const [aiViolations, recordingsAvailable, screenshots] = mediaCounts;



  const activeMonitoring = pick(sc, 'activeMonitoring');

  const monitoringActive = pick(sc, 'monitoring');



  return {

    totalConnected: pick(sc, 'total'),

    pendingRequests: pick(sc, 'pending'),

    activeMonitoring,

    warningEvents: pick(wc, 'total'),

    aiViolations,

    recordingsAvailable,

    approvedStudents: pick(sc, 'approved'),

    screenshots,

    totalViolations: pick(vc, 'total'),

    criticalAlerts: pick(vc, 'critical'),

    monitoringStats: {

      totalWarnings: pick(wc, 'today'),

      totalViolations: pick(vc, 'today'),

      activeMonitoring: monitoringActive || activeMonitoring,

      criticalAlerts: pick(vc, 'todayCritical'),

    },

  };

}



export default getDashboardStats;

