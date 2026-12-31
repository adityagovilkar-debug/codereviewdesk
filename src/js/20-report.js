/* ============================================================ report (the document: Confluence, print, archive) */
const REPORT_CSS = `
.rp{font:13px/1.45 "Segoe UI",system-ui,sans-serif;color:#1d2330;min-width:760px}
.rp h1{font-size:20px;margin:0 0 2px}
.rp .sub{margin:0 0 14px;color:#4b5467}
.rp h3{font-size:12px;margin:20px 0 6px;text-transform:uppercase;letter-spacing:.08em;color:#3b4456}
.rp table{border-collapse:collapse;width:100%}
.rp th,.rp td{border:1px solid #c7cdd8;padding:5px 8px;vertical-align:top;text-align:left}
.rp th{background:#eef1f6;font-weight:600}
.rp .kv th{width:19%}.rp .kv td{width:31%}
.rp tr.sec td{background:#dfe6f3;font-weight:700}
.rp .num{width:34px;text-align:right;color:#5e6778}
.rp .st{white-space:nowrap;font-weight:600}
.rp .st.F{color:#0E7C63}.rp .st.N{color:#C2361C}.rp .st.NA{color:#5e6778}
.rp .stamp{display:inline-block;border:2px solid;padding:1px 9px;font-weight:700;letter-spacing:.08em;font-size:11.5px;border-radius:3px;vertical-align:middle;margin-left:8px}
.rp .stamp.withdrawn{color:#8A8F99}.rp .stamp.approved{color:#0E7C63}.rp .stamp.changes{color:#C2361C}.rp .stamp.submitted{color:#8a5a00}.rp .stamp.draft{color:#5e6778}
.rp .mono{font-family:"Cascadia Mono",Consolas,monospace}
.rp .tag{font-size:11px;color:#8a5a00;font-weight:600}
.rp .sv{font-size:11px;font-weight:700;white-space:nowrap}.rp .sv.must{color:#C2361C}.rp .sv.should{color:#8a5a00}.rp .sv.nit{color:#5e6778}.rp .sv.good{color:#0E7C63}
.rp .thread{font-size:11.5px;color:#4b5467;margin-top:3px}
.rp .pre{white-space:pre-wrap}
.rp .foot{margin-top:18px;font-size:11px;color:#5e6778;border-top:1px solid #dde1e8;padding-top:8px}
.rp tr{break-inside:avoid}.rp thead{display:table-header-group;break-inside:avoid}.rp h3,.rp tr.sec{break-after:avoid}
`;
/* The checks a round sent back, and how many findings came on top of them (those are listed in their own table). */
function roundFindings(d, p) {
  const extra = d.findings.filter(f => f.round === p.round && f.sev !== 'good' && f.text.trim()).length;
  return { flagged: Object.entries(p.items || {}).filter(([, x]) => x.s === 'N'), extra: extra ? `${extra} outside the checklist, see above` : '' };
}
function reportHTML(d) {
  const h = d.header, r = d.review;
  const st = s => s ? `<span class="st ${s}">${STATUS[s].mark} ${STATUS[s].code}</span>` : '<span class="st">—</span>';
  const objs = d.objects.filter(o => o.name);
  const trs = trsOf(d);
  const secs = selectedSections(d);
  const ck = Object.fromEntries((d.checklist || []).map(c => [c.id, c]));
  const devSealState = !d.seals.dev ? 'not sealed yet' : d.stage === 'changes' ? `${d.seals.dev} (awaiting resubmission)` : devIntact(d) ? `${d.seals.dev} ✔ intact` : `${d.seals.dev} ⚠ MODIFIED after submission`;
  const revSealState = !d.seals.rev ? 'not sealed yet' : revIntact(d) ? `${d.seals.rev} ✔ intact` : `${d.seals.rev} ⚠ MODIFIED after review`;
  const verdict = d.stage === 'approved' ? 'Approved' : d.stage === 'changes' ? 'Changes requested' : '—';
  const tbl = (head, rows) => `<table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;width:100%"><thead><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const sv = (s, solved) => `<span class="sv ${s}">${solved ? '✔ ' : ''}${SEV[s].label}${solved ? ' — solved' : ''}</span>`;
  const qs = d.qs.filter(q => q.ans.n || q.log.length || d.stage === 'draft'), finds = d.findings.filter(f => f.text.trim()), fu = d.stage === 'approved' ? followUps(d) : [];
  const findingName = id => { const c = ck[id]; return c ? `${esc(c.secTitle)} #${c.n}` : esc(id); };

  return `<div class="rp">
  <h1>${esc(d.template.name)}<span class="stamp ${d.stage}">${STAGES[d.stage].stamp}</span></h1>
  <p class="sub"><b>${esc(h.ticket)}</b>${h.title ? ' — ' + esc(h.title) : ''}</p>
  <table class="kv" border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;width:100%">
    <tr><th>Module</th><td>${esc(h.module)}</td><th>Check performed by (SAP ID)</th><td>${esc(who(r.revId, r.revName))}</td></tr>
    <tr><th>Ticket no</th><td class="mono">${esc(h.ticket)}</td><th>Review date</th><td>${fmtDate(r.date)}</td></tr>
    <tr><th>Object name(s)</th><td class="mono">${objs.map(o => esc(o.name)).join(',<br>')}</td><th>Review effort (person hours)</th><td>${totalEffort(d)}${d.pastRounds.length && totalEffort(d) !== '' ? ` <span style="color:#5e6778">(${d.round} rounds)</span>` : ''}</td></tr>
    <tr><th>Developer SAP ID</th><td>${esc(who(h.devId, h.devName))}</td><th>Verdict</th><td><b>${verdict}</b></td></tr>
    <tr><th>Creation date</th><td>${fmtDate(h.created)}</td><th>Review round</th><td>${d.round}</td></tr>
    <tr><th>Systems/Client where development is done</th><td class="mono">${splitList(h.devSystem).map(esc).join('<br>')}</td><th rowspan="2">Transport requests</th><td rowspan="2" class="mono">${trs.map(t => esc(t.tr)).join('<br>')}</td></tr>
    <tr><th>Systems/Client where import is required</th><td class="mono">${splitList(h.importSystem).map(esc).join('<br>')}</td></tr>
    ${h.due || h.emergency ? `<tr><th>Import planned for</th><td>${fmtDate(h.due) || '—'}</td><th>Emergency change</th><td>${h.emergency ? `<b>Yes, already live.</b> ${esc(h.emergencyNote || '')}` : 'No'}</td></tr>` : ''}
    ${d.approvals.length ? `<tr><th>First approval</th><td>${esc(who(d.approvals[0].id, d.approvals[0].name))}, ${fmtDate(d.approvals[0].date)}${d.approvals[0].comment ? `<br><i>${esc(d.approvals[0].comment)}</i>` : ''}</td><th>Second approval</th><td>${d.stage === 'approved' ? `${esc(who(r.revId, r.revName))}, ${fmtDate(r.date)}` : 'waiting'}</td></tr>` : ''}
  </table>

  ${h.summary ? `<h3>Change description</h3><p class="pre" style="margin:0">${esc(h.summary)}</p>` : ''}
  ${h.focus ? `<p class="pre" style="margin:6px 0 0"><b>Where to look hardest:</b> ${esc(h.focus)}</p>` : ''}
  ${qs.length ? `<h3>Questions</h3>${tbl(['Question', 'Answer', 'Details', 'Reviewer'], qs.map(q => `<tr><td style="width:34%">${esc(q.text)}</td><td style="white-space:nowrap"><b>${esc(q.ans.v || (q.type === 'text' ? '' : '—'))}</b></td><td class="pre">${esc(q.ans.c)}${q.ans.role === 'rev' ? '<div class="thread">written down by the reviewer</div>' : ''}${q.log.length ? `<div class="thread">${q.log.map(l => `${esc(l.by || '')} ${qLogLine(l)}`).join('<br>')}</div>` : ''}</td><td>${{ ok: '<span class="st F">✔ Agreed</span>', out: '<span class="st">Asked, waiting</span>', ask: '<span class="st">To ask</span>', new: '<span class="st">—</span>', none: '<span class="st">—</span>' }[qState(q)]}</td></tr>`))}` : ''}
  ${trs.length ? `<h3>Transport requests</h3>${tbl(['Transport request', 'Source system/client', 'Developer note', 'Reviewer checked', 'Reviewer note'], trs.map(t => `<tr><td class="mono">${esc(t.tr)}</td><td class="mono">${esc(t.system)}</td><td class="pre">${esc(t.note)}</td><td><span class="st ${t.checked ? 'F' : ''}">${t.checked ? '✔ Checked' : '—'}</span></td><td class="pre">${esc(t.revNote)}</td></tr>`))}` : ''}
  ${objs.some(o => o.type || o.note) ? `<h3>Objects</h3>${tbl(['Object', 'Type', 'What changed'], objs.map(o => `<tr><td class="mono">${esc(o.name)}</td><td>${esc(typeLabelOf(o))}</td><td>${esc(o.note)}</td></tr>`))}` : ''}

  <h3>QA checks</h3>
  <table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;width:100%">
    <thead><tr><th class="num">#</th><th style="width:36%">QA check</th><th>Developer review</th><th style="width:17%">Developer comments</th><th>Reviewer check</th><th style="width:17%">Reviewer comments</th></tr></thead><tbody>
    ${secs.map(s => `<tr class="sec"><td colspan="6"><b>${esc(s.title)}</b></td></tr>` + s.items.map(i => {
      const it = d.items[i.id];
      return `<tr><td class="num">${i.n}</td><td>${esc(i.text)}${it.by === 'rev' ? ' <span class="tag">[added by reviewer]</span>' : ''}</td>
        <td>${st(it.dev.s)}</td><td class="pre">${esc(it.dev.c)}${it.reply ? `${it.dev.c ? '\n' : ''}<i>Response:</i> ${esc(it.reply)}` : ''}</td>
        <td>${st(it.rev.s)}${it.rev.s === 'N' && it.rev.sev ? `<br>${sv(sevOf(it))}` : ''}</td><td class="pre">${esc(it.rev.c)}</td></tr>`;
    }).join('')).join('') || '<tr><td colspan="6">No checks selected.</td></tr>'}
  </tbody></table>
  ${finds.length ? `<h3>Findings outside the checklist</h3>${tbl(['Kind', 'Where', 'Finding', 'Developer', 'Round'], finds.map(f => `<tr><td>${sv(f.sev, f.rev === 'ok' && f.sev !== 'good')}</td><td class="mono">${esc([f.obj, f.where].filter(Boolean).join(' · ') || 'General')}</td><td class="pre">${esc(f.text)}</td><td class="pre">${{ fixed: 'Fixed', wont: 'Not changed' }[f.dev] || ''}${f.reply ? `${f.dev ? ': ' : ''}${esc(f.reply)}` : ''}</td><td>${f.round}</td></tr>`))}` : ''}
  ${fu.length ? `<h3>Follow-ups agreed</h3><ul style="margin:0;padding-left:18px">${fu.map(f => `<li>${f.obj ? `<span class="mono">${esc(f.obj)}</span> — ` : ''}${esc(f.text)}${f.done ? ` <span class="st F">✔ done ${fmtDate(f.done.at)}, ${esc(f.done.by)}</span>` : ''}</li>`).join('')}</ul>` : ''}
  ${r.comment ? `<h3>Reviewer’s overall comment</h3><p class="pre" style="margin:0">${esc(r.comment)}</p>` : ''}

  ${d.backupOn && d.backup.length ? `<h3>Version backup — existing TRs prior to movement</h3>${tbl(['Object', 'System', 'Dev', 'PreProd', 'Prod'], d.backup.map(b => `<tr><td class="mono">${esc(b.object)}</td><td>${esc(b.system)}</td><td class="mono">${esc(b.dev)}</td><td class="mono">${esc(b.preprod)}</td><td class="mono">${esc(b.prod)}</td></tr>`))}` : ''}

  ${d.pastRounds.length ? `<h3>Earlier review rounds</h3>${tbl(['Round', 'Reviewer', 'Date', 'Effort (h)', 'Findings', 'Comment'], d.pastRounds.map(p => {
    const { flagged, extra } = roundFindings(d, p), words = flagged.map(([id, x]) => `<b>${findingName(id)}</b>${x.sev ? ` (${SEV[x.sev]?.label || ''})` : ''}: ${esc(x.c)}${x.reply ? ` <i>→ ${esc(x.reply)}</i>` : ''}`);
    return `<tr><td>${p.round}</td><td>${esc(who(p.review?.revId, p.review?.revName))}</td><td>${fmtDate(p.review?.date)}</td><td>${esc(p.review?.effort)}</td>
      <td>${[...words, extra].filter(Boolean).join('<br>') || '—'}</td><td class="pre">${esc(p.review?.comment)}</td></tr>`;
  }))}` : ''}

  ${d.history.length ? `<h3>History</h3>${tbl(['When', 'Who', 'Action', 'Note'], d.history.map(x => `<tr><td style="white-space:nowrap">${fmtWhen(x.at)}</td><td>${esc(x.who)}</td><td>${esc(x.action)}</td><td class="pre">${esc(x.note)}</td></tr>`))}` : ''}

  <div class="foot">Generated by Code Review Desk · checklist “${esc(d.template.name)}” v${esc(d.template.version)} · developer fingerprint ${devSealState} · review fingerprint ${revSealState} · fingerprints show whether the file was edited outside the tool; they are not signatures</div>
  </div>`;
}
function wikiMarkup(d) {
  const h = d.header, r = d.review;
  const w = s => String(s ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '/').replace(/([{}[\]])/g, '\\$1').trim() || ' ';
  const st = s => s ? `${STATUS[s].wiki} ${STATUS[s].code}` : ' ';
  const out = [];
  out.push(`h1. Code review — ${w(h.ticket)}${h.title ? ' — ' + w(h.title) : ''}`);
  out.push(`*Status:* ${STAGES[d.stage].label} · *Round:* ${d.round} · *Checklist:* ${w(d.template.name)} v${w(d.template.version)}`, '');
  out.push(`||Module|${w(h.module)}||Check performed by (SAP ID)|${w(who(r.revId, r.revName))}|`);
  out.push(`||Ticket no|${w(h.ticket)}||Review date|${w(fmtDate(r.date))}|`);
  out.push(`||Object name(s)|${w(d.objects.filter(o => o.name).map(o => o.name).join(', '))}||Review effort (person hours)|${w(totalEffort(d))}|`);
  out.push(`||Developer SAP ID|${w(who(h.devId, h.devName))}||Verdict|${d.stage === 'approved' ? '(/) Approved' : d.stage === 'changes' ? '(x) Changes requested' : ' '}|`);
  out.push(`||Creation date|${w(fmtDate(h.created))}||Transport requests|${w(trsOf(d).map(t => t.tr).join(', '))}|`);
  out.push(`||System/Client (development)|${w(splitList(h.devSystem).join(', '))}||Systems/Clients (import)|${w(splitList(h.importSystem).join(', '))}|`);
  if (h.due || h.emergency) out.push(`||Import planned for|${w(fmtDate(h.due))}||Emergency change|${h.emergency ? 'Yes, already live. ' + w(h.emergencyNote) : 'No'}|`);
  if (d.approvals.length) out.push(`||First approval|${w(who(d.approvals[0].id, d.approvals[0].name))}, ${w(fmtDate(d.approvals[0].date))}||Second approval|${d.stage === 'approved' ? `${w(who(r.revId, r.revName))}, ${w(fmtDate(r.date))}` : 'waiting'}|`);
  out.push('');
  if (h.summary) out.push('h2. Change description', w(h.summary), '');
  if (h.focus) out.push(`*Where to look hardest:* ${w(h.focus)}`, '');
  const qs = d.qs.filter(q => q.ans.n || q.log.length);
  if (qs.length) {
    out.push('h2. Questions', '||Question||Answer||Details||Reviewer||');
    qs.forEach(q => out.push(`|${w(q.text)}|${w(q.ans.v)}|${w([q.ans.c, ...q.log.map(l => `${l.by || ''} ${l.k === 'ask' ? 'asked: ' + (l.c || q.text) : 'answered: ' + [l.v, l.c].filter(Boolean).join(', ')}`)].filter(Boolean).join(' · '))}|${qState(q) === 'ok' ? '(/) Agreed' : ' '}|`));
    out.push('');
  }
  if (trsOf(d).length) {
    out.push('h2. Transport requests', '||Transport request||Source system/client||Developer note||Reviewer checked||Reviewer note||');
    trsOf(d).forEach(t => out.push(`|${w(t.tr)}|${w(t.system)}|${w(t.note)}|${t.checked ? '(/) Checked' : ' '}|${w(t.revNote)}|`));
    out.push('');
  }
  const objs = d.objects.filter(o => o.name);
  if (objs.some(o => o.type || o.note)) {
    out.push('h2. Objects', '||Object||Type||What changed||');
    objs.forEach(o => out.push(`|${w(o.name)}|${w(typeLabelOf(o))}|${w(o.note)}|`));
    out.push('');
  }
  out.push('h2. QA checks', '||#||QA check||Developer review||Developer comments||Reviewer check||Reviewer comments||');
  for (const s of selectedSections(d)) {
    out.push(`|*${w(s.title)}*| | | | | |`);
    for (const i of s.items) {
      const it = d.items[i.id];
      out.push(`|${i.n}|${w(i.text)}${it.by === 'rev' ? ' _(added by reviewer)_' : ''}|${st(it.dev.s)}|${w([it.dev.c, it.reply && 'Response: ' + it.reply].filter(Boolean).join(' — '))}|${st(it.rev.s)}${it.rev.s === 'N' && it.rev.sev ? ` (${SEV[it.rev.sev].label})` : ''}|${w(it.rev.c)}|`);
    }
  }
  const finds = d.findings.filter(f => f.text.trim());
  if (finds.length) {
    out.push('', 'h2. Findings outside the checklist', '||Kind||Where||Finding||Developer||Round||');
    finds.forEach(f => out.push(`|${SEV[f.sev].label}${f.rev === 'ok' && f.sev !== 'good' ? ' (solved)' : ''}|${w([f.obj, f.where].filter(Boolean).join(' · ') || 'General')}|${w(f.text)}|${w([{ fixed: 'Fixed', wont: 'Not changed' }[f.dev], f.reply].filter(Boolean).join(': '))}|${f.round}|`));
  }
  const fu = d.stage === 'approved' ? followUps(d) : [];
  if (fu.length) out.push('', 'h2. Follow-ups agreed', ...fu.map(f => `* ${f.obj ? `{{${w(f.obj)}}} ` : ''}${w(f.text)}${f.done ? ` (/) done ${fmtDate(f.done.at)}` : ''}`));
  if (r.comment) out.push('', 'h2. Reviewer’s overall comment', w(r.comment));
  if (d.backupOn && d.backup.length) {
    out.push('', 'h2. Version backup', '||Object||System||Dev||PreProd||Prod||');
    d.backup.forEach(b => out.push(`|${w(b.object)}|${w(b.system)}|${w(b.dev)}|${w(b.preprod)}|${w(b.prod)}|`));
  }
  if (d.pastRounds.length) {
    const ck = Object.fromEntries((d.checklist || []).map(c => [c.id, c]));
    out.push('', 'h2. Earlier review rounds', '||Round||Reviewer||Date||Effort (h)||Findings||Comment||');
    d.pastRounds.forEach(p => {
      const { flagged, extra } = roundFindings(d, p);
      out.push(`|${p.round}|${w(who(p.review?.revId, p.review?.revName))}|${w(fmtDate(p.review?.date))}|${w(p.review?.effort)}|${w([...flagged.map(([id, x]) => `${ck[id] ? `${ck[id].secTitle} #${ck[id].n}` : id}: ${x.c}`), extra].filter(Boolean).join(' · '))}|${w(p.review?.comment)}|`);
    });
  }
  if (d.history.length) {
    out.push('', 'h2. History', '||When||Who||Action||Note||');
    d.history.forEach(x => out.push(`|${w(fmtWhen(x.at))}|${w(x.who)}|${w(x.action)}|${w(x.note)}|`));
  }
  return out.join('\n');
}
function standaloneHTML(d) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Code review ${esc(d.header.ticket)} — ${STAGES[d.stage].label}</title>
<style>body{margin:24px;background:#fff}${REPORT_CSS}@page{size:A4 landscape;margin:10mm}@media print{body{margin:0}}</style>
</head><body>
${reportHTML(d)}
<script type="application/json" id="crd-data">${JSON.stringify(d).replace(/</g, '\\u003c')}<\/script>
</body></html>`;
}
function followBanner(d) {
  const open = followUps(d).filter(f => !f.done), n = open.length;
  if (!n) return '';
  return `<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>${pl(n, 'follow-up')} still open.</b> ${open.slice(0, 3).map(f => esc(f.text)).join(' · ')}${n > 3 ? ' …' : ''} ${d.shared ? `${n === 1 ? 'It stays' : 'They stay'} on the start page of ${esc(devNick(d))} until somebody ticks ${n === 1 ? 'it' : 'them'} off.` : `Nobody is reminded automatically, so put ${n === 1 ? 'it' : 'them'} on a list you use.`}</span><button class="btn" data-a="copyFollow">Copy as a list</button></div>`;
}
function vReport() {
  const d = doc;
  const banner = d.stage === 'approved'
    ? `<div class="banner archive" style="--pen:var(--good)"><span class="ic"></span><span><b>Approved — archive it on Confluence.</b>
      <ol><li>Create a page, e.g. <b>CR · ${esc(d.header.ticket)}${d.header.title ? ' · ' + esc(d.header.title) : ''}</b>.</li>
      <li><b>Copy for Confluence</b> and paste into the page (or <b>Copy wiki markup</b> → Insert › Markup).</li>
      <li>Attach the archive .html${sharedOn() ? ` — a copy is already in <b class="mono">${esc(shared.name)}/archive</b>` : ''}. It shows the review and reopens in this tool.</li></ol></span><button class="btn ghost" data-a="reopen" title="A problem turned up after approval">Reopen…</button></div>`
    : d.stage === 'withdrawn'
    ? `<div class="banner" style="--pen:var(--ink-3)"><span class="ic"></span><span><b>Withdrawn.</b> ${esc([...d.history].reverse().find(x => x.action === 'Withdrawn')?.who || '')}${(() => { const w = [...d.history].reverse().find(x => x.action === 'Withdrawn'); return w ? ` on ${fmtDate(w.at)}: <i>“${esc(w.note)}”</i>` : ''; })()} It is out of every queue and kept for the record.</span><button class="btn" data-a="restore">Restore as a draft</button></div>`
    : `<div class="banner" style="--pen:var(--pen-3)"><span class="ic"></span><span><b>Preview.</b> This is how the finished document will look. It is marked ${esc(STAGES[d.stage].stamp)} until the reviewer approves it.</span><span></span></div>`;
  return `<div class="th rise" style="--pen:var(--pen-3)"><div><div class="no">04 · DOCUMENT</div><h1><span class="tk">${esc(d.header.ticket || 'New review')}</span>${d.header.title ? `<span class="t">${esc(d.header.title)}</span>` : ''}${d.stage === 'approved' ? ` <span class="stamp in" style="--pen:var(--good)">APPROVED</span>` : ''}</h1></div>
      <div class="acts"><button class="btn pri" data-a="copyRich">Copy for Confluence</button><button class="btn" data-a="copyWiki">Copy wiki markup</button><button class="btn" data-a="dlHtml">Archive .html</button><button class="btn" data-a="print">Print / PDF</button><button class="btn ghost" data-a="dlJson">Download .json</button><button class="btn ghost" data-a="similar" title="A new draft with the same objects, systems and checks">Start a similar review</button></div></div>
    <div class="banners rise">${banner}${d.stage === 'approved' ? followBanner(d) : ''}</div>
    <div class="sheetwrap rise"><div class="sheet" id="sheet">${reportHTML(d)}</div></div>`;
}

