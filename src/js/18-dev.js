/* ============================================================ developer view */
const isFlagged = i => i.rev.s === 'N';
function devChecks(d) {
  const sel = selItems(d);
  const noS = sel.filter(([, i]) => !i.dev.s).length;
  const noC = sel.filter(([, i]) => i.dev.s === 'N' && !i.dev.c.trim()).length;
  const noQ = d.qs.filter(q => !qReady(q)).length, nObj = d.objects.filter(o => o.name.trim()).length;
  const list = [
    { ok: !!d.header.ticket.trim(), t: 'Ticket number', to: 'f_header_ticket' },
    { ok: !!d.header.devId.trim(), t: 'Developer SAP ID', to: 'f_header_devId' },
    { ok: nObj > 0, t: 'At least one object', to: 'u-objects' },
    { ok: trsOf(d).length > 0, t: 'At least one transport request', to: 'u-trs' },
    ...(d.qs.length ? [{ ok: noQ === 0, t: noQ ? `${pl(noQ, 'question')} to answer` : 'Questions answered', to: 'u-qs' }] : []),
    { ok: sel.length > 0, t: sel.length ? `${pl(sel.length, 'check')} ticked` : 'Tick the checks that apply', to: 'u-checks' },
    { ok: sel.length > 0 && noS === 0, t: noS ? `${pl(noS, 'ticked check')} still need${noS === 1 ? 's' : ''} your self-review` : 'Self-review done', to: 'u-checks' },
    { ok: noC === 0, t: noC ? `${noC} “Not followed” need${noC === 1 ? 's' : ''} a reason` : 'Exceptions explained', to: 'u-checks' },
  ];
  if (d.stage === 'changes') {
    const open = sel.filter(([, i]) => isFlagged(i) && sevOf(i) !== 'nit' && !i.reply.trim()).length + toAnswer(d).filter(f => !f.dev || (f.dev === 'wont' && !f.reply.trim())).length;
    list.push({ ok: open === 0, t: open ? `${pl(open, 'finding')} need${open === 1 ? 's' : ''} your answer` : 'Reviewer findings answered', to: 'u-back' });
  }
  if (!d.header.summary.trim()) list.push({ ok: false, soft: true, t: 'No description yet. It helps the reviewer more than anything else.', to: 'f_header_summary' });
  if (nObj > 10) list.push({ ok: false, soft: true, t: `${nObj} objects in one review. Reviewers find less in big ones: can it be split?`, to: 'u-objects' });
  const twice = clashes(d); if (twice.length) list.push({ ok: false, soft: true, t: `${twice[0].ticket || 'Another open review'} changes the same object`, to: 'u-objects' });
  if (d.assignee.id && sameId(d.assignee.id, d.header.devId)) list.push({ ok: false, soft: !rules().own, t: 'Pick someone else as the reviewer: this is your own change', to: 'f_assignee_id' });
  if (team.members.length) {
    if (d.header.devId && !memberOf(d.header.devId)) list.push({ ok: false, soft: true, t: `${d.header.devId} isn’t on the team list` });
    if (d.assignee.id && !memberOf(d.assignee.id)) list.push({ ok: false, soft: true, t: `Reviewer ${d.assignee.id} isn’t on the team list — check the ID`, to: 'f_assignee_id' });
  }
  return list;
}
function newerBanner(d) {
  const n = ui.newer; if (!n || n.id !== d.id) return '';
  return `<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>${esc(n.by)} saved a newer version</b> of this review ${esc(fmtWhen(n.at))} (${esc(STAGES[n.stage]?.label || n.stage)}). You have changes here that are not saved yet. Loading theirs replaces them.</span><button class="btn" data-a="loadNewer">Load theirs</button></div>`;
}
function devBanners(d) {
  const out = [], n = openQs(d).length;
  out.push(newerBanner(d));
  if (d.stage === 'changes') out.push(`<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>Changes requested — round ${d.round}.</b> ${esc(revWho(d))}${d.review.date ? ' on ' + fmtDate(d.review.date) : ''}. Everything that came back is listed first. Answer it, change what is needed, then resubmit.${d.review.comment ? `<div class="q">“${esc(d.review.comment)}”</div>` : ''}</span><span></span></div>`);
  if (d.stage === 'submitted' && n) out.push(`<div class="banner" style="--pen:var(--pen-5)"><span class="ic"></span><span><b>${esc(revNick(d))} has ${pl(n, 'question')} for you.</b> Answer below. It stays in review, and this does not count as another round.</span><span></span></div>`);
  else if (d.stage === 'submitted') out.push(`<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span><b>With the reviewer — read-only.</b> ${sharedOn() ? 'It is in their queue now.' : 'Your reviewer has the file you sent.'} To change something, recall it first: it becomes a draft again until you resubmit.</span><button class="btn" data-a="recall">Recall to edit</button></div>`);
  if (devEditable(d)) out.push(lockBanner(d));
  const me = myId();
  if (devEditable(d) && me && d.header.devId && !sameId(d.header.devId, me) && d.history.length) out.push(`<div class="banner" style="--pen:var(--pen-4)"><span class="ic"></span><span>This review belongs to <b>${esc(devWho(d))}</b>. You can edit it, but they may be working on it too.</span><span></span></div>`);
  const list = out.filter(Boolean);
  return list.length ? `<div class="banners rise">${list.join('')}</div>` : '';
}
/* Everything the reviewer sent back, in one place: questions, findings, flagged checks. */
function backUnit(d) {
  if (d.stage !== 'changes') return '';
  const secs = selectedSections(d), qs = askedQs(d);
  const allFlagged = secs.flatMap(s => s.items.filter(i => isFlagged(d.items[i.id])).map(i => ({ ...i, sec: s.title, nit: sevOf(d.items[i.id]) === 'nit' })));
  const flagged = allFlagged.filter(i => !i.nit);
  const mine = d.findings.filter(f => f.text.trim() && f.rev !== 'ok'), work = mine.filter(f => f.sev !== 'good' && f.sev !== 'nit'), small = [...allFlagged.filter(i => i.nit).map(i => ({ obj: `${i.sec} #${i.n}`, where: '', text: d.items[i.id].rev.c })), ...mine.filter(f => f.sev === 'nit')], good = d.findings.filter(f => f.sev === 'good' && f.round === d.round);
  const total = qs.length + work.length + flagged.length;
  if (!total && !small.length && !good.length) return '';
  const row = (sev, where, text, ctl) => `<div class="fb"><span class="kb" style="--pen:${pen(SEV[sev].pen)}"><i></i>${SEV[sev].label}</span><div class="fbx"><div class="fbw">${where}</div><div class="fbt">${text}</div>${ctl}</div></div>`;
  return unit('What came back', `
    ${qs.map((q, k) => qDevCard(q, d.qs.indexOf(q), k + 1)).join('')}
    ${work.map(f => { const i = d.findings.indexOf(f); return row(f.sev, `${esc([f.obj, f.where].filter(Boolean).join(' · ') || 'General')}${f.round < d.round ? ` <span class="dim">· from round ${f.round}</span>` : ''}`, `${esc(f.text)}${f.log?.length ? `<div class="prev">Your answer before: ${{ fixed: 'Fixed', wont: 'Not changed' }[f.log.at(-1).dev] || ''}${f.log.at(-1).reply ? ` — ${esc(f.log.at(-1).reply)}` : ''}</div>` : ''}`,
      `<div class="fba"><div class="seg3"><button type="button" class="${f.dev === 'fixed' ? 'on' : ''}" style="--pen:var(--good)" data-a="fDev" data-i="${i}" data-v="fixed">Fixed</button><button type="button" class="${f.dev === 'wont' ? 'on' : ''}" style="--pen:var(--watch)" data-a="fDev" data-i="${i}" data-v="wont">Not changed</button></div><input class="inp sans" data-b="findings.${i}.reply" value="${esc(f.reply)}" placeholder="${f.dev === 'wont' ? 'Why not? (required)' : 'What did you do? (optional)'}"></div>`); }).join('')}
    ${flagged.map(i => { const it = d.items[i.id]; return row(sevOf(it), `${esc(i.sec)} #${i.n}`, `${esc(i.text)}${it.rev.c ? `<div class="q">“${esc(it.rev.c)}”</div>` : ''}`, `<div class="fba"><input class="inp sans" data-b="items.${i.id}.reply" value="${esc(it.reply)}" placeholder="What did you change, or why not? (required)"></div>`); }).join('')}
    ${small.length ? `<details class="more" ${total ? '' : 'open'}><summary>${pl(small.length, 'small remark')}, no answer needed</summary>${small.map(f => `<p class="cm" style="margin:6px 0 0"><span class="mono dim">${esc([f.obj, f.where].filter(Boolean).join(' · '))}</span> ${esc(f.text)}</p>`).join('')}</details>` : ''}
    ${good.length ? `<div class="goods">${good.map(f => `<span><i></i>${esc(f.text)}${f.obj ? ` <span class="dim mono">${esc(f.obj)}</span>` : ''}</span>`).join('')}</div>` : ''}`,
    { p: 'bad', id: 'u-back', meta: total ? `${pl(total, 'point')} to answer` : '' });
}
function vDev() {
  const d = doc, h = d.header, editable = devEditable(d);
  if (editable) syncQs(d);
  const sug = suggestedSecs(d);
  const secs = sectionsFor(d);
  const typeOpts = v => `<option value="">Type…</option>` + TPL.objectTypes.map(t => `<option value="${esc(t.id)}"${t.id === v ? ' selected' : ''}>${esc(t.label || 'Untitled type')}</option>`).join('')
    + (v && !TPL.objectTypes.some(t => t.id === v) ? `<option value="${esc(v)}" selected>${esc(typeLabelOf({ type: v, typeLabel: d.objects.find(o => o.type === v)?.typeLabel }) || v)}</option>` : '');
  /* suggested sections first, so nobody scrolls past six that don't apply */
  const order = sug.size ? [...secs.filter(s => sug.has(s.id)), ...secs.filter(s => !sug.has(s.id))] : secs;
  const secHtml = order.map((s, k) => {
    const selCount = s.items.filter(i => d.items[i.id]?.sel).length;
    const isSug = sug.has(s.id);
    const closed = ui.collapsed[s.id] ?? !(selCount > 0 || (isSug && k === 0) || (!sug.size && s.id === 'GEN'));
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
  const asked = askedQs(d), others = d.qs.filter(q => !asked.includes(q) || d.stage === 'draft');
  const essentials = secs.filter(s => sug.has(s.id)).flatMap(s => s.items).filter(i => tplItem(i.id)?.core);
  const essLeft = essentials.filter(i => !d.items[i.id]?.sel).length, nAtc = editable ? atcOpen(d) : 0;

  return `<div class="th rise" style="--pen:var(--pen-6)"><div><div class="no">02 · DEVELOPER</div><h1><span class="tk">${esc(h.ticket || 'New review')}</span>${h.title ? `<span class="t">${esc(h.title)}</span>` : ''}</h1></div>
      <div class="acts">${h.emergency ? '<span class="kb solid" style="--pen:var(--bad)"><i></i>Already live</span>' : ''}${stageKb(d.stage, d.round)}</div></div>
    ${devBanners(d)}
    <div class="lay"><div class="stack">
    ${d.stage === 'submitted' && asked.length ? unit('Questions from your reviewer', `${asked.map((q, k) => qDevCard(q, d.qs.indexOf(q), k + 1)).join('')}<div class="addrow"><button class="btn pri" data-a="sendAnswers" ${asked.every(qReady) ? '' : 'disabled'}>Send ${asked.length === 1 ? 'the answer' : 'the answers'}</button><span class="dim small">${asked.every(qReady) ? `Goes back to ${esc(revNick(d))}.` : 'Answer all of them first.'}</span></div>`, { p: 'pen-5', id: 'u-qs', meta: pl(asked.length, 'question') }) : ''}
    <fieldset class="fs" ${editable ? '' : 'disabled'}>
    ${backUnit(d)}
    ${unit('<span class="no">01</span> Change details', `<div class="frm">
        ${fld('Ticket no', 'header.ticket', { req: true, ph: 'e.g. CHG-10452', mono: true })}
        ${fld('Module', 'header.module', { list: 'dl-modules', ph: 'e.g. PA' })}
        ${fld('Creation date', 'header.created', { type: 'date', mono: true })}
        ${fld('Short title', 'header.title', { wide: true, ph: 'e.g. Leave balance report — add carry-forward column' })}
        ${fld('What changed and why', 'header.summary', { area: true, wide: true, rows: 3, ph: 'A few lines for someone who has not seen this before: what was wrong or missing, what you changed, and how it works now.' })}
        ${fld('Where should the reviewer look hardest?', 'header.focus', { area: true, wide: true, rows: 1, ph: 'Optional, e.g. the retro logic in GET_BALANCES. I am not sure about mid-month leavers.' })}
        ${fld('Developer SAP ID', 'header.devId', { req: true, mono: true, list: 'dl-team' })}
        ${fld('Developer name', 'header.devName')}
        ${fld('Reviewer SAP ID', 'assignee.id', { mono: true, ph: 'Optional', list: 'dl-team', help: team.members.length ? 'Pick from the team list. It puts the review in their “Needs my review” list.' : 'Puts the review in their “Needs my review” list.' })}
        ${fld('Reviewer name', 'assignee.name', { ph: 'Optional' })}
        <div class="full" id="revIdeas">${editable ? ideasHtml(d) : ''}</div>
        ${sysField('System/Client — development', 'header.devSystem', { ph: 'e.g. DEV.100', help: 'Usually one. Press Enter to add another.' })}
        ${sysField('Systems/Clients — import required', 'header.importSystem', { ph: 'e.g. QAS.200', help: 'Add every target system. Enter or comma adds each one.' })}
        ${fld('Import planned for', 'header.due', { type: 'date', mono: true, help: 'Optional. The queue shows it when it gets close.' })}
      </div>
      <button type="button" class="tog${h.emergency ? ' on' : ''}" data-a="toggleEmg" style="margin-top:8px"><span>Emergency change: it is already live, and this review happens afterwards</span><span class="sw"></span></button>
      ${h.emergency ? `<div class="frm">${fld('Why it could not wait, and who agreed', 'header.emergencyNote', { wide: true, ph: 'e.g. Payroll run blocked, agreed with the payroll lead' })}</div>` : ''}
      <datalist id="dl-sys">${store.get('sysHistory', []).map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="dl-modules">${MODULES.map(m => `<option value="${m}">`).join('')}</datalist>${teamDl()}`, { p: 'pen-6' })}

    ${unit('<span class="no">02</span> Objects', `<div class="tbl-wrap"><table class="tbl ed"><thead><tr><th style="width:36%">Object name</th><th style="width:30%">Type</th><th>What changed in it</th><th></th></tr></thead><tbody>
      ${d.objects.map((o, i) => `<tr>
        <td><input class="inp" data-b="objects.${i}.name" value="${esc(o.name)}" placeholder="e.g. ZHR_LEAVE_BALANCE_RPT" autocomplete="off"></td>
        <td><select class="inp sans" data-b="objects.${i}.type" data-rr="1">${typeOpts(o.type)}</select></td>
        <td><input class="inp sans" data-b="objects.${i}.note" value="${esc(o.note)}" placeholder="e.g. new column, routine GET_DATA"></td>
        <td style="width:56px">${d.objects.length > 1 ? `<span class="rowbtns"><button class="iconbtn x star${o.main ? ' on' : ''}" data-a="mainObj" data-i="${i}" title="${o.main ? 'The reviewer starts here' : 'Tell the reviewer to start here'}">${o.main ? '★' : '☆'}</button><button class="iconbtn x" data-a="delObj" data-i="${i}" title="Remove">✕</button></span>` : ''}</td>
      </tr>`).join('')}
      </tbody></table></div>
      <div class="addrow"><button class="btn sm" data-a="addObj">＋ Add object</button>${d.objects.length > 1 ? '<span class="dim small">☆ marks the object the reviewer should open first.</span>' : ''}</div><div id="seenBox">${seenHtml(d)}</div>`, { p: 'pen-6', id: 'u-objects', meta: 'the type suggests which checks apply' })}

    ${unit('<span class="no">03</span> Transport requests', `<div class="tbl-wrap"><table class="tbl ed"><thead><tr><th style="width:26%">Transport request</th><th style="width:22%">Source system/client</th><th>Note</th><th></th></tr></thead><tbody>
      ${d.transports.map((t, i) => `<tr>
        <td><input class="inp" data-b="transports.${i}.tr" data-trin="${i}" value="${esc(t.tr)}" placeholder="e.g. DEVK900123" autocomplete="off"></td>
        <td><input class="inp" data-b="transports.${i}.system" data-trsys="1" list="dl-src" value="${esc(t.system)}" placeholder="${esc(splitList(h.devSystem)[0] || 'e.g. DEV.100')}" autocomplete="off"></td>
        <td><input class="inp sans" data-b="transports.${i}.note" value="${esc(t.note)}" placeholder="e.g. Workbench — report program and text elements"></td>
        <td>${d.transports.length > 1 ? `<button class="iconbtn x" data-a="delTr" data-i="${i}" title="Remove">✕</button>` : ''}</td>
      </tr>`).join('')}
      </tbody></table></div>
      <datalist id="dl-src"></datalist>
      <div class="addrow"><button class="btn sm" data-a="addTr">＋ Add transport</button><span class="dim small">Paste a list of TR numbers into one box to add a row for each; text around them is ignored.</span></div>`, { p: 'pen-6', id: 'u-trs', meta: 'the reviewer ticks each one off' })}

    ${others.length ? unit('<span class="no">04</span> Questions', others.map((q, k) => qDevCard(q, d.qs.indexOf(q), k + 1)).join(''), { p: 'pen-6', id: d.stage === 'submitted' && asked.length ? '' : 'u-qs', meta: 'the reviewer goes through your answers' }) : ''}

    ${unit('<span class="no">05</span> Applicable checks', `<div class="tools">
        <input class="inp sans" type="search" id="checkQ" data-f="1" placeholder="Filter checks…" value="${esc(ui.filter)}">
        <button type="button" class="tog inline${ui.selOnly ? ' on' : ''}" data-a="selOnly">Ticked only <span class="sw"></span></button>
        <span class="sp"></span>
        ${essentials.length ? `<button class="btn sm${essLeft && !selItems(d).length ? ' pri' : ''}" data-a="tickCore" ${essLeft ? '' : 'disabled'} title="The checks marked ★ in the suggested sections">★ Tick the essentials${essLeft ? ` (${essLeft})` : ''}</button>` : ''}
        ${sug.size ? `<button class="btn sm" data-a="tickSug">Tick all suggested</button>` : ''}
        <button class="btn sm ghost" data-a="expandAll">Expand all</button>
        <button class="btn sm ghost" data-a="collapseAll">Collapse all</button>
      </div>
      <p class="sugline">${sug.size ? `Suggested for your object types${modsOf(d).length ? ' and module' : ''}: <b>${[...sug].map(id => esc(TPL.sections.find(s => s.id === id)?.title || id)).join(', ')}</b>. Suggestions only: tick whatever applies.` : 'Set an object type above to get section suggestions.'}</p>
      ${nAtc ? `<div class="atcline"><span class="kb"><i style="background:var(--pen-2)"></i>ATC</span><span>${nAtc === 1 ? 'One ticked check is something' : `${nAtc} ticked checks are things`} ATC or Code Inspector finds. If your run was clean, there is no need to check ${nAtc === 1 ? 'it' : 'them'} by hand.</span><button type="button" class="btn sm" data-a="atcFill">ATC was clean: fill ${nAtc === 1 ? 'it' : 'them'} in</button></div>` : ''}
      <div class="secs" id="checks">${secHtml}</div>`, { p: 'pen-6', id: 'u-checks', meta: 'only ticked checks go to the reviewer' })}

    ${unit('<span class="no">06</span> Version backup', `<button type="button" class="tog${d.backupOn ? ' on' : ''}" data-a="toggleBackup"><span>Record the existing TRs present in each system before this one moves</span><span class="sw"></span></button>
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
    </fieldset></div>
    <aside class="side" id="side">${devSide()}</aside></div>`;
}
const marks = id => { const t = tplItem(id); return `${t?.core ? ' <span class="essn" title="Essential: always worth checking">★</span>' : ''}${t?.atc ? ' <span class="atc" title="ATC or Code Inspector can find this">ATC</span>' : ''}`; };
function devItem(i) {
  const it = doc.items[i.id];
  const on = !!it?.sel;
  const revNote = on && doc.stage === 'changes' && (isFlagged(it) || it.rev.c)
    ? `<div class="revnote"><span class="lbl">Reviewer</span>${chip(it.rev.s)}<span>${esc(it.rev.c)}</span>${isFlagged(it) ? '<button type="button" class="btn sm ghost" data-a="jump" data-to="u-back">Answer it at the top ↑</button>' : ''}</div>`
    : '';
  const fromQ = it?.q ? doc.qs.find(q => q.id === it.q) : null;
  const open = on && (it.dev.s === 'N' || !!it.dev.c || !!ui.cmt[i.id]);
  return `<div class="item${on ? ' on' : ''}${ui.cur === i.id ? ' cur' : ''}" data-ck="${esc(i.id)}" data-q="${esc((i.id + ' ' + i.text).toLowerCase())}">
    <div class="dline"><label class="item-top"><input type="checkbox" class="ck" style="--pen:var(--pen-6)" data-a="selItem" data-id="${esc(i.id)}" ${on ? 'checked' : ''}><span class="num">${i.n}</span><span>${esc(i.text)}${marks(i.id)}${it?.by === 'rev' ? ' <span class="kb" style="--pen:var(--pen-5)"><i></i>Added by reviewer</span>' : ''}${on && fromQ ? ` <span class="dim small">· ticked by your answer “${esc(fromQ.ans.v)}”</span>` : ''}${on && it.dev.atc ? ' <span class="dim small">· covered by your clean ATC run</span>' : ''}</span></label>
      ${on ? seg('devS', i.id, it.dev.s) : ''}<div class="ra">${guideBtn(i.id)}${on ? cmtBtn(i.id, open) : ''}</div></div>
    ${guideBlock(i.id)}
    ${open || revNote ? `<div class="item-x">${open ? `<input class="inp sans cmt" data-b="items.${i.id}.dev.c" value="${esc(it.dev.c)}" placeholder="${it.dev.s === 'N' ? 'Why not followed? (required)' : 'Your comment'}">` : ''}${revNote}</div>` : ''}
  </div>`;
}
function devSide() {
  const d = doc, checks = devChecks(d), ready = checks.filter(c => !c.soft).every(c => c.ok), editable = devEditable(d);
  const secs = selectedSections(d), sel = selItems(d).map(([, i]) => i), asked = openQs(d);
  const n = k => sel.filter(i => i.dev.s === k).length, done = sel.filter(i => i.dev.s).length;
  const o = { total: sel.length, done, pen: 'pen-6', sub: 'SELF-REVIEWED' };
  const actions = editable
    ? `<button class="btn pri block" data-a="submit" ${ready ? '' : 'disabled'}>${d.stage === 'changes' ? `Resubmit — round ${d.round + 1}` : sharedOn() ? 'Send for review' : 'Save file for reviewer'}</button>
       <button class="btn block" data-a="saveDraft">${sharedOn() ? 'Save draft to folder' : 'Save draft file'} <kbd>Ctrl S</kbd></button>
       <button class="btn ghost block" data-a="nav" data-v="report">Preview the document</button>
       ${d.history.length || d.shared ? '<button class="btn ghost danger block" data-a="withdraw">Withdraw review…</button>' : ''}`
    : `${asked.length ? `<button class="btn pri block" data-a="sendAnswers" ${asked.every(qReady) ? '' : 'disabled'}>Send ${pl(asked.length, 'answer')}</button>` : ''}
       <button class="btn block" data-a="recall" ${d.stage === 'submitted' ? '' : 'disabled'}>Recall to edit</button>
       <button class="btn ghost block" data-a="nav" data-v="report">See the document</button>
       <button class="btn ghost danger block" data-a="withdraw">Withdraw review…</button>`;
  return `${unit(editable ? 'Ready to send?' : 'Status', `${editable ? readyList(checks) : `<div class="ready">${asked.length ? asked.map(q => `<div class="rd ${qReady(q) ? 'ok' : ''}"><i></i><span>${esc(qShort(q))}</span></div>`).join('') : `<div class="rd"><i style="border-color:var(--watch)"></i><span>${d.stage === 'submitted' ? 'Waiting for the reviewer.' : 'Approved — nothing more to do here.'}</span></div>`}</div>`}<div class="sideacts">${actions}</div>`, { p: asked.length ? 'pen-5' : 'pen-6' })}
    ${unit('Checklist', `<div class="ringbox"><canvas data-ch="prog" data-o='${esc(JSON.stringify(o))}'></canvas>
      <div class="legend"><span style="--pen:var(--good)"><i></i>Followed<b>${n('F')}</b></span><span style="--pen:var(--bad)"><i></i>Not followed<b>${n('N')}</b></span><span style="--pen:var(--ink-3)"><i></i>N/A<b>${n('NA')}</b></span><span style="--pen:var(--ink-4)"><i></i>To assess<b>${sel.length - done}</b></span></div></div>
      ${secs.length ? `<div class="secsum" style="margin-top:10px">${secs.map(s => { const all = sectionsFor(d).find(x => x.id === s.id)?.items.length || s.items.length; return `<div class="row"><span class="nm">${esc(s.title)}</span><span class="val">${dotBar(s.items.length / all, 10, 'var(--pen-6)')}${s.items.length}</span></div>`; }).join('')}</div>` : '<div class="dim small" style="margin-top:10px">No checks ticked yet.</div>'}
      ${editable && sel.length ? '<div class="dim small" style="margin-top:10px"><kbd>J</kbd> <kbd>K</kbd> next, previous · <kbd>F</kbd> followed · <kbd>X</kbd> not followed · <kbd>A</kbd> not applicable · <kbd>C</kbd> comment</div>' : ''}`, { p: 'pen-6', meta: `${sel.length} ticked` })}
    ${houseRules()}`;
}
/* How the team reviews, one click away from both sides. */
function houseRules() {
  const r = rules(); if (!r.how && !r.skip) return '';
  return `<details class="unit house" style="--pen:var(--pen-4)" ${store.get('houseOpen') ? 'open' : ''}><summary data-a="houseTog"><h2><i></i>How we review</h2></summary>
    <ul>${r.how.split('\n').map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${r.skip ? `<div class="lbl" style="margin-top:8px">Not reviewed here</div><p class="cm">${esc(r.skip)}</p>` : ''}</details>`;
}
