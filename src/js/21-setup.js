/* ============================================================ checklist setup */
function tplStateHtml() {
  const t = TPL, nChecks = t.sections.reduce((a, s) => a + s.items.length, 0);
  const counts = `<span class="dim small mono">${t.sections.length} sections · ${nChecks} checks · ${t.objectTypes.length} object types</span>`;
  const line = html => `<div class="small ink2" style="line-height:1.6">${html}</div>`;
  const badge = (txt, p) => `<span class="kb solid" style="--pen:var(--${p})"><i></i>${txt}</span>`;
  const ownersLine = sharedOn() && team.owners.length ? line(isOwner(myId()) ? `You are a checklist owner (owners: ${esc(ownerNames())}).` : `Only checklist owners can publish: <b>${esc(ownerNames())}</b>. Export your changes and send them to an owner.`) : '';
  if (BASE.source === 'shared') {
    const m = shared.tplMeta || {};
    const stale = store.get('template.stale') ? `<div class="banner" style="--pen:var(--pen-2)"><span class="ic"></span><span><b>You had earlier local edits.</b> They were made against a different checklist, so the shared one is shown.</span><span class="hstack"><button class="btn sm" data-a="tplRestoreStale">Restore my edits</button><button class="btn sm ghost" data-a="tplDropStale">Discard them</button></span></div>` : '';
    const newer = shared.newerTpl ? `<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>Someone published a newer checklist.</b> Publishing yours will replace it. Discard your changes to load theirs.</span><span></span></div>` : '';
    if (!tplIsCustom()) return ownersLine + `<div class="hstack">${badge('Shared checklist', 'good')}${counts}</div>${line(`From <b class="mono">${esc(shared.name)}/checklist.json</b>${m.publishedBy ? `, published by <b>${esc(m.publishedBy)}</b>` : ''}${m.publishedAt ? ` on ${fmtWhen(m.publishedAt)}` : ''}. Everyone connected to this folder uses it.`)}${stale}`;
    return `<div class="hstack">${badge('Unpublished changes', 'watch')}${counts}</div>${line('Only you can see these edits until you <b>Publish to shared folder</b>.')}${ownersLine}${newer}${stale}`;
  }
  const noShared = sharedOn() && shared.tplExists === false ? line(`The shared folder <b class="mono">${esc(shared.name)}</b> has no checklist yet. <b>Publish to shared folder</b> so everyone uses this one.`) : '';
  if (!tplIsCustom()) return `<div class="hstack">${badge('Built-in checklist', 'ink-3')}${counts}</div>${noShared}${ownersLine}`;
  return `<div class="hstack">${badge('Customised in this browser', 'watch')}${counts}</div>
    ${ownersLine}${noShared || line('Your changes are saved in this browser as you type. To give everyone the same checklist, connect a shared folder and publish it, or use <b>Download tool with this checklist</b>.')}
    ${tplBasedOnOld() ? `<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>This copy of the tool has a different built-in checklist.</b> Your customisation was made on another version. Reset to built-in to use this file’s checklist, or keep yours.</span><span></span></div>` : ''}`;
}
function tplActionsHtml() {
  const sharedBase = BASE.source === 'shared';
  const owner = isOwner(myId());
  return `${sharedOn() ? `<button class="btn pri" data-a="tplPublish" ${(sharedBase && !tplIsCustom()) || !owner ? 'disabled' : ''} title="${owner ? '' : 'Only checklist owners can publish: ' + esc(ownerNames())}">Publish to shared folder</button>` : ''}
    <button class="btn${sharedOn() ? '' : ' pri'}" data-a="tplBake">Download tool with this checklist</button>
    <button class="btn" data-a="tplExport">Export .json</button>
    <button class="btn" data-a="openFile">Import…</button>
    <span class="sp"></span>
    <button class="btn ghost danger" data-a="tplReset" ${tplIsCustom() ? '' : 'disabled'}>${sharedBase ? 'Discard unpublished changes' : 'Reset to built-in'}</button>`;
}
function vSetup() {
  const t = TPL;
  const closed = id => ui.tplCollapsed[id] ?? true;
  const btns = (act, i, len, extra = '') => `<div class="rowbtns">
    <button class="iconbtn" data-a="${act}Move" ${extra} data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} title="Move up">↑</button>
    <button class="iconbtn" data-a="${act}Move" ${extra} data-i="${i}" data-d="1" ${i < len - 1 ? '' : 'disabled'} title="Move down">↓</button>
    <button class="iconbtn del" data-a="${act}Del" ${extra} data-i="${i}" title="Delete">✕</button></div>`;
  return `<div class="th rise" style="--pen:var(--pen-4)"><div><div class="no">05 · CHECKLIST</div><h1>Checklist setup <span class="t">${esc(t.name)} · v${esc(t.version)}</span></h1></div></div>
  <div class="stack">
  ${unit('Status', `<div class="tplstate" id="tplState">${tplStateHtml()}</div>
    <div class="tools" id="tplActions" style="margin:14px 0 0">${tplActionsHtml()}</div>
    <details class="more"><summary>How do I share it with my team?</summary>
      <div class="note"><span class="ring"></span><span><b>Best:</b> connect the team’s shared Teams folder on the home page and <b>Publish to shared folder</b>. Everyone connected picks it up automatically.</span></div>
      <div class="note"><span class="ring"></span><span><b>Without a shared folder:</b> “Download tool with this checklist” saves a new <code>Code Review Desk.html</code> with your checklist built in. Replace the shared copy with it.</span></div>
      <div class="note"><span class="ring"></span><span><b>Alternative:</b> export the checklist .json. Colleagues import it via <b>Open a file</b>; it is then kept in their browser.</span></div>
      <div class="note"><span class="ring"></span><span>A reviewer with an older checklist still sees exactly the checks that were sent, because each review file carries its own wording.</span></div>
    </details>`, { p: 'pen-4' })}
  ${unit('Details', `<div class="frm">
      <label class="field"><span class="k">Checklist name</span><input class="inp sans" data-t="name" value="${esc(t.name)}" placeholder="e.g. ABAP Code Review Checklist"></label>
      <label class="field"><span class="k">Version</span><input class="inp" data-t="version" value="${esc(t.version)}" placeholder="e.g. 2026.2"><span class="hint">Bump it when you change wording. It is printed on every review.</span></label>
      <label class="field"><span class="k">Systems for version backup</span><input class="inp" data-t="__systems" value="${esc(t.systems.join(', '))}" placeholder="e.g. DEV, QAS, PRD"><span class="hint">Comma-separated. Leave empty for free text.</span></label>
    </div>`, { p: 'pen-4' })}
  ${unit('Object types', `<div>${t.objectTypes.map((o, i) => `<div class="trow">
      <input class="inp sans" data-t="objectTypes.${i}.label" value="${esc(o.label)}" placeholder="e.g. Workflow / BRF+ rule">
      <div class="chips">${t.sections.map(s => `<button class="tchip" aria-pressed="${o.secs.includes(s.id)}" data-a="tplTypeSec" data-i="${i}" data-s="${esc(s.id)}">${esc(s.title || 'Untitled section')}</button>`).join('') || '<span class="dim small">Add a section first.</span>'}</div>
      ${btns('tplType', i, t.objectTypes.length)}
    </div>`).join('') || '<div class="empty"><span>No object types yet.</span></div>'}</div>
    <div class="addrow"><button class="btn sm" data-a="tplAddType">＋ Add object type</button></div>`, { p: 'pen-4', meta: 'linked sections are suggested, never enforced' })}
  ${unit('Sections and checks', `<div class="tools"><span class="sp"></span><button class="btn sm ghost" data-a="tplExpand" data-v="0">Expand all</button><button class="btn sm ghost" data-a="tplExpand" data-v="1">Collapse all</button></div>
    <div class="secs">${t.sections.map((s, si) => `<div class="sec${closed(s.id) ? ' closed' : ''}">
      <div class="sec-h" data-a="tplToggle" data-s="${esc(s.id)}">
        <span class="chev">▾</span>
        <input class="inp sec-title" data-t="sections.${si}.title" value="${esc(s.title)}" placeholder="Section name">
        <span class="cnt">${s.items.length} check${s.items.length === 1 ? '' : 's'}</span>
        ${btns('tplSec', si, t.sections.length)}
      </div>
      <div class="sec-b">
        ${s.items.map((it, ii) => { const g = !!(it.why || it.ex), open = !!ui.tplGuide[it.id]; return `<div class="titem">
          <span class="num">${ii + 1}</span>
          <textarea class="inp" rows="1" data-t="sections.${si}.items.${ii}.text" placeholder="Describe the check, e.g. “Selection screen inputs are validated in AT SELECTION-SCREEN.”">${esc(it.text)}</textarea>
          <div class="hstack" style="gap:2px;flex-wrap:nowrap;padding-top:6px"><span role="button" tabindex="0" class="gbtn${g ? ' has' : ''}${open ? ' on' : ''}" data-a="tplGuide" data-id="${esc(it.id)}" title="${g ? 'Edit the guidance' : 'Add guidance: why it matters, and an example'}">?</span>${btns('tplItem', ii, s.items.length, `data-si="${si}"`)}</div>
          ${open ? `<div class="gedit"><label class="field"><span class="k">Why it matters</span><textarea class="inp" rows="2" data-t="sections.${si}.items.${ii}.why" placeholder="e.g. An empty driver table makes FOR ALL ENTRIES read the whole table.">${esc(it.why || '')}</textarea></label>
            <label class="field"><span class="k">Example — good / bad</span><textarea class="inp" style="font-family:var(--mono);font-size:11.5px" rows="3" data-t="sections.${si}.items.${ii}.ex" placeholder="e.g. IF lt_pernr IS NOT INITIAL. SELECT … FOR ALL ENTRIES IN lt_pernr …">${esc(it.ex || '')}</textarea></label></div>` : ''}
        </div>`; }).join('')}
        <div class="titem add"><button class="btn sm" data-a="tplAddItem" data-i="${si}">＋ Add check</button></div>
      </div>
    </div>`).join('')}</div>
    <div class="addrow"><button class="btn sm" data-a="tplAddSec">＋ Add section</button></div>`, { p: 'pen-4', meta: `${t.sections.length} sections` })}
  </div>`;
}
function autoGrow(el) { el.style.height = 'auto'; el.style.height = (el.scrollHeight + 2) + 'px'; }
const moveIn = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
function tplChanged() { saveTpl(); render(); }
function importTpl(raw, name) {
  if (!raw || !Array.isArray(raw.sections)) return toast(`“${name}” doesn’t contain a checklist.`, true);
  const t = normalizeTpl(raw);
  const n = t.sections.reduce((a, s) => a + s.items.length, 0);
  confirmDlg('Use this checklist?', `“${t.name}” v${t.version}: ${t.sections.length} sections, ${n} checks, ${t.objectTypes.length} object types. It replaces the checklist in this browser. Reviews already sent are not affected.`, 'Use checklist')
    .then(ok => {
      if (!ok) return;
      TPL = t;
      store.set('template', { tpl: TPL, basedOn: BASE.hash, savedAt: nowIso() });
      saveTpl(); go('checklist'); toast('Checklist imported.');
    });
}
function bakedHTML() {
  const open = '<script type="application/json" id="crd-template">';
  const a = BASE_HTML.indexOf(open), b = BASE_HTML.indexOf('</' + 'script>', a);
  return BASE_HTML.slice(0, a + open.length) + '\n' + JSON.stringify(TPL, null, 1).replace(/</g, '\\u003c') + '\n' + BASE_HTML.slice(b);
}

