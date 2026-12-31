/* ============================================================ persistence */
let saveT;
function saveLocal(now) {
  clearTimeout(saveT);
  const go = () => { if (doc) store.set('draft.' + doc.id, doc); };
  now ? go() : (saveT = setTimeout(go, 300));
}
/* Local copies are a safety net only. Saved ones are dropped once approved or three weeks old, and at most
   30 saved copies are kept, so the browser's storage (shared with other offline tools) never fills up. */
function pruneLocal() {
  const all = store.keys('draft.').map(k => ({ k, d: store.get(k) }));
  const kept = [];
  for (const x of all) {
    if (!x.d || typeof x.d !== 'object') { store.del(x.k); continue; }
    const saved = !isUnsaved(x.d);
    if (saved && (x.d.stage === 'approved' || daysSince(x.d.updatedAt) > 21)) { store.del(x.k); continue; }
    kept.push({ ...x, saved });
  }
  kept.filter(x => x.saved).sort((a, b) => (b.d.updatedAt || '').localeCompare(a.d.updatedAt || '')).slice(30).forEach(x => store.del(x.k));
}
const localDocs = () => store.keys('draft.').map(k => store.get(k)).filter(d => d && d.id).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
const localUnsaved = () => localDocs().filter(d => isUnsaved(d) && daysSince(d.updatedAt) < 30 && !(doc && doc.id === d.id && DOC_VIEWS.includes(view)));
function rememberDev() {
  const h = doc.header;
  store.set('me', { ...store.get('me', {}), devId: h.devId, devName: h.devName, module: h.module, devSystem: h.devSystem, importSystem: h.importSystem });
}
function rememberRev() {
  store.set('rev', { revId: doc.review.revId, revName: doc.review.revName });
}

async function download(name, content, mime) {
  if (SELFTEST) { ST.saved.push({ name, content }); return true; }
  const blob = new Blob([content], { type: mime });
  if (window.showSaveFilePicker) {
    try {
      const ext = name.split('.').pop();
      const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: ext.toUpperCase() + ' file', accept: { [mime]: ['.' + ext] } }] });
      const w = await h.createWritable(); await w.write(blob); await w.close();
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
      /* fall through to a plain download */
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return true;
}

async function loadFile(file) {
  if (!file) return;
  let data;
  try {
    const text = await file.text();
    if (/\.html?$/i.test(file.name) || text.trimStart().startsWith('<')) {
      const m = text.match(/<script type="application\/json" id="crd-data">([\s\S]*?)<\/script>/);
      const t = text.match(/<script type="application\/json" id="crd-template">([\s\S]*?)<\/script>/);
      if (m) data = JSON.parse(m[1]);
      else if (t) data = { app: 'code-review-desk-checklist', tpl: JSON.parse(t[1]) };
      else throw new Error('no data');
    } else data = JSON.parse(text);
    if (data.app !== 'code-review-desk' && data.app !== 'code-review-desk-checklist') throw new Error('wrong app');
  } catch {
    toast(`“${file.name}” isn’t a Code Review Desk file.`, true);
    return;
  }
  if (data.app === 'code-review-desk-checklist') return importTpl(data.tpl, file.name);
  if (!data.savedAt) data.savedAt = data.updatedAt; /* a file that was just opened has nothing unsaved yet */
  /* A file that comes back with answers, while this browser holds newer review work on the same round: put them together. */
  const mine = store.get('draft.' + data.id);
  if (mine && mine.stage === 'submitted' && data.stage === 'submitted' && mine.round === data.round && (mine.updatedAt || '') !== (data.updatedAt || '') && !sameId(data.header?.devId, myId())) {
    const m = migrate(mine), n = takeAnswers(m, migrate(data));
    if (n) { m.updatedAt = nowIso(); openDocData(m); toast(`${pl(n, 'answer')} from ${devNick(m)} added to your review.`); return; }
  }
  openDocData(data);
}
/* Where a review opens: with whoever has to do something next. */
function firstView(d) {
  const mine = sameId(d.header.devId, myId());
  if (d.stage === 'submitted') return mine || (openQs(d).length && !myId()) ? 'dev' : 'rev';
  return { draft: 'dev', changes: 'dev', approved: 'report', withdrawn: 'report' }[d.stage] || 'dev';
}
/* A reviewer opening an unclaimed review gets their own ID filled in; never the developer, on their own work. */
function prepReview(d) {
  if (d.stage !== 'submitted' || d.review.revId || sameId(d.header.devId, myId())) return;
  const r = store.get('rev', {});
  d.review.revId = myId() || r.revId || ''; d.review.revName = myName() || r.revName || '';
}
function openDocData(data) {
  doc = migrate(data);
  prepReview(doc);
  Object.assign(ui, { filter: '', revFilter: 'all', collapsed: {}, rec: {}, cmt: {}, nf: null, newer: null, cur: '', openedAt: Date.now() });
  saveLocal(true);
  go(firstView(doc));
  toast(`Opened ${doc.header.ticket || 'review'} — ${STAGES[doc.stage].label}`);
}
