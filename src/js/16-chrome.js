/* ============================================================ chrome: rail, title bar, status bar */
function paintChrome() {
  const t = doc ? tabsFor(doc) : {};
  for (const b of $$('#rail .rb[data-v]')) {
    const k = b.dataset.v, docv = DOC_VIEWS.includes(k), tip = $('.tip', b);
    b.disabled = docv && !(doc && t[k]);
    b.classList.toggle('on', k === view);
    if (docv) tip.textContent = b.disabled ? `${tip.dataset.tip} — ${doc ? 'not at this stage' : 'open a review first'}` : tip.dataset.tip;
  }
  const on = $(`#rail .rb[data-v="${view}"]`), ind = $('#ind');
  if (on) { ind.style.display = ''; ind.style.transform = `translateY(${on.offsetTop + 6}px)`; ind.style.background = pen(VIEW_PEN[view]); } else ind.style.display = 'none';
  const wait = waitingCount();
  $('#railCnt').textContent = wait || '';
  $('#crumb').innerHTML = DOC_VIEWS.includes(view) && doc
    ? `${esc(VIEW_TITLE.home)} / <b>${esc(doc.header.ticket || 'New review')}</b> · ${esc(VIEW_TITLE[view])}`
    : `<b>${esc(VIEW_TITLE[view] || '')}</b>`;
  /* folder pill */
  const fp = $('#folderPill'), st = shared.status;
  fp.className = 'pill ' + ({ connected: 'ok', 'needs-permission': 'warn', missing: 'bad', unsupported: 'bad', starting: '' }[st] || '');
  $('span', fp).textContent = { connected: shared.name, 'needs-permission': 'Reconnect ' + shared.name, missing: 'Folder missing', unsupported: 'Folders unsupported', starting: 'Opening ' + shared.name + '…' }[st] || 'Not connected · files';
  fp.title = { connected: 'Shared folder — click for your reviews', 'needs-permission': 'Click to give the browser access to the folder again', missing: 'The folder can’t be reached', unsupported: 'This browser can’t use folders. Use Edge or Chrome.' }[st] || 'Connect a shared Teams folder';
  const wp = $('#whoPill'), me = myId();
  wp.className = 'pill ' + (me ? 'ok' : 'warn');
  wp.innerHTML = `<i></i><span>${me ? esc(`${myName() ? myName() + ' · ' : ''}${me}`) : 'Set your SAP ID'}</span>${me && wait ? `<b class="n">${wait}</b>` : ''}`; /* the count stays whole when the name has to be shortened */
  /* status bar */
  const led = $('#led');
  led.className = 'led' + (shared.scanning ? ' busy' : '');
  led.style.background = st === 'connected' ? (shared.error ? 'var(--watch)' : 'var(--good)') : st === 'needs-permission' || st === 'starting' ? 'var(--watch)' : st === 'missing' ? 'var(--bad)' : 'var(--ink-4)';
  $('#sbState').textContent = st === 'connected' ? (shared.error ? 'Folder problem: ' + shared.error : `Shared folder ${shared.name} · checked ${shared.scannedAt ? new Date(shared.scannedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}`)
    : st === 'needs-permission' ? 'Click “Reconnect” to give the browser access to the folder again'
    : st === 'missing' ? 'The shared folder can’t be reached' : st === 'starting' ? 'Opening the shared folder…'
    : 'No shared folder · reviews are saved as files';
  $('#sbCount').textContent = st === 'connected' ? `${shared.reviews.length} reviews${myId() ? ` · ${wait} waiting on you` : ''}` : '';
  const sd = $('#sbDoc');
  if (doc && DOC_VIEWS.includes(view)) {
    const un = isUnsaved(doc);
    sd.innerHTML = `${esc(doc.header.ticket || 'New review')} · ${esc(STAGES[doc.stage].label)}${doc.round > 1 ? ' · R' + doc.round : ''} · ${un ? '<span class="warn">● not saved yet (kept in this browser)</span>' : 'saved'}`;
  } else sd.textContent = '';
  $('#sbSync').hidden = st !== 'connected';
  $('#sbVer').textContent = 'v' + VER;
  /* The mark: an eye between brackets, ‹•›. One bracket dot lights up per review waiting on you; the pupil turns red when something came back. */
  const mk = $('#mark'); if (!mk.children.length) mk.innerHTML = MARK_SVG;
  const back = me && sharedOn() ? queues(me).back.length : 0, dots = [...mk.querySelectorAll('.b')], n = Math.min(dots.length, wait);
  dots.forEach((c, i) => c.classList.toggle('on', i < n));
  $('.p', mk).classList.toggle('hot', back > 0);
}
/* order: the two tips first, then outwards, so one waiting review lights the left bracket's point */
const MARK_SVG = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle class="b" cx="2.6" cy="9" r="1.35"/><circle class="b" cx="15.4" cy="9" r="1.35"/><circle class="b" cx="5.4" cy="4.6" r="1.35"/><circle class="b" cx="12.6" cy="13.4" r="1.35"/><circle class="b" cx="5.4" cy="13.4" r="1.35"/><circle class="b" cx="12.6" cy="4.6" r="1.35"/><circle class="p" cx="9" cy="9" r="2.2"/></svg>';
