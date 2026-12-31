/* ============================================================ questions
   The fixed set the developer answers on every review, and whatever else the reviewer wants to ask.
   The developer owns q.ans, the reviewer owns q.rev. ans.n counts the answers; rev.n says which answer the reviewer looked at,
   so an answer that changes later has to be agreed again, whatever the clocks on two PCs say. */
const qNoAns = () => ({ v: '', c: '', n: 0, at: '', by: '', role: '' });
const qNoRev = () => ({ s: '', c: '', n: 0, sent: '' });
const Q_KEEP = ['opts', 'on', 'detail', 'why', 'checks', 'hints', 'two', 'atcOn'];
const qFrom = (q, by = 'std') => {
  const o = { id: q.id, text: q.text.trim(), type: q.type };
  for (const k of Q_KEEP) if (q[k]?.length) o[k] = structuredClone(q[k]);
  return { ...o, by, ans: qNoAns(), rev: qNoRev(), log: [] };
};
const qLive = () => tplQuestions().filter(q => !q.off && q.text.trim());
/* A question without a scope is asked on every review; otherwise when an object type or the module matches. */
const qApplies = (q, d) => (!q.types?.length && !q.mods?.length) || d.objects.some(o => q.types?.includes(o.type)) || (q.mods || []).some(m => modsOf(d).includes(m.toUpperCase()));
const qOpts = q => q.type === 'yn' ? ['Yes', 'No'] : q.type === 'choice' ? q.opts || [] : [];
const qNeedsDetail = q => q.type !== 'text' && !!q.ans.v && !!q.on?.includes(q.ans.v);
const hasAns = q => q.type === 'text' ? !!q.ans.c.trim() : !!q.ans.v && (!qNeedsDetail(q) || !!q.ans.c.trim());
const ansText = a => [a.v, a.c].filter(x => x && x.trim()).join(' — ');
const ansKey = a => stable([a.v || '', (a.c || '').trim()]);
/* none: not answered · new: answered, the reviewer has not agreed yet · ok: agreed
   ask: the reviewer wants to ask, not sent yet · out: asked, waiting for the developer */
function qState(q) {
  const r = q.rev;
  if (r.s && r.n === q.ans.n) return r.s === 'ok' ? 'ok' : r.sent ? 'out' : 'ask';
  return q.ans.n && hasAns(q) ? 'new' : 'none';
}
const askedQs = d => (d.qs || []).filter(q => qState(q) === 'out');
const openQs = d => d.stage === 'submitted' ? askedQs(d) : [];
/* An answer the reviewer came back on has to be given again on purpose, even if it stays the same (q.t = clicked again). */
const qReady = q => hasAns(q) && (qState(q) !== 'out' || !q.ans.n || !!q.t || (q.type === 'text' && ansKey(q.ans) !== ansKey(q.ans.last || {})));
const askedAgain = q => qState(q) === 'out' && q.ans.n > 0;
const toSend = d => d.qs.filter(q => qState(q) === 'ask');
const needsTwo = d => d.qs.filter(q => q.two?.includes(q.ans.v));

