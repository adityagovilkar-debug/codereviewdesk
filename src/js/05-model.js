/* ============================================================ model */
let doc = null;
let view = 'home';
const ui = {
  filter: '', selOnly: false, collapsed: {}, revFilter: 'all', sharedQ: '', sharedStage: 'open', period: '365', yirId: '', yirYear: '', guideOpen: {}, cur: '',
  tplCollapsed: {}, tplOpen: {}, tplQ: '', qOpen: {}, rec: {}, cmt: {}, nf: null, openedAt: 0, quickSec: '', hbKind: 'reuse', hbQ: '', hbStatus: 'all', newer: null,
};

function newDoc() {
  const me = store.get('me', {});
  return {
    app: 'code-review-desk', schema: 3, id: uid(),
    template: { name: TPL.name, version: TPL.version },
    stage: 'draft', round: 1, createdAt: nowIso(), updatedAt: nowIso(),
    /* due, focus, emergency and emergencyNote are only written when they are used: files from version 2 keep their fingerprint */
    header: {
      ticket: '', module: me.module || '', title: '', summary: '',
      devId: myId() || me.devId || '', devName: myName() || me.devName || '', created: todayLocal(),
      devSystem: me.devSystem || '', importSystem: me.importSystem || '', transports: '',
    },
    objects: [{ name: '', type: '', note: '' }],
    transports: [newTr()],
    assignee: { id: '', name: '' },
    backupOn: false, backup: [],
    items: {}, checklist: [],
    qs: [], findings: [], approvals: [], seen: {},
    review: { revId: '', revName: '', date: '', effort: '', verdict: '', comment: '' },
    history: [], pastRounds: [], seals: { dev: '', rev: '' },
  };
}
function migrate(d) {
  const base = newDoc();
  const out = { ...base, ...d };
  out.header = { ...base.header, ...(d.header || {}) };
  out.review = { ...base.review, ...(d.review || {}) };
  out.seals = { ...base.seals, ...(d.seals || {}) };
  out.assignee = { ...base.assignee, ...(d.assignee || {}) };
  out.template = d.template || base.template;
  for (const k of ['objects', 'backup', 'checklist', 'history', 'pastRounds', 'qs', 'findings', 'approvals']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.objects.length) out.objects.push({ name: '', type: '', note: '' });
  out.schema = +d.schema || 1;
  /* Schema 1 kept transports as a comma-separated header string; header.transports is left untouched so old fingerprints still match. */
  out.transports = (Array.isArray(d.transports) ? d.transports : splitList(out.header.transports).map(tr => ({ tr, system: splitList(out.header.devSystem)[0] || '' })))
    .map(t => ({ ...newTr(), ...t, checked: !!t.checked }));
  if (!out.transports.length) out.transports.push(newTr());
  out.items = out.items || {};
  for (const it of Object.values(out.items)) {
    it.dev = { s: '', c: '', ...(it.dev || {}) };
    it.rev = { s: '', c: '', ...(it.rev || {}) };
    it.reply = it.reply || '';
    it.by = it.by || 'dev';
  }
  out.qs = out.qs.filter(q => q && q.id).map(q => ({ ...q, text: String(q.text || ''), type: QTYPES[q.type] ? q.type : 'text', by: q.by || 'std', ans: { ...qNoAns(), ...(q.ans || {}) }, rev: { ...qNoRev(), ...(q.rev || {}) }, log: Array.isArray(q.log) ? q.log : [] }));
  out.findings = out.findings.filter(f => f && f.id).map(f => ({ obj: '', where: '', text: '', by: '', at: '', dev: '', reply: '', rev: '', ...f, round: +f.round || 1, sev: SEV[f.sev] ? f.sev : 'should' }));
  out.seen = out.seen && typeof out.seen === 'object' ? out.seen : {};
  return out;
}
function newTr() { return { tr: '', system: '', note: '', checked: false, revNote: '' }; }
const trsOf = d => (d.transports || []).filter(t => t.tr.trim());
/* Before a developer save: drop empty rows, tidy TR numbers, default the source system to the first development system. */
function tidyTransports(d) {
  const src = splitList(d.header.devSystem)[0] || '';
  d.transports = d.transports.filter(t => t.tr.trim() || t.note.trim()).map(t => ({ ...t, tr: t.tr.trim().toUpperCase(), system: t.system.trim() || src }));
  if (d.schema < 2) d.header.transports = '';
  if (d.schema < 3) d.schema = 3;
}
const TR_RE = /\b[A-Z0-9]{3}K\d{6}\b/gi;
const ensureItem = id => (doc.items[id] ||= { sel: false, by: 'dev', dev: { s: '', c: '' }, rev: { s: '', c: '' }, reply: '' });
/* Header fields added in version 3: gone again when they are emptied. */
function setHeader(d, k, v) { if (v === '' || v === false || v == null) delete d.header[k]; else d.header[k] = v; }

