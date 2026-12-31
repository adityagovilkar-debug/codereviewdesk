/* ============================================================ a review going back and forth
   Developer: fill in, send, answer questions, answer findings, recall, withdraw.
   Reviewer: agree or ask back, mark checks, write findings, approve (once or twice) or send back.
   Whatever changes the stage starts from the newest copy in the folder, so nobody's half gets lost. */
const reviewTitle = d => `${d.header.ticket}${d.header.title ? ' — ' + d.header.title : ''}`;
const historyLine = (d, at, whoText, role, action, note = '') => d.history.push({ at, who: whoText, role, action, note });
/* the first save, question or verdict of a round is when the review started */
const startRound = (d, at) => { if (!d.review.startedAt) d.review.startedAt = at; };
const okDlg = (title, body, msg) => openDlg(`<h2>${title}</h2>${body}${msg ? teamsMsgHtml(msg) : ''}<div class="dlg-act">${msg ? '<button class="btn" data-a="copyMsg">Copy message</button>' : ''}<button class="btn pri" data-a="closeDlg">Done</button></div>`);
/* A save that keeps the review open: remember what is in the folder now, and leave alone what was typed meanwhile. */
function noteSaved(d) {
  doc.shared = d.shared; doc.savedAt = d.savedAt; doc.checklist = d.checklist;
  if (d.review.startedAt) doc.review.startedAt = d.review.startedAt;
  const n = tookAnswers ? takeAnswers(doc, d) : 0; tookAnswers = 0;
  saveLocal(true); n ? render() : paintChrome();
  return n;
}
/* Somebody finished, recalled or withdrew it while this page was open. */
function showNewer(cur, msg) { doc = cur; prepReview(doc); ui.newer = null; ui.rec = {}; saveLocal(true); go(firstView(doc)); toast(msg); }
const lastBy = d => d.history.at(-1)?.who || 'Someone';
/* If the team asks "was ATC clean?" and the answer is yes, checks ticked later are filled in as well. */
const atcSaidClean = d => d.qs.some(q => q.atcOn?.includes(q.ans.v));
const afterTicks = () => atcSaidClean(doc) ? fillAtc(doc, true) : 0;

