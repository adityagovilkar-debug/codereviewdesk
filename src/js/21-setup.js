/* ============================================================ checklist setup */
const tplCount = t => t.sections.reduce((a, s) => a + s.items.filter(i => !i.off).length, 0);
function tplStateHtml() {
  const t = TPL;
  const counts = `<span class="dim small mono">${pl(tplQuestions().filter(q => !q.off).length, 'question')} · ${tplCount(t)} checks in ${pl(t.sections.length, 'section')} · ${pl(t.objectTypes.length, 'object type')}</span>`;
  const line = html => `<div class="small ink2" style="line-height:1.6">${html}</div>`;
  const badge = (txt, p) => `<span class="kb solid" style="--pen:var(--${p})"><i></i>${txt}</span>`;
  const ownersLine = sharedOn() && team.owners.length ? line(isOwner(myId()) ? `You are a checklist owner (owners: ${esc(ownerNames())}).` : `Only checklist owners can publish: <b>${esc(ownerNames())}</b>. You can suggest a check or a question to them.`) : '';
  if (BASE.source === 'shared') {
    const m = shared.tplMeta || {};
    const stale = store.get('template.stale') ? `<div class="banner" style="--pen:var(--pen-2)"><span class="ic"></span><span><b>You had earlier local edits.</b> They were made against a different checklist, so the shared one is shown.</span><span class="hstack"><button class="btn sm" data-a="tplRestoreStale">Restore my edits</button><button class="btn sm ghost" data-a="tplDropStale">Discard them</button></span></div>` : '';
    const newer = shared.newerTpl ? `<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>Someone published a newer checklist.</b> Publishing yours will replace it. Discard your changes to load theirs.</span><span></span></div>` : '';
    const log = m.log?.length ? ` <button class="btn sm ghost" data-a="tplNews">What changed over time</button>` : '';
    if (!tplIsCustom()) return ownersLine + `<div class="hstack">${badge('Shared checklist', 'good')}${counts}${log}</div>${line(`From <b class="mono">${esc(shared.name)}/checklist.json</b>${m.publishedBy ? `, published by <b>${esc(m.publishedBy)}</b>` : ''}${m.publishedAt ? ` on ${fmtWhen(m.publishedAt)}` : ''}. Everyone connected to this folder uses it.`)}${stale}`;
    return `<div class="hstack">${badge('Unpublished changes', 'watch')}${counts}${log}</div>${line(`<b>${esc(diffWords(tplDiff(BASE.tpl, TPL)))}</b>. Only you can see these edits until you <b>publish</b> them.`)}${ownersLine}${newer}${stale}`;
  }
  const noShared = sharedOn() && shared.tplExists === false ? line(`The shared folder <b class="mono">${esc(shared.name)}</b> has no checklist yet. <b>Publish</b> it so everyone uses this one.`) : '';
  if (!tplIsCustom()) return `<div class="hstack">${badge('Built-in checklist', 'ink-3')}${counts}</div>${noShared}${ownersLine}`;
  return `<div class="hstack">${badge('Customised in this browser', 'watch')}${counts}</div>
    ${ownersLine}${noShared || line('Your changes are saved in this browser as you type. To give everyone the same checklist, connect a shared folder and publish it, or use <b>Download tool with this checklist</b>.')}
    ${tplBasedOnOld() ? `<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>This copy of the tool has a newer built-in checklist.</b> Your customisation was made on another version. Take what is new below, or reset to use the built-in one.</span><span></span></div>` : ''}`;
}
function tplActionsHtml() {
  const sharedBase = BASE.source === 'shared';
  const owner = isOwner(myId());
  return `${sharedOn() ? `<button class="btn pri" data-a="tplPublish" ${(sharedBase && !tplIsCustom()) || !owner ? 'disabled' : ''} title="${owner ? '' : 'Only checklist owners can publish: ' + esc(ownerNames())}">Publish to shared folder…</button>` : ''}
    ${sharedOn() && !owner ? `<button class="btn" data-a="suggestNew">Suggest a check or question</button>` : ''}
    <button class="btn${sharedOn() ? '' : ' pri'}" data-a="tplBake">Download tool with this checklist</button>
    <button class="btn" data-a="tplExport">Export .json</button>
    <button class="btn" data-a="openFile">Import…</button>
    <span class="sp"></span>
    <button class="btn ghost danger" data-a="tplReset" ${tplIsCustom() ? '' : 'disabled'}>${sharedBase ? 'Discard unpublished changes' : 'Reset to built-in'}</button>`;
}
const offerWords = n => [n.checks && pl(n.checks, 'new check'), n.types.length && pl(n.types.length, 'new object type'), n.qs.length && pl(n.qs.length, 'ready-made question'), n.reword.length && `better wording for ${n.reword.length}`, n.guides.length && `a reason for ${n.guides.length} of your checks`].filter(Boolean).join(', ');
function setupBanners() {
  const n = builtinNews(), out = [], sg = openSugg(), owner = isOwner(myId());
  if (n.n) out.push(`<div class="banner" style="--pen:var(--pen-2)"><span class="ic"></span><span><b>This version of the tool has more to offer:</b> ${offerWords(n)}. Nothing is added until you pick it.${n.secs.some(s => s.isNew) ? `<br><span class="dim">New sections: ${n.secs.filter(s => s.isNew).map(s => esc(s.title)).join(' · ')}</span>` : ''}</span><button class="btn" data-a="tplTake">Choose what to add…</button></div>`);
  if (sg.length) out.push(unit('Suggestions from the team', sg.map(s => `<div class="sg"><span class="kb" style="--pen:var(--pen-4)"><i></i>${s.kind === 'question' ? 'Question' : 'Check'}</span><div><b>${esc(s.text)}</b>${s.why ? `<div class="ink2 small">${esc(s.why)}</div>` : ''}<div class="dim small">${esc(s.byName || s.by || '')}, ${fmtDate(s.at)}${s.kind !== 'question' && TPL.sections.some(x => x.id === s.sec) ? ` · for ${esc(TPL.sections.find(x => x.id === s.sec).title)}` : ''}${s.from ? ` · from ${esc(s.from)}` : ''}</div></div>
    <div class="hstack">${owner ? `<button class="btn sm" data-a="sgAdd" data-id="${esc(s.id)}">Add</button><button class="btn sm ghost" data-a="sgNo" data-id="${esc(s.id)}">Decline</button>` : sameId(s.by, myId()) ? `<button class="btn sm ghost" data-a="sgNo" data-id="${esc(s.id)}">Take it back</button>` : ''}</div></div>`).join(''), { p: 'pen-4', meta: String(sg.length) }));
  return out.length ? `<div class="stack rise" style="margin-bottom:var(--gap)">${out.join('')}</div>` : '';
}
const rowBtns = (act, i, len, extra = '', del = true) => `<div class="rowbtns">
    <button class="iconbtn" data-a="${act}Move" ${extra} data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} title="Move up">↑</button>
    <button class="iconbtn" data-a="${act}Move" ${extra} data-i="${i}" data-d="1" ${i < len - 1 ? '' : 'disabled'} title="Move down">↓</button>
    ${del ? `<button class="iconbtn del" data-a="${act}Del" ${extra} data-i="${i}" title="Delete">✕</button>` : ''}</div>`;
