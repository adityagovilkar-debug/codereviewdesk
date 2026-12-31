/* ============================================================ reviewer view */
const secondOf = d => d.approvals.length === 1; /* this is the second of two approvals */
const wantsTwo = d => needsTwo(d).length > 0 && !d.approvals.length;
function revChecks(d) {
  const sel = selItems(d), v = d.review.verdict, back = v === 'changes';
  const pending = sel.filter(([, i]) => !i.rev.s).length;
  const noC = sel.filter(([, i]) => i.rev.s === 'N' && !i.rev.c.trim()).length;
  const trs = trsOf(d), trOpen = trs.filter(t => !t.checked).length;
  const st = d.qs.map(qState), out = st.filter(s => s === 'out').length, qLeft = st.filter(s => s !== 'ok' && s !== 'out').length, stop = blockers(d).length;
  const says = sel.some(([, i]) => i.rev.s === 'N') || d.findings.some(f => f.round === d.round && f.text.trim() && f.sev !== 'good') || d.findings.some(f => f.rev === 'open') || out + toSend(d).length > 0 || d.review.comment.trim();
  /* Sending something back early is fine: what is not looked at yet stays open for the next round. Approving needs all of it. */
  const list = [
    { ok: !!d.review.revId.trim(), t: 'Reviewer SAP ID', to: 'f_review_revId' },
    ...(d.qs.length ? [{ ok: qLeft + out === 0, soft: back, t: qLeft ? `${pl(qLeft, 'question')} to go through` : out ? `${pl(out, 'question')} waiting for ${devNick(d)}` : 'Every answer agreed', to: 'u-rqs' }] : []),
    ...(trs.length ? [{ ok: trOpen === 0, soft: back, t: trOpen ? `${pl(trOpen, 'transport')} not checked yet` : 'Every transport checked', to: 'u-rtrs' }] : []),
    { ok: sel.length > 0 && pending === 0, soft: back, t: pending ? `${pl(pending, 'check')} still to review${back ? ', they stay open for the next round' : ''}` : 'Every check reviewed', to: 'u-rchecks' },
    { ok: noC === 0, t: noC ? `${noC} “Not followed” need${noC === 1 ? 's' : ''} a comment` : 'Findings explained', to: 'u-rchecks' },
    { ok: String(d.review.effort).trim() !== '', t: 'Review effort (person hours)', to: 'f_review_effort' },
    { ok: !!v, t: 'Verdict', to: 'u-verdict' },
  ];
  if (v === 'approve' && stop) list.push({ ok: false, t: `${pl(stop, 'must-fix finding')} still ${stop === 1 ? 'stands' : 'stand'}. Request changes, or mark ${stop === 1 ? 'it' : 'them'} as a follow-up if it can wait.`, to: 'u-findings' });
  if (back && !says) list.push({ ok: false, t: 'Say what should change: a finding, a question or a comment', to: 'u-findings' });
  if (sameId(d.review.revId, d.header.devId)) list.push({ ok: false, soft: !(rules().own && v !== 'changes'), t: 'This is your own change. Someone else has to approve it.', to: 'f_review_revId' });
  if (secondOf(d) && sameId(d.review.revId, d.approvals[0].id)) list.push({ ok: false, t: 'You gave the first approval. Someone else has to give the second.', to: 'f_review_revId' });
  const nObj = d.objects.filter(o => o.name.trim()), seenN = nObj.filter(o => d.seen[o.name]).length;
  if (nObj.length > 1 && seenN < nObj.length) list.push({ ok: false, soft: true, t: `${seenN} of ${nObj.length} objects ticked as looked at`, to: 'u-change' });
  if ((ui.nf?.text || '').trim()) list.push({ ok: false, soft: true, t: 'You typed a finding but did not add it yet', to: 'u-findings' });
  if (d.assignee.id && d.review.revId && !sameId(d.assignee.id, d.review.revId)) list.push({ ok: false, soft: true, t: `Assigned to ${who(d.assignee.id, d.assignee.name)}, not you` });
  if (team.members.length && d.review.revId && !memberOf(d.review.revId)) list.push({ ok: false, soft: true, t: `${d.review.revId} isn’t on the team list`, to: 'f_review_revId' });
  return list;
}
function vRev() {
  const d = doc, h = d.header;
  addLateQs(d);
  const lastRound = d.pastRounds.at(-1);
  const secs = selectedSections(d);
  const show = it => ui.revFilter === 'all' || (ui.revFilter === 'pending' && !it.rev.s) || (ui.revFilter === 'issues' && (it.rev.s === 'N' || it.dev.s === 'N'));
  const trs = trsOf(d), nChecked = trs.filter(t => t.checked).length;
  const objs = d.objects.filter(o => o.name.trim()), sorted = [...objs].sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0));
  const banners = [];
  if (d.seals.dev && !devIntact(d)) banners.push(`<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>This file was changed after the developer sent it.</b> The developer’s section no longer matches the fingerprint taken when it was submitted. Check with ${esc(devWho(d))} that you have the right file.</span><span></span></div>`);
  if (h.emergency) banners.push(`<div class="banner" style="--pen:var(--bad)"><span class="ic"></span><span><b>Emergency change: this is already live.</b> ${h.emergencyNote ? `“${esc(h.emergencyNote.trim())}”.` : 'No reason was given.'} The review is the same as always. If something has to change, it needs a new transport.</span><span></span></div>`);
  if (secondOf(d)) banners.push(`<div class="banner" style="--pen:var(--good)"><span class="ic"></span><span><b>Second approval.</b> ${esc(who(d.approvals[0].id, d.approvals[0].name))} approved on ${fmtDate(d.approvals[0].date)}. Their marks are filled in; look at them with fresh eyes and change what you see differently.${d.approvals[0].comment ? `<div class="q">“${esc(d.approvals[0].comment)}”</div>` : ''}</span><span></span></div>`);
  else if (d.round > 1) banners.push(`<div class="banner" style="--pen:var(--pen-5)"><span class="ic"></span><span><b>Round ${d.round}.</b> Changes were requested in round ${lastRound?.round}. Start with the findings from then: the developer’s answers are next to them. Transports need ticking again too.</span><button class="btn" data-a="jump" data-to="u-findings">Go to the findings</button></div>`);
  const ro = (k, v, sans) => `<div class="ro"><span class="k">${k}</span><span class="v${sans ? ' sans' : ''}">${v || '<span class="dim">—</span>'}</span></div>`;
  const lb = lockBanner(d); if (lb) banners.unshift(lb);
  const nb = newerBanner(d); if (nb) banners.unshift(nb);
  const me = myId();
  if (sharedOn() && me && !sameId(d.header.devId, me)) {
    if (!d.assignee.id) banners.push(`<div class="banner" style="--pen:var(--pen-5)"><span class="ic"></span><span><b>Not assigned to anyone.</b> Claim it so the rest of the team can see you have it.</span><button class="btn" data-a="claim">Claim it</button></div>`);
    else if (!sameId(d.assignee.id, me)) banners.push(`<div class="banner" style="--pen:var(--pen-4)"><span class="ic"></span><span>Assigned to <b>${esc(who(d.assignee.id, d.assignee.name))}</b>. Check with them before you review it.</span><button class="btn ghost" data-a="claim">Take it over</button></div>`);
  }
  const atcLeft = selItems(d).filter(([, i]) => i.dev.atc && i.dev.s === 'F' && !i.rev.s).length;

  return `<div class="th rise" style="--pen:var(--pen-5)"><div><div class="no">03 · REVIEWER</div><h1><span class="tk">${esc(h.ticket)}</span>${h.title ? `<span class="t">${esc(h.title)}</span>` : ''}</h1></div>
      <div class="acts">${flagsHtml({ ...summarize(d, ''), emg: false })}${stageKb(d.stage, d.round)}</div></div>
    ${banners.length ? `<div class="banners rise">${banners.join('')}</div>` : ''}
    <div class="lay"><div class="stack">
    ${unit('<span class="no">01</span> The change', `
      ${h.title || h.summary ? `<div class="summary" style="margin-top:0">${h.title ? `<b>${esc(h.title)}</b>` : ''}${esc(h.summary)}</div>` : ''}
      ${h.focus ? `<div class="summary focus"><b>Look hardest here</b>${esc(h.focus)}</div>` : ''}
      <div class="readouts" style="margin-top:12px">
        ${ro('Ticket', esc(h.ticket))}${ro('Module', esc(h.module))}${ro('Developer', esc(devWho(d)), true)}${ro('Created', fmtDate(h.created))}
        ${d.assignee.id || d.assignee.name ? ro('Assigned reviewer', esc(who(d.assignee.id, d.assignee.name)), true) : ''}
        ${h.due ? ro('Import planned', fmtDate(h.due)) : ''}
        ${ro('Development system', splitList(h.devSystem).map(esc).join(', '))}${ro('Import into', splitList(h.importSystem).map(esc).join(', '))}
      </div>
      <div class="tbl-wrap" style="margin-top:12px"><table class="tbl ro"><thead><tr>${objs.length > 1 ? '<th style="width:70px">Looked at</th>' : ''}<th>Object</th><th>Type</th><th>What changed in it</th></tr></thead><tbody>
        ${sorted.map(o => `<tr>${objs.length > 1 ? `<td><input type="checkbox" class="ck" style="--pen:var(--good)" data-a="seenObj" data-v="${esc(o.name)}" ${d.seen[o.name] ? 'checked' : ''} title="Tick when you have looked at it"></td>` : ''}<td class="nm">${esc(o.name)}${o.main ? ' <span class="kb" style="--pen:var(--pen-6)"><i></i>Start here</span>' : ''}</td><td>${esc(typeLabelOf(o))}</td><td>${esc(o.note)}</td></tr>`).join('')}
      </tbody></table></div>
      ${seenHtml(d)}
      ${d.backupOn && d.backup.length ? `<details class="more"><summary>Version backup (${d.backup.length})</summary>
        <div class="tbl-wrap"><table class="tbl ro"><thead><tr><th>Object</th><th>System</th><th>Dev</th><th>PreProd</th><th>Prod</th></tr></thead><tbody>
        ${d.backup.map(b => `<tr><td class="nm">${esc(b.object)}</td><td>${esc(b.system)}</td><td class="mono">${esc(b.dev)}</td><td class="mono">${esc(b.preprod)}</td><td class="mono">${esc(b.prod)}</td></tr>`).join('')}
        </tbody></table></div></details>` : ''}`, { p: 'pen-5', id: 'u-change' })}

    ${unit('<span class="no">02</span> Questions', qRevHtml(d), { p: 'pen-5', id: 'u-rqs', meta: d.qs.length ? `${d.qs.filter(q => qState(q) === 'ok').length} / ${d.qs.length} agreed` : '' })}

    ${unit('<span class="no">03</span> Transport requests', trs.length ? `<div class="tools"><button class="btn sm" data-a="copyTrs">Copy all TR numbers</button><span class="dim small">Tick each transport once you have opened and checked it.</span></div>
      <div class="trlist">${trs.map(t => { const i = d.transports.indexOf(t); return `<div class="tri${t.checked ? ' done' : ''}">
        <input type="checkbox" class="ck big" style="--pen:var(--good)" data-a="trCheck" data-i="${i}" ${t.checked ? 'checked' : ''} title="Mark as checked">
        <div class="trmain">
          <div class="trhead"><span class="trno">${esc(t.tr)}</span><button class="btn sm ghost" data-a="copyTr" data-i="${i}" title="Copy ${esc(t.tr)}">Copy</button><span class="dim mono small">${esc(t.system) || '—'}</span>${!t.checked && t.checkedRound ? `<span class="was">checked in round ${t.checkedRound}</span>` : ''}</div>
          ${t.note ? `<p class="cm">${esc(t.note)}</p>` : ''}
          <input class="inp sans cmt" data-b="transports.${i}.revNote" value="${esc(t.revNote)}" placeholder="Reviewer note (optional)">
        </div>
      </div>`; }).join('')}</div>` : '<div class="empty"><span>The developer listed no transport requests.</span></div>', { p: 'pen-5', id: 'u-rtrs', meta: `<span id="trCount">${nChecked} / ${trs.length} checked</span>` })}

    ${unit('<span class="no">04</span> Checks', `<div class="tools">
        <div class="chips">${[['all', 'All'], ['pending', 'To review'], ['issues', 'Not followed']].map(([k, l]) => `<button class="chip${ui.revFilter === k ? ' on' : ''}" data-a="revFilter" data-v="${k}">${l}</button>`).join('')}</div>
        <span class="sp"></span>
        ${atcLeft ? `<button class="btn sm" data-a="atcAgree" title="The developer’s ATC run was clean for these">Agree with ${atcLeft === 1 ? 'the one' : `the ${atcLeft}`} covered by ATC</button>` : ''}
        <button class="btn sm" data-a="addMissed">＋ Add a check the developer missed</button>
      </div>
      ${secs.length ? rHead() : ''}<div class="secs" id="checks">${secs.map(s => {
        const items = s.items.filter(i => show(d.items[i.id]));
        if (!items.length) return '';
        const rv = s.items.filter(i => d.items[i.id].rev.s).length;
        return `<div class="sec"><div class="sec-h" style="cursor:default"><h3>${esc(s.title)}</h3><span class="cnt">${dotBar(rv / s.items.length, 12, 'var(--pen-5)')}${rv}/${s.items.length}</span></div>
          <div class="sec-b">${items.map(i => revItem(i)).join('')}</div></div>`;
      }).join('') || `<div class="empty"><span>${selItems(d).length ? 'Nothing matches this filter.' : 'The developer ticked no checks.'}</span></div>`}</div>${snipDl()}`, { p: 'pen-5', id: 'u-rchecks', meta: '<span class="keys" title="J, K: next and previous. F: followed. X: not followed. A: not applicable. C: comment."><kbd>J</kbd> <kbd>K</kbd> move · <kbd>F</kbd> <kbd>X</kbd> <kbd>A</kbd> mark · <kbd>C</kbd> comment</span>' })}

    ${unit('<span class="no">05</span> Findings', findingsHtml(d), { p: 'pen-5', id: 'u-findings', meta: 'anything that is not one of the checks' })}

    ${unit('<span class="no">06</span> Verdict', verdictHtml(d), { p: 'pen-5', id: 'u-verdict' })}
    </div>
    <aside class="side" id="side">${revSide()}</aside></div>`;
}