/* Which checks a review can show.
   Draft: this browser's checklist wins; ticked checks that have since been removed from it survive from the file's snapshot.
   After submission: the file's snapshot wins (so the reviewer sees exactly what was sent, whatever checklist their copy has),
   followed by this checklist's remaining checks (for "add a check the developer missed"). */
function sectionsFor(d) {
  const tpl = tplSections();
  const snap = d?.checklist || [];
  if (!d || d.stage === 'draft') {
    for (const c of snap) {
      if (tpl.some(s => s.items.some(i => i.id === c.id))) continue;
      let s = tpl.find(x => x.id === c.sec);
      if (!s) { s = { id: c.sec, title: c.secTitle || c.sec, items: [] }; tpl.push(s); }
      s.items.push({ id: c.id, text: c.text, n: s.items.length + 1 });
    }
    return tpl;
  }
  const secs = [];
  for (const c of snap) {
    let s = secs.find(x => x.id === c.sec);
    if (!s) { s = { id: c.sec, title: c.secTitle || c.sec, items: [] }; secs.push(s); }
    s.items.push({ id: c.id, text: c.text, n: c.n });
  }
  const have = new Set(snap.map(c => c.id));
  for (const t of tpl) {
    const extra = t.items.filter(i => !have.has(i.id));
    if (!extra.length) continue;
    let s = secs.find(x => x.id === t.id);
    if (!s) { s = { id: t.id, title: t.title, items: [] }; secs.push(s); }
    s.items.push(...extra);
  }
  return secs;
}
function selectedSections(d) {
  return sectionsFor(d).map(s => ({ ...s, items: s.items.filter(i => d.items[i.id]?.sel) })).filter(s => s.items.length);
}
function snapshot(d) {
  d.checklist = selectedSections(d).flatMap(s => s.items.map(i => ({ id: i.id, sec: s.id, secTitle: s.title, n: i.n, text: i.text })));
}
/* Developer-side only: record type labels so a reviewer whose checklist lacks a type still sees its name. */
function stampTypeLabels(d) { d.objects.forEach(o => { o.typeLabel = typeLabelOf(o); }); }
const selItems = d => selectedSections(d).flatMap(s => s.items.map(i => [i.id, d.items[i.id]]));
const modsOf = d => splitList(d.header.module).map(m => m.toUpperCase());
/* Sections suggested by the object types, plus those tied to the module (e.g. Payroll for PY). */
const suggestedSecs = d => {
  const mods = modsOf(d);
  return new Set([
    ...d.objects.flatMap(o => TPL.objectTypes.find(t => t.id === o.type)?.secs || []),
    ...(mods.length ? TPL.sections.filter(s => s.mods?.some(m => mods.includes(m.toUpperCase()))).map(s => s.id) : []),
  ].filter(id => TPL.sections.some(s => s.id === id)));
};
const devWho = d => who(d.header.devId, d.header.devName) || 'Developer';
const revWho = d => who(d.review.revId, d.review.revName) || 'Reviewer';
const devNick = d => d.header.devName || d.header.devId || 'the developer';
const revNick = d => d.review.revName || d.review.revId || d.assignee.name || d.assignee.id || 'the reviewer';
const safeName = s => String(s || '').trim().replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled';
const fileName = (d, suffix, ext = 'json') => `CR_${safeName(d.header.ticket)}_R${d.round}_${suffix}.${ext}`;
function totalEffort(d) {
  const n = [...d.pastRounds.map(r => r.review?.effort), ...(d.approvals || []).map(a => a.effort), d.review.effort].map(x => parseFloat(x)).filter(x => !isNaN(x));
  return n.length ? +n.reduce((a, b) => a + b, 0).toFixed(2) : '';
}
function tabsFor(d) {
  return { dev: d.stage !== 'approved' && d.stage !== 'withdrawn', rev: d.stage === 'submitted', report: true };
}
/* The developer's half is only editable while it is theirs: as a draft, or after changes were requested.
   While a review is with the reviewer it is read-only until someone recalls it; only the reviewer's questions can be answered. */
