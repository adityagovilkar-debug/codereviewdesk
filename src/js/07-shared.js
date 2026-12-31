/* ============================================================ shared folder
   A Teams channel / SharePoint library synced to this PC by OneDrive. Layout inside the chosen folder:
     checklist.json   the team checklist (published from Checklist setup)
     reviews/*.json   one file per review, updated in place
     archive/*.html   archive copy of every approved review
     team.json, locks/, handbook/, suggestions/   see the files with those names */
const REVIEWS_DIR = 'reviews', ARCHIVE_DIR = 'archive', CHECKLIST_FILE = 'checklist.json';
const idb = {
  db: null,
  open() {
    return this.db ||= new Promise((res, rej) => {
      const r = indexedDB.open('code-review-desk', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async run(mode, fn) {
    if (SELFTEST) return undefined;
    try {
      const db = await this.open();
      return await new Promise((res, rej) => { const t = db.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); });
    } catch { return undefined; }
  },
  get(k) { return this.run('readonly', st => st.get(k)); },
  set(k, v) { return this.run('readwrite', st => st.put(v, k)); },
  del(k) { return this.run('readwrite', st => st.delete(k)); },
};
/* status: off | starting | unsupported | needs-permission | missing | connected */
const shared = { handle: null, name: '', status: 'off', reviews: [], scannedAt: '', scanning: false, error: '', tplExists: null, tplMeta: {}, newerTpl: false };
const sharedOn = () => shared.status === 'connected';

async function sharedInit() {
  if (!window.showDirectoryPicker) { shared.status = 'unsupported'; paintChrome(); if (view === 'home') render(); return; }
  const h = await idb.get('folder');
  if (!h) return;
  shared.handle = h; shared.name = h.name; shared.status = 'starting'; paintChrome(); if (view === 'home') render();
  const perm = h.queryPermission ? await h.queryPermission({ mode: 'readwrite' }) : 'granted';
  if (perm === 'granted') await sharedStart();
  else { shared.status = 'needs-permission'; render(); }
}
async function connectHandle(h) {
  shared.handle = h; shared.name = h.name; scanCache.clear();
  await idb.set('folder', h);
  await sharedStart();
  toast(`Connected to “${h.name}”.`);
}
async function sharedStart() {
  try {
    await shared.handle.getDirectoryHandle(REVIEWS_DIR, { create: true });
    shared.status = 'connected'; shared.error = '';
  } catch (e) {
    shared.status = e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'needs-permission' : 'missing';
    shared.error = e.message || String(e);
    render(); return;
  }
  render();
  await sharedRefresh(true);
}
async function sharedRefresh(quiet) {
  if (!sharedOn() || shared.scanning) return;
  const before = shared.status;
  shared.scanning = true; paintChrome();
  try {
    await syncSharedTpl(quiet);
    await syncTeam();
    shared.reviews = await scanReviews();
    await scanLocks();
    await syncHandbook();
    await syncSuggestions();
    shared.scannedAt = nowIso(); shared.error = '';
  } catch (e) {
    shared.error = e.message || String(e);
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') shared.status = 'needs-permission';
    else if (e.name === 'NotFoundError') shared.status = 'missing';
  }
  shared.scanning = false;
  if (shared.status !== before) render();
  else {
    paintChrome();
    if (view === 'home') paintShared();
    else if (['insights', 'team', 'handbook'].includes(view) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) render();
  }
}
async function syncSharedTpl(quiet) {
  let f;
  try { f = await (await shared.handle.getFileHandle(CHECKLIST_FILE)).getFile(); }
  catch (e) { if (e.name === 'NotFoundError') { shared.tplExists = false; return; } throw e; }
  shared.tplExists = true;
  if (BASE.source === 'shared' && BASE.mod === f.lastModified) return;
  let raw; try { raw = JSON.parse(await f.text()); } catch { return; /* mid-sync */ }
  const tpl = raw.tpl || raw;
  if (!Array.isArray(tpl.sections)) return;
  /* Don't swap the checklist out from under someone with unpublished edits; publishing will warn them instead. */
  if (BASE.source === 'shared' && tplIsCustom()) {
    shared.newerTpl = true;
    const st = $('#tplState'); if (st) st.innerHTML = tplStateHtml();
    return;
  }
  const prev = BASE.source === 'shared' ? BASE.hash : '';
  adoptSharedTpl(tpl, f.lastModified);
  shared.tplMeta = { publishedAt: raw.publishedAt || '', publishedBy: raw.publishedBy || '', log: Array.isArray(raw.log) ? raw.log : [] };
  shared.newerTpl = false;
  if (prev && prev !== BASE.hash && !quiet) toast('The shared checklist was updated.');
  if (view === 'checklist' && !document.activeElement?.dataset?.t) render();
}
const scanCache = new Map();
/* One entry per finished review round (earlier rounds + the current one once a verdict is in). */
function roundsOf(d) {
  const hist = d.history || [];
  const sentAt = r => (r === 1 ? hist.find(x => /^Submitted/.test(x.action || '')) : hist.find(x => (x.action || '').startsWith(`Resubmitted — round ${r}`)))?.at || '';
  const loose = r => (d.findings || []).filter(f => f.round === r && f.sev !== 'good' && f.text).map(f => ({ id: '', c: f.text, sev: f.sev, obj: f.obj || '', where: f.where || '' }));
  const one = (r, v, verdict, items) => ({
    round: r, revId: v?.revId || '', revName: v?.revName || '', date: v?.date || '', effort: parseFloat(v?.effort) || 0, verdict,
    startedAt: v?.startedAt || '', sentAt: sentAt(r), findings: [...items, ...loose(r)], good: (d.findings || []).filter(f => f.round === r && f.sev === 'good').length,
  });
  const rr = (d.pastRounds || []).map(p => one(p.round, p.review, p.review?.verdict || 'changes', Object.entries(p.items || {}).filter(([, x]) => x.s === 'N').map(([id, x]) => ({ id, c: x.c || '', sev: x.sev || '' }))));
  if ((d.stage === 'changes' || d.stage === 'approved' || (d.stage === 'withdrawn' && d.review?.verdict)) && d.review)
    rr.push(one(d.round || 1, d.review, d.stage === 'approved' ? 'approve' : 'changes', Object.entries(d.items || {}).filter(([, i]) => i.sel && i.rev?.s === 'N').map(([id, i]) => ({ id, c: i.rev.c || '', sev: i.rev.sev || '' }))));
  return rr;
}
function summarize(d, file) {
  const hist = d.history || [], last = re => [...hist].reverse().find(x => re.test(x.action || ''))?.at || '';
  const rounds = roundsOf(d), ap = Array.isArray(d.approvals) ? d.approvals : [];
  const devN = Object.entries(d.items || {}).filter(([, i]) => i.sel && i.dev?.s === 'N').map(([id]) => id);
  const need = new Set([...rounds.flatMap(r => r.findings.map(f => f.id)), ...devN]);
  const ck = {}; for (const c of d.checklist || []) if (need.has(c.id)) ck[c.id] = { t: c.text, s: c.secTitle || c.sec, n: c.n };
  const stage = STAGES[d.stage] ? d.stage : 'draft';
  const lastSubmittedAt = last(/^(Submitted|Resubmitted)/);
  const qs = qSummary(d), openQ = stage === 'submitted' ? qs.filter(q => q.st === 'out').length : 0;
  const latest = (...xs) => xs.filter(Boolean).sort().at(-1) || '';
  return {
    file, id: d.id, ticket: d.header?.ticket || '', title: d.header?.title || '', stage, round: d.round || 1,
    devId: d.header?.devId || '', devName: d.header?.devName || '', revId: d.review?.revId || '', revName: d.review?.revName || '',
    asgId: d.assignee?.id || '', asgName: d.assignee?.name || '', updatedAt: d.updatedAt || '', module: d.header?.module || '',
    objs: (d.objects || []).map(o => o.name).filter(Boolean), trs: (d.transports || []).map(t => t.tr).filter(Boolean),
    due: d.header?.due || '', emg: !!d.header?.emergency, qs, openQ, apIds: ap.map(a => a.id),
    /* first approvals, with the effort behind them: the round itself carries the second person's name */
    aps: [...(d.pastRounds || []).flatMap(p => p.approvals || []), ...ap].map(a => ({ id: a.id || '', name: a.name || '', date: a.date || '', effort: parseFloat(a.effort) || 0 })), startedAt: d.review?.startedAt || '',
    createdAt: d.createdAt || '', submittedAt: hist.find(x => /^Submitted/.test(x.action || ''))?.at || '', lastSubmittedAt,
    approvedAt: last(/^Approved/), withdrawnNote: [...hist].reverse().find(x => x.action === 'Withdrawn')?.note || '',
    waitSince: stage === 'submitted' ? (openQ ? last(/^Asked/) : latest(lastSubmittedAt, last(/^Answered/), last(/^First approval/))) || d.updatedAt
      : stage === 'changes' ? last(/^(Changes requested|Reopened)/) || d.updatedAt : d.updatedAt,
    rounds, devN, ck, ff: stage === 'approved' ? followUpsRaw(d) : [],
  };
}
const followUpsRaw = d => { try { return followUps(migrate(d)).map(f => ({ id: f.id, t: f.text, o: f.obj || '', done: !!f.done })); } catch { return []; } };
const openFf = x => (x.ff || []).filter(f => !f.done);
async function scanReviews() {
  const dir = await shared.handle.getDirectoryHandle(REVIEWS_DIR, { create: true });
  const found = [];
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !/\.json$/i.test(name) || name.startsWith('~')) continue;
    try {
      const f = await h.getFile();
      let c = scanCache.get(name);
      if (!c || c.mod !== f.lastModified || c.size !== f.size) {
        const d = JSON.parse(await f.text());
        if (d.app !== 'code-review-desk') continue;
        c = { mod: f.lastModified, size: f.size, sum: summarize(d, name) };
        scanCache.set(name, c);
      }
      found.push(c.sum);
    } catch { /* still syncing, or not a review file */ }
  }
  /* OneDrive keeps conflicting edits as extra copies of the same review: show the newest, flag the rest. */
  const byId = new Map();
  for (const x of found) byId.set(x.id, [...(byId.get(x.id) || []), x]);
  return [...byId.values()].map(list => {
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { ...list[0], copies: list.slice(1).map(x => x.file) };
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
async function readShared(file) {
  const dir = await shared.handle.getDirectoryHandle(REVIEWS_DIR);
  return JSON.parse(await (await (await dir.getFileHandle(file)).getFile()).text());
}
async function writeText(dirName, file, text) {
  const dir = dirName ? await shared.handle.getDirectoryHandle(dirName, { create: true }) : shared.handle;
  const w = await (await dir.getFileHandle(file, { create: true })).createWritable();
  await w.write(text); await w.close();
}
/* The version in the folder right now, or null (no folder, or not saved there yet). */
async function freshDoc(d) {
  if (!sharedOn() || !d.shared?.file) return null;
  try {
    const cur = migrate(await readShared(d.shared.file));
    if (cur.id !== d.id) return null;
    cur.shared = sharedMeta(cur, d.shared.file); cur.savedAt = cur.updatedAt;
    return cur;
  } catch { return null; }
}
let tookAnswers = 0; /* answers picked up from the folder by the last save */
/* Save a review into reviews/. Returns false if the user backs out of a conflict. */
async function writeShared(d) {
  let file = d.shared?.file || `${safeName(d.header.ticket)}_${d.id.slice(-6)}.json`;
  let existing = null; tookAnswers = 0;
  try { existing = await readShared(file); } catch (e) { if (e.name !== 'NotFoundError' && !(e instanceof SyntaxError)) throw e; }
  if (existing && existing.id !== d.id) { file = `${safeName(d.header.ticket)}_${d.id}.json`; existing = null; }
  /* The developer answered a question while this review was open here: both parts fit together. */
  if (existing && existing.updatedAt !== d.shared?.base) {
    const theirs = migrate(existing);
    if (onlyAnswers(theirs, d)) { tookAnswers = takeAnswers(d, theirs); existing = null; }
  }
  if (existing && existing.updatedAt !== d.shared?.base) {
    const whoSaved = existing.history?.at(-1)?.who || 'Someone';
    const ok = await confirmDlg('Someone else saved this review',
      `The shared copy was changed ${fmtWhen(existing.updatedAt)} (now “${STAGES[existing.stage]?.label || existing.stage}”, last action by ${whoSaved}). Saving replaces their version with yours.`, 'Replace theirs');
    if (!ok) return false;
  }
  d.shared = sharedMeta(d, file);
  await writeText(REVIEWS_DIR, file, JSON.stringify(d, null, 1));
  scanCache.delete(file);
  return true;
}
/* Save to the shared folder when connected, otherwise as a file. Returns 'shared' | 'file' | false. */
async function persistReview(d, suffix) {
  d.savedAt = d.updatedAt;
  if (sharedOn()) {
    try {
      if (!await writeShared(d)) return false;
      /* show the new state at once; the next folder scan confirms it */
      const sum = { ...summarize(d, d.shared.file), copies: [] }, k = shared.reviews.findIndex(x => x.id === d.id);
      if (k >= 0) shared.reviews[k] = { ...sum, copies: shared.reviews[k].copies || [] }; else shared.reviews.unshift(sum);
      setTimeout(() => sharedRefresh(true), 50); return 'shared';
    }
    catch (e) { toast(`Couldn’t save to the shared folder (${e.message}). Saving a file instead.`, true); delete d.shared; }
  }
  return await download(fileName(d, suffix), JSON.stringify(d, null, 1), 'application/json') ? 'file' : false;
}
async function writeArchive(d) {
  try { const name = fileName(d, 'code-review', 'html'); await writeText(ARCHIVE_DIR, name, standaloneHTML(d)); return name; }
  catch (e) { toast(`The review is saved, but the archive copy couldn’t be written (${e.message}). Use “Archive .html” on the Document page.`, true); return ''; }
}
const teamsMsgHtml = text => `<div class="lbl" style="margin:14px 0 6px">Let them know on Teams</div><div class="msgbox" id="msgText">${esc(text)}</div>`;
function queues(me) {
  const R = shared.reviews;
  return {
    /* Unassigned reviews show for everyone until someone saves a review on it; after that only for them.
       Whoever gave the first approval doesn't get it again. Those waiting for the developer's answers come last. */
    review: R.filter(x => x.stage === 'submitted' && !sameId(x.devId, me) && !x.apIds?.some(a => sameId(a, me)) && (sameId(x.asgId, me) || sameId(x.revId, me) || (!x.asgId && !x.revId)))
      .sort((a, b) => (a.openQ ? 1 : 0) - (b.openQ ? 1 : 0)),
    back: R.filter(x => sameId(x.devId, me) && (x.stage === 'changes' || x.openQ)),
    drafts: R.filter(x => x.stage === 'draft' && sameId(x.devId, me)),
    waiting: R.filter(x => x.stage === 'submitted' && !x.openQ && sameId(x.devId, me)),
    follow: R.filter(x => x.stage === 'approved' && sameId(x.devId, me) && openFf(x).length),
  };
}
const waitingCount = () => { const me = myId(); if (!me || !sharedOn()) return 0; const q = queues(me); return q.review.filter(x => !x.openQ).length + q.back.length; };

/* An open review follows the shared copy, so the other side's changes appear without closing it. */
let followBusy = false;
async function followOpenDoc() {
  if (followBusy || !doc || !sharedOn() || !doc.shared?.file || !DOC_VIEWS.includes(view) || $('#dlg').open) return;
  followBusy = true;
  try {
    const cur = await freshDoc(doc);
    if (!cur || !doc || doc.id !== cur.id || cur.updatedAt === doc.shared.base || $('#dlg').open) return;
    const last = cur.history.at(-1), by = last?.who || 'Someone';
    if (!isUnsaved(doc)) { doc = cur; prepReview(doc); ui.newer = null; saveLocal(true); render(); toast(last ? `Updated: ${last.action.replace(/ — round \d+$/, '').toLowerCase()} (${by}).` : 'Updated from the shared folder.'); return; }
    if (onlyAnswers(cur, doc)) {
      const n = takeAnswers(doc, cur); doc.shared.base = cur.updatedAt; saveLocal(true); render();
      if (n) toast(`${devNick(doc)} answered ${pl(n, 'question')}.`);
      return;
    }
    /* The developer is typing answers while the reviewer saves: keep the reviewer's version and put the typed answers back in. */
    if (doc.stage === 'submitted' && cur.stage === 'submitted' && cur.round === doc.round && devHalf(cur) === doc.shared.dev && sameId(doc.header.devId, myId())) {
      keepTyped(cur, doc); doc = cur; saveLocal(true); render(); return;
    }
    if (ui.newer?.at !== cur.updatedAt) { ui.newer = { id: cur.id, by, at: cur.updatedAt, stage: cur.stage, action: last?.action || '' }; render(); }
  } finally { followBusy = false; }
}
function keepTyped(into, from) {
  for (const q of from.qs) { const m = into.qs.find(x => x.id === q.id); if (m && m.ans.n === q.ans.n && qState(m) === 'out') { m.ans.v = q.ans.v; m.ans.c = q.ans.c; if (q.t) m.t = q.t; } }
  into.updatedAt = nowIso();
}