/* ---- questions ---- */
function qRevHtml(d) {
  const send = toSend(d), blank = d.qs.filter(q => qState(q) === 'none'), name = devNick(d);
  const late = blank.length > 1 || blank.some(q => q.late) ? `<div class="atcline"><span class="kb" style="--pen:var(--watch)"><i></i>Not answered</span><span>${pl(blank.length, 'question')} ${blank.length === 1 ? 'was' : 'were'} not answered when this was sent. Ask ${esc(name)}, or write down what they tell you.</span><button class="btn sm" data-a="askAll">Ask ${blank.length === 1 ? 'it' : `all ${blank.length}`}</button></div>` : '';
  const last = send.some(q => q.ans.n && !q.rev.c.trim());
  return `${late}${d.qs.length ? rHead() + d.qs.map((q, k) => qRevCard(q, k + 1)).join('') : '<div class="empty"><span>No standing questions are set up. You can ask your own, or add some under Checklist setup.</span></div>'}
    <div class="addrow">${send.length ? `<button class="btn pri" data-a="sendQs" ${last ? 'disabled' : ''}>Send ${pl(send.length, 'question')} to ${esc(name)}</button><span class="dim small">${last ? 'Write what you want to know first.' : 'You can go on reviewing. It stays with you, and it is not a new round.'}</span>` : ''}<span class="sp"></span><button class="btn sm" data-a="askNew">＋ Ask something else</button></div>`;
}
/* One line per question or check: what it says, the developer, the reviewer. Everything else opens underneath when there is something to show. */
const rHead = () => '<div class="rline rhead"><span></span><span></span><span class="lbl">Developer</span><span class="lbl">Reviewer</span><span></span></div>';
const cmtBtn = (id, open) => `<button type="button" class="iconbtn cbtn${open ? ' on' : ''}" data-a="cmt" data-id="${esc(id)}" title="Comment (C)">✎</button>`;
function qRevCard(q, n) {
  const d = doc, st = qState(q), i = d.qs.indexOf(q), rec = ui.rec[q.id], id = esc(q.id);
  const doubts = st === 'new' ? qDoubts(q, d) : [];
  const have = new Set(selItems(d).map(([x]) => x)), known = new Set(sectionsFor(d).flatMap(s => s.items.map(x => x.id)));
  const extra = st !== 'none' && q.type !== 'text' && q.on?.includes(q.ans.v) ? (q.checks || []).filter(x => known.has(x) && !have.has(x)) : [];
  const age = st === 'out' ? ageText(q.rev.sent) : '';
  const told = `<button class="btn sm ghost" data-a="recOpen" data-id="${id}" title="Write down what they told you">They told me</button>`;
  const ctl = rec ? '' : st === 'out' ? `<span class="wait"><i></i>Asked ${age === 'just now' ? age : age + ' ago'}</span>`
    : st === 'none' ? `<button class="btn sm" data-a="qAsk" data-id="${id}">Ask</button>${told}`
    : `<div class="seg3" role="group"><button type="button" class="${st === 'ok' ? 'on' : ''}" style="--pen:var(--good)" aria-pressed="${st === 'ok'}" data-a="qOk" data-id="${id}">Agree</button><button type="button" class="${st === 'ask' ? 'on' : ''}" style="--pen:var(--pen-5)" aria-pressed="${st === 'ask'}" data-a="qAsk" data-id="${id}">${q.ans.n ? 'Ask back' : 'Ask'}</button></div>`;
  const more = [
    st === 'out' && !rec ? `<div class="hstack"><span class="dim small">Waiting for ${esc(devNick(d))}.</span>${told}<button class="btn sm ghost" data-a="qUndo" data-id="${id}">Take it back</button></div>` : '',
    st === 'ask' ? `<textarea class="inp" rows="2" id="qk-${id}" data-b="qs.${i}.rev.c" placeholder="${q.ans.n ? 'What do you want to know? (required)' : 'Anything to add to the question? (optional)'}">${esc(q.rev.c)}</textarea>` : '',
    rec ? `<div class="recbox"><span class="dim small">What did ${esc(devNick(d))} say?</span>${q.type !== 'text' ? qSeg('recV', q, rec.v) : ''}<textarea class="inp" rows="2" id="rc-${id}" data-rec="${id}" placeholder="${esc(q.detail || 'Their answer')}">${esc(rec.c)}</textarea><div class="hstack"><button class="btn sm pri" data-a="recSave" data-id="${id}">Save their answer</button><button class="btn sm ghost" data-a="recClose" data-id="${id}">Cancel</button></div></div>` : '',
    doubts.length ? `<div class="doubt"><i></i><span>Worth a second look: ${esc(doubts.join(', and '))}, but the answer is “${esc(q.ans.v)}”.</span><button class="btn sm" data-a="qAsk" data-id="${id}">Ask back</button></div>` : '',
    extra.length ? `<div class="doubt soft"><i></i><span>“${esc(q.ans.v)}” usually comes with ${pl(extra.length, 'check')} that ${extra.length === 1 ? 'is' : 'are'} not in this review.</span><button class="btn sm" data-a="qAddChecks" data-id="${id}">Add ${extra.length === 1 ? 'it' : 'them'}</button></div>` : '',
    qLogHtml(q),
  ].filter(Boolean).join('');
  return `<div class="qc item rv q-${st}" id="qr-${id}">
    <div class="rline"><span class="num">${n}</span>
      <div class="rt">${esc(q.text)}${q.by === 'rev' ? ' <span class="kb" style="--pen:var(--pen-5)"><i></i>Your question</span>' : ''}${q.ans.n && q.ans.c ? `<p class="cm">${esc(q.ans.c)}</p>` : ''}${q.ans.role === 'rev' ? '<p class="dim small">Written down by the reviewer.</p>' : ''}${q.two?.includes(q.ans.v) ? '<p class="dim small">This answer needs a second approval.</p>' : ''}</div>
      <div class="rd1">${q.ans.n ? q.ans.v ? `<span class="ansv">${esc(q.ans.v)}</span>` : '<span class="dim small">In words</span>' : '<span class="chip st none"><i></i>No answer</span>'}</div>
      <div class="rr1">${ctl}</div><div class="ra">${qWhy(q)}</div></div>
    ${qWhyBlock(q)}${more ? `<div class="rmore">${more}</div>` : ''}
  </div>`;
}