/* Draft or rework: the questions follow the checklist. Anything the reviewer already asked or agreed stays. */
function syncQs(d) {
  const out = [];
  for (const q of qLive().filter(q => qApplies(q, d))) {
    const mine = d.qs.find(x => x.id === q.id);
    if (!mine) { out.push(qFrom(q)); continue; }
    if (!mine.log.length && mine.rev.s !== 'ok') {
      for (const k of Q_KEEP) delete mine[k];
      const { ans, rev, log, by, ...fresh } = qFrom(q);
      Object.assign(mine, fresh);
      if (mine.type !== 'text' && mine.ans.v && !qOpts(mine).includes(mine.ans.v)) mine.ans.v = '';
    }
    out.push(mine);
  }
  for (const q of d.qs) if (!out.includes(q) && (q.by === 'rev' || q.log.length || q.rev.s === 'ok')) out.push(q);
  d.qs = out;
}
/* The developer sends: every new or changed answer gets the next number, so the reviewer looks at it (again). */
function stampAnswers(d, at) {
  let n = 0;
  for (const q of d.qs) {
    const asked = qState(q) === 'out', a = q.ans, last = a.last;
    delete q.t;
    if (!hasAns(q) || (!asked && last && ansKey(last) === ansKey(a))) continue;
    a.n++; a.at = at; a.by = devWho(d); a.role = 'dev'; a.c = a.c.trim();
    if (a.n > 1 || asked) q.log.push({ k: 'ans', at, by: devNick(d), n: a.n, v: a.v, c: a.c, ...(last ? { v0: last.v, c0: last.c } : {}) });
    a.last = { v: a.v, c: a.c }; n++;
  }
  return n;
}
/* The reviewer sends: what is marked "ask" goes to the developer. */
function stampAsks(d, at) {
  const list = toSend(d);
  for (const q of list) { q.rev.sent = at; q.rev.c = q.rev.c.trim(); q.log.push({ k: 'ask', at, by: d.review.revName || d.review.revId || myName() || myId(), n: q.ans.n, c: q.rev.c }); }
  return list;
}
/* Sent before a question was added to the checklist (or with an older version of this tool): the reviewer still has to ask it. */
function addLateQs(d) {
  for (const q of qLive().filter(q => qApplies(q, d))) if (!d.qs.some(x => x.id === q.id)) d.qs.push({ ...qFrom(q), late: true });
}
/* Linked checks are ticked when the answer calls for them, and unticked again if nobody has filled them in. */
function qTicks(d, q) {
  const want = q.type !== 'text' && !!q.on?.includes(q.ans.v);
  const known = new Set(sectionsFor(d).flatMap(s => s.items.map(i => i.id)));
  let n = 0;
  for (const id of q.checks || []) {
    if (!known.has(id)) continue;
    const it = d.items[id] ||= { sel: false, by: 'dev', dev: { s: '', c: '' }, rev: { s: '', c: '' }, reply: '' };
    if (want && !it.sel) { it.sel = true; it.q = q.id; n++; }
    else if (!want && it.sel && it.q === q.id && !it.dev.s && !it.dev.c && !it.rev.s) { it.sel = false; delete it.q; }
  }
  return n;
}
/* "ATC was clean" fills in the ticked checks that ATC looks at. */
function fillAtc(d, on = true) {
  let n = 0;
  for (const [id, it] of selItems(d)) {
    if (!tplItem(id)?.atc) continue;
    if (on && !it.dev.s) { it.dev.s = 'F'; it.dev.atc = true; n++; }
    else if (!on && it.dev.atc) { it.dev.s = ''; delete it.dev.atc; n++; }
  }
  return n;
}
const atcOpen = d => selItems(d).filter(([id, i]) => !i.dev.s && tplItem(id)?.atc).length;

/* ---- reasons to doubt an answer. They only ever suggest asking; the reviewer decides. ---- */
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (text, w) => new RegExp(`(^|[^a-z0-9])${reEsc(w.toLowerCase())}(?![a-z0-9])`).test(String(text || '').toLowerCase());
function wordsIn(d, words) {
  const places = [
    ['the title', d.header.title], ['the description', d.header.summary], ['the note on where to look', d.header.focus || ''],
    ...d.objects.flatMap(o => [['the object name', o.name], ['an object note', o.note]]), ...trsOf(d).map(t => ['a transport note', t.note]),
  ];
  const hits = [];
  for (const w of words || []) { const p = places.find(([, t]) => hasWord(t, w)); if (p) hits.push({ w, at: p[0] }); }
  return hits;
}
const andList = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] || '';
function qDoubts(q, d) {
  if (q.type === 'text' || !q.ans.v || !q.on?.length || q.on.includes(q.ans.v)) return [];
  const out = [], hits = wordsIn(d, q.hints).slice(0, 3);
  if (hits.length) out.push(hits.every(h => h.at === hits[0].at) ? `${hits[0].at} mentions ${andList(hits.map(h => `“${h.w}”`))}` : andList(hits.map(h => `${h.at} mentions “${h.w}”`)));
  const names = new Map((d.checklist.length ? d.checklist : sectionsFor(d).flatMap(s => s.items.map(i => ({ ...i, secTitle: s.title })))).map(c => [c.id, c]));
  const tick = (q.checks || []).filter(id => d.items[id]?.sel && d.items[id].dev.s === 'F' && names.has(id));
  if (tick.length) out.push(`the check “${names.get(tick[0]).text.slice(0, 70).replace(/\.$/, '')}${names.get(tick[0]).text.length > 71 ? '…' : ''}” is marked as followed`);
  return out;
}
const qAskText = (q, d) => { const w = qDoubts(q, d); return w.length ? `You answered “${q.ans.v}”, but ${w.join(', and ')}. Can you check again?` : ''; };

