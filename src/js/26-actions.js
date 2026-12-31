/* ============================================================ actions */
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
  newReview() { doc = newDoc(); ui.filter = ''; ui.selOnly = false; ui.collapsed = {}; go('dev'); },
  openFile() { $('#fileIn').value = ''; $('#fileIn').click(); },
  theme() { cycleTheme(); },
  openShared(el) { openShared(el.dataset.file); },
  openLocal(el) { openLocal(el.dataset.id); },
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
      <p class="small">The tool keeps <code>checklist.json</code>, a <code>reviews</code> folder and an <code>archive</code> folder inside it. Your browser will ask to allow editing — that’s expected.</p>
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
  sharedRefresh() { sharedRefresh().then(() => sharedOn() && toast('Up to date.')); },
  async sharedDisconnect() {
    if (!await confirmDlg('Disconnect the shared folder?', 'Nothing in the folder is changed or deleted. This browser keeps a copy of the current checklist, and you can reconnect any time.', 'Disconnect')) return;
    await idb.del('folder');
    await releaseLock();
    Object.assign(shared, { handle: null, name: '', status: 'off', reviews: [], scannedAt: '', error: '', tplExists: null, tplMeta: {}, newerTpl: false });
    Object.assign(team, normTeam({}), { exists: false, mod: 0 }); othersLocks = new Map();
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

  /* developer */
  addObj() { doc.objects.push({ name: '', type: '', note: '' }); touched(); render(); },
  delObj(el) { doc.objects.splice(+el.dataset.i, 1); touched(); render(); },
  toggleBackup() {
    doc.backupOn = !doc.backupOn;
    if (doc.backupOn && !doc.backup.length) doc.objects.filter(o => o.name).forEach(o => doc.backup.push({ object: o.name, system: TPL.systems[0] || '', dev: '', preprod: '', prod: '' }));
    if (doc.backupOn && !doc.backup.length) doc.backup.push({ object: '', system: TPL.systems[0] || '', dev: '', preprod: '', prod: '' });
    touched(); render();
  },
  addBk() { doc.backup.push({ object: '', system: doc.backup.at(-1)?.system || TPL.systems[0] || '', dev: '', preprod: '', prod: '' }); touched(); render(); },
  delBk(el) { doc.backup.splice(+el.dataset.i, 1); touched(); render(); },
  selItem(el) { const it = ensureItem(el.dataset.id); it.sel = el.checked; touched(); render(); },
  selSec(el) {
    const s = sectionsFor(doc).find(x => x.id === el.dataset.s);
    s.items.forEach(i => ensureItem(i.id).sel = el.checked);
    ui.collapsed[s.id] = false; touched(); render();
  },
  toggleSec(el, e) {
    if (e.target.closest('input')) return;
    const sec = el.closest('.sec'); const closed = !sec.classList.contains('closed');
    sec.classList.toggle('closed', closed); ui.collapsed[el.dataset.s] = closed;
  },
  selOnly() { ui.selOnly = !ui.selOnly; render(); },
  tickSug() {
    const sug = suggestedSecs(doc);
    sectionsFor(doc).filter(s => sug.has(s.id)).forEach(s => { s.items.forEach(i => ensureItem(i.id).sel = true); ui.collapsed[s.id] = false; });
    touched(); render(); toast('Ticked every check in the suggested sections — untick the ones that don’t apply.');
  },
  expandAll() { sectionsFor(doc).forEach(s => ui.collapsed[s.id] = false); render(); },
  collapseAll() { sectionsFor(doc).forEach(s => ui.collapsed[s.id] = true); render(); },
  devS(el) { const it = doc.items[el.dataset.id]; it.dev.s = it.dev.s === el.dataset.v ? '' : el.dataset.v; touched(); render(); },
  addTr() {
    doc.transports.push({ ...newTr(), system: doc.transports.at(-1)?.system || '' });
    touched(); render(); $(`[data-trin="${doc.transports.length - 1}"]`)?.focus();
  },
  delTr(el) { doc.transports.splice(+el.dataset.i, 1); touched(); render(); },
  tagDel(el) {
    const path = el.dataset.p, vals = splitList(getPath(doc, path));
    vals.splice(+el.dataset.i, 1); setPath(doc, path, vals.join(', '));
    paintTags(path); touched(); document.querySelector(`[data-tagin="${path}"]`)?.focus();
  },
  async recall() {
    const mine = !myId() || sameId(doc.header.devId, myId());
    if (!await confirmDlg('Recall from review?', `${mine ? '' : `You are not the developer of this review (${devWho(doc)}). `}It leaves the reviewer’s queue and becomes a draft again until it is sent again.${doc.review.revId ? ` Anything ${who(doc.review.revId, doc.review.revName)} saved so far stays in the file.` : ''}`, 'Recall')) return;
    const d = structuredClone(doc), at = nowIso();
    d.stage = 'draft'; d.updatedAt = at;
    d.history.push({ at, who: myWho() || devWho(d), role: 'Developer', action: `Recalled from review — round ${d.round}`, note: '' });
    const how = await persistReview(d, 'draft');
    if (!how) return;
    doc = d; saveLocal(true); render(); toast(how === 'shared' ? 'Recalled. It is a draft again — send it when you’re done.' : 'Recalled. Save and send the new file when you’re done.');
  },
  async saveDraft() {
    if (!devEditable(doc)) return;
    const d = structuredClone(doc);
    snapshot(d); stampTypeLabels(d); tidyTransports(d); d.template = { name: TPL.name, version: TPL.version };
    const how = await persistReview(d, d.stage === 'changes' ? 'in-rework' : 'draft');
    if (how) {
      doc.checklist = d.checklist; doc.shared = d.shared; doc.savedAt = d.savedAt; rememberDev(); saveLocal(true); paintChrome();
      toast(how === 'shared' ? `Draft saved to ${shared.name}.` : 'Draft saved.');
    }
  },
  async submit() {
    if (!devChecks(doc).filter(c => !c.soft).every(c => c.ok)) return toast('Finish the list on the right first.', true);
    const d = structuredClone(doc), at = nowIso(), resub = d.stage === 'changes';
    if (resub) {
      d.pastRounds.push({
        round: d.round, review: structuredClone(d.review),
        items: Object.fromEntries(selItems(d).filter(([, i]) => i.rev.s || i.rev.c).map(([id, i]) => [id, { s: i.rev.s, c: i.rev.c, reply: i.reply }])),
      });
      for (const i of Object.values(d.items)) { if (i.rev.s === 'N') i.rev = { s: '', c: '' }; i.reply = ''; }
      /* The fix may have gone into the same transports: the reviewer ticks them again, seeing which were checked before. */
      d.transports.forEach(t => { if (t.checked) t.checkedRound = d.round; t.checked = false; });
      d.review = { revId: d.review.revId, revName: d.review.revName, date: '', effort: '', verdict: '', comment: '' };
      d.round++; d.seals.rev = '';
    }
    d.stage = 'submitted'; d.updatedAt = at;
    stampTypeLabels(d); tidyTransports(d); d.template = { name: TPL.name, version: TPL.version };
    snapshot(d);
    d.history.push({ at, who: devWho(d), role: 'Developer', action: resub ? `Resubmitted — round ${d.round}` : 'Submitted for review', note: '' });
    d.seals.dev = devSealOf(d);
    const name = fileName(d, 'for-review');
    const how = await persistReview(d, 'for-review');
    if (!how) return;
    doc = d; rememberDev(); saveLocal(true); render();
    const reviewer = who(d.assignee.id, d.assignee.name);
    openDlg(how === 'shared'
      ? `<h2>Sent for review</h2>
        <p>Saved to <b class="mono">${esc(shared.name)}/reviews/${esc(d.shared.file)}</b>. It shows up under <b>Needs my review</b> for ${reviewer ? esc(reviewer) : 'the team'} once OneDrive has synced.</p>
        ${teamsMsgHtml(`Code review ready: ${d.header.ticket}${d.header.title ? ' — ' + d.header.title : ''}${d.round > 1 ? ` (round ${d.round})` : ''}. It's in Code Review Desk under "Needs my review".`)}
        <div class="dlg-act"><button class="btn" data-a="copyMsg">Copy message</button><button class="btn pri" data-a="closeDlg">Done</button></div>`
      : `<h2>Saved for review</h2>
      <p>Send <code>${esc(name)}</code> to your reviewer (Teams, email, shared drive).</p>
      <p>They open <b>Code Review Desk.html</b>, click <b>Open a file</b> and pick it. If they request changes you’ll get a file back — open it the same way.</p>
      <div class="dlg-act"><button class="btn pri" data-a="closeDlg">Done</button></div>`);
  },

  /* reviewer */
  revS(el) { const it = doc.items[el.dataset.id]; it.rev.s = it.rev.s === el.dataset.v ? '' : el.dataset.v; touched(); render(); },
  revFilter(el) { ui.revFilter = el.dataset.v; render(); },
  verdict(el) { doc.review.verdict = doc.review.verdict === el.dataset.v ? '' : el.dataset.v; touched(); render(); },
  trCheck(el) {
    doc.transports[+el.dataset.i].checked = el.checked;
    el.closest('.tri').classList.toggle('done', el.checked);
    const trs = trsOf(doc), c = $('#trCount'); if (c) c.textContent = `${trs.filter(t => t.checked).length} / ${trs.length} checked`;
    touched();
  },
  copyTr(el) { const t = doc.transports[+el.dataset.i].tr; copyText(t, 'Copied ' + t); },
  copyTrs() { copyText(trsOf(doc).map(t => t.tr).join('\n'), `Copied ${trsOf(doc).length} TR numbers`); },
  addMissed() {
    const secs = sectionsFor(doc).map(s => ({ ...s, items: s.items.filter(i => !doc.items[i.id]?.sel) })).filter(s => s.items.length);
    openDlg(`<h2>Add checks the developer missed</h2>
      <p>Checks you add are marked “added by reviewer”. Review them like any other; if you request changes, the developer self-reviews them too.</p>
      <input class="inp sans" type="search" placeholder="Filter…" oninput="const q=this.value.toLowerCase();document.querySelectorAll('#dlg .pk').forEach(p=>p.hidden=!p.textContent.toLowerCase().includes(q))">
      <div class="dlg-list">${secs.map(s => `<h4>${esc(s.title)}</h4>${s.items.map(i => `<label class="pk"><input type="checkbox" class="ck" style="--pen:var(--pen-5)" value="${esc(i.id)}"><span class="num">${i.n}</span><span>${esc(i.text)}</span></label>`).join('')}`).join('') || '<div class="empty"><span>Every check is already included.</span></div>'}</div>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="confirmMissed">Add selected</button></div>`, true);
  },
  confirmMissed() {
    const ids = $$('#dlg .pk input:checked').map(x => x.value);
    ids.forEach(id => { doc.items[id] = { sel: true, by: 'rev', addedRound: doc.round, dev: { s: '', c: '' }, rev: { s: '', c: '' }, reply: '' }; });
    snapshot(doc); closeDlg(); touched(); render();
    if (ids.length) toast(`Added ${ids.length} check${ids.length > 1 ? 's' : ''}.`);
  },
  unMissed(el) { delete doc.items[el.dataset.id]; snapshot(doc); touched(); render(); },
  async saveProgress() {
    if (view !== 'rev') return;
    const d = structuredClone(doc);
    const how = await persistReview(d, 'review-in-progress');
    if (how) { doc.shared = d.shared; doc.savedAt = d.savedAt; rememberRev(); saveLocal(true); paintChrome(); toast(how === 'shared' ? `Progress saved to ${shared.name}.` : 'Progress saved.'); }
  },
  async finish() {
    if (!revChecks(doc).filter(c => !c.soft).every(c => c.ok)) return toast('Finish the list on the right first.', true);
    const nN = selItems(doc).filter(([, i]) => i.rev.s === 'N').length;
    if (doc.review.verdict === 'approve' && nN && !await confirmDlg('Approve with findings?', `${nN} check${nN > 1 ? 's are' : ' is'} marked Not followed. Approve anyway?`, 'Approve anyway')) return;
    const d = structuredClone(doc), at = nowIso();
    d.stage = d.review.verdict === 'approve' ? 'approved' : 'changes'; d.updatedAt = at;
    snapshot(d);
    d.history.push({ at, who: revWho(d), role: 'Reviewer', action: d.stage === 'approved' ? `Approved — round ${d.round}` : `Changes requested — round ${d.round}`, note: d.review.comment });
    d.seals.rev = revSealOf(d);
    const name = fileName(d, d.stage === 'approved' ? 'approved' : 'changes-requested');
    const how = await persistReview(d, d.stage === 'approved' ? 'approved' : 'changes-requested');
    if (!how) return;
    const archived = how === 'shared' && d.stage === 'approved' ? await writeArchive(d) : '';
    doc = d; rememberRev(); saveLocal(true); go('report');
    const title = `${d.header.ticket}${d.header.title ? ' — ' + d.header.title : ''}`;
    const nFind = selItems(d).filter(([, i]) => i.rev.s === 'N').length;
    if (how === 'shared') return openDlg(d.stage === 'approved'
      ? `<h2>Review approved</h2><p>Saved to <b class="mono">${esc(shared.name)}</b>.${archived ? ` Archive copy: <b class="mono">archive/${esc(archived)}</b> — attach it on Confluence.` : ''}</p>
        ${teamsMsgHtml(`Code review approved: ${title} (round ${d.round}).${archived ? ` Archive: ${shared.name}/archive/${archived}` : ''}`)}
        <div class="dlg-act"><button class="btn" data-a="copyMsg">Copy message</button><button class="btn pri" data-a="closeDlg">Done</button></div>`
      : `<h2>Changes requested</h2><p>Saved to <b class="mono">${esc(shared.name)}</b>. It shows up for ${esc(devWho(d))} under <b>Changes requested on my work</b>.</p>
        ${teamsMsgHtml(`Changes requested on ${title} (round ${d.round}): ${nFind} finding${nFind === 1 ? '' : 's'}. It's in Code Review Desk under "Changes requested on my work".`)}
        <div class="dlg-act"><button class="btn" data-a="copyMsg">Copy message</button><button class="btn pri" data-a="closeDlg">Done</button></div>`);
    openDlg(d.stage === 'approved'
      ? `<h2>Review approved</h2><p>Saved <code>${esc(name)}</code>. Send it back to ${esc(devWho(d))}.</p><p>Whoever archives it can use <b>Copy for Confluence</b> and <b>Archive .html</b> on this page.</p><div class="dlg-act"><button class="btn pri" data-a="closeDlg">Done</button></div>`
      : `<h2>Changes requested</h2><p>Saved <code>${esc(name)}</code>. Send it back to ${esc(devWho(d))}. They open it, fix the flagged checks and resubmit.</p><div class="dlg-act"><button class="btn pri" data-a="closeDlg">Done</button></div>`);
  },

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

  /* team features */
  guide(el, e) {
    e.preventDefault();
    const id = el.dataset.id; ui.guideOpen[id] = !ui.guideOpen[id]; el.classList.toggle('on', ui.guideOpen[id]);
    const b = el.closest('.item')?.querySelector(`[data-guide="${CSS.escape(id)}"]`); if (b) b.hidden = !ui.guideOpen[id];
  },
  tplGuide(el) { ui.tplGuide[el.dataset.id] = !ui.tplGuide[el.dataset.id]; render(); },
  peek(el) { openShared(el.dataset.file); },
  remind(el) { const x = shared.reviews.find(r => r.file === el.dataset.file); if (x) copyText(reminderText(x), 'Reminder copied — paste it in Teams.'); },
  async exportCsv() { if (!sharedOn()) return; if (await download(`code-reviews_${todayLocal()}.csv`, reviewsCsv(), 'text/csv')) toast(`Exported ${pl(shared.reviews.length, 'review')}.`); },
  period(el) { ui.period = el.dataset.v; render(); },
  copyYear() { if (ui.yirId) copyText(yearText(ui.yirId, ui.yirYear, yearData(ui.yirId, ui.yirYear)), 'Year in review copied.'); },
  async claim() {
    doc.assignee = { id: myId(), name: myName() };
    if (!doc.review.revId || !sameId(doc.review.revId, myId())) { doc.review.revId = myId(); doc.review.revName = myName(); }
    touched(); render(); await A.saveProgress();
  },
  async withdraw() {
    const mine = !myId() || sameId(doc.header.devId, myId());
    const reason = await askReason('Withdraw this review?', `${mine ? '' : `You are not the developer of this review (${devWho(doc)}). `}It leaves every queue and is kept as “Withdrawn” with your reason. It can be restored as a draft later.`, 'Withdraw');
    if (!reason) return;
    const d = structuredClone(doc), at = nowIso();
    d.stage = 'withdrawn'; d.updatedAt = at;
    d.history.push({ at, who: myWho() || devWho(d), role: 'Developer', action: 'Withdrawn', note: reason });
    const how = await persistReview(d, 'withdrawn');
    if (!how) return;
    doc = d; saveLocal(true); go('report'); toast('Withdrawn. It is out of every queue.');
  },
  async restore() {
    if (!await confirmDlg('Restore as a draft?', 'It becomes an editable draft again, back in the developer’s drafts.', 'Restore')) return;
    const d = structuredClone(doc), at = nowIso();
    d.stage = 'draft'; d.updatedAt = at;
    d.history.push({ at, who: myWho() || devWho(d), role: 'Developer', action: 'Restored as a draft', note: '' });
    const how = await persistReview(d, 'draft');
    if (!how) return;
    doc = d; saveLocal(true); go('dev'); toast('Restored as a draft.');
  },
  async reopen() {
    const reason = await askReason('Reopen this approved review?', 'Use this when a problem turns up after approval. It goes back to the developer as “Changes requested”, with your reason added to the reviewer’s comment and the history. The earlier archive copy stays as it was.', 'Reopen');
    if (!reason) return;
    const d = structuredClone(doc), at = nowIso(), by = myWho() || 'Someone';
    d.stage = 'changes'; d.updatedAt = at; d.review.verdict = 'changes';
    d.review.comment = `${d.review.comment ? d.review.comment + '\n\n' : ''}Reopened after approval by ${by} on ${fmtDate(at)}: ${reason}`;
    d.history.push({ at, who: by, role: 'Reviewer', action: `Reopened after approval — round ${d.round}`, note: reason });
    d.seals.rev = revSealOf(d);
    const how = await persistReview(d, 'reopened');
    if (!how) return;
    doc = d; saveLocal(true); go(sameId(d.header.devId, myId()) ? 'dev' : 'report'); toast(`Reopened. It is with ${devWho(d)} again.`);
  },
  reasonOk() { const v = ($('#reasonIn')?.value || '').trim(); if (!v) return $('#reasonIn')?.focus(); const r = dlgResolve; dlgResolve = null; closeDlg(); r?.(v); },
  async saveSnippet(el) {
    const text = String(getPath(doc, el.dataset.p) || '').trim();
    if (!text) return toast('Type the comment first, then save it.', true);
    if (allSnippets().includes(text)) return toast('That comment is already saved.');
    if (sharedOn()) { await teamOp(t => { if (t.snippets.some(s => s.text === text)) return false; t.snippets.push({ id: uid(), text, by: myId() }); }, 'Saved for the whole team.'); }
    else { store.set('snippets', [...store.get('snippets', []), text]); toast('Saved in this browser.'); }
    const dl = $('#dl-snip'); if (dl) dl.innerHTML = allSnippets().map(t => `<option value="${esc(t)}">`).join('');
  },
  async addSnippet() {
    const text = ($('#snipNew')?.value || '').trim(); if (!text) return $('#snipNew')?.focus();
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

  /* checklist setup */
  tplToggle(el, e) {
    if (e.target.closest('input,button')) return;
    const sec = el.closest('.sec'); const c = !sec.classList.contains('closed');
    sec.classList.toggle('closed', c); ui.tplCollapsed[el.dataset.s] = c;
    if (!c) $$('.titem textarea', sec).forEach(autoGrow);
  },
  tplExpand(el) { TPL.sections.forEach(s => ui.tplCollapsed[s.id] = el.dataset.v === '1'); render(); },
  tplAddType() {
    TPL.objectTypes.push({ id: 'T' + uid().slice(-7).toUpperCase(), label: '', secs: [] });
    tplChanged(); $$('.trow input').at(-1)?.focus();
  },
  tplTypeMove(el) { if (moveIn(TPL.objectTypes, +el.dataset.i, +el.dataset.d)) tplChanged(); },
  async tplTypeDel(el) {
    const o = TPL.objectTypes[+el.dataset.i];
    if (o.label.trim() && !await confirmDlg('Delete object type?', `“${o.label}” will no longer be offered. Reviews that already use it keep its name.`, 'Delete')) return;
    TPL.objectTypes.splice(+el.dataset.i, 1); tplChanged();
  },
  tplTypeSec(el) {
    const o = TPL.objectTypes[+el.dataset.i], id = el.dataset.s;
    o.secs = o.secs.includes(id) ? o.secs.filter(x => x !== id) : TPL.sections.map(s => s.id).filter(x => x === id || o.secs.includes(x));
    saveTpl(); el.setAttribute('aria-pressed', o.secs.includes(id));
  },
  tplAddSec() {
    openDlg(`<h2>New section</h2>
      <label class="field"><span class="k">Section name</span><input class="inp sans" id="newSecName" placeholder="e.g. Workflow / BRF+"></label>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="tplAddSecGo">Add section</button></div>`);
    const inp = $('#newSecName'); inp.focus();
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') A.tplAddSecGo(); });
  },
  tplAddSecGo() {
    const title = ($('#newSecName')?.value || '').trim();
    if (!title) return $('#newSecName')?.focus();
    const id = newSectionId(title);
    TPL.sections.push({ id, title, next: 2, items: [{ id: `${id}-01`, text: '' }] });
    ui.tplCollapsed[id] = false; closeDlg(); tplChanged();
    $$('.sec').at(-1)?.querySelector('textarea')?.focus();
  },
  tplSecMove(el) { if (moveIn(TPL.sections, +el.dataset.i, +el.dataset.d)) tplChanged(); },
  async tplSecDel(el) {
    const s = TPL.sections[+el.dataset.i];
    if (!await confirmDlg('Delete section?', `“${s.title || 'Untitled section'}” and its ${s.items.length} checks will be removed from the checklist. Reviews already sent are not affected.`, 'Delete section')) return;
    TPL.sections.splice(+el.dataset.i, 1);
    TPL.objectTypes.forEach(o => o.secs = o.secs.filter(x => x !== s.id));
    tplChanged();
  },
  tplAddItem(el) {
    const si = +el.dataset.i, s = TPL.sections[si];
    s.items.push({ id: `${s.id}-${String(s.next).padStart(2, '0')}`, text: '' });
    s.next++; ui.tplCollapsed[s.id] = false; tplChanged();
    $(`[data-t="sections.${si}.items.${s.items.length - 1}.text"]`)?.focus();
  },
  tplItemMove(el) { if (moveIn(TPL.sections[+el.dataset.si].items, +el.dataset.i, +el.dataset.d)) tplChanged(); },
  async tplItemDel(el) {
    const items = TPL.sections[+el.dataset.si].items, it = items[+el.dataset.i];
    if (it.text.trim() && !await confirmDlg('Delete check?', `“${it.text.slice(0, 140)}${it.text.length > 140 ? '…' : ''}”`, 'Delete')) return;
    items.splice(+el.dataset.i, 1); tplChanged();
  },
  async tplExport() {
    const body = JSON.stringify({ app: 'code-review-desk-checklist', schema: 1, exportedAt: nowIso(), tpl: TPL }, null, 1);
    if (await download(`checklist_${safeName(TPL.name)}_v${safeName(TPL.version)}.json`, body, 'application/json')) toast('Checklist exported.');
  },
  async tplBake() {
    if (await download('Code Review Desk.html', bakedHTML(), 'text/html')) toast('Saved — share this copy of the tool with your team.');
  },
  async tplReset() {
    const sharedBase = BASE.source === 'shared';
    if (!await confirmDlg(sharedBase ? 'Discard unpublished changes?' : 'Reset to the built-in checklist?', 'Your changes in this browser will be discarded. Export the checklist first if you want to keep them.', sharedBase ? 'Discard' : 'Reset')) return;
    store.del('template');
    if (sharedBase && shared.newerTpl) { BASE.mod = 0; shared.newerTpl = false; TPL = structuredClone(BASE.tpl); await syncSharedTpl(true); }
    else TPL = structuredClone(BASE.tpl);
    render(); toast(sharedBase ? 'Showing the shared checklist.' : 'Back to the built-in checklist.');
  },
  async tplPublish() {
    if (!sharedOn()) return;
    if (!isOwner(myId())) return toast(`Only checklist owners can publish (${ownerNames()}). Export your changes and send them to an owner.`, true);
    try {
      let cur = null;
      try { const f = await (await shared.handle.getFileHandle(CHECKLIST_FILE)).getFile(); cur = { mod: f.lastModified, raw: JSON.parse(await f.text()) }; }
      catch (e) { if (e.name !== 'NotFoundError' && !(e instanceof SyntaxError)) throw e; }
      const changedUnderUs = cur && !(BASE.source === 'shared' && cur.mod === BASE.mod) && tplHash(normalizeTpl(cur.raw.tpl || cur.raw)) !== BASE.hash;
      const sameVersion = BASE.source === 'shared' && TPL.version === BASE.tpl.version;
      const ok = changedUnderUs
        ? await confirmDlg('The shared checklist has changed', `${cur.raw.publishedBy || 'Someone'} published a different version${cur.raw.publishedAt ? ' on ' + fmtWhen(cur.raw.publishedAt) : ''} since you loaded it. Publishing replaces it with yours.`, 'Publish anyway')
        : await confirmDlg('Publish checklist?', `Everyone connected to “${shared.name}” will use “${TPL.name}” v${TPL.version} for new reviews. Reviews already sent keep their wording.${sameVersion ? ' The version number is unchanged — consider bumping it first.' : ''}`, 'Publish');
      if (!ok) return;
      const body = { app: 'code-review-desk-checklist', schema: 1, publishedAt: nowIso(), publishedBy: myId(), tpl: TPL };
      await writeText('', CHECKLIST_FILE, JSON.stringify(body, null, 1));
      const f = await (await shared.handle.getFileHandle(CHECKLIST_FILE)).getFile();
      store.del('template'); store.del('template.stale');
      adoptSharedTpl(TPL, f.lastModified);
      Object.assign(shared, { tplExists: true, tplMeta: { publishedAt: body.publishedAt, publishedBy: body.publishedBy }, newerTpl: false });
      render(); toast('Checklist published to the shared folder.');
    } catch (e) { toast(`Couldn’t publish: ${e.message}`, true); }
  },
  tplRestoreStale() { const st = store.get('template.stale'); store.del('template.stale'); if (st?.tpl) { TPL = normalizeTpl(st.tpl); store.set('template', { tpl: TPL, basedOn: BASE.hash, savedAt: nowIso() }); } render(); },
  tplDropStale() { store.del('template.stale'); render(); },
};

