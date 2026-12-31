/* ============================================================ wiring */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.matches(':disabled')) return;
  const fn = A[el.dataset.a];
  if (fn) fn(el, e);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.f) { ui.filter = el.value; applyFilter(); return; }
  if (el.dataset.sq) { ui.sharedQ = el.value; const a = $('#sharedAll'); if (a) a.innerHTML = allReviewsHtml(); return; }
  if (el.dataset.hq) { ui.hbQ = el.value; const b = $('#hbBody'); if (b) b.innerHTML = hbBodyHtml(); return; }
  if (el.dataset.tq) { ui.tplQ = el.value; paintSections(el); return; }
  if (el.dataset.pkq) { const q = el.value.trim().toLowerCase(); $$('#dlg .pk').forEach(p => p.hidden = !!q && !p.textContent.toLowerCase().includes(q)); return; }
  if (el.dataset.nf) { nf()[el.dataset.nf] = el.value; if (el.dataset.nf === 'text') refreshSide(); return; }
  if (el.dataset.rec) { const r = ui.rec[el.dataset.rec]; if (r) r.c = el.value; return; }
  if (el.id === 'idId') { const m = memberOf(el.value); if (m && $('#idName')) $('#idName').value = m.name; return; }
  /* checklist: text (data-t), comma lists (data-tl), numbers (data-tn). Empty optional fields disappear, so the fingerprint doesn't drift. */
  const tp = el.dataset.t || el.dataset.tl || el.dataset.tn;
  if (tp) {
    if (tp.startsWith('questions.')) ownQuestions();
    if (tp.startsWith('rules.')) ownRules();
    const ks = tp.split('.'), k = ks.pop(), o = ks.length ? getPath(TPL, ks.join('.')) : TPL;
    if (tp === '__systems') TPL.systems = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else if (el.dataset.tl) { const l = el.value.split(/[,;\n]/).map(x => x.trim()).filter(Boolean); if (l.length || k === 'opts') o[k] = l; else delete o[k]; }
    else if (el.dataset.tn) { if (+el.value > 0) o[k] = +el.value; }
    else if (!el.value && /^(why|ex|detail|how|skip)$/.test(k)) delete o[k];
    else o[k] = el.value;
    saveTpl(); if (el.closest('.titem')) autoGrow(el); return;
  }
  const p = el.dataset.b;
  if (!p || !doc) return;
  if (/^header\.(due|focus|emergencyNote)$/.test(p)) setHeader(doc, p.split('.')[1], el.value); else setPath(doc, p, el.value);
  if (NAME_OF[p]) { const m = memberOf(el.value); if (m) { setPath(doc, NAME_OF[p], m.name); const ne = document.querySelector(`[data-b="${NAME_OF[p]}"]`); if (ne) ne.value = m.name; } }
  if (/^(objects\.\d+\.(name|note)|transports\.\d+\.note|header\.(title|summary|focus))$/.test(p)) lookAgain();
  touched();
  if (el.dataset.rr) render();
});
/* What the team knows about the objects, and who could review them: looked up again when typing pauses. */
let lookT;
function lookAgain() {
  clearTimeout(lookT);
  lookT = setTimeout(() => {
    if (!doc || view !== 'dev') return;
    const box = $('#seenBox'), people = $('#revIdeas');
    if (box) box.innerHTML = seenHtml(doc);
    if (people && !people.contains(document.activeElement)) people.innerHTML = devEditable(doc) ? ideasHtml(doc) : '';
    refreshSide();
  }, 350);
}
/* searching the checklist redraws the list only, not the box being typed in */
function paintSections(box) {
  const at = box.selectionStart, host = $('#tplSecs'); if (!host) return;
  const typed = $('#quickText')?.value || '';
  host.innerHTML = sectionsHtml(); $$('.titem textarea', host).forEach(autoGrow);
  const n = $('#tplQ'); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(at, at); } catch { /* ignore */ } }
  if (typed && $('#quickText')) $('#quickText').value = typed;
}
document.addEventListener('keydown', e => {
  const inp = e.target.closest?.('[data-tagin]'); if (!inp) return;
  if (e.key === 'Enter' || e.key === ',' || e.key === ';') { e.preventDefault(); commitTag(inp); }
  else if (e.key === 'Backspace' && !inp.value) {
    const path = inp.dataset.tagin, vals = splitList(getPath(doc, path));
    if (vals.length) { vals.pop(); setPath(doc, path, vals.join(', ')); paintTags(path); touched(); }
  }
});
document.addEventListener('focusin', e => {
  if (!e.target.dataset?.trsys || !doc) return;
  const opts = [...new Set([...splitList(doc.header.devSystem), ...store.get('sysHistory', [])])];
  const dl = $('#dl-src'); if (dl) dl.innerHTML = opts.map(x => `<option value="${esc(x)}">`).join('');
});
/* Pasting into a transport box: TR numbers are picked out of whatever was copied (a mail, a list, "DEVK900123 – Leave report"). */
document.addEventListener('paste', e => {
  const inp = e.target.closest?.('[data-trin]'); if (!inp || !doc) return;
  const text = e.clipboardData?.getData('text') || '';
  const found = [...new Set((text.match(TR_RE) || []).map(x => x.toUpperCase()))];
  const i = +inp.dataset.trin, row = doc.transports[i];
  if (found.length === 1) {
    const rest = text.replace(TR_RE, '').replace(/^[\s\-–—:|,;]+|[\s\-–—:|,;]+$/g, '').replace(/\s+/g, ' ').trim();
    if (!rest) return;
    e.preventDefault(); row.tr = found[0];
    const asNote = !row.note.trim(); if (asNote) row.note = rest;
    touched(); render(); toast(`Added ${found[0]}${asNote ? ' — the text around it became the note' : ''}.`); return;
  }
  const list = found.length ? found : splitList(text);
  if (list.length < 2) return;
  e.preventDefault();
  row.tr = list[0];
  doc.transports.splice(i + 1, 0, ...list.slice(1).map(tr => ({ ...newTr(), tr, system: row.system })));
  touched(); render(); toast(`Added ${list.length} transports.`);
});
document.addEventListener('focusout', e => { if (e.target.dataset?.tagin) commitTag(e.target); });
document.addEventListener('paste', e => {
  const inp = e.target.closest?.('[data-tagin]'); if (!inp) return;
  const text = e.clipboardData?.getData('text') || '';
  if (/[\s,;]/.test(text.trim())) { e.preventDefault(); inp.value = text; commitTag(inp); }
});
document.addEventListener('mousedown', e => { if (e.target.classList?.contains('tags')) { e.preventDefault(); $('.tag-in', e.target)?.focus(); } });
$('#fileIn').addEventListener('change', e => loadFile(e.target.files[0]));
document.addEventListener('change', async e => {
  const el = e.target, ds = el.dataset || {};
  if (ds.ui) { ui[ds.ui] = el.value; render(); }
  else if (ds.a2) A2[ds.a2]?.(el);
  else if (el.id === 'quickSec') ui.quickSec = el.value;
  else if (ds.nf === 'obj') nf().obj = el.value;
  else if (ds.tl || ds.t?.startsWith('questions.')) { saveTplNow(); render(); } /* options and answers follow what was typed */
  else if (ds.s4) { const x = S4_LIST.find(z => z.k === ds.s4); if (await saveEntry({ id: 's4-' + x.k, kind: 's4', title: x.t, status: el.value, text: hb.s4[x.k]?.text || '' })) render(); }
});
/* Enter in a one-line box does what the button next to it does */
document.addEventListener('keydown', e => { const k = e.target.dataset?.enter; if (k && e.key === 'Enter') { e.preventDefault(); A[k](e.target); } });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('span[role="button"][data-a]')) { e.preventDefault(); e.target.click(); } });
addEventListener('pagehide', () => { releaseLock(); });
$('#dlg').addEventListener('close', () => { if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(false); } });
let dragDepth = 0;
document.addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dragDepth++; $('#dropov').classList.add('on'); } });
document.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#dropov').classList.remove('on'); } });
document.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('#dropov').classList.remove('on'); const f = e.dataTransfer?.files?.[0]; if (f) loadFile(f); });
document.addEventListener('keydown', e => {
  const k = e.key, a = document.activeElement, typing = (/INPUT|TEXTAREA|SELECT/.test(a?.tagName) && a.type !== 'checkbox') || a?.isContentEditable;
  const palOn = $('#pal').classList.contains('on'), dlgOn = $('#dlg').open;
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k') { e.preventDefault(); palOn ? closePalette() : openPalette(); return; }
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 's') {
    e.preventDefault();
    if (dlgOn || !doc) return;
    if (view === 'dev' && devEditable(doc)) A.saveDraft(); else if (view === 'rev') A.saveProgress();
    return;
  }
  if (k === 'Escape' && palOn) { closePalette(); return; }
  if (k === 'Escape' && typing && !dlgOn && (view === 'dev' || view === 'rev')) { a.blur(); return; } /* back to the J/K keys */
  if (typing || e.ctrlKey || e.metaKey || e.altKey || palOn || dlgOn) return;
  const lk = k.toLowerCase();
  if (((view === 'dev' && devEditable(doc)) || view === 'rev') && /^[jkfxac]$/.test(lk)) {
    e.preventDefault();
    if (lk === 'j' || lk === 'k') moveCur(lk === 'j' ? 1 : -1);
    else if (lk === 'c') { if (doc.items[ui.cur]?.sel) { if (!cmtBox(ui.cur)) ui.cmt[ui.cur] = true; render(); setCur(ui.cur); cmtBox(ui.cur)?.focus({ preventScroll: true }); } }
    else markCur({ f: 'F', x: 'N', a: 'NA' }[lk]);
  }
  else if (lk === 'n') { e.preventDefault(); A.newReview(); }
  else if (lk === 'o') { e.preventDefault(); A.openFile(); }
  else if (k === '/') { e.preventDefault(); openPalette(); }
  else if (/^[1-8]$/.test(k)) { const v = VIEW_KEYS[+k - 1]; if (!DOC_VIEWS.includes(v) || (doc && tabsFor(doc)[v])) go(v); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) sharedRefresh(true).then(followOpenDoc); });
setInterval(() => { if (!document.hidden && view === 'home') sharedRefresh(true); }, 60000);
setInterval(() => { if (!document.hidden) followOpenDoc(); }, 40000);
addEventListener('resize', () => paintChrome());

$('#rpcss').textContent = REPORT_CSS;
applyTheme();
pruneLocal();
render(true);
if (SELFTEST) runSelfTest(); else sharedInit();