Object.assign(A, {
  /* ---------------------------------------------------------------- developer */
  addObj() { doc.objects.push({ name: '', type: '', note: '' }); touched(); render(); $(`[data-b="objects.${doc.objects.length - 1}.name"]`)?.focus(); },
  delObj(el) { doc.objects.splice(+el.dataset.i, 1); touched(); render(); },
  mainObj(el) { const i = +el.dataset.i, on = !doc.objects[i].main; doc.objects.forEach(o => { delete o.main; }); if (on) doc.objects[i].main = true; touched(); render(); },
  pickRev(el) {
    const m = memberOf(el.dataset.id); if (!m) return;
    doc.assignee = sameId(doc.assignee.id, m.id) ? { id: '', name: '' } : { id: m.id, name: m.name };
    touched(); render();
  },
  toggleEmg() { setHeader(doc, 'emergency', !doc.header.emergency); if (!doc.header.emergency) setHeader(doc, 'emergencyNote', ''); touched(); render(); },
  toggleBackup() {
    doc.backupOn = !doc.backupOn;
    if (doc.backupOn && !doc.backup.length) doc.objects.filter(o => o.name).forEach(o => doc.backup.push({ object: o.name, system: TPL.systems[0] || '', dev: '', preprod: '', prod: '' }));
    if (doc.backupOn && !doc.backup.length) doc.backup.push({ object: '', system: TPL.systems[0] || '', dev: '', preprod: '', prod: '' });
    touched(); render();
  },
  addBk() { doc.backup.push({ object: '', system: doc.backup.at(-1)?.system || TPL.systems[0] || '', dev: '', preprod: '', prod: '' }); touched(); render(); },
  delBk(el) { doc.backup.splice(+el.dataset.i, 1); touched(); render(); },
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
  /* answer a standing question: linked checks follow the answer, "ATC was clean" fills in what ATC looks at */
  ansV(el) {
    const q = doc.qs.find(x => x.id === el.dataset.id), v = el.dataset.v; if (!q) return;
    if (askedAgain(q)) {
      if (q.t && q.ans.v === v) { delete q.t; q.ans.v = q.ans.last?.v || ''; } else { q.ans.v = v; q.t = 1; }
    } else q.ans.v = q.ans.v === v ? '' : v;
    let msg = '';
    if (devEditable(doc)) {
      const n = qTicks(doc, q), before = q.atcOn ? fillAtc(doc, atcSaidClean(doc)) : 0;
      if (n) msg = `${pl(n, 'check')} that ${n === 1 ? 'goes' : 'go'} with this answer ${n === 1 ? 'is' : 'are'} ticked below.`;
      else if (before) msg = atcSaidClean(doc) ? `${pl(before, 'check')} filled in: ATC looks at ${before === 1 ? 'it' : 'them'}.` : `${pl(before, 'check')} that ATC had covered ${before === 1 ? 'is' : 'are'} open again.`;
      afterTicks();
    }
    touched(); render(); if (msg) toast(msg);
    if (qNeedsDetail(q) && !q.ans.c.trim()) document.getElementById('qa-' + q.id)?.focus({ preventScroll: true });
  },
  selItem(el) { const it = ensureItem(el.dataset.id); it.sel = el.checked; if (!el.checked) delete it.q; else afterTicks(); touched(); render(); },
  selSec(el) {
    const s = sectionsFor(doc).find(x => x.id === el.dataset.s);
    s.items.forEach(i => { const it = ensureItem(i.id); it.sel = el.checked; if (!el.checked) delete it.q; });
    if (el.checked) afterTicks();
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
    afterTicks(); touched(); render(); toast('Ticked every check in the suggested sections — untick the ones that don’t apply.');
  },
  tickCore() {
    const sug = suggestedSecs(doc); let n = 0;
    sectionsFor(doc).filter(s => sug.has(s.id)).forEach(s => s.items.filter(i => tplItem(i.id)?.core).forEach(i => { const it = ensureItem(i.id); if (!it.sel) { it.sel = true; n++; } ui.collapsed[s.id] = false; }));
    afterTicks(); touched(); render(); toast(`Ticked ${pl(n, 'essential check')}. Add the ones your change needs on top.`);
  },
  atcFill() { const n = fillAtc(doc, true); touched(); render(); toast(`${pl(n, 'check')} marked as followed. The reviewer sees that ATC covered ${n === 1 ? 'it' : 'them'}.`); },
  expandAll() { sectionsFor(doc).forEach(s => ui.collapsed[s.id] = false); render(); },
  collapseAll() { sectionsFor(doc).forEach(s => ui.collapsed[s.id] = true); render(); },
  devS(el) { const it = doc.items[el.dataset.id]; it.dev.s = it.dev.s === el.dataset.v ? '' : el.dataset.v; delete it.dev.atc; ui.cur = el.dataset.id; touched(); render(); if (it.dev.s === 'N') focusCmt(ui.cur); },
  fDev(el) { const f = doc.findings[+el.dataset.i]; f.dev = f.dev === el.dataset.v ? '' : el.dataset.v; touched(); render(); if (f.dev === 'wont' && !f.reply.trim()) $(`[data-b="findings.${el.dataset.i}.reply"]`)?.focus({ preventScroll: true }); },

  async saveDraft() {
    if (!devEditable(doc)) return;
    const d = structuredClone(doc);
    snapshot(d); stampTypeLabels(d); tidyTransports(d); d.template = { name: TPL.name, version: TPL.version };
    const how = await persistReview(d, d.stage === 'changes' ? 'in-rework' : 'draft');
    if (how) { rememberDev(); noteSaved(d); toast(how === 'shared' ? `Draft saved to ${shared.name}.` : 'Draft saved.'); }
  },
  async submit() {
    if (!devChecks(doc).filter(c => !c.soft).every(c => c.ok)) return toast('Finish the list on the right first.', true);
    const d = structuredClone(doc), at = nowIso(), resub = d.stage === 'changes';
    syncQs(d);
    if (resub) {
      d.pastRounds.push({
        round: d.round, review: structuredClone(d.review),
        items: Object.fromEntries(selItems(d).filter(([, i]) => i.rev.s || i.rev.c).map(([id, i]) => [id, { s: i.rev.s, c: i.rev.c, reply: i.reply, ...(i.rev.s === 'N' && i.rev.sev ? { sev: i.rev.sev } : {}) }])),
        ...(d.approvals.length ? { approvals: d.approvals } : {}),
      });
      /* a point that was only a follow-up starts as a follow-up again when the reviewer comes back to it */
      for (const i of Object.values(d.items)) { if (i.rev.s === 'N') i.rev = { s: '', c: '', ...(i.rev.sev && i.rev.sev !== 'must' ? { sev: i.rev.sev } : {}) }; i.reply = ''; }
      for (const f of d.findings) if (f.rev === 'open') f.rev = '';
      /* The fix may have gone into the same transports: the reviewer ticks them again, seeing which were checked before. */
      d.transports.forEach(t => { if (t.checked) t.checkedRound = d.round; t.checked = false; });
      d.review = { revId: d.review.revId, revName: d.review.revName, date: '', effort: '', verdict: '', comment: '' };
      d.round++; d.seals.rev = ''; delete d.seals.revX;
    }
    /* whatever was approved or looked at before, this is a new version of the change */
    d.approvals = []; d.seen = {};
    stampAnswers(d, at);
    d.stage = 'submitted'; d.updatedAt = at;
    stampTypeLabels(d); tidyTransports(d); d.template = { name: TPL.name, version: TPL.version };
    snapshot(d);
    historyLine(d, at, devWho(d), 'Developer', resub ? `Resubmitted — round ${d.round}` : 'Submitted for review');
    sealDev(d);
    const name = fileName(d, 'for-review');
    const how = await persistReview(d, 'for-review');
    if (!how) return;
    doc = d; rememberDev(); saveLocal(true); render();
    const reviewer = who(d.assignee.id, d.assignee.name), due = d.header.due ? ` The import is planned for ${fmtDate(d.header.due)}.` : '';
    if (how === 'shared') okDlg('Sent for review', `<p>Saved to <b class="mono">${esc(shared.name)}/reviews/${esc(d.shared.file)}</b>. It shows up under <b>Needs my review</b> for ${reviewer ? esc(reviewer) : 'the team'} once OneDrive has synced.</p>`,
      `Code review ready: ${reviewTitle(d)}${d.round > 1 ? ` (round ${d.round})` : ''}.${d.header.emergency ? ' Emergency change, already live.' : ''}${due} It's in Code Review Desk under "Needs my review".`);
    else okDlg('Saved for review', `<p>Send <code>${esc(name)}</code> to your reviewer (Teams, email, shared drive).</p>
      <p>They open <b>Code Review Desk.html</b>, click <b>Open a file</b> and pick it. If they have a question or request changes you’ll get a file back — open it the same way.</p>`);
  },
  /* the reviewer asked something while the review is with them */
  async sendAnswers() {
    if (!askedQs(doc).length || !askedQs(doc).every(qReady)) return toast('Answer every question first.', true);
    const at = nowIso(), cur = await freshDoc(doc);
    let d = structuredClone(doc);
    if (cur) {
      if (cur.stage !== 'submitted' || cur.round !== doc.round) {
        const back = cur.stage === 'changes' && cur.round === doc.round;
        if (back) keepTyped(cur, doc);
        return showNewer(cur, back ? `${lastBy(cur)} finished the review meanwhile. Your answers are filled in below: send them with the rest.` : `This review moved on meanwhile: “${STAGES[cur.stage].label}”, by ${lastBy(cur)}.`);
      }
      keepTyped(cur, doc); d = cur;
      if (!askedQs(d).length) return showNewer(d, `${lastBy(d)} does not need the answer any more.`);
    }
    const n = stampAnswers(d, at);
    d.seals.devX = { r: d.round, h: devXOf(d) };
    d.updatedAt = at; historyLine(d, at, devWho(d), 'Developer', `Answered ${pl(n, 'question')}`);
    const name = fileName(d, 'answers'), how = await persistReview(d, 'answers');
    if (!how) return;
    doc = d; ui.newer = null; saveLocal(true); render();
    if (how === 'shared') okDlg('Answer sent', `<p>${esc(revNick(d))} sees it in the review. You don’t have to do anything else.</p>`, `Answered your ${n === 1 ? 'question' : 'questions'} about code review ${reviewTitle(d)}. It's in Code Review Desk under "Needs my review".`);
    else okDlg('Saved your answer', `<p>Send <code>${esc(name)}</code> back to ${esc(revNick(d))}. When they open it, your ${n === 1 ? 'answer is' : 'answers are'} added to the review they have already started.</p>`);
  },
  async recall() {
    const mine = !myId() || sameId(doc.header.devId, myId());
    if (!await confirmDlg('Recall from review?', `${mine ? '' : `You are not the developer of this review (${devWho(doc)}). `}It leaves the reviewer’s queue and becomes a draft again until it is sent again.${doc.review.revId ? ` Anything ${who(doc.review.revId, doc.review.revName)} saved so far stays in the file.` : ''}${doc.approvals.length ? ' The first approval no longer counts then.' : ''}`, 'Recall')) return;
    const cur = await freshDoc(doc);
    if (cur && cur.stage !== 'submitted') return showNewer(cur, `Too late to recall: it is “${STAGES[cur.stage].label}” now, by ${lastBy(cur)}.`);
    if (cur) keepTyped(cur, doc);
    const d = cur || structuredClone(doc), at = nowIso();
    d.stage = 'draft'; d.updatedAt = at;
    historyLine(d, at, myWho() || devWho(d), 'Developer', `Recalled from review — round ${d.round}`);
    const how = await persistReview(d, 'draft');
    if (!how) return;
    doc = d; ui.newer = null; saveLocal(true); render(); toast(how === 'shared' ? 'Recalled. It is a draft again — send it when you’re done.' : 'Recalled. Save and send the new file when you’re done.');
  },
  async withdraw() {
    const mine = !myId() || sameId(doc.header.devId, myId());
    const reason = await askReason('Withdraw this review?', `${mine ? '' : `You are not the developer of this review (${devWho(doc)}). `}It leaves every queue and is kept as “Withdrawn” with your reason. It can be restored as a draft later.`, 'Withdraw');
    if (!reason) return;
    const cur = devEditable(doc) ? null : await freshDoc(doc);
    if (cur?.stage === 'approved') return showNewer(cur, `It was approved meanwhile, by ${lastBy(cur)}.`);
    const d = cur || structuredClone(doc), at = nowIso();
    d.stage = 'withdrawn'; d.updatedAt = at;
    historyLine(d, at, myWho() || devWho(d), 'Developer', 'Withdrawn', reason);
    if (!await persistReview(d, 'withdrawn')) return;
    doc = d; ui.newer = null; saveLocal(true); go('report'); toast('Withdrawn. It is out of every queue.');
  },
  async restore() {
    if (!await confirmDlg('Restore as a draft?', 'It becomes an editable draft again, back in the developer’s drafts.', 'Restore')) return;
    const d = await freshDoc(doc) || structuredClone(doc), at = nowIso();
    d.stage = 'draft'; d.updatedAt = at;
    historyLine(d, at, myWho() || devWho(d), 'Developer', 'Restored as a draft');
    if (!await persistReview(d, 'draft')) return;
    doc = d; saveLocal(true); go('dev'); toast('Restored as a draft.');
  },
  /* next month's version of the same change: objects, systems and ticks are kept, everything else starts empty */
  similar() {
    const from = doc, d = newDoc();
    Object.assign(d.header, { module: from.header.module, devSystem: from.header.devSystem, importSystem: from.header.importSystem });
    d.objects = from.objects.map(o => ({ name: o.name, type: o.type, note: '', ...(o.typeLabel ? { typeLabel: o.typeLabel } : {}), ...(o.main ? { main: true } : {}) }));
    d.assignee = { id: from.assignee.id || from.review.revId, name: from.assignee.name || (from.assignee.id ? '' : from.review.revName) };
    if (sameId(d.assignee.id, d.header.devId)) d.assignee = { id: '', name: '' };
    const known = new Set(tplSections().flatMap(s => s.items.map(i => i.id)));
    for (const [id, i] of Object.entries(from.items)) if (i.sel && known.has(id)) d.items[id] = { sel: true, by: 'dev', dev: { s: '', c: '' }, rev: { s: '', c: '' }, reply: '' };
    doc = d; Object.assign(ui, { filter: '', selOnly: false, collapsed: {}, rec: {}, cmt: {}, nf: null, newer: null, cur: '' });
    saveLocal(true); go('dev'); toast(`New draft with the objects and checks of ${from.header.ticket}. Answers and self-review start empty.`);
  },
  async loadNewer() {
    const cur = await freshDoc(doc);
    if (!cur) return toast('The version in the folder could not be read. Try again in a moment.', true);
    showNewer(cur, `This is the version ${lastBy(cur)} saved.`);
  },

  /* ---------------------------------------------------------------- reviewer: questions */
  qOk(el) { const q = doc.qs.find(x => x.id === el.dataset.id); q.rev = qState(q) === 'ok' ? qNoRev() : { s: 'ok', c: '', n: q.ans.n, sent: '' }; touched(); render(); },
  qAsk(el) {
    const q = doc.qs.find(x => x.id === el.dataset.id), on = qState(q) === 'ask';
    q.rev = on ? qNoRev() : { s: 'ask', c: qAskText(q, doc), n: q.ans.n, sent: '' };
    delete ui.rec[q.id]; touched(); render();
    if (!on) { const t = document.getElementById('qk-' + q.id); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); } }
  },
  askAll() { for (const q of doc.qs) if (qState(q) === 'none') q.rev = { s: 'ask', c: '', n: q.ans.n, sent: '' }; touched(); render(); },
  async qUndo(el) {
    const q = doc.qs.find(x => x.id === el.dataset.id); q.rev = qNoRev();
    touched(); render(); if (sharedOn()) await A.saveProgress(); else toast('Taken back. Tell them, or send them the file again.');
  },
  recOpen(el) { const q = doc.qs.find(x => x.id === el.dataset.id); ui.rec[q.id] = { v: '', c: '' }; render(); document.getElementById('rc-' + q.id)?.focus({ preventScroll: true }); },
  recV(el) { const r = ui.rec[el.dataset.id]; if (r) { r.v = r.v === el.dataset.v ? '' : el.dataset.v; render(); } },
  recClose(el) { delete ui.rec[el.dataset.id]; render(); },
  /* the developer said it on the phone or on Teams: noted down here, marked as written by the reviewer */
  recSave(el) {
    const q = doc.qs.find(x => x.id === el.dataset.id), r = ui.rec[q.id]; if (!r) return;
    const c = r.c.trim(), need = q.type === 'text' || q.on?.includes(r.v);
    if (q.type !== 'text' && !r.v) return toast('Pick the answer they gave.', true);
    if (need && !c) { toast(q.type === 'text' ? 'Write down what they said.' : `Also write down: ${q.detail || 'the details'}`, true); return document.getElementById('rc-' + q.id)?.focus({ preventScroll: true }); }
    const at = nowIso(), a = q.ans, last = a.last;
    Object.assign(a, { v: r.v, c, n: a.n + 1, at, by: myWho() || revWho(doc), role: 'rev' });
    q.log.push({ k: 'ans', at, by: `${devNick(doc)}, written down by ${revNick(doc)},`, n: a.n, v: a.v, c, ...(last ? { v0: last.v, c0: last.c } : {}) });
    a.last = { v: a.v, c }; q.rev = { s: 'ok', c: '', n: a.n, sent: '' };
    delete ui.rec[q.id]; touched(); render();
  },
  qAddChecks(el) {
    const q = doc.qs.find(x => x.id === el.dataset.id), known = new Set(sectionsFor(doc).flatMap(s => s.items.map(i => i.id)));
    const ids = (q.checks || []).filter(id => known.has(id) && !doc.items[id]?.sel);
    A.addChecks(ids);
  },
  addChecks(ids) {
    ids.forEach(id => { doc.items[id] = { sel: true, by: 'rev', addedRound: doc.round, dev: { s: '', c: '' }, rev: { s: '', c: '' }, reply: '' }; });
    snapshot(doc); touched(); render();
    if (ids.length) toast(`Added ${pl(ids.length, 'check')} to this review.`);
  },
  askNew() {
    const owner = !sharedOn() || isOwner(myId());
    openDlg(`<h2>Ask something else</h2>
      <label class="field"><span class="k">Your question <b>*</b></span><textarea class="inp" id="aqText" rows="2" placeholder="e.g. Does the interface partner have to be told about the new field?"></textarea></label>
      <div class="field" style="margin-top:12px"><span class="k">Answer</span><div class="chips" id="aqType"><button type="button" class="chip on" data-a="aqPick" data-v="yn">Yes / No</button><button type="button" class="chip" data-a="aqPick" data-v="text">Free text</button></div></div>
      <label class="tog" style="margin-top:10px"><span>Ask this on every review from now on<br><span class="dim small">${owner ? 'It becomes one of the standing questions. You can refine it under Checklist setup.' : `It goes to ${esc(ownerNames())} as a suggestion.`}</span></span><input type="checkbox" class="ck" id="aqKeep"></label>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="askNewGo">Add the question</button></div>`);
    setTimeout(() => $('#aqText')?.focus(), 30);
  },
  aqPick(el) { $$('#aqType .chip').forEach(c => c.classList.toggle('on', c === el)); },
  async askNewGo() {
    const text = ($('#aqText')?.value || '').trim(); if (!text) return $('#aqText')?.focus();
    const type = $('#aqType .chip.on')?.dataset.v || 'yn', keep = !!$('#aqKeep')?.checked, id = 'Q-' + uid();
    doc.qs.push({ ...qFrom({ id, text, type }, 'rev'), rev: { s: 'ask', c: '', n: 0, sent: '' } });
    closeDlg(); touched(); render();
    let msg = 'Added. Send it when you have everything together.';
    if (keep && sharedOn() && !isOwner(myId())) {
      if (await saveSugg({ id: uid(), kind: 'question', qid: id, qtype: type, text, by: myId(), byName: myName(), at: nowIso(), from: doc.header.ticket })) msg = `Added here, and suggested to ${ownerNames()} for every review.`;
    } else if (keep) {
      const clean = !tplIsCustom();
      ownQuestions().push(normalizeQ({ id, text, type })); saveTplNow();
      if (sharedOn() && clean) { if (await publishTpl({ version: bumpVersion(TPL.version), note: `New question: ${text}` })) msg = 'Added here, and published: it is asked on every review from now on.'; }
      else msg = sharedOn() ? 'Added here and to your checklist. Publish it under Checklist setup so everyone is asked.' : 'Added here and to your checklist.';
    }
    toast(msg);
  },
  /* send what is marked "ask"; the review stays with the reviewer and keeps its round */
  async sendQs() {
    if (!toSend(doc).length) return;
    if (toSend(doc).some(q => q.ans.n && !q.rev.c.trim())) return toast('Write what you want to know first.', true);
    if (!doc.review.revId.trim()) { toast('Fill in your SAP ID first, so they know who is asking.', true); return A.jump({ dataset: { to: 'f_review_revId' } }); }
    const d = structuredClone(doc), at = nowIso();
    startRound(d, at);
    const sent = stampAsks(d, at), n = sent.length;
    snapshot(d);
    d.updatedAt = at; historyLine(d, at, revWho(d), 'Reviewer', `Asked ${pl(n, 'question')}`, sent.map(q => q.text).join(' · '));
    const name = fileName(d, 'questions'), how = await persistReview(d, 'questions');
    if (!how) return;
    doc = d; tookAnswers = 0; rememberRev(); saveLocal(true); render();
    const lines = sent.map(q => `${n > 1 ? '- ' : ''}${q.text}${q.rev.c ? ` ${q.rev.c}` : ''}`).join(n > 1 ? '\n' : ' ');
    if (how === 'shared') okDlg(n === 1 ? 'Question sent' : 'Questions sent', `<p>${esc(devNick(d))} sees ${n === 1 ? 'it' : 'them'} under <b>Back with me</b>. You can go on with the review meanwhile; the answer appears here.</p>`,
      `${n === 1 ? 'A question' : `${n} questions`} about code review ${reviewTitle(d)}:${n > 1 ? '\n' : ' '}${lines}${n > 1 ? '\n' : ' '}It's in Code Review Desk under "Back with me".`);
    else okDlg(n === 1 ? 'Saved your question' : 'Saved your questions', `<p>Send <code>${esc(name)}</code> to ${esc(devNick(d))}. They answer in the tool and send a file back. Open it, and the ${n === 1 ? 'answer is' : 'answers are'} added to what you have done meanwhile.</p>`);
  },

  /* open or close the comment of a check; a comment that has text stays open */
  cmt(el) { const id = el.dataset.id, had = !!cmtBox(id); ui.cmt[id] = !had; ui.cur = id; render(); if (!had) cmtBox(id)?.focus({ preventScroll: true }); },

  /* ---------------------------------------------------------------- reviewer: objects, transports, checks */
  seenObj(el) { if (el.checked) doc.seen[el.dataset.v] = 1; else delete doc.seen[el.dataset.v]; touched(); },
  revS(el) { const it = doc.items[el.dataset.id]; it.rev.s = it.rev.s === el.dataset.v ? '' : el.dataset.v; ui.cur = el.dataset.id; touched(); render(); if (it.rev.s === 'N') focusCmt(ui.cur); },
  revSev(el) { doc.items[el.dataset.id].rev.sev = el.dataset.v; touched(); render(); },
  revFilter(el) { ui.revFilter = el.dataset.v; render(); },
  atcAgree() { let n = 0; for (const [, i] of selItems(doc)) if (i.dev.atc && i.dev.s === 'F' && !i.rev.s) { i.rev.s = 'F'; n++; } touched(); render(); toast(`Marked ${pl(n, 'check')} as followed.`); },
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
      ${pickListHtml(secs)}
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="confirmMissed">Add selected</button></div>`, true);
  },
  confirmMissed() { const ids = $$('#dlg .pk input:checked').map(x => x.value); closeDlg(); A.addChecks(ids); },
  unMissed(el) { delete doc.items[el.dataset.id]; snapshot(doc); touched(); render(); },

  /* ---------------------------------------------------------------- reviewer: findings and verdict */
  nfSev(el) { nf().sev = el.dataset.v; render(); },
  fAdd() {
    const f = nf(), text = f.text.trim(); if (!text) return $('#nfText')?.focus();
    doc.findings.push(newFinding(doc, { obj: f.obj, where: f.where.trim(), sev: f.sev, text, ...(f.id ? { id: f.id } : {}) }));
    ui.nf = { obj: f.obj, where: '', sev: 'must', text: '' };
    touched(); render(); $('#nfText')?.focus({ preventScroll: true });
  },
  fEdit(el) {
    if (nf().text.trim()) return toast('Add or clear the finding you are typing first.', true);
    const f = doc.findings.splice(+el.dataset.i, 1)[0];
    ui.nf = { obj: f.obj, where: f.where, sev: f.sev, text: f.text, id: f.id };
    touched(); render(); $('#nfText')?.focus();
  },
  fDel(el) { doc.findings.splice(+el.dataset.i, 1); touched(); render(); },
  fSev(el) { doc.findings[+el.dataset.i].sev = el.dataset.v; touched(); render(); },
  fRev(el) { const f = doc.findings[+el.dataset.i]; f.rev = f.rev === el.dataset.v ? '' : el.dataset.v; touched(); render(); },
  fKeep(el) { const f = doc.findings[+el.dataset.i]; hbDlg({ kind: 'how', title: '', body: f.text, words: f.obj, from: doc.header.ticket }); },
  verdict(el) { doc.review.verdict = doc.review.verdict === el.dataset.v ? '' : el.dataset.v; touched(); render(); },
  effortUse(el) { doc.review.effort = el.dataset.v; touched(); render(); },
  async claim() {
    doc.assignee = { id: myId(), name: myName() };
    if (!sameId(doc.review.revId, myId())) { doc.review.revId = myId(); doc.review.revName = myName(); }
    touched(); render(); await A.saveProgress(null, null, true);
  },
  async saveProgress(el, e, onlyClaim) {
    if (view !== 'rev') return;
    const d = structuredClone(doc);
    if (!onlyClaim) startRound(d, nowIso());
    snapshot(d);
    const how = await persistReview(d, 'review-in-progress');
    if (!how) return;
    rememberRev(); const n = noteSaved(d);
    toast(`${how === 'shared' ? `Progress saved to ${shared.name}.` : 'Progress saved.'}${n ? ` ${devNick(doc)} had answered ${pl(n, 'question')}: added.` : ''}`);
  },
  async finish() {
    if (!revChecks(doc).filter(c => !c.soft).every(c => c.ok)) return toast('Finish the list on the right first.', true);
    const d = structuredClone(doc), at = nowIso(), approve = d.review.verdict === 'approve', first = approve && wantsTwo(d);
    startRound(d, at);
    if (!d.review.date) d.review.date = todayLocal();
    const next = String(d.review.next || '').trim().toUpperCase(); delete d.review.next;
    snapshot(d); d.updatedAt = at;
    if (first) {
      historyLine(d, at, revWho(d), 'Reviewer', `First approval — round ${d.round}`, d.review.comment);
      const { revId, revName, date, effort, comment } = d.review;
      d.approvals.push({ id: revId, name: revName, date, effort, comment, at });
      d.review = { revId: '', revName: '', date: '', effort: '', verdict: '', comment: '' };
      d.assignee = next ? { id: next, name: memberOf(next)?.name || '' } : { id: '', name: '' };
      d.seen = {};
    } else {
      if (!approve) {
        stampAsks(d, at); /* questions that were not sent yet travel with it */
        /* "still open": the developer answers it again; what they said before is kept underneath */
        for (const f of d.findings) if (f.rev === 'open') { (f.log ||= []).push({ round: d.round, dev: f.dev, reply: f.reply }); f.dev = ''; f.reply = ''; }
      }
      d.stage = approve ? 'approved' : 'changes';
      historyLine(d, at, revWho(d), 'Reviewer', `${approve ? 'Approved' : 'Changes requested'} — round ${d.round}`, d.review.comment);
      sealRev(d);
    }
    const suffix = first ? 'first-approval' : approve ? 'approved' : 'changes-requested', name = fileName(d, suffix);
    const how = await persistReview(d, suffix);
    if (!how) return;
    const archived = how === 'shared' && d.stage === 'approved' ? await writeArchive(d) : '';
    rememberRev(); doc = d; tookAnswers = 0; ui.nf = null; saveLocal(true); go('report');
    const t = reviewTitle(d), there = how === 'shared' ? `Saved to <b class="mono">${esc(shared.name)}</b>.` : `Saved <code>${esc(name)}</code>.`;
    if (first) {
      const to = who(d.assignee.id, d.assignee.name);
      return okDlg('First approval given', `<p>${there} ${how === 'shared' ? `A second person has to approve as well: it is under <b>Needs my review</b> for ${to ? esc(to) : 'everyone except you and the developer'}.` : 'Send it to the person who approves second.'}</p>`,
        how === 'shared' ? `Code review ${t} needs a second approval${to ? ` from ${to}` : ''}. The first one is in. It's in Code Review Desk under "Needs my review".` : '');
    }
    const fu = followUps(d).length;
    if (approve) return okDlg('Review approved', `<p>${there}${archived ? ` Archive copy: <b class="mono">archive/${esc(archived)}</b> — attach it on Confluence.` : how === 'shared' ? '' : ` Send it back to ${esc(devWho(d))}.`}</p>${how === 'shared' ? '' : '<p>Whoever archives it can use <b>Copy for Confluence</b> and <b>Archive .html</b> on this page.</p>'}${fu ? `<p>${pl(fu, 'follow-up')} ${fu === 1 ? 'is' : 'are'} listed on the document.</p>` : ''}`,
      how === 'shared' ? `Code review approved: ${t} (round ${d.round}).${fu ? ` ${pl(fu, 'follow-up')} noted.` : ''}${archived ? ` Archive: ${shared.name}/archive/${archived}` : ''}` : '');
    const parts = roundParts(d);
    okDlg('Changes requested', `<p>${there} ${how === 'shared' ? `It shows up for ${esc(devWho(d))} under <b>Back with me</b>.` : `Send it back to ${esc(devWho(d))}. They open it, answer and resubmit.`}</p>`,
      how === 'shared' ? `Changes requested on ${t} (round ${d.round})${parts ? `: ${parts}` : ''}. It's in Code Review Desk under "Back with me".` : '');
  },
  async reopen() {
    const reason = await askReason('Reopen this approved review?', 'Use this when a problem turns up after approval. It goes back to the developer as “Changes requested”, with your reason as a point they have to answer. The earlier archive copy stays as it was.', 'Reopen');
    if (!reason) return;
    const d = await freshDoc(doc) || structuredClone(doc), at = nowIso(), by = myWho() || 'Someone';
    if (d.stage !== 'approved') return showNewer(d, `It is “${STAGES[d.stage].label}” already, by ${lastBy(d)}.`);
    d.stage = 'changes'; d.updatedAt = at; d.review.verdict = 'changes';
    d.review.comment = `${d.review.comment ? d.review.comment + '\n\n' : ''}Reopened after approval by ${by} on ${fmtDate(at)}.`;
    d.findings.push(newFinding(d, { text: reason, by, at }));
    historyLine(d, at, by, 'Reviewer', `Reopened after approval — round ${d.round}`, reason);
    sealRev(d);
    if (!await persistReview(d, 'reopened')) return;
    doc = d; saveLocal(true); go(sameId(d.header.devId, myId()) ? 'dev' : 'report'); toast(`Reopened. It is with ${devWho(d)} again.`);
  },
});

