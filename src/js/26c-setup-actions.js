/* ============================================================ checklist setup and handbook */
const flip = (o, k, v) => { const l = o[k] || []; const n = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; if (n.length) o[k] = n; else delete o[k]; };
const LOG_MAX = 40;
/* The checklist in the folder right now (somebody else may have published since). */
async function readSharedTpl() {
  try { const f = await (await shared.handle.getFileHandle(CHECKLIST_FILE)).getFile(); return { mod: f.lastModified, raw: JSON.parse(await f.text()) }; }
  catch (e) { if (e.name === 'NotFoundError' || e instanceof SyntaxError) return null; throw e; }
}
/* Write checklist.json with a line about what changed, and make it the one everybody starts from. */
async function publishTpl({ version, note = '' }) {
  try {
    const cur = await readSharedTpl(), from = cur ? normalizeTpl(cur.raw.tpl || cur.raw) : null;
    TPL.version = version || TPL.version;
    const t = normalizeTpl(TPL), d = from ? tplDiff(from, t) : null, short = l => l.slice(0, 80).map(({ sec, t: x, from: f }) => ({ sec, t: x, ...(f && f !== x ? { from: f } : {}) }));
    const at = nowIso(), line = { at, by: myName() || myId(), v: t.version, note, words: d ? diffWords(d) : 'First version in this folder', ...(d ? { added: short(d.added), changed: short(d.changed), removed: short(d.removed) } : {}) };
    const log = [...(Array.isArray(cur?.raw.log) ? cur.raw.log : []), line].slice(-LOG_MAX);
    const body = { app: 'code-review-desk-checklist', schema: 2, tool: VER, publishedAt: at, publishedBy: myId(), log, tpl: t };
    await writeText('', CHECKLIST_FILE, JSON.stringify(body, null, 1));
    const f = await (await shared.handle.getFileHandle(CHECKLIST_FILE)).getFile();
    store.del('template'); store.del('template.stale');
    adoptSharedTpl(t, f.lastModified);
    store.set('tplSeen', BASE.hash);
    Object.assign(shared, { tplExists: true, tplMeta: { publishedAt: at, publishedBy: myId(), log }, newerTpl: false });
    return true;
  } catch (e) { toast(`Couldn’t publish: ${e.message}`, true); return false; }
}
const newsWords = l => `<div class="nw"><div class="hstack"><b>v${esc(l.v || '?')}</b><span class="dim small">${esc(l.by || '')}${l.at ? ', ' + fmtWhen(l.at) : ''}</span><span class="sp"></span><span class="dim small">${esc(l.words || '')}</span></div>${l.note ? `<p>${esc(l.note)}</p>` : ''}${diffHtml(l)}</div>`;

