/* ============================================================ developer view */
function devChecks(d) {
  const sel = selItems(d);
  const noS = sel.filter(([, i]) => !i.dev.s).length;
  const noC = sel.filter(([, i]) => i.dev.s === 'N' && !i.dev.c.trim()).length;
  const list = [
    { ok: !!d.header.ticket.trim(), t: 'Ticket number' },
    { ok: !!d.header.devId.trim(), t: 'Developer SAP ID' },
    { ok: d.objects.some(o => o.name.trim()), t: 'At least one object' },
    { ok: trsOf(d).length > 0, t: 'At least one transport request' },
    { ok: sel.length > 0, t: sel.length ? `${pl(sel.length, 'check')} ticked` : 'Tick the checks that apply' },
    { ok: sel.length > 0 && noS === 0, t: noS ? `${pl(noS, 'ticked check')} still need${noS === 1 ? 's' : ''} your self-review` : 'Self-review done' },
    { ok: noC === 0, t: noC ? `${noC} “Not followed” need${noC === 1 ? 's' : ''} a reason` : 'Exceptions explained' },
  ];
  if (d.stage === 'changes') {
    const open = sel.filter(([, i]) => i.rev.s === 'N' && !i.reply.trim()).length;
    list.push({ ok: open === 0, t: open ? `${pl(open, 'flagged check')} need${open === 1 ? 's' : ''} your answer` : 'Reviewer findings answered' });
  }
  if (d.assignee.id && sameId(d.assignee.id, d.header.devId)) list.push({ ok: false, soft: true, t: 'The reviewer is the same person as the developer' });
  if (team.members.length) {
    if (d.header.devId && !memberOf(d.header.devId)) list.push({ ok: false, soft: true, t: `${d.header.devId} isn’t on the team list` });
    if (d.assignee.id && !memberOf(d.assignee.id)) list.push({ ok: false, soft: true, t: `Reviewer ${d.assignee.id} isn’t on the team list — check the ID` });
  }
  return list;
}
function devBanners(d) {
  const out = [];
  if (d.stage === 'changes') out.push(`<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>Changes requested — round ${d.round}.</b> ${esc(revWho(d))}${d.review.date ? ' on ' + fmtDate(d.review.date) : ''}. Fix the flagged checks below, answer each one, then resubmit.${d.review.comment ? `<div class="q">“${esc(d.review.comment)}”</div>` : ''}</span><span></span></div>`);
  if (d.stage === 'submitted') out.push(`<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>With the reviewer — read-only.</b> ${sharedOn() ? 'It is in their queue now.' : 'Your reviewer has the file you sent.'} To change something, recall it first: it becomes a draft again until you resubmit.</span><button class="btn" data-a="recall">Recall to edit</button></div>`);
  if (devEditable(d)) { const lb = lockBanner(d); if (lb) out.push(lb); }
  const me = myId();
  if (devEditable(d) && me && d.header.devId && !sameId(d.header.devId, me) && d.history.length) out.push(`<div class="banner" style="--pen:var(--pen-4)"><span class="ic"></span><span>This review belongs to <b>${esc(devWho(d))}</b>. You can edit it, but they may be working on it too.</span><span></span></div>`);
  return out.length ? `<div class="banners rise">${out.join('')}</div>` : '';
}
function vDev() {
  const d = doc, h = d.header, editable = devEditable(d);
  const sug = suggestedSecs(d);
  const secs = sectionsFor(d);
  const typeOpts = v => `<option value="">Type…</option>` + TPL.objectTypes.map(t => `<option value="${esc(t.id)}"${t.id === v ? ' selected' : ''}>${esc(t.label || 'Untitled type')}</option>`).join('')
    + (v && !TPL.objectTypes.some(t => t.id === v) ? `<option value="${esc(v)}" selected>${esc(typeLabelOf({ type: v, typeLabel: d.objects.find(o => o.type === v)?.typeLabel }) || v)}</option>` : '');
  const secHtml = secs.map(s => {
    const selCount = s.items.filter(i => d.items[i.id]?.sel).length;
    const isSug = sug.has(s.id);
    const closed = ui.collapsed[s.id] ?? !(isSug || selCount > 0 || (!sug.size && s.id === 'GEN'));
    const items = s.items.filter(i => !ui.selOnly || d.items[i.id]?.sel);
    if (ui.selOnly && !items.length) return '';
    return `<div class="sec${closed ? ' closed' : ''}">
      <div class="sec-h" data-a="toggleSec" data-s="${esc(s.id)}">
        <span class="chev">▾</span>
        <input type="checkbox" class="ck" style="--pen:var(--pen-6)" data-a="selSec" data-s="${esc(s.id)}" ${selCount === s.items.length ? 'checked' : ''} ${selCount && selCount < s.items.length ? 'data-ind="1"' : ''} title="Tick / untick every check in this section">
        <h3>${esc(s.title)}</h3>${isSug ? '<span class="kb solid" style="--pen:var(--pen-6)"><i></i>Suggested</span>' : ''}
        <span class="cnt">${dotBar(s.items.length ? selCount / s.items.length : 0, 12, 'var(--pen-6)')}${selCount}/${s.items.length}</span>
      </div>
      <div class="sec-b">${items.map(i => devItem(i)).join('')}</div>
    </div>`;
  }).join('');

  return `<div class="th rise" style="--pen:var(--pen-6)"><div><div class="no">02 · DEVELOPER</div><h1><span class="tk">${esc(h.ticket || 'New review')}</span>${h.title ? `<span class="t">${esc(h.title)}</span>` : ''}</h1></div>
      <div class="acts">${stageKb(d.stage, d.round)}</div></div>
    ${devBanners(d)}
    <div class="lay"><fieldset class="fs" ${editable ? '' : 'disabled'}>
    ${unit('<span class="no">01</span> Change details', `<div class="frm">
        ${fld('Ticket no', 'header.ticket', { req: true, ph: 'e.g. CHG-10452', mono: true })}
        ${fld('Module', 'header.module', { list: 'dl-modules', ph: 'e.g. PA' })}
        ${fld('Creation date', 'header.created', { type: 'date', mono: true })}
        ${fld('Short title', 'header.title', { wide: true, ph: 'e.g. Leave balance report — add carry-forward column' })}
        ${fld('What changed and why', 'header.summary', { area: true, wide: true, rows: 3, ph: 'A few lines for the reviewer: scope, approach, anything risky or worth a closer look.' })}
        ${fld('Developer SAP ID', 'header.devId', { req: true, mono: true, list: 'dl-team' })}
        ${fld('Developer name', 'header.devName')}
        ${fld('Reviewer SAP ID', 'assignee.id', { mono: true, ph: 'Optional', list: 'dl-team', help: team.members.length ? 'Pick from the team list. It puts the review in their “Needs my review” list.' : 'Puts the review in their “Needs my review” list.' })}
        ${fld('Reviewer name', 'assignee.name', { ph: 'Optional' })}
        ${sysField('System/Client — development', 'header.devSystem', { ph: 'e.g. DEV.100', help: 'Usually one. Press Enter to add another.' })}
        ${sysField('Systems/Clients — import required', 'header.importSystem', { wide: true, ph: 'e.g. QAS.200', help: 'Add every target system. Enter or comma adds each one.' })}
      </div><datalist id="dl-sys">${store.get('sysHistory', []).map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="dl-modules">${MODULES.map(m => `<option value="${m}">`).join('')}</datalist>${teamDl()}`, { p: 'pen-6' })}

    ${unit('<span class="no">02</span> Objects', `<div class="tbl-wrap"><table class="tbl ed"><thead><tr><th style="width:36%">Object name</th><th style="width:30%">Type</th><th>Note</th><th></th></tr></thead><tbody>
      ${d.objects.map((o, i) => `<tr>
        <td><input class="inp" data-b="objects.${i}.name" value="${esc(o.name)}" placeholder="e.g. ZHR_LEAVE_BALANCE_RPT"></td>
        <td><select class="inp sans" data-b="objects.${i}.type" data-rr="1">${typeOpts(o.type)}</select></td>
        <td><input class="inp sans" data-b="objects.${i}.note" value="${esc(o.note)}" placeholder="e.g. modified — routine GET_DATA"></td>
        <td>${d.objects.length > 1 ? `<button class="iconbtn x" data-a="delObj" data-i="${i}" title="Remove">✕</button>` : ''}</td>
      </tr>`).join('')}
      </tbody></table></div>
      <div class="addrow"><button class="btn sm" data-a="addObj">＋ Add object</button></div><div id="seenBox">${seenHtml(d)}</div>`, { p: 'pen-6', meta: 'the type suggests which checklist sections apply' })}

    ${unit('<span class="no">03</span> Transport requests', `<div class="tbl-wrap"><table class="tbl ed"><thead><tr><th style="width:26%">Transport request</th><th style="width:22%">Source system/client</th><th>Note</th><th></th></tr></thead><tbody>
      ${d.transports.map((t, i) => `<tr>
        <td><input class="inp" data-b="transports.${i}.tr" data-trin="${i}" value="${esc(t.tr)}" placeholder="e.g. DEVK900123" autocomplete="off"></td>
        <td><input class="inp" data-b="transports.${i}.system" data-trsys="1" list="dl-src" value="${esc(t.system)}" placeholder="${esc(splitList(h.devSystem)[0] || 'e.g. DEV.100')}" autocomplete="off"></td>
        <td><input class="inp sans" data-b="transports.${i}.note" value="${esc(t.note)}" placeholder="e.g. Workbench — report program and text elements"></td>
        <td>${d.transports.length > 1 ? `<button class="iconbtn x" data-a="delTr" data-i="${i}" title="Remove">✕</button>` : ''}</td>
      </tr>`).join('')}
      </tbody></table></div>
      <datalist id="dl-src"></datalist>
      <div class="addrow"><button class="btn sm" data-a="addTr">＋ Add transport</button><span class="dim small">Paste a list of TR numbers into one box to add a row for each; text around them is ignored.</span></div>`, { p: 'pen-6', meta: 'the reviewer ticks each one off' })}

    ${unit('<span class="no">04</span> Version backup', `<button type="button" class="tog${d.backupOn ? ' on' : ''}" data-a="toggleBackup"><span>Record the existing TRs present in each system before this one moves</span><span class="sw"></span></button>
      ${d.backupOn ? `<div class="tbl-wrap" style="margin-top:8px"><table class="tbl ed"><thead><tr><th>Object</th><th style="width:110px">System</th><th>Dev</th><th>PreProd</th><th>Prod</th><th></th></tr></thead><tbody>
        ${d.backup.map((b, i) => `<tr>
          <td><input class="inp" data-b="backup.${i}.object" value="${esc(b.object)}" list="dl-objs"></td>
          <td>${TPL.systems.length ? `<select class="inp" data-b="backup.${i}.system">${[...new Set([...(b.system ? [b.system] : []), ...TPL.systems])].map(s => `<option${s === b.system ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>` : `<input class="inp" data-b="backup.${i}.system" value="${esc(b.system)}" placeholder="e.g. DEV">`}</td>
          <td><input class="inp" data-b="backup.${i}.dev" value="${esc(b.dev)}"></td>
          <td><input class="inp" data-b="backup.${i}.preprod" value="${esc(b.preprod)}"></td>
          <td><input class="inp" data-b="backup.${i}.prod" value="${esc(b.prod)}"></td>
          <td><button class="iconbtn x" data-a="delBk" data-i="${i}" title="Remove">✕</button></td>
        </tr>`).join('')}
      </tbody></table></div>
      <datalist id="dl-objs">${d.objects.filter(o => o.name).map(o => `<option value="${esc(o.name)}">`).join('')}</datalist>
      <div class="addrow"><button class="btn sm" data-a="addBk">＋ Add row</button></div>` : ''}`, { p: 'pen-6', meta: 'optional' })}

    ${unit('<span class="no">05</span> Applicable checks', `<div class="tools">
        <input class="inp sans" type="search" id="checkQ" data-f="1" placeholder="Filter checks…" value="${esc(ui.filter)}">
        <button type="button" class="tog inline${ui.selOnly ? ' on' : ''}" data-a="selOnly">Ticked only <span class="sw"></span></button>
        <span class="sp"></span>
        ${sug.size ? `<button class="btn sm" data-a="tickSug">Tick all suggested</button>` : ''}
        <button class="btn sm ghost" data-a="expandAll">Expand all</button>
        <button class="btn sm ghost" data-a="collapseAll">Collapse all</button>
      </div>
      <p class="sugline">${sug.size ? `Suggested for your object types: <b>${[...sug].map(id => esc(TPL.sections.find(s => s.id === id)?.title || id)).join(', ')}</b>. Suggestions only — tick whatever applies.` : 'Set an object type above to get section suggestions.'}</p>
      <div class="secs" id="checks">${secHtml}</div>`, { p: 'pen-6', meta: 'only ticked checks go to the reviewer' })}
    </fieldset>
    <aside class="side" id="side">${devSide()}</aside></div>`;
}
function devItem(i) {
  const it = doc.items[i.id];
  const on = !!it?.sel;
  const revNote = on && doc.stage === 'changes' && (it.rev.s || it.rev.c)
    ? `<div class="revnote"><span class="lbl">Reviewer</span>${chip(it.rev.s)}<span>${esc(it.rev.c)}</span></div>
       ${it.rev.s === 'N' || it.rev.c ? `<input class="inp sans cmt" data-b="items.${i.id}.reply" value="${esc(it.reply)}" placeholder="Your response to the reviewer${it.rev.s === 'N' ? ' (required)' : ''}">` : ''}`
    : '';
  return `<div class="item${on ? ' on' : ''}" data-q="${esc((i.id + ' ' + i.text).toLowerCase())}">
    <label class="item-top"><input type="checkbox" class="ck" style="--pen:var(--pen-6)" data-a="selItem" data-id="${esc(i.id)}" ${on ? 'checked' : ''}><span class="num">${i.n}</span><span>${esc(i.text)}${it?.by === 'rev' ? ' <span class="kb" style="--pen:var(--pen-5)"><i></i>Added by reviewer</span>' : ''}</span><span>${guideBtn(i.id)}</span></label>
    ${guideBlock(i.id)}
    ${on ? `<div class="item-x">${seg('devS', i.id, it.dev.s)}
      <input class="inp sans cmt" data-b="items.${i.id}.dev.c" value="${esc(it.dev.c)}" placeholder="${it.dev.s === 'N' ? 'Why not followed? (required)' : 'Developer comment (optional)'}">
      ${revNote}</div>` : ''}
  </div>`;
}
function devSide() {
  const d = doc, checks = devChecks(d), ready = checks.filter(c => !c.soft).every(c => c.ok), editable = devEditable(d);
  const secs = selectedSections(d), sel = selItems(d).map(([, i]) => i);
  const n = k => sel.filter(i => i.dev.s === k).length, done = sel.filter(i => i.dev.s).length;
  const o = { total: sel.length, done, pen: 'pen-6', sub: 'SELF-REVIEWED' };
  const actions = editable
    ? `<button class="btn pri block" data-a="submit" ${ready ? '' : 'disabled'}>${d.stage === 'changes' ? `Resubmit — round ${d.round + 1}` : sharedOn() ? 'Send for review' : 'Save file for reviewer'}</button>
       <button class="btn block" data-a="saveDraft">${sharedOn() ? 'Save draft to folder' : 'Save draft file'} <kbd>Ctrl S</kbd></button>
       <button class="btn ghost block" data-a="nav" data-v="report">Preview the document</button>
       ${d.history.length || d.shared ? '<button class="btn ghost danger block" data-a="withdraw">Withdraw review…</button>' : ''}`
    : `<button class="btn block" data-a="recall" ${d.stage === 'submitted' ? '' : 'disabled'}>Recall to edit</button>
       <button class="btn ghost block" data-a="nav" data-v="report">See the document</button>
       <button class="btn ghost danger block" data-a="withdraw">Withdraw review…</button>`;
  return `${unit(editable ? 'Ready to send?' : 'Status', `${editable ? readyList(checks) : `<div class="ready"><div class="rd"><i style="border-color:var(--watch)"></i><span>${d.stage === 'submitted' ? 'Waiting for the reviewer.' : 'Approved — nothing more to do here.'}</span></div></div>`}<div class="sideacts">${actions}</div>`, { p: 'pen-6' })}
    ${unit('Checklist', `<div class="ringbox"><canvas data-ch="prog" data-o='${esc(JSON.stringify(o))}'></canvas>
      <div class="legend"><span style="--pen:var(--good)"><i></i>Followed<b>${n('F')}</b></span><span style="--pen:var(--bad)"><i></i>Not followed<b>${n('N')}</b></span><span style="--pen:var(--ink-3)"><i></i>N/A<b>${n('NA')}</b></span><span style="--pen:var(--ink-4)"><i></i>To assess<b>${sel.length - done}</b></span></div></div>
      ${secs.length ? `<div class="secsum" style="margin-top:10px">${secs.map(s => { const all = sectionsFor(d).find(x => x.id === s.id)?.items.length || s.items.length; return `<div class="row"><span class="nm">${esc(s.title)}</span><span class="val">${dotBar(s.items.length / all, 10, 'var(--pen-6)')}${s.items.length}</span></div>`; }).join('')}</div>` : '<div class="dim small" style="margin-top:10px">No checks ticked yet.</div>'}`, { p: 'pen-6', meta: `${sel.length} ticked` })}`;
}

