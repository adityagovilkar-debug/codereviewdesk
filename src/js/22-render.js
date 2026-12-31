/* ============================================================ render loop */
/* Every redraw replaces the page. The box or button that had the focus gets it back, found by its id or by what it does. */
const FOCUS_BY = ['data-a', 'data-b', 'data-t', 'data-tl', 'data-tn', 'data-nf', 'data-rec', 'data-a2', 'data-id', 'data-p', 'data-file', 'data-s', 'data-si', 'data-i', 'data-d', 'data-v', 'data-tagin', 'data-to'];
function focusKey(el) {
  if (el.id) return '#' + CSS.escape(el.id);
  const q = FOCUS_BY.filter(k => el.hasAttribute(k)).map(k => `[${k}="${CSS.escape(el.getAttribute(k))}"]`).join('');
  return q ? el.tagName.toLowerCase() + q : '';
}
function render(anim = false) {
  if (!doc && DOC_VIEWS.includes(view)) view = 'home';
  if (doc && DOC_VIEWS.includes(view) && !tabsFor(doc)[view]) view = 'report';
  const host = $('#view'), main = $('#main'), keep = anim ? 0 : main.scrollTop;
  const a = document.activeElement, aid = a && host.contains(a) ? focusKey(a) : '';
  let sel = null; try { sel = aid ? [a.selectionStart, a.selectionEnd] : null; } catch { /* inputs without a caret */ }
  /* half-typed text that isn't part of a review or the checklist yet */
  const typed = $$('[data-keep]', host).filter(el => el.value).map(el => [el.id, el.value]);
  hideTip();
  let html = '';
  try { html = ({ home: vHome, dev: vDev, rev: vRev, report: vReport, checklist: vSetup, insights: vInsights, team: vTeam, handbook: vHandbook })[view](); }
  catch (err) { console.error(err); html = `<div class="empty"><b>Something went wrong drawing this page</b><span>${esc(err.message)}</span></div>`; }
  host.classList.toggle('anim', !!anim && !reduced);
  host.innerHTML = html;
  $$('.rise', host).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 12)));
  mountCharts(host, !anim);
  $$('[data-ind]', host).forEach(el => el.indeterminate = true);
  $$('.titem textarea', host).forEach(autoGrow);
  for (const [id, v] of typed) { const el = document.getElementById(id); if (el && !anim) el.value = v; }
  applyFilter();
  main.scrollTop = keep;
  if (aid && !anim) { const n = $(aid, host); if (n) { n.focus({ preventScroll: true }); try { if (sel && sel[0] != null) n.setSelectionRange(sel[0], sel[1]); } catch { /* ignore */ } } }
  paintChrome();
  syncLock();
}
function go(v) { view = v; render(true); }
function refreshSide() {
  const s = $('#side'); if (!s) return;
  s.innerHTML = view === 'dev' ? devSide() : view === 'rev' ? revSide() : '';
  mountCharts(s, true);
}
function applyFilter() {
  const box = $('#checks'); if (!box) return;
  const q = view === 'dev' ? ui.filter.trim().toLowerCase() : '';
  box.classList.toggle('filtering', !!q);
  $$('.item', box).forEach(el => el.hidden = !!q && !(el.dataset.q || '').includes(q));
  $$('.sec', box).forEach(sec => sec.hidden = !!q && !$$('.item', sec).some(i => !i.hidden));
}
function touched() {
  if (!doc) return;
  doc.updatedAt = nowIso();
  saveLocal();
  refreshSide();
  paintChrome();
}

