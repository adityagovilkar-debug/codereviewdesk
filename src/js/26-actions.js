/* ============================================================ actions: everything a button can do (data-a="name")
   This file: navigation, folder, document, team. 26b: a review going back and forth. 26c: checklist and handbook. */
const A = {
  nav(el) { go(el.dataset.v); },
  palette() { openPalette(); },
  who() { askIdentity(); },
  saveWho() {
    const id = ($('#idId')?.value || '').trim().toUpperCase(), name = ($('#idName')?.value || '').trim();
    if (!id) return $('#idId')?.focus();
    const join = $('#idJoin')?.checked;
    store.set('whoami', id); store.set('whoname', name); closeDlg(); render(); toast(`Hello${name ? ', ' + name : ''} — your queue uses ${id}.`);
    if (join && sharedOn() && !memberOf(id)) teamOp(t => { if (!t.members.some(m => sameId(m.id, id))) t.members.push({ id, name }); }, 'Added you to the team list.').then(() => render());
  },
  folderPill() {
    if (shared.status === 'needs-permission') return A.sharedReconnect();
    if (shared.status === 'off' || shared.status === 'missing') return shared.status === 'off' ? A.sharedConnect() : go('home');
    go('home');
  },
  newReview() { doc = newDoc(); Object.assign(ui, { filter: '', selOnly: false, collapsed: {}, rec: {}, cmt: {}, nf: null, newer: null, cur: '' }); go('dev'); },
  openFile() { $('#fileIn').value = ''; $('#fileIn').click(); },
  theme() { cycleTheme(); },
  openShared(el) { openShared(el.dataset.file); },
  openLocal(el) { openLocal(el.dataset.id); },
  peek(el) { openShared(el.dataset.file); },
  /* scroll to a part of the page; a field gets the cursor as well */
  jump(el) {
    const t = document.getElementById(el.dataset.to); if (!t) return;
    t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: t.matches('input,select,textarea') ? 'center' : 'start' });
    if (t.matches('input,select,textarea')) t.focus({ preventScroll: true });
  },
  copyText(el) { copyText(el.dataset.v, `Copied ${el.dataset.v}`); },
  async delDraft(el) {
    const d = store.get('draft.' + el.dataset.id);
    if (!await confirmDlg('Forget this local copy?', d && isUnsaved(d) ? 'It has changes that were never saved to the folder or a file — they will be lost.' : 'It only removes the copy kept in this browser. The saved review is not affected.', 'Forget')) return;
    store.del('draft.' + el.dataset.id); if (doc?.id === el.dataset.id) doc = null; render();
  },

  sharedConnect() {
    if (!window.showDirectoryPicker) return toast('This browser can’t use folders. Open the tool in Microsoft Edge or Chrome.', true);
    openDlg(`<h2>Connect a shared Teams folder</h2>
      <ol class="steps">
        <li>In Teams, open the channel’s <b>Files</b> (or the SharePoint library) and click <b>Sync</b> — or <b>Add shortcut to My files</b>. It then appears in File Explorer under your company’s OneDrive.</li>
        <li>Create a folder there for code reviews, e.g. <b>Code Reviews</b>, if the team doesn’t have one yet.</li>
        <li>Choose that folder below. Everyone on the team connects to the same one.</li>
      </ol>
      <p class="small">The tool keeps the checklist, the reviews, their archive copies and the handbook inside it. Your browser will ask to allow editing — that’s expected.</p>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="sharedPick">Choose folder…</button></div>`);
  },
  async sharedPick() {
    let h;
    try { h = await window.showDirectoryPicker({ id: 'crd-shared', mode: 'readwrite' }); }
    catch (e) { if (e.name !== 'AbortError') toast(e.message, true); return; }
    closeDlg();
    await connectHandle(h);
  },
  async sharedReconnect() {
    if (!shared.handle) return;
    try {
      const p = await shared.handle.requestPermission({ mode: 'readwrite' });
      if (p === 'granted') await sharedStart(); else toast('Access to the folder was not allowed.', true);
    } catch (e) { toast(e.message, true); }
  },
  sharedRetry() { sharedStart(); },
  sharedRefresh() { sharedRefresh().then(async () => { await followOpenDoc(); if (sharedOn()) toast('Up to date.'); }); },
  async sharedDisconnect() {
    if (!await confirmDlg('Disconnect the shared folder?', 'Nothing in the folder is changed or deleted. This browser keeps a copy of the current checklist, and you can reconnect any time.', 'Disconnect')) return;
    await idb.del('folder');
    await releaseLock();
    Object.assign(shared, { handle: null, name: '', status: 'off', reviews: [], scannedAt: '', error: '', tplExists: null, tplMeta: {}, newerTpl: false });
    Object.assign(team, normTeam({}), { exists: false, mod: 0 }); othersLocks = new Map();
    Object.assign(hb, { entries: [], s4: {} }); hb.mods.clear(); sugg.list = []; sugg.mods.clear();
    BASE = { tpl: normalizeTpl(BUILTIN_TPL), hash: BUILTIN_HASH, source: 'builtin', mod: 0 };
    if (tplIsCustom()) store.set('template', { tpl: TPL, basedOn: BUILTIN_HASH, savedAt: nowIso() });
    go('home');
  },
  sharedStage(el) { ui.sharedStage = el.dataset.v; paintShared(); },
  copyMsg() { copyText($('#msgText')?.textContent || '', 'Message copied — paste it in Teams.'); },
  closeDlg() { closeDlg(); },
  dlgYes() { const r = dlgResolve; dlgResolve = null; closeDlg(); r?.(true); },
  dlgNo() { const r = dlgResolve; dlgResolve = null; closeDlg(); r?.(false); },
  dlgPick(el) { const r = dlgResolve; dlgResolve = null; closeDlg(); r?.(el.dataset.v); },
  reasonOk() { const v = ($('#reasonIn')?.value || '').trim(); if (!v) return $('#reasonIn')?.focus(); const r = dlgResolve; dlgResolve = null; closeDlg(); r?.(v); },

  /* document */
  print() { window.print(); },
  async copyRich() {
    const html = `<style>${REPORT_CSS}</style>` + reportHTML(doc);
    const sheet = $('#sheet');
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([sheet.innerText], { type: 'text/plain' }),
      })]);
      toast('Copied — paste into the Confluence page.');
    } catch {
      const range = document.createRange(); range.selectNodeContents(sheet);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      const ok = document.execCommand('copy'); sel.removeAllRanges();
      toast(ok ? 'Copied — paste into the Confluence page.' : 'Copy was blocked — select the document and press Ctrl+C.', !ok);
    }
  },
  copyWiki() { copyText(wikiMarkup(doc), 'Wiki markup copied — in Confluence use Insert › Markup.'); },
  async dlHtml() { if (await download(fileName(doc, doc.stage === 'approved' ? 'code-review' : STAGES[doc.stage].stamp.toLowerCase().replace(/\s+/g, '-'), 'html'), standaloneHTML(doc), 'text/html')) toast('Archive saved.'); },
  async dlJson() { if (await download(fileName(doc, doc.stage === 'approved' ? 'approved' : doc.stage), JSON.stringify(doc, null, 1), 'application/json')) toast('Saved a copy.'); },
  copyFollow() {
    const l = followUps(doc).filter(f => !f.done);
    copyText(`Follow-ups from code review ${doc.header.ticket}${doc.header.title ? ' — ' + doc.header.title : ''}:\n${l.map(f => `- ${f.obj ? f.obj + ': ' : ''}${f.text}`).join('\n')}`, `Copied ${pl(l.length, 'follow-up')}.`);
  },
  /* Ticked off after the approval: written into the review, outside of what its fingerprints cover. */
  async fuDone(el) {
    const x = shared.reviews.find(r => r.file === el.dataset.file); if (!x) return;
    const d = await freshDoc({ id: x.id, shared: { file: x.file } });
    const f = d && followUps(d).find(z => z.id === el.dataset.id);
    if (!f) return toast('That review could not be read. Try again in a moment.', true);
    const at = nowIso();
    (d.fuDone ||= {})[f.id] = { at, by: myWho() || 'Someone' };
    d.updatedAt = at; d.history.push({ at, who: myWho() || 'Someone', role: sameId(d.header.devId, myId()) ? 'Developer' : 'Team', action: 'Follow-up done', note: f.text });
    if (!await persistReview(d, 'approved')) return;
    if (doc?.id === d.id) doc = d;
    render(); toast('Done. It is noted on the review.');
  },

  /* team */
  guide(el, e) {
    e.preventDefault();
    const id = el.dataset.id; ui.guideOpen[id] = !ui.guideOpen[id]; el.classList.toggle('on', ui.guideOpen[id]);
    const b = el.closest('.item')?.querySelector(`[data-guide="${CSS.escape(id)}"]`); if (b) b.hidden = !ui.guideOpen[id];
  },
  houseTog(el) { store.set('houseOpen', !el.parentElement.open); },
  remind(el, e) { e?.stopPropagation(); const x = shared.reviews.find(r => r.file === el.dataset.file); if (x) copyText(reminderText(x), 'Reminder copied — paste it in Teams.'); },
  async exportCsv() { if (!sharedOn()) return; if (await download(`code-reviews_${todayLocal()}.csv`, reviewsCsv(), 'text/csv')) toast(`Exported ${pl(shared.reviews.length, 'review')}.`); },
  period(el) { ui.period = el.dataset.v; render(); },
  copyYear() { if (ui.yirId) copyText(yearText(ui.yirId, ui.yirYear, yearData(ui.yirId, ui.yirYear)), 'Year in review copied.'); },
  async saveSnippet(el) {
    const text = String(getPath(doc, el.dataset.p) || '').trim();
    if (!text) return toast('Type the comment first, then save it.', true);
    if (allSnippets().includes(text)) return toast('That comment is already saved.');
    if (sharedOn()) { await teamOp(t => { if (t.snippets.some(s => s.text === text)) return false; t.snippets.push({ id: uid(), text, by: myId() }); }, 'Saved for the whole team.'); }
    else { store.set('snippets', [...store.get('snippets', []), text]); toast('Saved in this browser.'); }
    const dl = $('#dl-snip'); if (dl) dl.innerHTML = allSnippets().map(t => `<option value="${esc(t)}">`).join('');
  },
  async addSnippet() {
    const el = $('#snipNew'), text = (el?.value || '').trim(); if (!text) return el?.focus();
    el.value = '';
    if (sharedOn()) await teamOp(t => { if (t.snippets.some(s => s.text === text)) return false; t.snippets.push({ id: uid(), text, by: myId() }); }, 'Saved.');
    else store.set('snippets', [...store.get('snippets', []).filter(x => x !== text), text]);
    render();
  },
  async delSnippet(el) {
    const id = el.dataset.id;
    if (sharedOn()) await teamOp(t => { t.snippets = t.snippets.filter(s => s.id !== id); });
    else { const l = store.get('snippets', []); l.splice(+id.slice(1), 1); store.set('snippets', l); }
    render();
  },
  async addMember() {
    const id = ($('#tmId')?.value || '').trim().toUpperCase(), name = ($('#tmName')?.value || '').trim();
    if (!id) return $('#tmId')?.focus();
    $('#tmId').value = ''; $('#tmName').value = '';
    await teamOp(t => { const m = t.members.find(x => sameId(x.id, id)); if (m) m.name = name || m.name; else t.members.push({ id, name }); }, memberOf(id) ? 'Updated.' : `Added ${name || id}.`);
    render(); $('#tmId')?.focus();
  },
  async delMember(el) {
    const m = memberOf(el.dataset.id);
    if (!await confirmDlg('Remove from the team list?', `${who(m?.id, m?.name)} will no longer be suggested. Their reviews are not affected.`, 'Remove')) return;
    await teamOp(t => { t.members = t.members.filter(x => !sameId(x.id, el.dataset.id)); t.owners = t.owners.filter(x => !sameId(x, el.dataset.id)); }, 'Removed.');
    render();
  },
  async toggleOwner(el) {
    const id = el.dataset.id;
    await teamOp(t => { t.owners = t.owners.some(o => sameId(o, id)) ? t.owners.filter(o => !sameId(o, id)) : [...t.owners, id]; });
    render();
  },
  async joinTeam() { await teamOp(t => { if (!t.members.some(m => sameId(m.id, myId()))) t.members.push({ id: myId(), name: myName() }); }, 'Added you to the team list.'); render(); },
};
