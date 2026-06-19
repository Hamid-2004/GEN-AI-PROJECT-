import fs from 'fs';
import PDFDocument from 'pdfkit';
import { reportFilePath } from './storage.service.js';

const INK = '#0b1020';
const BRAND = '#4f46e5';
const MUTED = '#64748b';
const SEV_COLOR = { LOW: '#0ea5e9', MEDIUM: '#d97706', HIGH: '#ea580c', CRITICAL: '#e11d48' };

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmt(d) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function fmtClock(d) {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function fmtDuration(seconds = 0) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}h ${m}m ${sec}s`;
}

/**
 * Renders the examination report to a PDF on disk.
 * @param {object} report  the assembled report data
 * @returns {Promise<{ absolutePath:string, publicUrl:string, fileName:string }>}
 */
export function generateReportPdf(report) {
  return new Promise((resolve, reject) => {
    const fileName = `report_${report.student.studentId}_${Date.now()}.pdf`;
    const { absolutePath, publicUrl } = reportFilePath(fileName);

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(absolutePath);
    doc.pipe(stream);

    // ---- Header ----
    doc.rect(0, 0, doc.page.width, 90).fill(INK);
    doc
      .fillColor('#ffffff')
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('Examination Proctoring Report', 50, 30);
    doc
      .fillColor('#a5b4fc')
      .fontSize(10)
      .font('Helvetica')
      .text('AI-Assisted Secure Online Proctoring System', 50, 58);
    doc.fillColor(MUTED).fontSize(9).text(`Generated: ${fmt(report.generatedAt)}`, 50, 72);

    // Risk badge (top-right)
    const risk = report.risk || { score: 0, level: 'LOW' };
    const riskColor = { SAFE: '#10b981', LOW: '#eab308', MEDIUM: '#f97316', HIGH: '#ef4444' }[risk.level] || '#10b981';
    doc.roundedRect(doc.page.width - 180, 28, 130, 38, 6).fill(riskColor);
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica').text('RISK SCORE', doc.page.width - 170, 34);
    doc
      .fontSize(15)
      .font('Helvetica-Bold')
      .text(`${risk.score}  ·  ${risk.level}`, doc.page.width - 170, 46);

    doc.moveDown(3);
    doc.y = 110;

    // ---- Student Information ----
    section(doc, 'Student Information');
    const s = report.student;
    keyVals(doc, [
      ['Name', s.name],
      ['Email', s.email],
      ['Student ID', s.studentId],
      ['IP Address', s.ipAddress],
      ['Device', s.deviceName],
      ['Operating System', s.os || '—'],
      ['Login Time', fmt(s.loginTime)],
      ['Logout Time', fmt(s.logoutTime)],
    ]);

    // ---- Exam Session ----
    section(doc, 'Examination Summary');
    const a = report.activity;
    keyVals(doc, [
      ['Status', report.session?.status || 'n/a'],
      ['Started', fmt(report.session?.startedAt)],
      ['Ended', fmt(report.session?.endedAt)],
      ['Duration', fmtDuration(report.session?.durationSeconds || 0)],
      ['Websites Visited', String(a.websitesVisited.length)],
      ['Tab Switches', String(a.tabSwitches)],
      ['Browser Switches', String(a.browserSwitches || 0)],
      ['Focus Loss Events', String(a.focusLossEvents)],
      ['Warning Events', String(a.warningEvents)],
      ['Integrity Violations', String(a.violationEvents ?? report.violations?.length ?? 0)],
      ['AI Violations', String(a.aiViolations)],
      ['Screenshots Captured', String(report.screenshots?.length || 0)],
      ['Recordings', String(report.recordings?.length || 0)],
      ['Risk Score', `${risk.score} (${risk.level})`],
    ]);

    // ---- Integrity Violations ----
    section(doc, `Integrity Violations (${(report.violations || []).length})`);
    if (!(report.violations || []).length) {
      doc.fillColor(MUTED).fontSize(10).text('No integrity violations recorded.');
    } else {
      report.violations.slice(0, 25).forEach((v) => {
        doc
          .fontSize(10)
          .fillColor(SEV_COLOR[v.severity] || MUTED)
          .font('Helvetica-Bold')
          .text(`[${v.severity}] `, { continued: true })
          .fillColor('#1e293b')
          .font('Helvetica')
          .text(`${humanize(v.type)} · ${v.message || ''}  (${fmt(v.timestamp || v.createdAt)})`);
      });
    }

    // ---- Warnings ----
    section(doc, `Warnings (${report.warnings.length})`);
    if (!report.warnings.length) {
      doc.fillColor(MUTED).fontSize(10).text('No warnings were raised during this exam.');
    } else {
      report.warnings.slice(0, 25).forEach((w) => {
        doc
          .fontSize(10)
          .fillColor(SEV_COLOR[w.severity] || MUTED)
          .font('Helvetica-Bold')
          .text(`[${w.severity}] `, { continued: true })
          .fillColor('#1e293b')
          .font('Helvetica')
          .text(`${humanize(w.type)} ${w.website ? `· ${w.website}` : ''}  (${fmt(w.createdAt)})`);
      });
    }

    // ---- AI Tool Detections ----
    section(doc, `AI Tool Detections (${report.aiViolations.length})`);
    if (!report.aiViolations.length) {
      doc.fillColor(MUTED).fontSize(10).text('No AI tool usage detected.');
    } else {
      report.aiViolations.slice(0, 25).forEach((v) => {
        doc
          .fontSize(10)
          .fillColor('#7c3aed')
          .font('Helvetica-Bold')
          .text(`${v.tool} `, { continued: true })
          .fillColor('#1e293b')
          .font('Helvetica')
          .text(`· ${v.website}  (${fmt(v.createdAt)})`);
      });
    }

    // ---- Activity Timeline ----
    section(doc, 'Activity Timeline');
    const timeline = report.timeline || [];
    if (!timeline.length) {
      doc.fillColor(MUTED).fontSize(10).text('No timeline entries recorded.');
    } else {
      timeline.slice(0, 60).forEach((t) => {
        doc
          .fontSize(9)
          .fillColor(BRAND)
          .font('Helvetica-Bold')
          .text(`${fmtClock(t.timestamp || t.createdAt)}  `, { continued: true })
          .fillColor('#1e293b')
          .font('Helvetica')
          .text(t.event || t.message || humanize(t.type || ''));
      });
    }

    // ---- Footer ----
    doc
      .fontSize(8)
      .fillColor(MUTED)
      .text(
        'This report was generated automatically by the proctoring system and is intended for academic-integrity review.',
        50,
        doc.page.height - 60,
        { width: doc.page.width - 100, align: 'center' }
      );

    doc.end();

    stream.on('finish', () => resolve({ absolutePath, publicUrl, fileName }));
    stream.on('error', reject);
  });
}

function section(doc, title) {
  doc.moveDown(1);
  doc.fillColor(BRAND).fontSize(13).font('Helvetica-Bold').text(title);
  doc
    .moveTo(50, doc.y + 2)
    .lineTo(doc.page.width - 50, doc.y + 2)
    .strokeColor('#e2e8f0')
    .stroke();
  doc.moveDown(0.6);
}

function keyVals(doc, pairs) {
  pairs.forEach(([k, v]) => {
    doc
      .fontSize(10)
      .fillColor(MUTED)
      .font('Helvetica-Bold')
      .text(`${k}: `, { continued: true })
      .fillColor('#1e293b')
      .font('Helvetica')
      .text(v == null || v === '' ? '—' : String(v));
  });
}

function humanize(value = '') {
  return value
    .toString()
    .replace(/[_-]/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Phase 10: System analytics summary PDF export.
 */
export function generateAnalyticsPdf({ analytics, insights, generatedAt = new Date() }) {
  return new Promise((resolve, reject) => {
    const fileName = `analytics_summary_${Date.now()}.pdf`;
    const { absolutePath, publicUrl } = reportFilePath(fileName);

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(absolutePath);
    doc.pipe(stream);

    doc.rect(0, 0, doc.page.width, 90).fill(INK);
    doc.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text('Analytics Summary Report', 50, 30);
    doc.fillColor('#a5b4fc').fontSize(10).font('Helvetica').text('ProctorAI System Analytics', 50, 58);
    doc.fillColor(MUTED).fontSize(9).text(`Generated: ${fmt(generatedAt)}`, 50, 72);
    doc.y = 110;

    const dash = analytics?.dashboard || insights?.dashboard || {};
    section(doc, 'Dashboard Overview');
    keyVals(doc, [
      ['Total Students', dash.totalStudents ?? 0],
      ['Active Students', dash.activeStudents ?? 0],
      ['Total Warnings', dash.totalWarnings ?? 0],
      ['Total Violations', dash.totalViolations ?? 0],
      ['Critical Alerts', dash.criticalAlerts ?? 0],
    ]);

    section(doc, 'Top Violations');
    const topV = analytics?.violationAnalytics?.topViolations || insights?.topViolations || [];
    if (topV.length === 0) {
      doc.fillColor(MUTED).fontSize(10).text('No violations recorded.');
    } else {
      topV.slice(0, 8).forEach((v) => {
        doc.fillColor('#1e293b').fontSize(10).font('Helvetica').text(`${humanize(v.type)} — ${v.count} events`);
      });
    }

    section(doc, 'Highest-Risk Students');
    const risky = analytics?.topRiskyStudents || insights?.mostRiskyStudents || [];
    if (risky.length === 0) {
      doc.fillColor(MUTED).fontSize(10).text('No flagged students.');
    } else {
      risky.slice(0, 8).forEach((s) => {
        doc
          .fillColor('#1e293b')
          .fontSize(10)
          .font('Helvetica')
          .text(
            `${s.name} (${s.studentId}) — score ${s.compositeScore ?? s.riskScore ?? 0}, ${s.violationCount ?? 0} violations, ${s.warningCount ?? 0} warnings`
          );
      });
    }

    if (insights?.weekOverWeek) {
      section(doc, 'Week-over-Week Activity');
      keyVals(doc, [
        ['This Week Events', insights.weekOverWeek.thisWeek],
        ['Last Week Events', insights.weekOverWeek.lastWeek],
        ['Change', `${insights.weekOverWeek.changePercent}%`],
      ]);
    }

    doc
      .fontSize(8)
      .fillColor(MUTED)
      .text(
        'Automated analytics export from the ProctorAI admin dashboard.',
        50,
        doc.page.height - 60,
        { width: doc.page.width - 100, align: 'center' }
      );

    doc.end();
    stream.on('finish', () => resolve({ absolutePath, publicUrl, fileName }));
    stream.on('error', reject);
  });
}

export default generateReportPdf;
