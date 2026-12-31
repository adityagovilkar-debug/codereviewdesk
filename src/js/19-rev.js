/* ============================================================ reviewer view */
function revChecks(d) {
  const sel = selItems(d);
  const pending = sel.filter(([, i]) => !i.rev.s).length;
  const noC = sel.filter(([, i]) => i.rev.s === 'N' && !i.rev.c.trim()).length;
  const trs = trsOf(d), trOpen = trs.filter(t => !t.checked).length;
  const list = [
    { ok: !!d.review.revId.trim(), t: 'Reviewer SAP ID' },
    { ok: !!d.review.date, t: 'Review date' },
    { ok: String(d.review.effort).trim() !== '', t: 'Review effort (person hours)' },
    ...(trs.length ? [{ ok: trOpen === 0, t: trOpen ? `${pl(trOpen, 'transport')} not checked yet` : 'Every transport checked' }] : []),
    { ok: sel.length > 0 && pending === 0, t: pending ? `${pl(pending, 'check')} still to review` : 'Every check reviewed' },
    { ok: noC === 0, t: noC ? `${noC} “Not followed” need${noC === 1 ? 's' : ''} a comment` : 'Findings explained' },
    { ok: !!d.review.verdict, t: 'Verdict' },
  ];
  if (sameId(d.review.revId, d.header.devId)) list.push({ ok: false, soft: true, t: 'Reviewer ID is the same as the developer’s' });
  if (d.assignee.id && d.review.revId && !sameId(d.assignee.id, d.review.revId)) list.push({ ok: false, soft: true, t: `Assigned to ${who(d.assignee.id, d.assignee.name)}, not you` });
  if (team.members.length && d.review.revId && !memberOf(d.review.revId)) list.push({ ok: false, soft: true, t: `${d.review.revId} isn’t on the team list` });
  return list;
}
function vRev() {
  const d = doc, h = d.header;
  const tampered = d.seals.dev && devSealOf(d) !== d.seals.dev;
  const lastRound = d.pastRounds.at(-1);
  const secs = selectedSections(d);
  const show = it => ui.revFilter === 'all' || (ui.revFilter === 'pending' && !it.rev.s) || (ui.revFilter === 'issues' && (it.rev.s === 'N' || it.dev.s === 'N'));
  const trs = trsOf(d), nChecked = trs.filter(t => t.checked).length;
  const banners = [];
  if (tampered) banners.push(`<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>This file was changed after the developer sent it.</b> The developer’s section no longer matches the fingerprint taken when it was submitted. Check with ${esc(devWho(d))} that you have the right file.</span><span></span></div>`);
  if (d.round > 1) banners.push(`<div class="banner" style="--pen:var(--pen-5)"><span class="ic"></span><span><b>Round ${d.round}.</b> Changes were requested in round ${lastRound?.round}. Checks flagged then are reset for you to check again, with the developer’s answers under each one. Transports need ticking again too.</span><span></span></div>`);
  const ro = (k, v, sans) => `<div class="ro"><span class="k">${k}</span><span class="v${sans ? ' sans' : ''}">${v || '<span class="dim">—</span>'}</span></div>`;
  const lb = lockBanner(d); if (lb) banners.unshift(lb);
  const me = myId();
  if (sharedOn() && me && !sameId(d.header.devId, me)) {
    if (!d.assignee.id) banners.push(`<div class="banner" style="--pen:var(--pen-5)"><span class="ic"></span><span><b>Not assigned to anyone.</b> Claim it so the rest of the team can see you have it.</span><button class="btn" data-a="claim">Claim it</button></div>`);
    else if (!sameId(d.assignee.id, me)) banners.push(`<div class="banner" style="--pen:var(--pen-4)"><span class="ic"></span><span>Assigned to <b>${esc(who(d.assignee.id, d.assignee.name))}</b>. Check with them before you review it.</span><button class="btn ghost" data-a="claim">Take it over</button></div>`);
  }

  return `<div class="th rise" style="--pen:var(--pen-5)"><div><div class="no">03 · REVIEWER</div><h1><span class="tk">${esc(h.ticket)}</span>${h.title ? `<span class="t">${esc(h.title)}</span>` : ''}</h1></div>
      <div class="acts">${stageKb(d.stage, d.round)}</div></div>
    ${banners.length ? `<div class="banners rise">${banners.join('')}</div>` : ''}
    <div class="lay"><div class="stack">
    ${unit('<span class="no">01</span> Change under review', `<div class="readouts">
        ${ro('Ticket', esc(h.ticket))}${ro('Module', esc(h.module))}${ro('Developer', esc(devWho(d)), true)}${ro('Created', fmtDate(h.created))}
        ${d.assignee.id || d.assignee.name ? ro('Assigned reviewer', esc(who(d.assignee.id, d.assignee.name)), true) : ''}
        ${ro('Development system', splitList(h.devSystem).map(esc).join(', '))}${ro('Import into', splitList(h.importSystem).map(esc).join(', '))}
      </div>
      ${h.title || h.summary ? `<div class="summary">${h.title ? `<b>${esc(h.title)}</b>` : ''}${esc(h.summary)}</div>` : ''}
      <div class="tbl-wrap" style="margin-top:12px"><table class="tbl ro"><thead><tr><th>Object</th><th>Type</th><th>Note</th></tr></thead><tbody>
        ${d.objects.filter(o => o.name).map(o => `<tr><td class="nm">${esc(o.name)}</td><td>${esc(typeLabelOf(o))}</td><td>${esc(o.note)}</td></tr>`).join('')}
      </tbody></table></div>
      ${seenHtml(d)}
      ${d.backupOn && d.backup.length ? `<details class="more"><summary>Version backup (${d.backup.length})</summary>
        <div class="tbl-wrap"><table class="tbl ro"><thead><tr><th>Object</th><th>System</th><th>Dev</th><th>PreProd</th><th>Prod</th></tr></thead><tbody>
        ${d.backup.map(b => `<tr><td class="nm">${esc(b.object)}</td><td>${esc(b.system)}</td><td class="mono">${esc(b.dev)}</td><td class="mono">${esc(b.preprod)}</td><td class="mono">${esc(b.prod)}</td></tr>`).join('')}
        </tbody></table></div></details>` : ''}`, { p: 'pen-5' })}

    ${unit('<span class="no">02</span> Transport requests', trs.length ? `<div class="tools"><button class="btn sm" data-a="copyTrs">Copy all TR numbers</button><span class="dim small">Tick each transport once you have opened and checked it.</span></div>
      <div class="trlist">${trs.map(t => { const i = d.transports.indexOf(t); return `<div class="tri${t.checked ? ' done' : ''}">
        <input type="checkbox" class="ck big" style="--pen:var(--good)" data-a="trCheck" data-i="${i}" ${t.checked ? 'checked' : ''} title="Mark as checked">
        <div class="trmain">
          <div class="trhead"><span class="trno">${esc(t.tr)}</span><button class="btn sm ghost" data-a="copyTr" data-i="${i}" title="Copy ${esc(t.tr)}">Copy</button><span class="dim mono small">${esc(t.system) || '—'}</span>${!t.checked && t.checkedRound ? `<span class="was">checked in round ${t.checkedRound}</span>` : ''}</div>
          ${t.note ? `<p class="cm">${esc(t.note)}</p>` : ''}
          <input class="inp sans cmt" data-b="transports.${i}.revNote" value="${esc(t.revNote)}" placeholder="Reviewer note (optional)">
        </div>
      </div>`; }).join('')}</div>` : '<div class="empty"><span>The developer listed no transport requests.</span></div>', { p: 'pen-5', meta: `<span id="trCount">${nChecked} / ${trs.length} checked</span>` })}

    ${unit('<span class="no">03</span> Reviewer details', `<div class="frm">
        ${fld('Check performed by (SAP ID)', 'review.revId', { req: true, mono: true, list: 'dl-team' })}
        ${fld('Reviewer name', 'review.revName')}
        ${fld('Review date', 'review.date', { type: 'date', req: true, mono: true })}
        ${fld('Review effort (person hours)', 'review.effort', { type: 'number', req: true, ph: 'e.g. 1.5', mono: true })}
      </div>${teamDl()}${snipDl()}`, { p: 'pen-5' })}

    ${unit('<span class="no">04</span> Checks', `<div class="tools">
        <div class="chips">${[['all', 'All'], ['pending', 'To review'], ['issues', 'Not followed']].map(([k, l]) => `<button class="chip${ui.revFilter === k ? ' on' : ''}" data-a="revFilter" data-v="${k}">${l}</button>`).join('')}</div>
        <span class="sp"></span>
        <button class="btn sm" data-a="addMissed">＋ Add a check the developer missed</button>
      </div>
      <div class="secs">${secs.map(s => {
        const items = s.items.filter(i => show(d.items[i.id]));
        if (!items.length) return '';
        const rv = s.items.filter(i => d.items[i.id].rev.s).length;
        return `<div class="sec"><div class="sec-h" style="cursor:default"><h3>${esc(s.title)}</h3><span class="cnt">${dotBar(rv / s.items.length, 12, 'var(--pen-5)')}${rv}/${s.items.length}</span></div>
          <div class="sec-b">${items.map(i => revItem(i)).join('')}</div></div>`;
      }).join('') || '<div class="empty"><span>Nothing matches this filter.</span></div>'}</div>`, { p: 'pen-5' })}

    ${unit('<span class="no">05</span> Verdict', `<div class="pick">
        <button class="opt${d.review.verdict === 'approve' ? ' on' : ''}" style="--pen:var(--good)" data-a="verdict" data-v="approve"><span class="rd2"></span><span><span class="ot">Approve</span><span class="os">Meets the checklist. Ready to archive.</span></span></button>
        <button class="opt${d.review.verdict === 'changes' ? ' on' : ''}" style="--pen:var(--bad)" data-a="verdict" data-v="changes"><span class="rd2"></span><span><span class="ot">Request changes</span><span class="os">It goes back to the developer for another round.</span></span></button>
      </div>
      ${fld('Overall comment', 'review.comment', { area: true, wide: true, rows: 3, ph: 'Summary for the developer and the archive.' })}`, { p: 'pen-5' })}
    </div>
    <aside class="side" id="side">${revSide()}</aside></div>`;
}
function revItem(i) {
  const d = doc, it = d.items[i.id];
  const lr = d.pastRounds.at(-1);
  const prev = lr?.items?.[i.id];
  return `<div class="item rv st-${it.rev.s || 'none'}">
    <div class="item-top"><span class="num">${i.n}</span><span>${esc(i.text)}</span>
      <span class="hstack" style="gap:6px;flex-wrap:nowrap">${guideBtn(i.id)}${it.by === 'rev' ? `<span class="kb" style="--pen:var(--pen-5)"><i></i>Added by reviewer</span>${isThisRoundRevAdd(d, it) ? ` <button class="iconbtn x" data-a="unMissed" data-id="${esc(i.id)}" title="Remove this added check">✕</button>` : ''}` : ''}</span></div>
    ${guideBlock(i.id)}
    <div class="rv-grid">
      <div class="rv-col"><span class="lbl">Developer</span>${chip(it.dev.s)}${it.dev.c ? `<p class="cm">${esc(it.dev.c)}</p>` : ''}
        ${prev && (prev.s === 'N' || prev.c || prev.reply) ? `<div class="prev">Round ${lr.round} review: ${STATUS[prev.s]?.label || '—'}${prev.c ? ` — ${esc(prev.c)}` : ''}${prev.reply ? `<br>Developer’s answer: ${esc(prev.reply)}` : ''}</div>` : ''}
      </div>
      <div class="rv-col"><span class="lbl">Reviewer</span>${seg('revS', i.id, it.rev.s)}
        <div class="hstack" style="width:100%;flex-wrap:nowrap;gap:4px"><input class="inp sans cmt" list="dl-snip" data-b="items.${i.id}.rev.c" value="${esc(it.rev.c)}" placeholder="${it.rev.s === 'N' ? 'What needs fixing? (required) — saved comments are suggested' : 'Reviewer comment (optional)'}"><button class="iconbtn" data-a="saveSnippet" data-p="items.${i.id}.rev.c" title="Save this comment for reuse">☆</button></div>
      </div>
    </div>
  </div>`;
}
function revSide() {
  const d = doc, sel = selItems(d).map(([, i]) => i);
  const done = sel.filter(i => i.rev.s).length;
  const n = k => sel.filter(i => i.rev.s === k).length;
  const trs = trsOf(d), trDone = trs.filter(t => t.checked).length;
  const checks = revChecks(d), ready = checks.filter(c => !c.soft).every(c => c.ok);
  const o = { total: sel.length, done, pen: 'pen-5', sub: 'REVIEWED', ...(trs.length ? { inner: { total: trs.length, done: trDone, pen: 'good' } } : {}) };
  return `${unit('Progress', `<div class="ringbox"><canvas data-ch="prog" data-o='${esc(JSON.stringify(o))}'></canvas>
      <div class="legend"><span style="--pen:var(--good)"><i></i>Followed<b>${n('F')}</b></span><span style="--pen:var(--bad)"><i></i>Not followed<b>${n('N')}</b></span><span style="--pen:var(--ink-3)"><i></i>N/A<b>${n('NA')}</b></span>${trs.length ? `<span style="--pen:var(--good)"><i style="background:none;border:1.5px solid var(--good)"></i>Transports<b>${trDone}/${trs.length}</b></span>` : ''}</div></div>`, { p: 'pen-5', meta: `${done} of ${sel.length}` })}
    ${unit('Ready to finish?', `${readyList(checks)}<div class="sideacts">
        <button class="btn pri block" data-a="finish" ${ready ? '' : 'disabled'}>Finish review</button>
        <button class="btn block" data-a="saveProgress">${sharedOn() ? 'Save progress to folder' : 'Save progress file'} <kbd>Ctrl S</kbd></button>
        <button class="btn ghost block" data-a="nav" data-v="report">Preview the document</button>
      </div>`, { p: 'pen-5' })}`;
}