/* "1 question, 2 must fix, 1 follow-up": what a round came back with */
function roundParts(d) {
  const n = { must: 0, should: 0, nit: 0 };
  for (const [, i] of selItems(d)) if (i.rev.s === 'N') n[sevOf(i)]++;
  for (const f of d.findings) if (f.sev !== 'good' && f.rev !== 'ok' && f.text.trim()) n[f.sev]++;
  const q = askedQs(d).length;
  return [q && pl(q, 'question'), n.must && `${n.must} to fix`, n.should && pl(n.should, 'follow-up'), n.nit && pl(n.nit, 'small remark')].filter(Boolean).join(', ');
}
/* a searchable list of checks to pick from (dialogs) */
const pickListHtml = (secs, on = []) => `<input class="inp sans" type="search" placeholder="Filter…" data-pkq="1">
  <div class="dlg-list">${secs.map(s => `<h4>${esc(s.title)}</h4>${s.items.map(i => `<label class="pk"><input type="checkbox" class="ck" style="--pen:var(--pen-5)" value="${esc(i.id)}" ${on.includes(i.id) ? 'checked' : ''}><span class="num">${i.n}</span><span>${esc(i.text)}</span></label>`).join('')}`).join('') || '<div class="empty"><span>Every check is already included.</span></div>'}</div>`;