const chipsFor = (a, i, opts, on, attr = '') => `<div class="chips">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<button type="button" class="tchip" aria-pressed="${(on || []).includes(v)}" data-a="${a}" data-i="${i}" data-v="${esc(v)}" ${attr}>${esc(l)}</button>`; }).join('')}</div>`;

/* ---- questions ---- */
function questionsHtml() {
  const qs = tplQuestions(), live = qs.filter(q => !q.off).length;
  return unit('Questions for every review', `<p class="ink2 small" style="margin:-4px 0 10px;line-height:1.6">The developer answers these before sending, and the reviewer goes through each answer or asks back. Switch on what your team should never forget to ask. New ones take effect on the next review as soon as you publish.</p>
    <div class="qlist">${qs.map((q, i) => questionRow(q, i, qs.length)).join('')}</div>
    <div class="quick"><input class="inp sans" id="qNew" data-keep="1" placeholder="Type a new question, e.g. Does the interface partner need to be told?" autocomplete="off" data-enter="qAdd"><select class="inp sans" id="qNewType" data-keep="1" style="width:auto">${Object.entries(QTYPES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="btn" data-a="qAdd">Add question</button></div>`,
    { p: 'pen-5', id: 'u-tq', meta: `${live} of ${qs.length} switched on` });
}
function questionRow(q, i, len) {
  const open = !!ui.qOpen[q.id], opts = qOpts(q);
  const bits = [q.type === 'text' ? 'free text' : opts.join(' / '), q.on?.length ? `asks for more on “${q.on.join('”, “')}”` : '', q.types?.length || q.mods?.length ? `only for ${[...(q.types || []).map(t => TPL.objectTypes.find(o => o.id === t)?.label || t), ...(q.mods || [])].slice(0, 3).join(', ')}${(q.types?.length || 0) + (q.mods?.length || 0) > 3 ? '…' : ''}` : 'every review', q.checks?.length ? `ticks ${pl(q.checks.length, 'check')}` : '', q.two?.length ? 'second approval' : ''].filter(Boolean);
  return `<div class="qrowe${q.off ? ' off' : ''}">
    <button type="button" class="tog inline${q.off ? '' : ' on'}" data-a="qOff" data-i="${i}" title="${q.off ? 'Switched off: nobody is asked' : 'Asked on every review that fits'}"><span class="sw"></span></button>
    <div style="min-width:0"><input class="inp sans qtext" data-t="questions.${i}.text" value="${esc(q.text)}" placeholder="Your question"><div class="dim small qbits">${esc(bits.join(' · '))}</div></div>
    <div class="hstack" style="gap:2px;flex-wrap:nowrap"><button class="btn sm ghost" data-a="qMore" data-id="${esc(q.id)}">${open ? 'Close' : 'Details'}</button>${rowBtns('q', i, len)}</div>
    ${open ? `<div class="qedit">
      <label class="field"><span class="k">Answer</span><select class="inp sans" data-a2="qType" data-i="${i}">${Object.entries(QTYPES).map(([k, l]) => `<option value="${k}"${q.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      ${q.type === 'choice' ? `<label class="field"><span class="k">Options</span><input class="inp sans" data-tl="questions.${i}.opts" value="${esc((q.opts || []).join(', '))}" placeholder="e.g. Clean, Findings left, Not run"><span class="hint">Separate them with commas.</span></label>` : ''}
      ${opts.length ? `<div class="field"><span class="k">Ask for more when the answer is</span>${chipsFor('qOn', i, opts, q.on)}</div>` : ''}
      ${q.type === 'text' || q.on?.length ? `<label class="field full"><span class="k">${q.type === 'text' ? 'What a good answer contains' : 'What to ask for then'}</span><input class="inp sans" data-t="questions.${i}.detail" value="${esc(q.detail || '')}" placeholder="e.g. Which countries (MOLGA), and what keeps the others out?"></label>` : ''}
      <label class="field full"><span class="k">Why it is asked</span><input class="inp sans" data-t="questions.${i}.why" value="${esc(q.why || '')}" placeholder="Shown behind the ? next to the question"></label>
      ${q.on?.length ? `<div class="field full"><span class="k">Tick these checks with that answer</span><div class="chips">${(q.checks || []).map(id => { const c = tplItem(id); return `<span class="tag" title="${esc(c?.text || '')}">${esc(id)}${c ? ` <span class="dim" style="font-family:var(--sans)">&nbsp;${esc(c.text.slice(0, 44))}…</span>` : ' <span class="dim">&nbsp;(gone)</span>'}<button type="button" class="tag-x" data-a="qChkDel" data-i="${i}" data-v="${esc(id)}" title="Remove">✕</button></span>`; }).join('')}<button type="button" class="btn sm" data-a="qChkPick" data-i="${i}">＋ Pick checks</button></div></div>
        <label class="field full"><span class="k">Words that make another answer doubtful</span><textarea class="inp" rows="1" data-tl="questions.${i}.hints" placeholder="e.g. MOLGA, India, statutory">${esc((q.hints || []).join(', '))}</textarea><span class="hint">If the developer answers otherwise but one of these words is in the title, description, objects or notes, the reviewer is told and can ask back with one click.</span></label>
        <div class="field"><span class="k">Two people have to approve when the answer is</span>${chipsFor('qTwo', i, opts, q.two)}</div>` : ''}
      ${q.type === 'choice' ? `<div class="field"><span class="k">This answer means ATC was clean</span>${chipsFor('qAtc', i, opts, q.atcOn)}</div>` : ''}
      <div class="field full"><span class="k">Only ask for these object types <span class="dim">(none = always)</span></span>${chipsFor('qTypes', i, TPL.objectTypes.map(o => [o.id, o.label || 'Untitled type']), q.types)}</div>
      <div class="field full"><span class="k">or for these modules</span>${chipsFor('qMods', i, MODULES, q.mods)}</div>
    </div>` : ''}
  </div>`;
}

/* ---- sections and checks ---- */
function sectionsHtml() {
  const t = TPL, q = ui.tplQ.trim().toLowerCase();
  const closed = id => q ? false : ui.tplCollapsed[id] ?? true;
  const hit = it => !q || [it.id, it.text, it.why, it.ex].join(' ').toLowerCase().includes(q);
  const lastSec = TPL.sections.some(s => s.id === ui.quickSec) ? ui.quickSec : t.sections[0]?.id;
  return `<div class="quick">
      <select class="inp sans" id="quickSec" style="width:auto;max-width:240px">${t.sections.map(s => `<option value="${esc(s.id)}"${s.id === lastSec ? ' selected' : ''}>${esc(s.title || 'Untitled section')}</option>`).join('')}</select>
      <input class="inp sans" id="quickText" data-keep="1" placeholder="Type a new check and press Enter" autocomplete="off" data-enter="quickAdd"><button class="btn" data-a="quickAdd">Add check</button><button class="btn ghost" data-a="addMany">Add several…</button></div>
    <div class="tools" style="margin-top:12px"><input class="inp sans" type="search" id="tplQ" data-tq="1" placeholder="Search the checks…" value="${esc(ui.tplQ)}"><span class="dim small"><span class="essn">★</span> essential · <span class="atc">ATC</span> a tool finds it</span><span class="sp"></span><button class="btn sm ghost" data-a="tplExpand" data-v="0">Expand all</button><button class="btn sm ghost" data-a="tplExpand" data-v="1">Collapse all</button></div>
    <div class="secs">${t.sections.map((s, si) => {
      const items = s.items.map((it, ii) => [it, ii]).filter(([it]) => hit(it));
      if (q && !items.length) return '';
      return `<div class="sec${closed(s.id) ? ' closed' : ''}">
      <div class="sec-h" data-a="tplToggle" data-s="${esc(s.id)}">
        <span class="chev">▾</span>
        <input class="inp sec-title" data-t="sections.${si}.title" value="${esc(s.title)}" placeholder="Section name">
        <span class="cnt">${s.mods?.length ? `<span class="dim">${esc(s.mods.join(', '))}</span>` : ''}${pl(s.items.filter(i => !i.off).length, 'check')}</span>
        <button class="btn sm ghost" data-a="secMods" data-i="${si}" title="Suggest this section for a module as well">Modules</button>
        ${rowBtns('tplSec', si, t.sections.length)}
      </div>
      <div class="sec-b">
        ${items.map(([it, ii]) => tplItemHtml(it, si, ii, s.items.length)).join('')}
        ${q ? '' : `<div class="titem add"><button class="btn sm" data-a="tplAddItem" data-i="${si}">＋ Add check</button></div>`}
      </div></div>`;
    }).join('') || '<div class="empty"><span>No check matches.</span></div>'}</div>
    <div class="addrow"><button class="btn sm" data-a="tplAddSec">＋ Add section</button></div>`;
}
function tplItemHtml(it, si, ii, len) {
  const open = !!ui.tplOpen[it.id], g = !!(it.why || it.ex), at = `data-si="${si}" data-i="${ii}"`;
  return `<div class="titem${it.off ? ' off' : ''}" data-tid="${esc(it.id)}">
    <span class="num" title="${esc(it.id)}">${ii + 1}</span>
    <textarea class="inp" rows="1" data-t="sections.${si}.items.${ii}.text" placeholder="Describe the check, e.g. “Selection screen inputs are validated in AT SELECTION-SCREEN.”">${esc(it.text)}</textarea>
    <div class="hstack" style="gap:2px;flex-wrap:nowrap;padding-top:4px">
      ${it.off ? `<button class="btn sm" data-a="itemOff" ${at}>Switch on</button>` : `<button class="iconbtn x star${it.core ? ' on' : ''}" data-a="itemCore" ${at} title="${it.core ? 'Essential: ticked by “Tick the essentials”' : 'Make it an essential check'}">${it.core ? '★' : '☆'}</button>`}
      <span role="button" tabindex="0" class="gbtn${g ? ' has' : ''}${open ? ' on' : ''}" data-a="tplGuide" data-id="${esc(it.id)}" title="${g ? 'Why it matters, and more' : 'Say why it matters, add an example, move it or switch it off'}">⋯</span>${rowBtns('tplItem', ii, len, `data-si="${si}"`, false)}</div>
    ${open ? `<div class="gedit"><label class="field"><span class="k">Why it matters</span><textarea class="inp" rows="2" data-t="sections.${si}.items.${ii}.why" placeholder="e.g. An empty driver table makes FOR ALL ENTRIES read the whole table.">${esc(it.why || '')}</textarea></label>
      <label class="field"><span class="k">Example — good / bad</span><textarea class="inp" style="font-family:var(--mono);font-size:11.5px" rows="3" data-t="sections.${si}.items.${ii}.ex" placeholder="A made-up example, never code from the system.">${esc(it.ex || '')}</textarea></label>
      <div class="full hstack"><button type="button" class="tog inline${it.atc ? ' on' : ''}" data-a="itemAtc" ${at}>ATC or Code Inspector finds this <span class="sw"></span></button><span class="sp"></span>
        <label class="hstack small dim">Move to <select class="inp sans" style="width:auto;height:26px" data-a2="itemTo" ${at}>${TPL.sections.map(s => `<option value="${esc(s.id)}"${s.id === TPL.sections[si].id ? ' selected' : ''}>${esc(s.title || 'Untitled section')}</option>`).join('')}</select></label>
        <button class="btn sm ghost" data-a="itemOff" ${at} title="It is no longer offered, but nothing is lost">${it.off ? 'Switch on' : 'Switch off'}</button><button class="btn sm ghost danger" data-a="tplItemDel" ${at}>Delete</button></div></div>` : ''}
  </div>`;
}

function vSetup() {
  const t = TPL, r = rules();
  return `<div class="th rise" style="--pen:var(--pen-4)"><div><div class="no">05 · CHECKLIST</div><h1>Checklist setup <span class="t">${esc(t.name)} · v${esc(t.version)}</span></h1></div></div>
  ${setupBanners()}
  <div class="stack">
  ${unit('Status', `<div class="tplstate" id="tplState">${tplStateHtml()}</div>
    <div class="tools" id="tplActions" style="margin:14px 0 0">${tplActionsHtml()}</div>
    <details class="more"><summary>How do I share it with my team?</summary>
      <div class="note"><span class="ring"></span><span><b>Best:</b> connect the team’s shared Teams folder on the home page and <b>Publish to shared folder</b>. Everyone connected picks it up automatically and sees what changed.</span></div>
      <div class="note"><span class="ring"></span><span><b>Without a shared folder:</b> “Download tool with this checklist” saves a new <code>Code Review Desk.html</code> with your checklist built in. Replace the shared copy with it.</span></div>
      <div class="note"><span class="ring"></span><span><b>Alternative:</b> export the checklist .json. Colleagues import it via <b>Open a file</b>; it is then kept in their browser.</span></div>
      <div class="note"><span class="ring"></span><span>Reviews that are already out keep the wording they were sent with. New questions are asked on them too.</span></div>
    </details>`, { p: 'pen-4' })}
  ${questionsHtml()}
  ${unit('Sections and checks', `<div id="tplSecs">${sectionsHtml()}</div>`, { p: 'pen-4', meta: `${tplCount(t)} checks` })}
  ${unit('Object types', `<div>${t.objectTypes.map((o, i) => `<div class="trow">
      <input class="inp sans" data-t="objectTypes.${i}.label" value="${esc(o.label)}" placeholder="e.g. Workflow / BRF+ rule">
      <div class="chips">${t.sections.map(s => `<button class="tchip" aria-pressed="${o.secs.includes(s.id)}" data-a="tplTypeSec" data-i="${i}" data-s="${esc(s.id)}">${esc(s.title || 'Untitled section')}</button>`).join('') || '<span class="dim small">Add a section first.</span>'}</div>
      ${rowBtns('tplType', i, t.objectTypes.length)}
    </div>`).join('') || '<div class="empty"><span>No object types yet.</span></div>'}</div>
    <div class="addrow"><button class="btn sm" data-a="tplAddType">＋ Add object type</button></div>`, { p: 'pen-4', meta: 'linked sections are suggested, never enforced' })}
  ${unit('How we review', `<div class="frm">
      <label class="field"><span class="k">A review is started within</span><div class="hstack"><input class="inp" type="number" min="1" max="30" style="width:80px" data-tn="rules.days" value="${r.days}"><span class="small ink2">working days</span></div><span class="hint">After that the queue marks it, and a reminder can be copied.</span></label>
      <div class="field"><span class="k">Your own change</span><button type="button" class="tog${r.own ? ' on' : ''}" data-a="ruleOwn"><span>Someone else has to approve it</span><span class="sw"></span></button></div>
      <label class="field full"><span class="k">House rules</span><textarea class="inp" rows="8" data-t="rules.how" placeholder="One per line. Shown next to every review.">${esc(r.how)}</textarea></label>
      <label class="field full"><span class="k">What we don’t review here</span><textarea class="inp" rows="2" data-t="rules.skip" placeholder="e.g. Formatting (Pretty Printer or ABAP Cleaner does it), naming that Code Inspector checks">${esc(r.skip)}</textarea></label>
    </div>`, { p: 'pen-4', meta: 'shown next to every review' })}
  ${unit('Details', `<div class="frm">
      <label class="field"><span class="k">Checklist name</span><input class="inp sans" data-t="name" value="${esc(t.name)}" placeholder="e.g. ABAP Code Review Checklist"></label>
      <label class="field"><span class="k">Version</span><input class="inp" data-t="version" value="${esc(t.version)}" placeholder="e.g. 2027.2"><span class="hint">Printed on every review. Publishing suggests the next number.</span></label>
      <label class="field"><span class="k">Systems for version backup</span><input class="inp" data-t="__systems" value="${esc(t.systems.join(', '))}" placeholder="e.g. DEV, QAS, PRD"><span class="hint">Separated by commas. Leave empty for free text.</span></label>
    </div>`, { p: 'pen-4' })}
  </div>`;
}
function autoGrow(el) { el.style.height = 'auto'; el.style.height = (el.scrollHeight + 2) + 'px'; }
const moveIn = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
function tplChanged() { saveTpl(); render(); }
/* "Add several": one per line. Bullets, numbers and ticks from Word, Excel or a wiki are dropped; a tab starts the reason. */
function linesToChecks(text) {
  return String(text || '').split(/\r?\n/).map(l => {
    const [a, ...rest] = l.split('\t').map(x => x.trim()).filter(Boolean);
    const t = (a || '').replace(/^(?:[-–—•*·▪◦☐☑✔✓]|\[[ xX]?\]|\(?\d{1,3}[.)]|\(?[a-zA-Z][.)])\s+/, '').trim();
    /* a pasted table often starts with a running number: "12 <tab> text" */
    if (/^\d{1,3}[.)]?$/.test(t) && rest.length) return { text: rest[0], ...(rest.length > 1 ? { why: rest.slice(1).join(' ') } : {}) };
    return t ? { text: t, ...(rest.length ? { why: rest.join(' ') } : {}) } : null;
  }).filter(Boolean);
}
function diffHtml(d) {
  const li = (l, p, f) => l.length ? `<h4 style="color:var(--${p})">${f} (${l.length})</h4>${l.map(x => `<div class="dfl"><span class="dim">${esc(x.sec || '')}</span><span>${esc(x.t)}${x.from && x.from !== x.t ? `<br><s class="dim">${esc(x.from)}</s>` : ''}</span></div>`).join('')}` : '';
  return `${li(d.added || [], 'good', 'Added')}${li(d.changed || [], 'watch', 'Changed')}${li(d.removed || [], 'bad', 'Switched off or removed')}`;
}
function importTpl(raw, name) {
  if (!raw || !Array.isArray(raw.sections)) return toast(`“${name}” doesn’t contain a checklist.`, true);
  const t = normalizeTpl(raw);
  confirmDlg('Use this checklist?', `“${t.name}” v${t.version}: ${pl(t.sections.length, 'section')}, ${pl(tplCount(t), 'check')}, ${pl(t.objectTypes.length, 'object type')}${t.questions ? `, ${pl(t.questions.filter(q => !q.off).length, 'question')}` : ''}. It replaces the checklist in this browser. Reviews already sent are not affected.`, 'Use checklist')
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
