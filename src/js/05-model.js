/* ============================================================ model */
let doc = null;
let view = 'home';
const ui = { filter: '', selOnly: false, collapsed: {}, revFilter: 'all', tplCollapsed: {}, sharedQ: '', sharedStage: 'open', period: '365', yirId: '', yirYear: '', guideOpen: {}, tplGuide: {} };

function newDoc() {
  const me = store.get('me', {});
  return {
    app: 'code-review-desk', schema: 2, id: uid(),
    template: { name: TPL.name, version: TPL.version },
    stage: 'draft', round: 1, createdAt: nowIso(), updatedAt: nowIso(),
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
  for (const k of ['objects', 'backup', 'checklist', 'history', 'pastRounds']) if (!Array.isArray(out[k])) out[k] = [];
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
  return out;
}
function newTr() { return { tr: '', system: '', note: '', checked: false, revNote: '' }; }
const trsOf = d => (d.transports || []).filter(t => t.tr.trim());
/* Before a developer save: drop empty rows, tidy TR numbers, default the source system to the first development system. */
function tidyTransports(d) {
  const src = splitList(d.header.devSystem)[0] || '';
  d.transports = d.transports.filter(t => t.tr.trim() || t.note.trim()).map(t => ({ ...t, tr: t.tr.trim().toUpperCase(), system: t.system.trim() || src }));
  if (d.schema < 2) { d.schema = 2; d.header.transports = ''; }
}
const TR_RE = /\b[A-Z0-9]{3}K\d{6}\b/gi;
const ensureItem = id => (doc.items[id] ||= { sel: false, by: 'dev', dev: { s: '', c: '' }, rev: { s: '', c: '' }, reply: '' });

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
const suggestedSecs = d => new Set(d.objects.flatMap(o => TPL.objectTypes.find(t => t.id === o.type)?.secs || []));
const devWho = d => who(d.header.devId, d.header.devName) || 'Developer';
const revWho = d => who(d.review.revId, d.review.revName) || 'Reviewer';
const safeName = s => String(s || '').trim().replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled';
const fileName = (d, suffix, ext = 'json') => `CR_${safeName(d.header.ticket)}_R${d.round}_${suffix}.${ext}`;
function totalEffort(d) {
  const n = [...d.pastRounds.map(r => r.review?.effort), d.review.effort].map(x => parseFloat(x)).filter(x => !isNaN(x));
  return n.length ? +n.reduce((a, b) => a + b, 0).toFixed(2) : '';
}
function tabsFor(d) {
  return { dev: d.stage !== 'approved' && d.stage !== 'withdrawn', rev: d.stage === 'submitted', report: true };
}
/* The developer's half is only editable while it is theirs: as a draft, or after changes were requested.
   While a review is with the reviewer it is read-only until someone recalls it. */
const devEditable = d => d.stage === 'draft' || d.stage === 'changes';
/* A local copy holds changes that were never saved to the folder or a file. */
const isUnsaved = d => d.savedAt ? d.savedAt !== d.updatedAt : d.shared ? d.shared.base !== d.updatedAt : true;

