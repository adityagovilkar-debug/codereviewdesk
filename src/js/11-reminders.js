/* ============================================================ reminders + CSV */
function reminderText(x) {
  const days = Math.max(1, Math.floor(daysSince(x.waitSince || x.updatedAt)));
  const t = `${x.ticket}${x.title ? ' — ' + x.title : ''}`;
  if (x.stage === 'submitted') {
    const rev = x.asgName || x.asgId || x.revName || x.revId;
    return `Reminder: code review ${t} has been waiting for review for ${pl(days, 'day')}${rev ? ` (with ${rev})` : ''}. It's in Code Review Desk under "Needs my review".`;
  }
  return `Reminder: code review ${t} has been back with ${x.devName || x.devId || 'the developer'} for changes for ${pl(days, 'day')}. It's in Code Review Desk under "Changes requested on my work".`;
}
const waitingOf = x => x.stage === 'submitted' || x.stage === 'changes';
const remindBtn = x => waitingOf(x) && daysSince(x.waitSince || x.updatedAt) >= 2 ? `<button class="btn sm ghost" data-a="remind" data-file="${esc(x.file)}" title="Copy a reminder for Teams">Copy reminder</button>` : '';
function csvCell(v) { v = String(v ?? ''); return /[",\r\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function reviewsCsv() {
  const head = ['Ticket', 'Title', 'Module', 'Status', 'Round', 'Developer ID', 'Developer', 'Reviewer ID', 'Reviewer', 'Assigned to', 'Created', 'First submitted', 'Approved', 'Days to approval', 'Review effort (h)', 'Findings', 'Objects', 'Transports', 'Withdrawn reason', 'File'];
  const rows = shared.reviews.map(x => {
    const tat = x.submittedAt && x.approvedAt ? ((Date.parse(x.approvedAt) - Date.parse(x.submittedAt)) / 864e5).toFixed(1) : '';
    return [x.ticket, x.title, x.module, STAGES[x.stage]?.label || x.stage, x.round, x.devId, x.devName, x.revId, x.revName, who(x.asgId, x.asgName), fmtDate(x.createdAt), fmtDate(x.submittedAt), fmtDate(x.approvedAt), tat,
      (x.rounds || []).reduce((a, r) => a + r.effort, 0) || '', (x.rounds || []).reduce((a, r) => a + r.findings.length, 0), (x.objs || []).join(' '), (x.trs || []).join(' '), x.withdrawnNote || '', x.file];
  });
  return '﻿' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
}