const cmtBox = id => $(`[data-b="items.${CSS.escape(id)}.${view}.c"]`);
function focusCmt(id) { const el = cmtBox(id); if (el && !el.value) el.focus({ preventScroll: true }); }
/* ---- marking checks without the mouse: J/K move, F/X/A mark, C comments. The developer moves through the ticked ones, the reviewer through all. */
const markable = () => $$('#checks .item[data-ck]').filter(el => !el.hidden && (view === 'rev' || el.classList.contains('on')));
function moveCur(d) {
  const list = markable(); if (!list.length) return;
  const i = list.findIndex(el => el.dataset.ck === ui.cur);
  setCur(list[i < 0 ? (d > 0 ? 0 : list.length - 1) : clamp(i + d, 0, list.length - 1)].dataset.ck);
}
function setCur(id) {
  ui.cur = id;
  $$('#checks .item.cur').forEach(el => el.classList.remove('cur'));
  const el = $(`#checks .item[data-ck="${CSS.escape(id)}"]`); if (!el) return;
  el.classList.add('cur');
  const sec = el.closest('.sec'); if (sec?.classList.contains('closed')) { sec.classList.remove('closed'); const h = $('.sec-h', sec); if (h?.dataset.s) ui.collapsed[h.dataset.s] = false; }
  el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
}
function markCur(v) {
  const list = markable().map(el => el.dataset.ck), i = list.indexOf(ui.cur), it = doc.items[ui.cur];
  if (i < 0 || !it) return moveCur(1);
  const half = view === 'rev' ? it.rev : it.dev, id = ui.cur;
  half.s = v; if (view === 'dev') delete it.dev.atc;
  touched(); render();
  if (v === 'N') { setCur(id); cmtBox(id)?.focus({ preventScroll: true }); }
  else setCur(list[Math.min(i + 1, list.length - 1)]);
}
