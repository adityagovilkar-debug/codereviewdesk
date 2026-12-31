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
  if (el.id === 'idId') { const m = memberOf(el.value); if (m && $('#idName')) $('#idName').value = m.name; return; }
  if (el.dataset.t) {
    if (el.dataset.t === '__systems') TPL.systems = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else {
      setPath(TPL, el.dataset.t, el.value);
      if (!el.value && /\.(why|ex)$/.test(el.dataset.t)) { const ks = el.dataset.t.split('.'), k = ks.pop(); delete getPath(TPL, ks.join('.'))[k]; }
    }
    saveTpl(); if (el.tagName === 'TEXTAREA') autoGrow(el); return;
  }
  const p = el.dataset.b;
  if (!p || !doc) return;
  setPath(doc, p, el.value);
  if (NAME_OF[p]) { const m = memberOf(el.value); if (m) { setPath(doc, NAME_OF[p], m.name); const ne = document.querySelector(`[data-b="${NAME_OF[p]}"]`); if (ne) ne.value = m.name; } }
  if (/^objects\.\d+\.name$/.test(p)) { const sb = $('#seenBox'); if (sb) sb.innerHTML = seenHtml(doc); }
  touched();
  if (el.dataset.rr) render();
});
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
document.addEventListener('change', e => { const k = e.target.dataset?.ui; if (k) { ui[k] = e.target.value; render(); } });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('span[role="button"][data-a]')) { e.preventDefault(); e.target.click(); } });
addEventListener('pagehide', () => { releaseLock(); });
$('#dlg').addEventListener('close', () => { if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(false); } });
let dragDepth = 0;
document.addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dragDepth++; $('#dropov').classList.add('on'); } });
document.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#dropov').classList.remove('on'); } });
document.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('#dropov').classList.remove('on'); const f = e.dataTransfer?.files?.[0]; if (f) loadFile(f); });
document.addEventListener('keydown', e => {
  const k = e.key, a = document.activeElement, typing = /INPUT|TEXTAREA|SELECT/.test(a?.tagName) || a?.isContentEditable;
  const palOn = $('#pal').classList.contains('on'), dlgOn = $('#dlg').open;
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k') { e.preventDefault(); palOn ? closePalette() : openPalette(); return; }
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 's') {
    e.preventDefault();
    if (dlgOn || !doc) return;
    if (view === 'dev' && devEditable(doc)) A.saveDraft(); else if (view === 'rev') A.saveProgress();
    return;
  }
  if (k === 'Escape' && palOn) { closePalette(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || palOn || dlgOn) return;
  const lk = k.toLowerCase();
  if (lk === 'n') { e.preventDefault(); A.newReview(); }
  else if (lk === 'o') { e.preventDefault(); A.openFile(); }
  else if (k === '/') { e.preventDefault(); openPalette(); }
  else if (/^[1-7]$/.test(k)) { const v = ['home', 'dev', 'rev', 'report', 'checklist', 'insights', 'team'][+k - 1]; if (!DOC_VIEWS.includes(v) || (doc && tabsFor(doc)[v])) go(v); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) sharedRefresh(true); });
setInterval(() => { if (!document.hidden && view === 'home') sharedRefresh(true); }, 60000);
addEventListener('resize', () => paintChrome());

$('#rpcss').textContent = REPORT_CSS;
applyTheme();
pruneLocal();
render(true);
sharedInit();
