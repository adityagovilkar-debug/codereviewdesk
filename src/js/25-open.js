/* ============================================================ opening reviews */
async function openShared(file) {
  let data;
  try { data = await readShared(file); } catch (e) { return toast(`Couldn’t open ${file}: ${e.message}`, true); }
  const local = store.get('draft.' + data.id);
  /* Unsaved review work here, and the only news in the folder is the developer's answers: keep both. */
  if (local && isUnsaved(local) && local.shared?.base !== data.updatedAt && data.id === local.id) {
    const l = migrate(local), t = migrate(data);
    if (onlyAnswers(t, l)) { const n = takeAnswers(l, t); l.shared.base = data.updatedAt; l.shared.file = file; openDocData(l); if (n) toast(`${devNick(l)} answered ${pl(n, 'question')}. Your unsaved work is still here.`); return; }
  }
  if (local && local.shared?.base === data.updatedAt && isUnsaved(local) && (local.updatedAt || '') > (data.updatedAt || '')) {
    const c = await choiceDlg('You have unsaved edits', `This browser has changes to ${data.header?.ticket || 'this review'} from ${fmtWhen(local.updatedAt)} that were never saved to the shared folder.`,
      [{ label: 'Open the shared version', value: 'shared' }, { label: 'Continue my edits', value: 'local', primary: true }]);
    if (!c) return;
    if (c === 'local') return openDocData(local);
  }
  data.shared = sharedMeta(migrate(data), file);
  if (!data.savedAt) data.savedAt = data.updatedAt;
  openDocData(data);
}
async function openLocal(id) {
  const d = store.get('draft.' + id); if (!d) return;
  if (sharedOn() && d.shared?.file) {
    try {
      const cur = await readShared(d.shared.file);
      if (cur.id === d.id && cur.updatedAt !== d.shared.base) {
        const c = await choiceDlg('The shared folder has a newer version', `${cur.header?.ticket || 'This review'} was saved to the shared folder ${fmtWhen(cur.updatedAt)} (“${STAGES[cur.stage]?.label || cur.stage}”). This browser’s copy is older${isUnsaved(d) ? ' and has changes of its own' : ''}.`,
          [{ label: 'Keep my local copy', value: 'local' }, { label: 'Open the shared version', value: 'shared', primary: true }]);
        if (!c) return;
        if (c === 'shared') { cur.shared = sharedMeta(migrate(cur), d.shared.file); if (!cur.savedAt) cur.savedAt = cur.updatedAt; return openDocData(cur); }
      }
    } catch { /* not in the folder any more: use the local copy */ }
  }
  doc = migrate(d); Object.assign(ui, { filter: '', collapsed: {}, rec: {}, cmt: {}, nf: null, newer: null, cur: '', openedAt: Date.now() });
  go(firstView(doc));
}

