/* ============================================================ home */
function qrowHtml(x) {
  const rev = x.revName || x.revId || x.asgName || x.asgId;
  const waiting = waitingOf(x), since = waiting ? x.waitSince || x.updatedAt : x.updatedAt;
  const age = waiting ? daysSince(since) : 0;
  return `<div class="qrow" data-a="openShared" data-file="${esc(x.file)}" title="Open ${esc(x.ticket)}">
    <div style="min-width:0"><div class="t1"><b>${esc(x.ticket || 'Untitled')}</b>${esc(x.title)}</div>
      <div class="t2">${esc(x.devName || x.devId || '—')}${rev ? ` → ${esc(rev)}` : ''}${x.objs?.length ? ` · ${esc(x.objs.slice(0, 2).join(', '))}${x.objs.length > 2 ? ` +${x.objs.length - 2}` : ''}` : ''}</div></div>
    <div class="qs">${stageKb(x.stage, x.round)}${x.copies?.length ? `<span class="kb" style="--pen:var(--watch)" title="OneDrive kept conflicting copies: ${esc(x.copies.join(', '))}"><i></i>${x.copies.length + 1} copies</span>` : ''}
      ${lockBadge(x.id)}<span class="qacts">${remindBtn(x)}<span class="age${waiting && age >= 3 ? ' old' : ''}" title="${waiting ? 'Waiting since' : 'Last saved'} ${esc(fmtWhen(since))}">${waiting ? 'waiting ' : ''}${ageText(since)}</span></span></div>
  </div>`;
}
function heroHtml() {
  const me = myId(), q = me ? queues(me) : null, n = q ? q.review.length + q.changes.length : 0;
  const R = shared.reviews;
  const inRev = R.filter(x => x.stage === 'submitted').length, fixing = R.filter(x => x.stage === 'changes').length, appr = R.filter(x => x.stage === 'approved' && daysSince(x.approvedAt || x.updatedAt) <= 30).length;
  return `<div class="lbl">${me ? `Waiting on you · ${esc(me)}` : 'Who are you?'}</div>
    <h1>${!me ? 'Set your SAP ID to see your queue' : n ? `<b>${n}</b> review${n === 1 ? '' : 's'} waiting on you` : 'Nothing is waiting on you'}</h1>
    <div class="sub">${me ? `<b>${q.review.length}</b> to review · <b>${q.changes.length}</b> sent back to you · <b>${q.drafts.length}</b> draft${q.drafts.length === 1 ? '' : 's'} of yours` : `<button class="btn sm" data-a="who">Set your SAP ID</button>`}<br>
      Team: <b>${inRev}</b> in review · <b>${fixing}</b> being fixed · <b>${appr}</b> approved in the last 30 days</div>
    <button class="bigsearch" data-a="palette"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Find a review by ticket, object, transport or person<span class="caret"></span><kbd>Ctrl K</kbd></button>`;
}
function queuesHtml() {
  const me = myId();
  if (!me) return '';
  const q = queues(me);
  const box = (title, hint, list, p, always) => (always || list.length) ? unit(title, `<p class="dim small" style="margin:-4px 0 8px">${hint}</p>${list.length ? `<div class="q-list">${list.map(qrowHtml).join('')}</div>` : `<div class="empty" style="padding:14px"><span>Nothing here.</span></div>`}`, { p, meta: String(list.length) }) : '';
  const extra = box('My drafts', 'Started but not sent yet.', q.drafts, 'pen-6') + box('Mine, waiting for review', 'Sent — nothing for you to do.', q.waiting, 'watch');
  return `<div class="g g2 mt">${box('Needs my review', 'Sent for review and assigned to you, or not picked up by anyone yet.', q.review, 'pen-5', true)}${box('Changes requested on my work', 'Your reviewer sent these back. Open, fix, answer and resubmit.', q.changes, 'bad', true)}</div>
    ${extra ? `<div class="g g2 mt">${extra}</div>` : ''}`;
}
function allReviewsHtml() {
  const q = ui.sharedQ.trim().toLowerCase();
  const stOk = x => ui.sharedStage === 'all' || (ui.sharedStage === 'open' ? x.stage !== 'approved' && x.stage !== 'withdrawn' : x.stage === ui.sharedStage);
  const list = shared.reviews.filter(x => stOk(x) && (!q || [x.ticket, x.title, x.module, x.devId, x.devName, x.revId, x.revName, x.asgId, x.asgName, ...(x.objs || []), ...(x.trs || [])].join(' ').toLowerCase().includes(q)));
  const stages = [['open', 'Open'], ['all', 'All'], ['draft', 'Drafts'], ['submitted', 'In review'], ['changes', 'Being fixed'], ['approved', 'Approved'], ['withdrawn', 'Withdrawn']];
  const rows = list.slice(0, 300).map(x => {
    const rev = x.revName || x.revId || x.asgName || x.asgId, waiting = waitingOf(x), since = waiting ? x.waitSince || x.updatedAt : x.updatedAt, old = waiting && daysSince(since) >= 3;
    return `<tr class="link" data-a="openShared" data-file="${esc(x.file)}"><td><div class="nm">${esc(x.ticket || 'Untitled')}</div><div class="sub">${esc(x.title)}</div></td>
      <td>${esc(x.devName || x.devId || '—')}</td><td>${esc(rev || '—')}</td>
      <td>${stageKb(x.stage, x.round)}${x.copies?.length ? ` <span class="kb" style="--pen:var(--watch)" title="${esc(x.copies.join(', '))}"><i></i>${x.copies.length + 1} copies</span>` : ''} ${lockBadge(x.id)}</td>
      <td class="num${old ? '' : ' dim'}" style="${old ? 'color:var(--watch)' : ''}" title="${waiting ? 'Waiting since' : 'Last saved'} ${esc(fmtWhen(since))}">${waiting ? 'waiting ' : ''}${ageText(since)}</td><td class="num">${remindBtn(x)}</td></tr>`;
  }).join('');
  return `<div class="chips" style="margin-bottom:10px">${stages.map(([k, l]) => `<button class="chip${ui.sharedStage === k ? ' on' : ''}" data-a="sharedStage" data-v="${k}">${l}</button>`).join('')}</div>
    ${unit(`Reviews in the folder`, list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ticket</th><th>Developer</th><th>Reviewer</th><th>Status</th><th class="num">Age</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${list.length > 300 ? `<div class="dim small" style="margin-top:8px">Showing the newest 300 of ${list.length}. Search to narrow it down.</div>` : ''}`
      : `<div class="empty"><b>${shared.reviews.length ? 'No reviews match' : 'No reviews in the folder yet'}</b><span>${shared.reviews.length ? 'Try another filter or search.' : 'Start one and it is saved here for the whole team.'}</span></div>`, { p: 'pen-2', meta: `${list.length} of ${shared.reviews.length}` })}`;
}
function paintShared() {
  const h = $('#heroIn'); if (h) h.innerHTML = heroHtml();
  const q = $('#qBox'); if (q) q.innerHTML = queuesHtml();
  const a = $('#sharedAll'); if (a) a.innerHTML = allReviewsHtml();
  scopes.forEach(s => s.dirty = true);
  paintChrome();
}
function unsavedBanner() {
  const list = localUnsaved();
  if (!list.length) return '';
  return `<div class="banner rise" style="--pen:var(--watch)"><span class="ic"></span><span><b>${list.length === 1 ? 'One review has' : list.length + ' reviews have'} changes kept only in this browser.</b> ${list.slice(0, 4).map(d => `<button class="btn sm ghost mono" data-a="openLocal" data-id="${esc(d.id)}">${esc(d.header?.ticket || 'Untitled')}</button>`).join(' ')}${list.length > 4 ? ` +${list.length - 4}` : ''} Open and save ${list.length === 1 ? 'it' : 'them'} so ${sharedOn() ? 'the team sees the changes' : 'nothing is lost'}.</span><span></span></div>`;
}
function localListHtml() {
  const drafts = localDocs();
  if (!drafts.length) return '';
  return `<details class="more noprint"><summary>Copies kept in this browser (${drafts.length})</summary>
    <div class="unit mt" style="padding:6px 14px"><table class="tbl"><tbody>${drafts.map(d => `<tr>
      <td><span class="nm">${esc(d.header?.ticket || 'Untitled')}</span> <span class="dim">${esc(d.header?.title || '')}</span></td>
      <td>${stageKb(STAGES[d.stage] ? d.stage : 'draft', d.round)}</td>
      <td class="dim mono" style="font-size:10.5px">${isUnsaved(d) ? '<span style="color:var(--watch)">● not saved</span>' : 'saved'} · ${esc(fmtWhen(d.updatedAt))}</td>
      <td style="text-align:right;white-space:nowrap"><button class="btn sm" data-a="openLocal" data-id="${esc(d.id)}">Open</button> <button class="iconbtn x" data-a="delDraft" data-id="${esc(d.id)}" title="Forget this local copy">✕</button></td>
    </tr>`).join('')}</tbody></table></div>
    <div class="note"><span class="ring"></span><span>A safety net only: your work is copied here as you type. Saved copies are cleared automatically after approval or three weeks. ${sharedOn() ? 'The shared folder is the real record.' : 'The files you save are the real record.'}</span></div></details>`;
}
function vHome() {
  if (!sharedOn()) return vWelcome();
  return `<div class="th rise" style="--pen:var(--pen-2)"><div><div class="no">01 · REVIEWS</div><h1>Code reviews <span class="t">${esc(shared.name)}</span></h1></div>
      <div class="acts"><button class="btn" data-a="openFile">Open a file <kbd>O</kbd></button><button class="btn pri" data-a="newReview">New review <kbd>N</kbd></button></div></div>
    ${unsavedBanner() ? `<div class="banners">${unsavedBanner()}</div>` : ''}
    <section class="unit hero rise" style="--pen:var(--pen-2)"><canvas class="bg" data-ch="flow"></canvas><div class="hero-in" id="heroIn">${heroHtml()}</div><div class="pipe"><canvas data-ch="pipe"></canvas></div></section>
    <div id="qBox">${queuesHtml()}</div>
    <div class="sech rise"><span class="lbl">All reviews</span></div>
    <div class="allhead rise"><input class="inp sans" type="search" id="sharedQ" data-sq="1" placeholder="Filter by ticket, title, person, object or transport…" value="${esc(ui.sharedQ)}"><span class="sp"></span><button class="btn sm" data-a="exportCsv">Export CSV</button></div>
    <div id="sharedAll">${allReviewsHtml()}</div>
    <div class="note rise"><span class="ring"></span><span>Checklist: <b>${esc(TPL.name)}</b> v${esc(TPL.version)}${BASE.source === 'shared' ? (tplIsCustom() ? ' with your unpublished changes' : ', shared from this folder') : tplIsCustom() ? ', customised in this browser' : ', built into this copy'}. <button class="btn sm ghost" data-a="nav" data-v="checklist">Checklist setup</button></span></div>
    ${localListHtml()}`;
}
function vWelcome() {
  const st = shared.status, supported = !!window.showDirectoryPicker;
  let banner = '';
  if (st === 'needs-permission') banner = `<div class="banner rise" style="--pen:var(--watch)"><span class="ic"></span><span>The browser needs your OK again to use <b class="mono">${esc(shared.name)}</b>. This happens after the browser restarts.</span><span class="hstack"><button class="btn pri" data-a="sharedReconnect">Reconnect</button><button class="btn ghost" data-a="sharedDisconnect">Forget it</button></span></div>`;
  else if (st === 'missing') banner = `<div class="banner rise" style="--pen:var(--bad)"><span class="ic"></span><span>The shared folder <b class="mono">${esc(shared.name)}</b> can’t be reached. Is OneDrive running and the folder still synced?${shared.error ? ` <span class="dim">(${esc(shared.error)})</span>` : ''}</span><span class="hstack"><button class="btn" data-a="sharedRetry">Try again</button><button class="btn" data-a="sharedConnect">Choose it again</button></span></div>`;
  else if (st === 'starting') banner = `<div class="banner pulse rise" style="--pen:var(--pen-2)"><span class="ic"></span><span>Opening the shared folder <b class="mono">${esc(shared.name)}</b>…</span><span></span></div>`;
  return `<div class="welcome">
    <div class="lbl rise">Code Review Desk · v${VER}</div>
    <h1 class="rise">Code reviews, without the spreadsheet shuffle.</h1>
    <p class="lead rise">Describe your change, tick only the checks that apply and hand it to a reviewer. They review it in this same page, and the approved review becomes a document ready for Confluence. With a shared Teams folder, the whole team works from one queue.</p>
    ${banner ? `<div class="banners">${banner}${unsavedBanner()}</div>` : unsavedBanner() ? `<div class="banners">${unsavedBanner()}</div>` : ''}
    <div class="wtiles">
      <button class="unit wtile rise" data-a="sharedConnect" style="--pen:var(--pen-2)" ${supported ? '' : 'disabled'}>
        <canvas data-ch="wfolder"></canvas>
        <span class="lbl">For the team</span><span class="nm">Connect the shared folder</span>
        <span class="bl">Pick the Teams / SharePoint folder that OneDrive syncs to your PC. Everyone picks the same one and sees the same queue, with no files to send around.${supported ? '' : '<br><b style="color:var(--bad)">This browser can’t use folders. Open the tool in Microsoft Edge or Chrome.</b>'}</span>
        <span class="go">Choose folder →</span>
      </button>
      <button class="unit wtile rise" data-a="newReview" style="--pen:var(--pen-6)">
        <canvas data-ch="wchecks"></canvas>
        <span class="lbl">Developer</span><span class="nm">Start a review</span>
        <span class="bl">Ticket, objects, transports and systems, then only the checks that apply, each with your self-review. Without a folder it is saved as a .json file you send on.</span>
        <span class="go">New review →</span>
      </button>
      <button class="unit wtile rise" data-a="openFile" style="--pen:var(--ink-2)">
        <span class="lbl">Reviewer · or a file came back</span><span class="nm">Open a review file</span>
        <span class="bl">A review .json someone sent you, an archive .html, or a checklist .json. You can also drop a file anywhere on this page.</span>
        <span class="go">Open file →</span>
      </button>
    </div>
    <div class="flow4">
      <div class="unit rise" style="--pen:var(--pen-6)"><span class="no">01</span><b>Developer builds</b>Change details, objects, transports, the checks that apply and a self-review of each.</div>
      <div class="unit rise" style="--pen:var(--pen-5)"><span class="no">02</span><b>Reviewer reviews</b>Ticks off every transport, checks each item, adds checks that were missed, gives a verdict.</div>
      <div class="unit rise" style="--pen:var(--bad)"><span class="no">03</span><b>Back and forth</b>If changes are requested it goes back to the developer. Every round is kept in the history.</div>
      <div class="unit rise" style="--pen:var(--pen-3)"><span class="no">04</span><b>Archive</b>Approved: copy the document into Confluence, attach the archive .html, or print a PDF.</div>
    </div>
    <div class="note rise" style="margin-top:18px"><span class="ring"></span><span>Checklist: <b>${esc(TPL.name)}</b> v${esc(TPL.version)}${tplIsCustom() ? ', customised in this browser' : ''}. <button class="btn sm ghost" data-a="nav" data-v="checklist">Checklist setup</button></span></div>
    ${localListHtml()}
  </div>`;
}