Object.assign(A, {
  /* ---------------------------------------------------------------- questions */
  qOff(el) { const q = ownQuestions()[+el.dataset.i]; if (q.off) delete q.off; else q.off = true; tplChanged(); },
  qMore(el) { ui.qOpen[el.dataset.id] = !ui.qOpen[el.dataset.id]; render(); },
  qMove(el) { if (moveIn(ownQuestions(), +el.dataset.i, +el.dataset.d)) tplChanged(); },
  async qDel(el) {
    const i = +el.dataset.i, q = tplQuestions()[i];
    if (q.text.trim() && !await confirmDlg('Delete this question?', `“${q.text}” will no longer be asked. Reviews that already have an answer keep it. To pause it, switch it off instead.`, 'Delete')) return;
    ownQuestions().splice(i, 1); (TPL.skip ||= []).push(q.id); tplChanged();
  },
  qAdd() {
    const el = $('#qNew'), text = (el?.value || '').trim(); if (!text) return el?.focus();
    const type = $('#qNewType')?.value || 'yn', q = normalizeQ({ id: 'Q-' + uid(), text, type, ...(type === 'choice' ? { opts: ['First answer', 'Second answer'] } : {}) });
    ownQuestions().push(q); ui.qOpen[q.id] = true; el.value = ''; tplChanged();
    toast(sharedOn() ? 'Added. It is asked on every review once you publish.' : 'Added. It is asked on every new review.');
  },
  qOn(el) { flip(ownQuestions()[+el.dataset.i], 'on', el.dataset.v); tplChanged(); },
  qTwo(el) { flip(ownQuestions()[+el.dataset.i], 'two', el.dataset.v); tplChanged(); },
  qAtc(el) { flip(ownQuestions()[+el.dataset.i], 'atcOn', el.dataset.v); tplChanged(); },
  qTypes(el) { flip(ownQuestions()[+el.dataset.i], 'types', el.dataset.v); tplChanged(); },
  qMods(el) { flip(ownQuestions()[+el.dataset.i], 'mods', el.dataset.v); tplChanged(); },
  qChkDel(el) { flip(ownQuestions()[+el.dataset.i], 'checks', el.dataset.v); tplChanged(); },
  qChkPick(el) {
    const q = tplQuestions()[+el.dataset.i];
    openDlg(`<h2>Which checks go with this answer?</h2><p>“${esc(q.text)}” — when the answer is <b>${esc((q.on || []).join(' or '))}</b>, these are ticked for the developer.</p>
      ${pickListHtml(tplSections().filter(s => s.items.length), q.checks || [])}
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="qChkGo" data-i="${el.dataset.i}">Use these</button></div>`, true);
  },
  qChkGo(el) { const q = ownQuestions()[+el.dataset.i], ids = $$('#dlg .pk input:checked').map(x => x.value); if (ids.length) q.checks = ids; else delete q.checks; closeDlg(); tplChanged(); },

  /* ---------------------------------------------------------------- checks and sections */
  quickAdd() {
    const el = $('#quickText'), text = (el?.value || '').trim(); if (!text) return el?.focus();
    const sec = TPL.sections.find(s => s.id === $('#quickSec')?.value) || TPL.sections[0]; if (!sec) return A.tplAddSec();
    ui.quickSec = sec.id; const it = addCheck(sec, text); ui.tplCollapsed[sec.id] = false; el.value = '';
    tplChanged(); $('#quickText')?.focus({ preventScroll: true }); toast(`Added to ${sec.title}, as number ${sec.items.indexOf(it) + 1}.`);
  },
  addMany() {
    const last = TPL.sections.some(s => s.id === ui.quickSec) ? ui.quickSec : TPL.sections[0]?.id;
    openDlg(`<h2>Add several checks</h2><p>One per line. Paste them from Word, Excel or a wiki page: bullets and numbers are removed. Text after a tab becomes the reason.</p>
      <label class="field"><span class="k">Section</span><select class="inp sans" id="manySec">${TPL.sections.map(s => `<option value="${esc(s.id)}"${s.id === last ? ' selected' : ''}>${esc(s.title || 'Untitled section')}</option>`).join('')}</select></label>
      <textarea class="inp" id="manyText" rows="9" style="margin-top:10px"></textarea>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="addManyGo">Add them</button></div>`, true);
    setTimeout(() => $('#manyText')?.focus(), 30);
  },
  addManyGo() {
    const list = linesToChecks($('#manyText')?.value), sec = TPL.sections.find(s => s.id === $('#manySec')?.value);
    if (!list.length || !sec) return $('#manyText')?.focus();
    const have = new Set(sec.items.map(i => i.text.trim().toLowerCase())), fresh = list.filter(x => !have.has(x.text.toLowerCase()));
    fresh.forEach(x => addCheck(sec, x.text, x.why ? { why: x.why } : {}));
    ui.quickSec = sec.id; ui.tplCollapsed[sec.id] = false; closeDlg(); tplChanged();
    toast(`Added ${pl(fresh.length, 'check')} to ${sec.title}.${fresh.length < list.length ? ` ${list.length - fresh.length} ${list.length - fresh.length === 1 ? 'was' : 'were'} there already.` : ''}`);
  },
  tplToggle(el, e) {
    if (e.target.closest('input,button')) return;
    const sec = el.closest('.sec'); const c = !sec.classList.contains('closed');
    sec.classList.toggle('closed', c); ui.tplCollapsed[el.dataset.s] = c;
    if (!c) $$('.titem textarea', sec).forEach(autoGrow);
  },
  tplExpand(el) { TPL.sections.forEach(s => ui.tplCollapsed[s.id] = el.dataset.v === '1'); render(); },
  tplAddSec() {
    openDlg(`<h2>New section</h2>
      <label class="field"><span class="k">Section name</span><input class="inp sans" id="newSecName" placeholder="e.g. Workflow / BRF+" data-enter="tplAddSecGo"></label>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="tplAddSecGo">Add section</button></div>`);
    $('#newSecName').focus();
  },
  tplAddSecGo() {
    const title = ($('#newSecName')?.value || '').trim();
    if (!title) return $('#newSecName')?.focus();
    const id = newSectionId(title);
    TPL.sections.push({ id, title, next: 2, items: [{ id: `${id}-01`, text: '' }] });
    ui.tplCollapsed[id] = false; ui.quickSec = id; ui.tplQ = ''; closeDlg(); tplChanged();
    $(`[data-t="sections.${TPL.sections.length - 1}.items.0.text"]`)?.focus();
  },
  tplSecMove(el) { if (moveIn(TPL.sections, +el.dataset.i, +el.dataset.d)) tplChanged(); },
  async tplSecDel(el) {
    const s = TPL.sections[+el.dataset.i];
    if (!await confirmDlg('Delete section?', `“${s.title || 'Untitled section'}” and its ${pl(s.items.length, 'check')} will be removed from the checklist. Reviews already sent are not affected.`, 'Delete section')) return;
    TPL.sections.splice(+el.dataset.i, 1);
    TPL.objectTypes.forEach(o => o.secs = o.secs.filter(x => x !== s.id));
    tplChanged();
  },
  secMods(el) {
    const s = TPL.sections[+el.dataset.i];
    openDlg(`<h2>Suggest “${esc(s.title || 'Untitled section')}” for a module</h2><p>Object types suggest sections already. Pick a module if this section should also be suggested whenever the review belongs to it.</p>
      <div class="chips" id="secModList">${MODULES.map(m => `<button type="button" class="tchip" aria-pressed="${!!s.mods?.includes(m)}" data-a="secModTog">${esc(m)}</button>`).join('')}</div>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="secModsGo" data-i="${el.dataset.i}">Save</button></div>`);
  },
  secModTog(el) { el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true'); },
  secModsGo(el) { const s = TPL.sections[+el.dataset.i], l = $$('#secModList .tchip[aria-pressed="true"]').map(x => x.textContent); if (l.length) s.mods = l; else delete s.mods; closeDlg(); tplChanged(); },
  tplAddItem(el) {
    const si = +el.dataset.i, s = TPL.sections[si];
    addCheck(s, ''); ui.tplCollapsed[s.id] = false; tplChanged();
    $(`[data-t="sections.${si}.items.${s.items.length - 1}.text"]`)?.focus();
  },
  tplItemMove(el) { if (moveIn(TPL.sections[+el.dataset.si].items, +el.dataset.i, +el.dataset.d)) tplChanged(); },
  itemCore(el) { const it = TPL.sections[+el.dataset.si].items[+el.dataset.i]; if (it.core) delete it.core; else it.core = true; tplChanged(); },
  itemAtc(el) { const it = TPL.sections[+el.dataset.si].items[+el.dataset.i]; if (it.atc) delete it.atc; else it.atc = true; tplChanged(); },
  itemOff(el) { const it = TPL.sections[+el.dataset.si].items[+el.dataset.i]; if (it.off) delete it.off; else it.off = true; tplChanged(); },
  async tplItemDel(el) {
    const items = TPL.sections[+el.dataset.si].items, it = items[+el.dataset.i];
    if (it.text.trim() && !await confirmDlg('Delete check?', `“${it.text.slice(0, 140)}${it.text.length > 140 ? '…' : ''}” To pause it, switch it off instead.`, 'Delete')) return;
    items.splice(+el.dataset.i, 1); tplChanged();
  },
  tplGuide(el) { ui.tplOpen[el.dataset.id] = !ui.tplOpen[el.dataset.id]; render(); },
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
  ruleOwn() { const r = ownRules(); r.own = !r.own; tplChanged(); },

  /* ---------------------------------------------------------------- what this version of the tool can add */
  offerOpen() { store.set('offerSeen', VER); go('checklist'); A.tplTake(); },
  offerLater() { store.set('offerSeen', VER); render(); toast('You find it under Checklist setup whenever you want it.'); },
  tplTake() {
    const n = builtinNews(), box = (v, on, html) => `<label class="pk"><input type="checkbox" class="ck" style="--pen:var(--pen-4)" value="${esc(v)}" ${on ? 'checked' : ''}><span class="num"></span><span>${html}</span></label>`;
    openDlg(`<h2>New in this version of the tool</h2><p>Tick what your team should have. What you leave unticked is not offered again. Nothing of yours is changed or removed${sharedOn() ? ', and nobody else sees it until you publish' : ''}.</p>
      <div class="dlg-list" style="max-height:56vh">
      ${n.reword.length || n.guides.length || n.types.length || n.qs.length ? '<h4>For what you already have</h4>' : ''}
      ${n.guides.length ? box('guides', true, `<b>Say why ${pl(n.guides.length, 'check')} matter${n.guides.length === 1 ? 's' : ''}</b>, behind the ? next to ${n.guides.length === 1 ? 'it' : 'them'}. Also marks the essential ones ★ and those ATC finds.`) : ''}
      ${n.reword.length ? box('reword', true, `<b>Better wording for ${pl(n.reword.length, 'check')}</b>, because the old text no longer fits S/4HANA:${n.reword.map(i => `<br><s class="dim">${esc(i.was)}</s><br>${esc(i.text)}`).join('')}`) : ''}
      ${n.types.length ? box('types', true, `<b>${pl(n.types.length, 'object type')}:</b> ${n.types.map(o => esc(o.label)).join(', ')}`) : ''}
      ${n.qs.length ? box('qs', true, `<b>${pl(n.qs.length, 'ready-made question')}</b>, switched off until you want ${n.qs.length === 1 ? 'it' : 'them'}: ${n.qs.map(q => esc(q.text)).join(' · ')}`) : ''}
      ${n.secs.map((s, k) => `<h4 class="hstack" style="justify-content:space-between"><span>${esc(s.title)}${s.isNew ? ' — new section' : ''} (${s.items.length})</span><button type="button" class="btn sm ghost" data-a="tkSec" data-i="${k}">All / none</button></h4><div data-tk="${k}">${s.items.map(i => box(i.id, true, `${esc(i.text)}${i.core ? ' <span class="essn">★</span>' : ''}${i.atc ? ' <span class="atc">ATC</span>' : ''}`)).join('')}</div>`).join('')}</div>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Later</button><button class="btn pri" data-a="tplTakeGo">Add what is ticked</button></div>`, true);
  },
  tkSec(el) { const l = $$(`#dlg [data-tk="${el.dataset.i}"] input`), on = !l.every(x => x.checked); l.forEach(x => { x.checked = on; }); },
  tplTakeGo() {
    const n = builtinNews(), all = $$('#dlg .pk input'), pick = new Set(all.filter(x => x.checked).map(x => x.value)), no = [];
    const count = n.secs.reduce((a, s) => a + s.items.filter(i => pick.has(i.id)).length, 0);
    for (const s of n.secs) for (const i of s.items) if (!pick.has(i.id)) no.push(i.id);
    if (!pick.has('reword')) no.push(...n.reword.map(i => 'W:' + i.id));
    if (!pick.has('guides')) no.push(...n.guides.map(i => 'G:' + i.id));
    if (!pick.has('types')) no.push(...n.types.map(o => 'T:' + o.id));
    if (!pick.has('qs')) no.push(...n.qs.map(q => q.id));
    if (no.length) TPL.skip = [...new Set([...(TPL.skip || []), ...no])];
    takeNews(n, pick); closeDlg(); saveTplNow(); render();
    toast(pick.size ? `${count ? `Added ${pl(count, 'check')}. ` : 'Added. '}${sharedOn() ? 'Publish it so everyone gets it.' : ''}` : 'Fine, it won’t be offered again.');
  },

  /* ---------------------------------------------------------------- suggestions from the team */
  suggestNew() {
    openDlg(`<h2>Suggest a check or a question</h2>
      <div class="chips" id="sgKind" style="margin-bottom:12px"><button type="button" class="chip on" data-a="sgPick" data-v="check">Check</button><button type="button" class="chip" data-a="sgPick" data-v="question">Question for every review</button></div>
      <div class="stack" style="gap:12px"><label class="field"><span class="k">Text <b>*</b></span><textarea class="inp" id="sgText" rows="2"></textarea></label>
      <label class="field"><span class="k">Why</span><input class="inp sans" id="sgWhy" placeholder="What went wrong without it?" autocomplete="off"></label>
      <label class="field" id="sgSecBox"><span class="k">Section</span><select class="inp sans" id="sgSec">${TPL.sections.map(s => `<option value="${esc(s.id)}">${esc(s.title || 'Untitled section')}</option>`).join('')}</select></label></div>
      <p class="small dim" style="margin-top:10px">It goes to ${esc(ownerNames() || 'the checklist owners')}, who can add it with one click.</p>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="suggestGo">Suggest it</button></div>`);
    setTimeout(() => $('#sgText')?.focus(), 30);
  },
  sgPick(el) { $$('#sgKind .chip').forEach(c => c.classList.toggle('on', c === el)); $('#sgSecBox').hidden = el.dataset.v === 'question'; },
  async suggestGo() {
    const text = ($('#sgText')?.value || '').trim(); if (!text) return $('#sgText')?.focus();
    const kind = $('#sgKind .chip.on').dataset.v, why = ($('#sgWhy').value || '').trim(), sec = $('#sgSec').value;
    if (!await saveSugg({ id: uid(), kind, text, ...(why ? { why } : {}), ...(kind === 'check' ? { sec } : { qid: 'Q-' + uid(), qtype: 'yn' }), by: myId(), byName: myName(), at: nowIso() })) return;
    closeDlg(); render(); toast(`Suggested to ${ownerNames() || 'the checklist owners'}.`);
  },
  async sgAdd(el) {
    const s = sugg.list.find(x => x.id === el.dataset.id); if (!s) return;
    if (s.kind === 'question') { if (!tplQuestions().some(q => q.id === s.qid)) ownQuestions().push(normalizeQ({ id: s.qid || 'Q-' + uid(), text: s.text, type: s.qtype || 'yn', why: s.why || '' })); }
    else { const sec = TPL.sections.find(x => x.id === s.sec) || TPL.sections[0]; if (!sec) return; addCheck(sec, s.text, s.why ? { why: s.why } : {}); ui.tplCollapsed[sec.id] = false; }
    saveTplNow();
    await saveSugg({ ...s, state: 'added', doneBy: myId(), doneAt: nowIso() });
    render(); toast('Added. Publish it so everyone gets it.');
  },
  async sgNo(el) {
    const s = sugg.list.find(x => x.id === el.dataset.id); if (!s) return;
    await saveSugg({ ...s, state: sameId(s.by, myId()) ? 'taken back' : 'declined', doneBy: myId(), doneAt: nowIso() });
    render();
  },

  /* ---------------------------------------------------------------- sharing the checklist */
  async tplExport() {
    const body = JSON.stringify({ app: 'code-review-desk-checklist', schema: 2, tool: VER, exportedAt: nowIso(), tpl: TPL }, null, 1);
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
    if (!isOwner(myId())) return toast(`Only checklist owners can publish (${ownerNames()}). You can suggest a check or a question to them.`, true);
    saveTplNow();
    let cur; try { cur = await readSharedTpl(); } catch (e) { return toast(`Couldn’t read the shared checklist: ${e.message}`, true); }
    const inFolder = cur ? normalizeTpl(cur.raw.tpl || cur.raw) : null, d = inFolder ? tplDiff(inFolder, normalizeTpl(TPL)) : null;
    const under = cur && !(BASE.source === 'shared' && cur.mod === BASE.mod) && tplHash(inFolder) !== BASE.hash;
    const v = inFolder && TPL.version === inFolder.version ? bumpVersion(inFolder.version) : TPL.version;
    openDlg(`<h2>Publish the checklist</h2>
      <p>Everyone connected to “${esc(shared.name)}” uses it from now on and sees what changed. Reviews that are already out keep their wording; new questions are asked on them too.</p>
      ${under ? `<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>The shared checklist has changed.</b> ${esc(cur.raw.publishedBy || 'Someone')} published a different version${cur.raw.publishedAt ? ' on ' + fmtWhen(cur.raw.publishedAt) : ''} since you loaded it. Publishing replaces it with yours: what is listed as removed below may be theirs.</span><span></span></div>` : ''}
      ${d ? (d.n || d.other ? `<div class="dlg-list" style="max-height:40vh">${diffHtml(d)}${d.other ? `<h4>Settings</h4><div class="dfl"><span class="dim"></span><span>Order, ★ and ATC marks, object types or team rules changed.</span></div>` : ''}</div>` : '<p class="dim">Only names or numbers changed.</p>') : `<p>This is the first checklist in the folder: ${pl(tplQuestions().filter(q => !q.off).length, 'question')} and ${pl(tplCount(TPL), 'check')} in ${pl(TPL.sections.length, 'section')}.</p>`}
      <div class="frm" style="grid-template-columns:140px 1fr"><label class="field"><span class="k">Version</span><input class="inp" id="pubVer" value="${esc(v)}"></label>
        <label class="field"><span class="k">What is new, in one line</span><input class="inp sans" id="pubNote" placeholder="${d?.added[0] ? esc('e.g. ' + (d.added[0].kind === 'question' ? 'We now ask: ' : 'New: ') + d.added[0].t.slice(0, 60)) : 'Optional'}" autocomplete="off" data-enter="tplPublishGo"></label></div>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="tplPublishGo">Publish</button></div>`, true);
  },
  async tplPublishGo() {
    const version = ($('#pubVer')?.value || '').trim(), note = ($('#pubNote')?.value || '').trim();
    closeDlg();
    if (await publishTpl({ version, note })) { render(); toast(`Published v${TPL.version}. Everyone connected gets it.`); }
  },
  tplNews() {
    const log = [...(shared.tplMeta?.log || [])].reverse();
    store.set('tplSeen', BASE.hash);
    openDlg(`<h2>What changed in the checklist</h2><div class="dlg-list" style="max-height:62vh">${log.map(newsWords).join('') || '<div class="empty"><span>Nothing recorded yet.</span></div>'}</div><div class="dlg-act"><button class="btn pri" data-a="closeDlg">Close</button></div>`, true);
    render();
  },
  tplNewsOk() { store.set('tplSeen', BASE.hash); render(); },
  tplRestoreStale() { const st = store.get('template.stale'); store.del('template.stale'); if (st?.tpl) { TPL = normalizeTpl(st.tpl); store.set('template', { tpl: TPL, basedOn: BASE.hash, savedAt: nowIso() }); } render(); },
  tplDropStale() { store.del('template.stale'); render(); },

  /* ---------------------------------------------------------------- handbook */
  hbKind(el) { ui.hbKind = el.dataset.v; ui.hbQ = ''; render(); },
  hbStatus(el) { ui.hbStatus = el.dataset.v; render(); },
  hbNew() { hbDlg({ kind: ui.hbKind }); },
  hbEdit(el) { const e = hb.entries.find(x => x.id === el.dataset.id); if (e) hbDlg(e); },
  hbPick(el) { $('#dlg').dataset.kind = el.dataset.v; $$('#hbKinds .chip').forEach(c => c.classList.toggle('on', c === el)); $('#hbTitle').placeholder = HB_KINDS[el.dataset.v].ph; },
  async hbSave(el) {
    const title = ($('#hbTitle')?.value || '').trim(); if (!title) return $('#hbTitle')?.focus();
    const val = id => ($(id)?.value || '').trim(), kind = $('#dlg').dataset.kind || 'reuse', from = el.dataset.from;
    const e = { id: el.dataset.id || uid(), kind, title, body: val('#hbText'), ex: val('#hbEx'), words: val('#hbWords'), ...(from ? { from } : {}) };
    if (!await saveEntry(e)) return;
    closeDlg(); ui.hbKind = kind; render(); toast('Saved in the handbook, for the whole team.');
  },
  async hbGone(el) {
    const e = hb.entries.find(x => x.id === el.dataset.id); if (!e) return;
    if (await saveEntry({ ...e, gone: true })) { closeDlg(); render(); toast('Removed from the handbook.'); }
  },
  s4Note(el) {
    const k = el.dataset.k, x = S4_LIST.find(z => z.k === k), e = hb.s4[k];
    openDlg(`<h2>Your note</h2><p>${esc(x.t)}</p><label class="field"><span class="k">What did you find out?</span><textarea class="inp" id="s4Text" rows="3" placeholder="e.g. Only two old reports use it. Planned with the upgrade.">${esc(e?.text || '')}</textarea></label>
      <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="s4NoteGo" data-k="${esc(k)}">Save</button></div>`);
    setTimeout(() => $('#s4Text')?.focus(), 30);
  },
  async s4NoteGo(el) { const k = el.dataset.k, text = ($('#s4Text')?.value || '').trim(); closeDlg(); if (await saveEntry({ id: 's4-' + k, kind: 's4', title: S4_LIST.find(z => z.k === k).t, status: hb.s4[k]?.status || '', text })) render(); },
});
/* drop-downs that do something (data-a2) */
const A2 = {
  qType(el) {
    const q = ownQuestions()[+el.dataset.i]; q.type = el.value;
    if (q.type === 'choice') { if (!q.opts?.length) q.opts = ['Yes', 'No']; } else delete q.opts;
    const ok = qOpts(q); for (const k of ['on', 'two', 'atcOn']) { const l = (q[k] || []).filter(v => ok.includes(v)); if (l.length) q[k] = l; else delete q[k]; }
    tplChanged();
  },
  itemTo(el) {
    const from = TPL.sections[+el.dataset.si], to = TPL.sections.find(s => s.id === el.value); if (!to || to === from) return;
    const it = from.items.splice(+el.dataset.i, 1)[0]; to.items.push(it); ui.tplCollapsed[to.id] = false;
    tplChanged(); toast(`Moved to ${to.title}.`);
  },
};
