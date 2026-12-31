/* ============================================================ reminders + CSV */
function reminderText(x) {
  const days = Math.max(1, workDays(x.waitSince || x.updatedAt));
  const t = `${x.ticket}${x.title ? ' — ' + x.title : ''}`;
  const due = x.due ? ` The import is planned for ${fmtDate(x.due)}.` : '';
  if (x.stage === 'submitted' && x.openQ) return `Reminder: ${pl(x.openQ, 'question')} about code review ${t} ${x.openQ === 1 ? 'has' : 'have'} been waiting for an answer from ${x.devName || x.devId || 'the developer'} for ${pl(days, 'working day')}.${due} It's in Code Review Desk under "Back with me".`;
  if (x.stage === 'submitted') {
    const rev = x.asgName || x.asgId || x.revName || x.revId;
    return `Reminder: code review ${t} has been waiting for review for ${pl(days, 'working day')}${rev ? ` (with ${rev})` : ''}.${due} It's in Code Review Desk under "Needs my review".`;
  }
  return `Reminder: code review ${t} has been back with ${x.devName || x.devId || 'the developer'} for changes for ${pl(days, 'working day')}.${due} It's in Code Review Desk under "Back with me".`;
}
const waitingOf = x => x.stage === 'submitted' || x.stage === 'changes';
/* Longer than the team agreed to let a review wait (Checklist setup → How we review). Working days only. */
const waitedDays = x => waitingOf(x) ? workDays(x.waitSince || x.updatedAt) : 0;
const overdue = x => waitedDays(x) > rules().days;
const remindBtn = x => waitingOf(x) && waitedDays(x) >= rules().days ? `<button class="btn sm ghost" data-a="remind" data-file="${esc(x.file)}" title="Copy a reminder for Teams">Copy reminder</button>` : '';
/* The planned import, when it is close or already past. */
function dueBadge(x) {
  if (!x.due || x.stage === 'approved' || x.stage === 'withdrawn') return '';
  const n = daysTo(x.due);
  if (n > 7) return '';
  return `<span class="kb" style="--pen:var(--${n < 0 ? 'bad' : n <= 2 ? 'watch' : 'ink-3'})" title="Import planned for ${fmtDate(x.due)}"><i></i>${n < 0 ? 'import was due' : n === 0 ? 'import today' : n === 1 ? 'import tomorrow' : `import in ${n} days`}</span>`;
}
const flagsHtml = x => `${x.emg ? '<span class="kb" style="--pen:var(--bad)" title="Emergency change: it is already in production"><i></i>Already live</span>' : ''}${x.openQ ? `<span class="kb" style="--pen:var(--pen-5)" title="The reviewer asked, the developer has not answered yet"><i></i>${pl(x.openQ, 'open question')}</span>` : ''}${x.stage === 'submitted' && x.apIds?.length ? '<span class="kb" style="--pen:var(--good)" title="One approval is in, a second person has to approve as well"><i></i>1 of 2 approved</span>' : ''}${dueBadge(x)}`;

function csvCell(v) { v = String(v ?? ''); if (/^[=+@]/.test(v)) v = "'" + v; return /[",\r\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function reviewsCsv() {
  /* one column per standing question, so "which reviews were country-specific" is a filter in Excel */
  const qs = new Map();
  for (const q of qLive()) qs.set(q.id, q.text.trim());
  for (const x of shared.reviews) for (const q of x.qs || []) if (q.by === 'std' && !qs.has(q.id)) qs.set(q.id, q.t);
  const head = ['Ticket', 'Title', 'Module', 'Status', 'Round', 'Developer ID', 'Developer', 'Reviewer ID', 'Reviewer', 'Assigned to', 'Created', 'First submitted', 'Approved', 'Days to approval', 'Import planned', 'Already live', 'Review effort (h)', 'Findings', 'Must fix', 'Follow-ups', 'Questions asked back', ...qs.values(), 'Objects', 'Transports', 'Withdrawn reason', 'File'];
  const rows = shared.reviews.map(x => {
    const tat = x.submittedAt && x.approvedAt ? ((Date.parse(x.approvedAt) - Date.parse(x.submittedAt)) / 864e5).toFixed(1) : '';
    const f = (x.rounds || []).flatMap(r => r.findings);
    return [x.ticket, x.title, x.module, STAGES[x.stage]?.label || x.stage, x.round, x.devId, x.devName, x.revId, x.revName, who(x.asgId, x.asgName), fmtDate(x.createdAt), fmtDate(x.submittedAt), fmtDate(x.approvedAt), tat, fmtDate(x.due), x.emg ? 'Yes' : '',
      (x.rounds || []).reduce((a, r) => a + r.effort, 0) || '', f.length, f.filter(z => (z.sev || 'must') === 'must').length, (x.ff || []).length, (x.qs || []).reduce((a, q) => a + q.asked, 0) || '',
      ...[...qs.keys()].map(id => { const q = (x.qs || []).find(z => z.id === id); return q ? ansText(q) : ''; }),
      (x.objs || []).join(' '), (x.trs || []).join(' '), x.withdrawnNote || '', x.file];
  });
  return '\ufeff' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
}