const devEditable = d => d.stage === 'draft' || d.stage === 'changes';
/* A local copy holds changes that were never saved to the folder or a file. */
const isUnsaved = d => d.savedAt ? d.savedAt !== d.updatedAt : d.shared ? d.shared.base !== d.updatedAt : true;

/* ---- findings: comments that don't belong to a check ---- */
const sevOf = it => SEV[it.rev.sev] ? it.rev.sev : 'must';
const newFinding = (d, o = {}) => ({ id: uid(), round: d.round, obj: '', where: '', text: '', sev: 'must', by: myWho() || revWho(d), at: nowIso(), dev: '', reply: '', rev: '', ...o });
/* Must-fix points that still stand: they hold the approval back. */
const blockers = d => [
  ...selItems(d).filter(([, i]) => i.rev.s === 'N' && sevOf(i) === 'must').map(([id]) => ({ id })),
  ...d.findings.filter(f => f.sev === 'must' && f.rev !== 'ok' && f.text.trim()),
];
/* Findings the developer still has to answer in this rework. */
const toAnswer = d => d.findings.filter(f => f.text.trim() && (f.sev === 'must' || f.sev === 'should') && f.rev !== 'ok');
/* Worth doing, but it did not hold the change back: listed on the approved document and shown the next time the object is reviewed. */
const followUps = d => [
  ...selItems(d).filter(([, i]) => i.rev.s === 'N' && sevOf(i) === 'should').map(([id, i]) => ({ id, text: i.rev.c, obj: '' })),
  ...d.findings.filter(f => f.sev === 'should' && f.rev !== 'ok' && f.text.trim()).map(f => ({ id: f.id, text: f.text, obj: f.obj, where: f.where })),
].map(f => ({ ...f, done: d.fuDone?.[f.id] || null }));

/* ---- the two halves of a review: used to put the developer's answers and the reviewer's marks together without asking ---- */
const devHalf = d => hash(stable({
  h: d.header, o: d.objects, b: d.backupOn ? d.backup : [], t: d.transports.map(t => [t.tr, t.system, t.note]),
  i: Object.entries(d.items).filter(([, i]) => i.sel && i.by !== 'rev').map(([id, i]) => [id, i.dev, i.reply || '']).sort((a, b) => a[0] < b[0] ? -1 : 1),
}));
const revHalf = d => hash(stable({
  st: d.stage, r: d.round, rv: d.review, a: d.assignee, ap: d.approvals, s: d.seen,
  t: d.transports.map(t => [!!t.checked, t.revNote]), q: d.qs.map(q => [q.id, q.rev]),
  i: Object.entries(d.items).filter(([, i]) => i.sel).map(([id, i]) => [id, i.rev, i.by]).sort((a, b) => a[0] < b[0] ? -1 : 1),
  f: d.findings.map(f => [f.id, f.obj, f.where, f.text, f.sev, f.rev]),
}));
const mergeLists = (a, b) => { const seen = new Set(), out = []; for (const x of [...a, ...b]) { const k = stable(x); if (!seen.has(k)) { seen.add(k); out.push(x); } } return out.sort((x, y) => (x.at || '').localeCompare(y.at || '')); };
/* Copy the developer's newer answers from one version of a review into another. Returns how many were new. */
function takeAnswers(into, from) {
  let n = 0;
  for (const q of from.qs) {
    const m = into.qs.find(x => x.id === q.id);
    if (!m) { if (q.ans.n) { into.qs.push(structuredClone(q)); n++; } continue; }
    if (q.ans.n > m.ans.n) { m.ans = structuredClone(q.ans); n++; }
    m.log = mergeLists(m.log, q.log);
  }
  if (n) { into.history = mergeLists(into.history, from.history); if (from.seals.devX) into.seals.devX = structuredClone(from.seals.devX); }
  return n;
}
/* theirs = the version in the folder. True when it only differs from what I started from by the developer's answers. */
const onlyAnswers = (theirs, mine) => !!mine.shared?.rev && theirs.round === mine.round && revHalf(theirs) === mine.shared.rev && devHalf(theirs) === mine.shared.dev;
const sharedMeta = (d, file) => ({ file, base: d.updatedAt, rev: revHalf(d), dev: devHalf(d) });
