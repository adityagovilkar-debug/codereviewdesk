/* ============================================================ insights */
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dayIso = d => d ? (d.length === 10 ? d + 'T12:00:00' : d) : '';
function insights(pk) {
  const since = pk === 'all' ? 0 : Date.now() - (+pk) * 864e5;
  const inP = iso => !!iso && Date.parse(dayIso(iso)) >= since;
  const R = shared.reviews.filter(x => x.stage !== 'withdrawn');
  const appr = R.filter(x => x.stage === 'approved' && inP(x.approvedAt));
  const tatOf = x => x.submittedAt && x.approvedAt ? (Date.parse(x.approvedAt) - Date.parse(x.submittedAt)) / 864e5 : null;
  const tats = appr.map(tatOf).filter(v => v != null && v >= 0);
  const rounds = R.flatMap(x => (x.rounds || []).map(r => ({ ...r, x }))).filter(r => inP(r.date || r.x.updatedAt));
  const checks = new Map(), excs = new Map();
  for (const r of rounds) for (const f of r.findings) {
    if (!f.id) continue; /* a finding outside the checklist: counted in the totals, not per check */
    const c = r.x.ck?.[f.id], e = checks.get(f.id) || { id: f.id, t: c?.t || f.id, s: c?.s || '', n: c?.n || '', count: 0, tickets: new Map() };
    e.count++; e.tickets.set(r.x.ticket, r.x.file); checks.set(f.id, e);
  }
  for (const x of R.filter(x => inP(x.lastSubmittedAt || x.submittedAt))) for (const id of x.devN || []) {
    const c = x.ck?.[id], e = excs.get(id) || { id, t: c?.t || id, s: c?.s || '', n: c?.n || '', count: 0, tickets: new Map() };
    e.count++; e.tickets.set(x.ticket, x.file); excs.set(id, e);
  }
  const people = new Map();
  const P = (id, name) => { const k = String(id || '').toUpperCase(); if (!k) return null; const p = people.get(k) || { id: k, name: name || memberOf(k)?.name || '', wrote: 0, appr: 0, first: 0, recv: 0, reviewed: 0, hours: 0, gave: 0 }; if (!p.name && name) p.name = name; people.set(k, p); return p; };
  for (const x of R) { if (inP(x.submittedAt)) { const p = P(x.devId, x.devName); if (p) p.wrote++; } }
  for (const x of appr) { const p = P(x.devId, x.devName); if (p) { p.appr++; if ((x.rounds || []).length <= 1) p.first++; } }
  for (const r of rounds) { const d = P(r.x.devId, r.x.devName); if (d) d.recv += r.findings.length; const v = P(r.revId, r.revName); if (v) { v.reviewed++; v.hours += r.effort; v.gave += r.findings.length; } }
  const firsts = R.flatMap(x => (x.aps || []).map(a => ({ ...a, x }))).filter(a => inP(a.date));
  for (const a of firsts) { const v = P(a.id, a.name); if (v) { v.reviewed++; v.hours += a.effort; } }
  /* the standing questions: how they were answered, and how often asking back changed the answer */
  const qm = new Map();
  for (const x of R.filter(x => inP(x.lastSubmittedAt || x.submittedAt))) for (const q of x.qs || []) {
    if (q.by !== 'std' || !(q.v || q.c)) continue;
    const e = qm.get(q.id) || { id: q.id, t: q.t, n: 0, back: 0, changed: 0, v: new Map(), tickets: new Map() };
    e.t = q.t; e.n++; if (q.v) e.v.set(q.v, (e.v.get(q.v) || 0) + 1);
    if (q.asked) { e.back++; e.tickets.set(x.ticket, x.file); if (q.changed) e.changed++; }
    qm.set(q.id, e);
  }
  /* objects that keep coming back: reviewed more than once, most findings first */
  const om = new Map();
  for (const x of R.filter(x => inP(x.lastSubmittedAt || x.submittedAt))) for (const o of new Set((x.objs || []).map(v => v.toUpperCase()))) {
    const e = om.get(o) || { id: o, n: 0, f: 0, tickets: new Map() };
    e.n++; e.tickets.set(x.ticket, x.file);
    /* a finding that names another object of the same review doesn't count for this one */
    e.f += (x.rounds || []).flatMap(r => r.findings).filter(f => !f.obj || f.obj.toUpperCase() === o).length;
    om.set(o, e);
  }
  /* how long a review waits until somebody starts on it, in working days */
  const waits = rounds.map(r => ({ from: r.sentAt, to: r.startedAt || dayIso(r.date) })).filter(w => w.from && w.to && Date.parse(w.to) >= Date.parse(w.from) - 432e5).map(w => workDays(w.from, w.to));
  const sev = { must: 0, should: 0, nit: 0 };
  for (const r of rounds) for (const f of r.findings) sev[SEV[f.sev] && f.sev !== 'good' ? f.sev : 'must']++;
  const months = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1), key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    const xs = R.filter(x => x.stage === 'approved' && (x.approvedAt || '').slice(0, 7) === key);
    months.push({ key, label: m.toLocaleString('en-GB', { month: 'short' }), n: xs.length, med: median(xs.map(tatOf).filter(v => v != null && v >= 0)) });
  }
  return {
    appr, tats, rounds, months,
    checks: [...checks.values()].sort((a, b) => b.count - a.count), excs: [...excs.values()].sort((a, b) => b.count - a.count),
    people: [...people.values()].sort((a, b) => (b.wrote + b.reviewed) - (a.wrote + a.reviewed)),
    firstPct: appr.length ? Math.round(100 * appr.filter(x => (x.rounds || []).length <= 1).length / appr.length) : null,
    avgRounds: appr.length ? appr.reduce((a, x) => a + Math.max(1, (x.rounds || []).length), 0) / appr.length : null,
    hours: rounds.reduce((a, r) => a + r.effort, 0) + firsts.reduce((a, f) => a + f.effort, 0), findings: rounds.reduce((a, r) => a + r.findings.length, 0),
    sev, good: rounds.reduce((a, r) => a + (r.good || 0), 0), waits, inTime: waits.length ? Math.round(100 * waits.filter(w => w <= rules().days).length / waits.length) : null,
    qs: [...qm.values()].sort((a, b) => b.back - a.back || b.n - a.n), objs: [...om.values()].filter(o => o.n > 1).sort((a, b) => b.f - a.f || b.n - a.n),
    emg: R.filter(x => x.emg && inP(x.lastSubmittedAt || x.submittedAt)), open: R.filter(x => x.stage === 'approved' && openFf(x).length),
  };
}
function drawMonths(ctx, w, h, t, dt, s, p, months) {
  const pad = 26, cw = (w - pad * 2) / months.length, max = Math.max(4, ...months.map(m => m.n)), rows = Math.floor((h - 46) / 6), base = h - 30;
  months.forEach((m, i) => {
    const x = pad + i * cw + cw / 2, lit = Math.round(m.n / max * rows * p);
    for (let j = 0; j < rows; j++) { const y = base - j * 6; if (j < lit) dot(ctx, x, y, j === lit - 1 ? 2.3 : 1.6, C['pen-1'], j === lit - 1 ? 1 : .35 + .4 * j / rows); else if (j < 2 || j % 3 === 0) dot(ctx, x, y, .7, C['ink-4']); }
    label(ctx, m.label.toUpperCase(), x, h - 14, { size: 7.5, spacing: 1, color: s.hi === i ? C.ink : C['ink-3'] });
    if (m.n) label(ctx, String(m.n), x, base - lit * 6 - 10, { font: MONO, size: 9.5, weight: 500, color: C['ink-2'] });
    s.hits.push({ x: pad + i * cw, y: 0, w: cw, h, tip: `<b>${m.label} ${m.key.slice(0, 4)}</b> · ${pl(m.n, 'review')} approved${m.med != null ? ` · median ${m.med.toFixed(1)} days from first submission` : ''}` });
  });
}
function rankHtml(list, max, p, empty) {
  if (!list.length) return `<div class="empty"><span>${empty}</span></div>`;
  return `<div class="rank">${list.slice(0, 10).map(c => `<details class="rr"><summary><span class="tx" title="${esc(c.t)}"><b>${esc(c.s ? c.s + ' #' + c.n : c.id)}</b>${esc(c.t)}</span><span class="v">${dotBar(c.count / max, 12, `var(--${p})`)}${c.count}</span></summary>
    <div class="dim small" style="padding:4px 0 2px">${[...c.tickets.entries()].slice(0, 12).map(([tk, f]) => `<button class="btn sm ghost mono" data-a="peek" data-file="${esc(f)}">${esc(tk)}</button>`).join(' ')}</div></details>`).join('')}</div>`;
}
/* what was answered, and whether asking back was worth it */
function questionsRank(list) {
  if (!list.length) return '<div class="empty"><span>No review with answers in this period yet.</span></div>';
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Question</th><th>Answers</th><th class="num">Asked back</th><th class="num">Answer changed</th></tr></thead><tbody>${list.map(q => `<tr><td>${esc(q.t)}${q.tickets.size ? `<div class="dim small">${[...q.tickets.entries()].slice(0, 6).map(([tk, f]) => `<button class="btn sm ghost mono" data-a="peek" data-file="${esc(f)}">${esc(tk)}</button>`).join('')}</div>` : ''}</td>
    <td style="white-space:nowrap">${q.v.size ? [...q.v.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => `<div class="hstack" style="gap:7px;flex-wrap:nowrap">${dotBar(n / q.n, 8, 'var(--pen-5)')}<span>${esc(v)}</span><span class="mono dim">${n}</span></div>`).join('') : `<span class="dim">free text</span> <span class="mono dim">${q.n}</span>`}</td>
    <td class="num">${q.back || '·'}</td><td class="num">${q.changed || '·'}</td></tr>`).join('')}</tbody></table></div>`;
}
function objectsRank(list) {
  if (!list.length) return '<div class="empty"><span>No object was reviewed more than once in this period.</span></div>';
  const max = Math.max(1, ...list.map(o => o.f));
  return `<div class="rank">${list.slice(0, 10).map(o => `<details class="rr"><summary><span class="tx mono" style="color:var(--ink)">${esc(o.id)}</span><span class="v">${dotBar(o.f / max, 10, 'var(--bad)')}<span title="${pl(o.f, 'finding')} in ${pl(o.n, 'review')}">${o.f} <span class="dim">in ${o.n}</span></span></span></summary>
    <div class="dim small" style="padding:4px 0 2px">${[...o.tickets.entries()].slice(0, 12).map(([tk, f]) => `<button class="btn sm ghost mono" data-a="peek" data-file="${esc(f)}">${esc(tk)}</button>`).join(' ')}</div></details>`).join('')}</div>`;
}
function yearData(id, year) {
  const R = shared.reviews.filter(x => x.stage !== 'withdrawn'), y = String(year);
  const mine = R.filter(x => sameId(x.devId, id) && (x.submittedAt || '').startsWith(y));
  const appr = mine.filter(x => x.stage === 'approved');
  const recv = new Map();
  mine.forEach(x => (x.rounds || []).forEach(r => r.findings.forEach(f => { if (!f.id) return; const c = x.ck?.[f.id]; const k = c ? `${c.s} #${c.n} — ${c.t}` : f.id; recv.set(k, (recv.get(k) || 0) + 1); })));
  const revRounds = R.flatMap(x => (x.rounds || []).map(r => ({ ...r, x }))).filter(r => sameId(r.revId, id) && (r.date || '').startsWith(y));
  const first = R.flatMap(x => (x.aps || []).map(a => ({ ...a, x }))).filter(a => sameId(a.id, id) && a.date.startsWith(y));
  const revReviews = new Set([...revRounds, ...first].map(r => r.x.id));
  return {
    wrote: mine.length, approved: appr.length, first: appr.filter(x => (x.rounds || []).length <= 1).length,
    avgRounds: appr.length ? appr.reduce((a, x) => a + Math.max(1, (x.rounds || []).length), 0) / appr.length : 0,
    objects: [...new Set(mine.flatMap(x => x.objs || []))], topRecv: [...recv.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
    reviewed: revReviews.size, rounds: revRounds.length + first.length, hours: revRounds.reduce((a, r) => a + r.effort, 0) + first.reduce((a, r) => a + r.effort, 0), gave: revRounds.reduce((a, r) => a + r.findings.length, 0),
    recvN: mine.reduce((a, x) => a + (x.rounds || []).reduce((b, r) => b + r.findings.length, 0), 0), good: mine.reduce((a, x) => a + (x.rounds || []).reduce((b, r) => b + (r.good || 0), 0), 0),
    tickets: mine.map(x => x.ticket),
  };
}
function yearText(id, year, y) {
  const nm = memberOf(id)?.name || id;
  return [`Code reviews ${year} — ${nm} (${id})`, '',
    `As developer: ${pl(y.wrote, 'review')} sent, ${y.approved} approved${y.approved ? `, ${y.first} first time (${Math.round(100 * y.first / y.approved)}%), ${y.avgRounds.toFixed(1)} rounds on average` : ''}.`,
    y.objects.length ? `Objects changed: ${y.objects.length} (${y.objects.slice(0, 12).join(', ')}${y.objects.length > 12 ? ', …' : ''}).` : '',
    y.recvN ? `${pl(y.recvN, 'finding')} received${y.topRecv.length ? `, most often: ${y.topRecv.map(([k, n]) => `${k.slice(0, 80)} (${n})`).join('; ')}` : ''}.` : 'No findings received.',
    y.good ? `Marked “well done” by a reviewer: ${y.good === 1 ? 'once' : y.good + ' times'}.` : '',
    `As reviewer: ${pl(y.reviewed, 'review')} reviewed over ${pl(y.rounds, 'round')}, ${y.hours ? y.hours.toFixed(1) + ' hours' : 'no effort recorded'}, ${pl(y.gave, 'finding')} raised.`,
    y.tickets.length ? `Tickets: ${y.tickets.join(', ')}` : ''].filter(Boolean).join('\n');
}
function vInsights() {
  const head = `<div class="th rise" style="--pen:var(--pen-1)"><div><div class="no">06 · INSIGHTS</div><h1>Team insights <span class="t">${sharedOn() ? esc(shared.name) : ''}</span></h1></div>
    <div class="acts">${sharedOn() ? `<div class="chips">${[['90', '90 days'], ['365', '12 months'], ['all', 'All time']].map(([k, l]) => `<button class="chip${ui.period === k ? ' on' : ''}" data-a="period" data-v="${k}">${l}</button>`).join('')}</div><button class="btn" data-a="exportCsv">Export CSV</button>` : ''}</div></div>`;
  if (!sharedOn()) return head + `<div class="unit rise"><div class="empty"><b>Insights read every review in the shared folder</b><span>Connect the team’s shared folder on the Reviews page to see them.</span><button class="btn pri" data-a="sharedConnect">Connect shared folder</button></div></div>`;
  const I = insights(ui.period);
  const ro = (k, v, sub) => `<div class="ro"><span class="k">${k}</span><span class="v" style="font-size:17px">${v}${sub ? `<small class="dim" style="font-size:10px;margin-left:4px">${sub}</small>` : ''}</span></div>`;
  const maxC = Math.max(1, ...I.checks.map(c => c.count)), maxE = Math.max(1, ...I.excs.map(c => c.count));
  const ids = [...new Set([...team.members.map(m => m.id), ...shared.reviews.flatMap(x => [x.devId, ...(x.rounds || []).map(r => r.revId)]).map(x => String(x || '').toUpperCase()).filter(Boolean)])].sort();
  const years = [...new Set(shared.reviews.map(x => (x.submittedAt || x.createdAt || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  if (!ui.yirId || !ids.includes(ui.yirId)) ui.yirId = ids.find(x => sameId(x, myId())) || ids[0] || '';
  if (!ui.yirYear || !years.includes(ui.yirYear)) ui.yirYear = years[0] || String(new Date().getFullYear());
  const y = ui.yirId ? yearData(ui.yirId, ui.yirYear) : null;
  const ppl = I.people.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Person</th><th class="num">Sent</th><th class="num">Approved</th><th class="num">First time</th><th class="num">Findings received</th><th class="num">Rounds reviewed</th><th class="num">Hours reviewing</th><th class="num">Findings raised</th></tr></thead><tbody>
    ${I.people.map(p => `<tr><td><span class="nm">${esc(p.id)}</span> <span class="dim">${esc(p.name)}</span></td><td class="num">${p.wrote || '·'}</td><td class="num">${p.appr || '·'}</td><td class="num">${p.appr ? Math.round(100 * p.first / p.appr) + '%' : '·'}</td><td class="num">${p.recv || '·'}</td><td class="num">${p.reviewed || '·'}</td><td class="num">${p.hours ? p.hours.toFixed(1) : '·'}</td><td class="num">${p.gave || '·'}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="empty"><span>Nobody has sent or reviewed anything in this period.</span></div>';
  return head + `
    <div class="readouts rise">${ro('Approved', I.appr.length)}${ro('Median days to approval', I.tats.length ? median(I.tats).toFixed(1) : '—', I.tats.length ? 'from first submission' : '')}${ro('Rounds per approval', I.avgRounds ? I.avgRounds.toFixed(1) : '—')}${ro('Approved first time', I.firstPct != null ? I.firstPct + '%' : '—')}${ro('Review hours', I.hours ? I.hours.toFixed(1) : '—')}${ro('Started in time', I.inTime != null ? I.inTime + '%' : '—', I.inTime != null ? `within ${pl(rules().days, 'working day')}` : '')}${ro('Findings raised', I.findings, I.findings ? `${I.sev.must} must fix` : '')}${I.good ? ro('Well done', I.good) : ''}${I.emg.length ? ro('Emergency changes', I.emg.length, 'reviewed afterwards') : ''}</div>
    <div class="g g2 mt">
      ${unit('Approved per month', `<canvas class="chart" data-ch="months"></canvas>`, { p: 'pen-1', meta: 'last 12 months · hover for turnaround' })}
      ${unit('Checks most often not followed', rankHtml(I.checks, maxC, 'bad', 'No findings in this period.'), { p: 'bad', meta: 'click for tickets' })}
    </div>
    <div class="g g2 mt">
      ${unit('Standing questions', questionsRank(I.qs), { p: 'pen-5', meta: 'did asking back change the answer?' })}
      ${unit('Objects that keep coming back', objectsRank(I.objs), { p: 'bad', meta: 'findings in reviews' })}
    </div>
    ${I.open.length ? `<div class="mt">${unit('Follow-ups still open', followHtml(I.open, true), { p: 'watch', meta: `${I.open.reduce((a, x) => a + openFf(x).length, 0)} · agreed when the change was approved` })}</div>` : ''}
    <div class="mt">${unit('People', ppl, { p: 'pen-1', meta: `${I.people.length} people` })}</div>
    <div class="g g2 mt">
      ${unit('Most common self-declared exceptions', rankHtml(I.excs, maxE, 'watch', 'No developer marked a check “Not followed” in this period.'), { p: 'watch', meta: 'developer marked “Not followed”' })}
      ${unit('Year in review', ids.length ? `<div class="hstack" style="margin-bottom:10px"><select class="inp" style="width:auto" data-ui="yirId">${ids.map(i => `<option value="${esc(i)}"${i === ui.yirId ? ' selected' : ''}>${esc(i)}${memberOf(i)?.name ? ' · ' + esc(memberOf(i).name) : ''}</option>`).join('')}</select>
          <select class="inp" style="width:auto" data-ui="yirYear">${(years.length ? years : [ui.yirYear]).map(v => `<option${v === ui.yirYear ? ' selected' : ''}>${v}</option>`).join('')}</select><span class="sp"></span><button class="btn sm" data-a="copyYear">Copy as text</button></div>
        <div class="readouts">${ro('Sent', y.wrote)}${ro('Approved', y.approved)}${ro('First time', y.approved ? Math.round(100 * y.first / y.approved) + '%' : '—')}${ro('Reviewed', y.reviewed)}${ro('Hours reviewing', y.hours ? y.hours.toFixed(1) : '—')}</div>
        <div class="note"><span class="ring"></span><span>${esc(yearText(ui.yirId, ui.yirYear, y).split('\n').slice(2).join(' '))}</span></div>` : '<div class="empty"><span>No reviews yet.</span></div>', { p: 'pen-1', meta: 'for appraisals' })}
    </div>`;
}