/* ---- what the lists, insights and search need to know ---- */
const qSummary = d => (d.qs || []).map(q => ({
  id: q.id, t: q.text, by: q.by || 'std', v: q.ans?.v || '', c: (q.ans?.c || '').slice(0, 200), st: qState({ rev: qNoRev(), ans: qNoAns(), ...q }),
  asked: (q.log || []).filter(l => l.k === 'ask' && l.n).length,
  changed: (q.log || []).some(l => l.k === 'ans' && l.n > 1 && (l.v0 !== l.v || (!l.v && l.c0 !== l.c))),
}));

/* ---- drawing ---- */
const qSeg = (a, q, v, attr = '') => `<div class="seg3 qseg" role="group" aria-label="${esc(q.text)}">${qOpts(q).map(o => `<button type="button" class="${v === o ? 'on' : ''}" aria-pressed="${v === o}" data-a="${a}" data-id="${esc(q.id)}" data-v="${esc(o)}" ${attr}>${esc(o)}</button>`).join('')}</div>`;
const qLogLine = l => l.k === 'ask' ? `asked${l.c ? `: “${esc(l.c)}”` : ' this'}`
  : (l.n > 1 && l.v && l.v0 !== l.v ? `changed the answer from “${esc(l.v0 || '—')}” to “${esc(l.v)}”` : l.n > 1 && l.v ? `kept “${esc(l.v)}”` : `answered${l.v ? ` “${esc(l.v)}”` : ''}`) + (l.c ? `: ${esc(l.c)}` : '');
const qLogHtml = q => q.log.length ? `<div class="qlog">${q.log.map(l => `<div><b>${esc(l.by || (l.k === 'ask' ? 'Reviewer' : 'Developer'))}</b> ${qLogLine(l)} <span class="dim">${esc(fmtWhen(l.at))}</span></div>`).join('')}</div>` : '';
const qWhy = q => q.why ? `<span role="button" tabindex="0" class="gbtn${ui.guideOpen['q' + q.id] ? ' on' : ''}" data-a="guide" data-id="q${esc(q.id)}" title="Why this is asked">?</span>` : '';
const qWhyBlock = q => q.why ? `<div class="guide" data-guide="q${esc(q.id)}" ${ui.guideOpen['q' + q.id] ? '' : 'hidden'}><span class="lbl">Why this is asked</span>${esc(q.why)}</div>` : '';
/* The developer's side of one question. i = index in doc.qs */
function qDevCard(q, i, n) {
  const asked = qState(q) === 'out', again = askedAgain(q), lastAsk = [...q.log].reverse().find(l => l.k === 'ask');
  const v = again && !q.t ? '' : q.ans.v, need = q.type === 'text' || qNeedsDetail(q);
  /* the box for words: when the answer needs it, when there is something in it, or when the reviewer came back on it */
  const words = need || q.ans.c || (asked && q.ans.v);
  return `<div class="qc item${qReady(q) ? ' on' : ''}${asked ? ' asked' : ''}" id="qc-${esc(q.id)}">
    <div class="qtop"><span class="num">${n}</span><span class="qt">${esc(q.text)}${q.by === 'rev' ? ' <span class="kb" style="--pen:var(--pen-5)"><i></i>Asked by the reviewer</span>' : ''}</span>${qWhy(q)}${q.type !== 'text' ? qSeg('ansV', q, v) : ''}</div>
    ${qWhyBlock(q)}
    ${asked && (lastAsk?.c || again) ? `<div class="revnote"><span class="lbl">${esc(lastAsk?.by || 'Reviewer')}</span><span>${esc(lastAsk?.c || '')}</span>${again && q.ans.last?.v ? `<span class="dim">You answered “${esc(q.ans.last.v)}” before. Pick your answer again, even if it stays the same.</span>` : ''}</div>` : ''}
    ${words ? `<label class="field qd"><span class="k">${need ? `${esc(q.detail || (q.type === 'text' ? 'Your answer' : 'Tell the reviewer more'))} <b>*</b>` : 'Anything to add?'}</span><textarea class="inp" id="qa-${esc(q.id)}" rows="${q.type === 'text' ? 2 : 1}" data-b="qs.${i}.ans.c" placeholder="${need ? '' : 'Optional'}">${esc(q.ans.c)}</textarea></label>` : ''}
  </div>`;
}
const qShort = q => q.text.length > 60 ? q.text.slice(0, 58).trimEnd() + '…' : q.text;