/* ---- checks ---- */
const sevSeg = (a, attr, v, keys = ['must', 'should', 'nit']) => `<div class="seg3 sev" role="group" aria-label="How serious">${keys.map(k => `<button type="button" class="${v === k ? 'on' : ''}" style="--pen:${pen(SEV[k].pen)}" aria-pressed="${v === k}" data-a="${a}" ${attr} data-v="${k}" title="${esc(SEV[k].hint)}">${SEV[k].label}</button>`).join('')}</div>`;
function revItem(i) {
  const d = doc, it = d.items[i.id], id = esc(i.id), bad = it.rev.s === 'N', open = bad || !!it.rev.c || !!ui.cmt[i.id];
  const lr = d.pastRounds.at(-1), prev = lr?.items?.[i.id];
  const more = [
    it.dev.c ? `<p class="cm"><span class="lbl">${esc(devNick(d))}</span> ${esc(it.dev.c)}</p>` : '',
    prev && (prev.s === 'N' || prev.c || prev.reply) ? `<div class="prev">Round ${lr.round}: ${STATUS[prev.s]?.label || '—'}${prev.c ? ` — ${esc(prev.c)}` : ''}${prev.reply ? `<br>Developer’s answer: ${esc(prev.reply)}` : ''}</div>` : '',
    open ? `<div class="cline">${bad ? sevSeg('revSev', `data-id="${id}"`, sevOf(it)) : ''}<input class="inp sans cmt" list="dl-snip" data-b="items.${id}.rev.c" value="${esc(it.rev.c)}" placeholder="${bad ? 'What needs fixing? (required) Saved comments are suggested.' : 'Your comment'}"><button class="iconbtn cbtn" data-a="saveSnippet" data-p="items.${id}.rev.c" title="Save this comment for reuse">☆</button></div>` : '',
  ].filter(Boolean).join('');
  return `<div class="item rv st-${it.rev.s || 'none'}${ui.cur === i.id ? ' cur' : ''}" data-ck="${id}">
    <div class="rline"><span class="num">${i.n}</span>
      <div class="rt">${esc(i.text)}${marks(i.id)}${it.by === 'rev' ? ` <span class="kb" style="--pen:var(--pen-5)"><i></i>Added by reviewer</span>${isThisRoundRevAdd(d, it) ? ` <button class="btn sm ghost" data-a="unMissed" data-id="${id}">Remove</button>` : ''}` : ''}</div>
      <div class="rd1">${chip(it.dev.s)}${it.dev.atc && it.dev.s === 'F' ? '<span class="dim small" title="The developer’s ATC run was clean">by ATC</span>' : ''}</div>
      <div class="rr1">${seg('revS', id, it.rev.s)}</div>
      <div class="ra">${guideBtn(i.id)}${cmtBtn(i.id, open)}</div></div>
    ${guideBlock(i.id)}${more ? `<div class="rmore">${more}</div>` : ''}
  </div>`;
}

