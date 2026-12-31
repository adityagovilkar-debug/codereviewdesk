/* ============================================================ presence ("who has this open")
   locks/<reviewId>__<USER>.json, rewritten every 45 s while the review is open for editing or reviewing.
   Advisory only: it never blocks anyone, it just tells colleagues. */
const LOCKS_DIR = 'locks', LOCK_TTL = 180000, LOCK_HB = 45000;
let myLock = null, othersLocks = new Map();
const lockFile = (id, who) => `${id}__${safeName(who)}.json`;
async function writeLock() {
  if (!myLock || !sharedOn()) return;
  try { await writeText(LOCKS_DIR, lockFile(myLock.id, myLock.by), JSON.stringify({ id: myLock.id, by: myLock.by, name: myName(), mode: myLock.mode, ticket: myLock.ticket, at: myLock.at, hb: nowIso() })); } catch { /* the folder may be busy syncing */ }
}
async function releaseLock() {
  if (!myLock) return;
  const l = myLock; myLock = null; clearInterval(l.timer);
  try { await (await shared.handle.getDirectoryHandle(LOCKS_DIR)).removeEntry(lockFile(l.id, l.by)); } catch { /* already gone */ }
}
function syncLock() {
  const want = doc && sharedOn() && myId() && ((view === 'rev' && doc.stage === 'submitted') || (view === 'dev' && devEditable(doc))) ? (view === 'rev' ? 'review' : 'edit') : null;
  if (!want) { if (myLock) releaseLock(); return; }
  if (myLock && myLock.id === doc.id && myLock.mode === want) return;
  const go = async () => { await releaseLock(); myLock = { id: doc.id, by: myId(), mode: want, ticket: doc.header.ticket, at: nowIso() }; await writeLock(); myLock && (myLock.timer = setInterval(writeLock, LOCK_HB)); };
  go();
}
async function scanLocks() {
  const map = new Map();
  let dir; try { dir = await shared.handle.getDirectoryHandle(LOCKS_DIR); } catch { othersLocks = map; return; }
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !name.endsWith('.json')) continue;
    try {
      const f = await h.getFile(), j = JSON.parse(await f.text());
      const age = Date.now() - Date.parse(j.hb || 0);
      if (age > 864e5) { dir.removeEntry(name).catch(() => {}); continue; } /* tidy locks left by crashed sessions */
      if (age > LOCK_TTL || sameId(j.by, myId())) continue;
      map.set(j.id, [...(map.get(j.id) || []), j]);
    } catch { /* partly synced */ }
  }
  othersLocks = map;
}
const lockText = l => `${l.name || l.by} ${l.mode === 'review' ? 'is reviewing' : 'is editing'}`;
const lockBadge = id => (othersLocks.get(id) || []).map(l => `<span class="kb lockk" title="Opened ${esc(fmtWhen(l.at))} — still open"><i></i>${esc(lockText(l))}</span>`).join(' ');
function lockBanner(d) {
  const ls = othersLocks.get(d.id) || [];
  if (!ls.length) return '';
  return `<div class="banner" style="--pen:var(--pen-4)"><span class="ic"></span><span><b>${ls.map(l => esc(lockText(l))).join(' and ')} this review right now</b> (open since ${ls.map(l => new Date(l.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })).join(', ')}). Check with them before you change it, so neither of you loses work.</span><span></span></div>`;
}

