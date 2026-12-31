/* ============================================================ UI bits */
let toastT;
function toast(msg, bad) {
  const t = $('#toast'); $('#toastTx').textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), bad ? 5600 : 3000);
}
let dlgResolve = null;
function openDlg(html, wide) { const d = $('#dlg'); d.classList.toggle('wide', !!wide); d.innerHTML = `<div class="dlg-in">${html}</div>`; if (!d.open) d.showModal(); }
function closeDlg() { const d = $('#dlg'); if (d.open) d.close(); }
function confirmDlg(title, msg, okLabel) {
  return new Promise(res => {
    dlgResolve = res;
    openDlg(`<h2>${esc(title)}</h2><p>${esc(msg)}</p><div class="dlg-act"><button class="btn" data-a="dlgNo">Cancel</button><button class="btn pri" data-a="dlgYes">${esc(okLabel)}</button></div>`);
  });
}
function choiceDlg(title, msg, choices) {
  return new Promise(res => {
    dlgResolve = res;
    openDlg(`<h2>${esc(title)}</h2><p>${esc(msg)}</p><div class="dlg-act"><button class="btn" data-a="dlgNo">Cancel</button>${choices.map(c =>
      `<button class="btn${c.primary ? ' pri' : ''}" data-a="dlgPick" data-v="${esc(c.value)}">${esc(c.label)}</button>`).join('')}</div>`);
  });
}
async function copyText(text, msg) {
  if (SELFTEST) { ST.copied.push(text); return toast(msg); }
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove();
    toast(ok ? msg : 'Copy was blocked by the browser.', !ok);
  }
}

function unit(title, body, { meta = '', p = 'ink', cls = '', id = '' } = {}) {
  return `<section class="unit rise ${cls}" style="--pen:${pen(p)}"${id ? ` id="${id}"` : ''}><div class="head"><h2><i></i>${title}</h2><div class="meta">${meta}</div></div>${body}</section>`;
}
const stageKb = (st, round) => `<span class="kb" style="--pen:${pen(STAGES[st]?.pen || 'ink-3')}"><i></i>${esc(STAGES[st]?.label || st)}${round > 1 ? ' · R' + round : ''}</span>`;
const chip = s => s ? `<span class="chip st" style="--pen:${pen(STATUS[s].pen)}"><i></i>${STATUS[s].label}</span>` : `<span class="chip st none"><i></i>Not assessed</span>`;
const seg = (a, id, v) => `<div class="seg3" role="group">${['F', 'N', 'NA'].map(k =>
  `<button type="button" class="${v === k ? 'on' : ''}" style="--pen:${pen(STATUS[k].pen)}" aria-pressed="${v === k}" data-a="${a}" data-id="${id}" data-v="${k}">${STATUS[k].short}</button>`).join('')}</div>`;
const readyList = checks => `<div class="ready">${checks.map(c => c.to && !c.ok
  ? `<button type="button" class="rd go ${c.soft ? 'soft' : ''}" data-a="jump" data-to="${esc(c.to)}" title="Go there"><i></i><span>${esc(c.t)}</span></button>`
  : `<div class="rd ${c.ok ? 'ok' : c.soft ? 'soft' : ''}"><i></i><span>${esc(c.t)}</span></div>`).join('')}</div>`;
function fld(label, path, o = {}) {
  const v = getPath(doc, path) ?? '';
  const id = 'f_' + path.replace(/\W/g, '_');
  const ph = esc(o.ph || '');
  const ctl = o.area
    ? `<textarea class="inp" id="${id}" data-b="${path}" rows="${o.rows || 3}" placeholder="${ph}">${esc(v)}</textarea>`
    : `<input class="inp${o.mono ? '' : ' sans'}" id="${id}" data-b="${path}" type="${o.type || 'text'}" value="${esc(v)}" placeholder="${ph}"${o.list ? ` list="${o.list}"` : ''}${o.type === 'number' ? ' min="0" step="0.25"' : ''} autocomplete="off">`;
  return `<label class="field${o.wide ? ' full' : ''}" for="${id}"><span class="k">${esc(label)}${o.req ? ' <b>*</b>' : ''}</span>${ctl}${o.help ? `<span class="hint">${esc(o.help)}</span>` : ''}</label>`;
}
/* Multi-value system field. Stored as a comma-separated string ("DEV.100, QAS.200") so older review files stay compatible. */
const tagsHtml = (path, vals) => vals.map((v, i) => `<span class="tag">${esc(v)}<button type="button" class="tag-x" data-a="tagDel" data-p="${path}" data-i="${i}" title="Remove ${esc(v)}">✕</button></span>`).join('');
function sysField(label, path, o = {}) {
  const vals = splitList(getPath(doc, path));
  return `<div class="field${o.wide ? ' full' : ''}"><span class="k">${esc(label)}</span>
    <div class="tags" data-tags="${path}" data-ph="${esc(o.ph || '')}">${tagsHtml(path, vals)}<input class="tag-in" data-tagin="${path}" list="dl-sys" autocomplete="off" placeholder="${vals.length ? 'Add another…' : esc(o.ph || '')}" aria-label="${esc(label)}"></div>
    ${o.help ? `<span class="hint">${esc(o.help)}</span>` : ''}</div>`;
}
function paintTags(path) {
  const box = document.querySelector(`[data-tags="${path}"]`); if (!box) return;
  const vals = splitList(getPath(doc, path));
  $$('.tag', box).forEach(t => t.remove());
  const inp = $('.tag-in', box);
  inp.insertAdjacentHTML('beforebegin', tagsHtml(path, vals));
  inp.placeholder = vals.length ? 'Add another…' : box.dataset.ph;
}
function commitTag(inp) {
  const add = splitList(inp.value); inp.value = '';
  if (!add.length || !doc) return;
  const path = inp.dataset.tagin, cur = splitList(getPath(doc, path));
  for (const v of add) if (!cur.some(c => c.toUpperCase() === v.toUpperCase())) cur.push(v);
  setPath(doc, path, cur.join(', '));
  const hist = [];
  for (const v of [...add, ...store.get('sysHistory', [])]) if (!hist.some(h => h.toUpperCase() === v.toUpperCase())) hist.push(v);
  store.set('sysHistory', hist.slice(0, 30));
  paintTags(path); touched();
}

