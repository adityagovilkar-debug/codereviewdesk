/* ============================================================ team list (team.json in the shared folder)
   members: who is on the team (SAP ID + name) · owners: who may publish the checklist (empty = anyone)
   snippets: saved reviewer comments. Every change re-reads the file first and applies just that change. */
const TEAM_FILE = 'team.json';
const team = { members: [], owners: [], snippets: [], exists: false, mod: 0, by: '', at: '' };
function normTeam(j) {
  return {
    members: (j?.members || []).map(m => ({ id: String(m.id || '').trim().toUpperCase(), name: String(m.name || '').trim() })).filter(m => m.id),
    owners: (j?.owners || []).map(x => String(x).trim().toUpperCase()).filter(Boolean),
    snippets: (j?.snippets || []).map(s => ({ id: String(s.id || uid()), text: String(s.text || '').trim(), by: String(s.by || '') })).filter(s => s.text),
    by: j?.updatedBy || '', at: j?.updatedAt || '',
  };
}
async function syncTeam() {
  let f;
  try { f = await (await shared.handle.getFileHandle(TEAM_FILE)).getFile(); }
  catch (e) { if (e.name === 'NotFoundError') { Object.assign(team, normTeam({}), { exists: false, mod: 0 }); return; } throw e; }
  if (team.exists && team.mod === f.lastModified) return;
  try { Object.assign(team, normTeam(JSON.parse(await f.text())), { exists: true, mod: f.lastModified }); } catch { /* mid-sync */ }
}
async function teamOp(fn, msg) {
  if (!sharedOn()) { toast('Connect the shared folder first — the team list lives there.', true); return false; }
  try {
    let cur = normTeam({});
    try { cur = normTeam(JSON.parse(await (await (await shared.handle.getFileHandle(TEAM_FILE)).getFile()).text())); }
    catch (e) { if (e.name !== 'NotFoundError' && !(e instanceof SyntaxError)) throw e; }
    if (fn(cur) === false) return false;
    const body = { app: 'code-review-desk-team', schema: 1, members: cur.members, owners: cur.owners, snippets: cur.snippets, updatedAt: nowIso(), updatedBy: myId() };
    await writeText('', TEAM_FILE, JSON.stringify(body, null, 1));
    const f = await (await shared.handle.getFileHandle(TEAM_FILE)).getFile();
    Object.assign(team, normTeam(body), { exists: true, mod: f.lastModified });
    if (msg) toast(msg);
    return true;
  } catch (e) { toast(`Couldn’t update the team list: ${e.message}`, true); return false; }
}
const memberOf = id => team.members.find(m => sameId(m.id, id));
const knownId = id => !team.members.length || !id || !!memberOf(id);
const isOwner = id => !team.owners.length || team.owners.some(o => sameId(o, id));
const teamDl = () => `<datalist id="dl-team">${team.members.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</datalist>`;
const ownerNames = () => team.owners.map(o => memberOf(o)?.name || o).join(', ');
function allSnippets() { const out = []; for (const t of [...team.snippets.map(s => s.text), ...store.get('snippets', [])]) if (!out.includes(t)) out.push(t); return out; }
const snipDl = () => `<datalist id="dl-snip">${allSnippets().map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
/* Fill the matching name field when a known SAP ID is typed. */
const NAME_OF = { 'header.devId': 'header.devName', 'assignee.id': 'assignee.name', 'review.revId': 'review.revName' };