/* ---- findings that don't belong to a check ---- */
const nf = () => (ui.nf ||= { obj: '', where: '', sev: 'must', text: '' });
function findingsHtml(d) {
  const f = nf(), objs = d.objects.map(o => o.name).filter(Boolean);
  const old = d.findings.filter(x => x.round < d.round), now = d.findings.filter(x => x.round === d.round);
  const place = x => esc([x.obj, x.where].filter(Boolean).join(' · ') || 'General');
  const card = (x, extra) => `<div class="fb"><span class="kb" style="--pen:${pen(SEV[x.sev].pen)}"><i></i>${SEV[x.sev].label}</span><div class="fbx"><div class="fbw">${place(x)}${x.round < d.round ? ` <span class="dim">· round ${x.round}</span>` : ''}</div><div class="fbt">${esc(x.text)}</div>${extra}</div></div>`;
  return `${old.length ? `<div class="lbl" style="margin-bottom:4px">From earlier rounds</div>${old.map(x => { const i = d.findings.indexOf(x); return card(x, `${x.dev || x.reply ? `<div class="prev">${x.dev === 'fixed' ? 'Fixed' : x.dev === 'wont' ? 'Not changed' : 'Answer'}${x.reply ? ` — ${esc(x.reply)}` : ''}</div>` : ''}${x.sev === 'must' || x.sev === 'should' ? `<div class="fba"><div class="seg3"><button type="button" class="${x.rev === 'ok' ? 'on' : ''}" style="--pen:var(--good)" data-a="fRev" data-i="${i}" data-v="ok">Solved</button><button type="button" class="${x.rev === 'open' ? 'on' : ''}" style="--pen:var(--bad)" data-a="fRev" data-i="${i}" data-v="open">Still open</button></div>${x.rev !== 'ok' ? sevSeg('fSev', `data-i="${i}"`, x.sev) : ''}</div>` : ''}`); }).join('')}` : ''}
    ${now.length ? `${old.length ? '<div class="lbl" style="margin:12px 0 4px">This round</div>' : ''}${now.map(x => { const i = d.findings.indexOf(x); return card(x, `<div class="fba">${sevSeg('fSev', `data-i="${i}"`, x.sev, ['must', 'should', 'nit', 'good'])}<span class="sp"></span><button class="btn sm ghost" data-a="fEdit" data-i="${i}">Edit</button>${sharedOn() ? `<button class="btn sm ghost" data-a="fKeep" data-i="${i}" title="Save it where the whole team finds it again">Keep in handbook</button>` : ''}<button class="iconbtn x" data-a="fDel" data-i="${i}" title="Remove">✕</button></div>`); }).join('')}` : ''}
    <div class="nf"><div class="frm" style="grid-template-columns:minmax(150px,1fr) minmax(150px,1fr) auto;align-items:end">
        <label class="field"><span class="k">Object</span><select class="inp" data-nf="obj"><option value="">General</option>${objs.map(o => `<option${o === f.obj ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
        <label class="field"><span class="k">Where in it</span><input class="inp sans" id="nfWhere" data-nf="where" value="${esc(f.where)}" placeholder="e.g. method GET_BALANCES" autocomplete="off"></label>
        <div class="field"><span class="k">How serious</span>${sevSeg('nfSev', '', f.sev, ['must', 'should', 'nit', 'good'])}</div></div>
      <div class="hstack" style="margin-top:8px;flex-wrap:nowrap;align-items:flex-end"><textarea class="inp" rows="2" id="nfText" data-nf="text" placeholder="${f.sev === 'good' ? 'What was done well?' : 'What did you see, why does it matter, and what would you do instead? No code or data from the system, please.'}">${esc(f.text)}</textarea><button class="btn" data-a="fAdd">Add</button></div>
      <p class="dim small" style="margin:6px 0 0">${esc(SEV[f.sev].label)}: ${esc(SEV[f.sev].hint)}</p></div>`;
}

/* ---- verdict ---- */
function verdictHtml(d) {
  const two = needsTwo(d), v = d.review.verdict, stop = blockers(d).length;
  const mins = ui.openedAt ? Math.round((Date.now() - ui.openedAt) / 6e4) : 0, hrs = Math.max(.25, Math.round(mins / 15) / 4);
  return `<div class="pick">
      <button class="opt${v === 'approve' ? ' on' : ''}" style="--pen:var(--good)" data-a="verdict" data-v="approve"><span class="rd2"></span><span><span class="ot">Approve${wantsTwo(d) ? ' — first of two' : secondOf(d) ? ' — second of two' : ''}</span><span class="os">${stop ? `${pl(stop, 'must-fix finding')} in the way.` : wantsTwo(d) ? 'A second person looks at it after you.' : 'Good to go. Follow-ups and nits don’t hold it back.'}</span></span></button>
      <button class="opt${v === 'changes' ? ' on' : ''}" style="--pen:var(--bad)" data-a="verdict" data-v="changes"><span class="rd2"></span><span><span class="ot">Request changes</span><span class="os">It goes back for another round. You don’t have to finish the list first.</span></span></button>
    </div>
    ${two.length && !secondOf(d) ? `<div class="note" style="padding-top:0"><span class="ring"></span><span>${two.map(q => `“${esc(q.text)}” was answered <b>${esc(q.ans.v)}</b>`).join(', and ')}, so two people have to approve this.</span></div>` : ''}
    <div class="frm">
      ${fld('Checked by (SAP ID)', 'review.revId', { req: true, mono: true, list: 'dl-team' })}
      ${fld('Reviewer name', 'review.revName')}
      <div class="field"><span class="k">Review effort (person hours) <b>*</b></span><div class="hstack" style="flex-wrap:nowrap"><input class="inp" id="f_review_effort" data-b="review.effort" type="number" min="0" step="0.25" value="${esc(d.review.effort)}" placeholder="e.g. 1.5">${mins >= 3 && mins <= 240 && !String(d.review.effort).trim() ? `<button type="button" class="btn sm" data-a="effortUse" data-v="${hrs}" title="You opened this review ${mins} minutes ago">${hrs} h?</button>` : ''}</div></div>
      ${fld('Review date', 'review.date', { type: 'date', mono: true, help: 'Empty: the day you finish.' })}
      ${v === 'approve' && wantsTwo(d) ? fld('Who approves second? (SAP ID)', 'review.next', { mono: true, list: 'dl-team', ph: 'Optional', help: 'Empty: whoever picks it up.' }) : ''}
    </div>${teamDl()}
    <div style="margin-top:12px">${fld('Overall comment', 'review.comment', { area: true, wide: true, rows: 3, ph: 'Summary for the developer and the archive. Say what was good, too.' })}</div>`;
}
function revSide() {
  const d = doc, sel = selItems(d).map(([, i]) => i);
  const done = sel.filter(i => i.rev.s).length;
  const n = k => sel.filter(i => i.rev.s === k).length;
  const trs = trsOf(d), trDone = trs.filter(t => t.checked).length, qok = d.qs.filter(q => qState(q) === 'ok').length;
  const checks = revChecks(d), ready = checks.filter(c => !c.soft).every(c => c.ok), send = toSend(d);
  const nF = d.findings.filter(f => f.sev !== 'good' && f.rev !== 'ok' && f.text.trim()).length;
  const o = { total: sel.length, done, pen: 'pen-5', sub: 'REVIEWED', ...(trs.length ? { inner: { total: trs.length, done: trDone, pen: 'good' } } : {}) };
  return `${unit('Progress', `<div class="ringbox"><canvas data-ch="prog" data-o='${esc(JSON.stringify(o))}'></canvas>
      <div class="legend"><span style="--pen:var(--good)"><i></i>Followed<b>${n('F')}</b></span><span style="--pen:var(--bad)"><i></i>Not followed<b>${n('N')}</b></span><span style="--pen:var(--ink-3)"><i></i>N/A<b>${n('NA')}</b></span>${trs.length ? `<span style="--pen:var(--good)"><i style="background:none;border:1.5px solid var(--good)"></i>Transports<b>${trDone}/${trs.length}</b></span>` : ''}${d.qs.length ? `<span style="--pen:var(--pen-5)"><i style="background:none;border:1.5px solid var(--pen-5)"></i>Questions<b>${qok}/${d.qs.length}</b></span>` : ''}${nF ? `<span style="--pen:var(--bad)"><i style="background:none;border:1.5px solid var(--bad)"></i>Findings<b>${nF}</b></span>` : ''}</div></div>`, { p: 'pen-5', meta: `${done} of ${sel.length}` })}
    ${unit('Ready to finish?', `${readyList(checks)}<div class="sideacts">
        ${send.length ? `<button class="btn block" style="border-color:var(--pen-5)" data-a="sendQs" ${send.some(q => q.ans.n && !q.rev.c.trim()) ? 'disabled' : ''}>Send ${pl(send.length, 'question')} first</button>` : ''}
        <button class="btn pri block" data-a="finish" ${ready ? '' : 'disabled'}>${d.review.verdict === 'changes' ? 'Send it back' : wantsTwo(d) && d.review.verdict === 'approve' ? 'Give the first approval' : 'Finish review'}</button>
        <button class="btn block" data-a="saveProgress">${sharedOn() ? 'Save progress to folder' : 'Save progress file'} <kbd>Ctrl S</kbd></button>
        <button class="btn ghost block" data-a="nav" data-v="report">Preview the document</button>
      </div>`, { p: 'pen-5' })}
    ${houseRules()}`;
}
