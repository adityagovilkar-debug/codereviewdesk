/* ============================================================ render loop */
function render(anim = false) {
  if (!doc && DOC_VIEWS.includes(view)) view = 'home';
  if (doc && DOC_VIEWS.includes(view) && !tabsFor(doc)[view]) view = 'report';
  const host = $('#view'), main = $('#main'), keep = anim ? 0 : main.scrollTop;
  const a = document.activeElement, aid = a && host.contains(a) && a.id ? a.id : '';
  let sel = null; try { sel = aid ? [a.selectionStart, a.selectionEnd] : null; } catch { /* inputs without a caret */ }
  hideTip();
  let html = '';
  try { html = ({ home: vHome, dev: vDev, rev: vRev, report: vReport, checklist: vSetup, insights: vInsights, team: vTeam })[view](); }
  catch (err) { console.error(err); html = `<div class="empty"><b>Something went wrong drawing this page</b><span>${esc(err.message)}</span></div>`; }
  host.classList.toggle('anim', !!anim && !reduced);
  host.innerHTML = html;
  $$('.rise', host).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 12)));
  mountCharts(host, !anim);
  $$('[data-ind]', host).forEach(el => el.indeterminate = true);
  $$('.titem textarea', host).forEach(autoGrow);
  applyFilter();
  main.scrollTop = keep;
  if (aid) { const n = document.getElementById(aid); if (n) { n.focus(); try { if (sel && sel[0] != null) n.setSelectionRange(sel[0], sel[1]); } catch { /* ignore */ } } }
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
  const q = ui.filter.trim().toLowerCase();
  box.classList.toggle('filtering', !!q);
  $$('.item', box).forEach(el => el.hidden = !!q && !el.dataset.q.includes(q));
  $$('.sec', box).forEach(sec => sec.hidden = !!q && !$$('.item', sec).some(i => !i.hidden));
}
function touched() {
  if (!doc) return;
  doc.updatedAt = nowIso();
  saveLocal();
  refreshSide();
  paintChrome();
}

