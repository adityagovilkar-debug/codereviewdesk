/* ============================================================ team page */
function vTeam() {
  const head = `<div class="th rise" style="--pen:var(--ink-2)"><div><div class="no">07 · TEAM</div><h1>Team <span class="t">${sharedOn() ? esc(shared.name) + '/team.json' : ''}</span></h1></div></div>`;
  if (!sharedOn()) return head + `<div class="unit rise"><div class="empty"><b>The team list lives in the shared folder</b><span>Connect the team’s shared folder on the Reviews page. Saved comments you add now are kept in this browser.</span><button class="btn pri" data-a="sharedConnect">Connect shared folder</button></div></div>` + snippetsUnit();
  const me = myId(), canOwners = isOwner(me);
  return head + `<div class="banners rise">${me && !memberOf(me) && team.members.length ? `<div class="banner" style="--pen:var(--watch)"><span class="ic"></span><span>You (<b class="mono">${esc(me)}</b>) aren’t on the team list yet.</span><button class="btn" data-a="joinTeam">Add me</button></div>` : ''}</div>
    <div class="g g2">
    ${unit('Members', `${team.members.length ? `<table class="tbl"><thead><tr><th>SAP ID</th><th>Name</th><th>Checklist owner</th><th></th></tr></thead><tbody>
      ${team.members.map(m => { const own = team.owners.some(o => sameId(o, m.id)); return `<tr><td class="nm">${esc(m.id)}</td><td>${esc(m.name)}</td>
        <td><button type="button" class="tog inline${own ? ' on' : ''}" data-a="toggleOwner" data-id="${esc(m.id)}" ${canOwners ? '' : 'disabled'} title="${canOwners ? '' : 'Only checklist owners can change this'}"><span class="dim small">${own ? 'owner' : ''}</span><span class="sw"></span></button></td>
        <td style="text-align:right"><button class="iconbtn x" data-a="delMember" data-id="${esc(m.id)}" title="Remove from the team list">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty"><b>No team list yet</b><span>Add everyone who writes or reviews code, so IDs are picked from a list instead of typed.</span></div>'}
      <div class="frm" style="margin-top:12px;grid-template-columns:1fr 1.4fr auto;align-items:end">
        <label class="field"><span class="k">SAP ID</span><input class="inp" id="tmId" style="text-transform:uppercase" placeholder="e.g. 38064200123" autocomplete="off"></label>
        <label class="field"><span class="k">Name</span><input class="inp sans" id="tmName" placeholder="e.g. Priya S." autocomplete="off"></label>
        <button class="btn" data-a="addMember">Add</button>
      </div>
      <div class="note"><span class="ring"></span><span>SAP ID boxes across the tool suggest these names, fill in the name for you, and warn when an ID isn’t on the list — so a typo can’t hide a review from someone’s queue.</span></div>`, { p: 'ink-2', meta: `${pl(team.members.length, 'person', 'people')}` })}
    ${unit('Checklist owners', `<div class="small ink2" style="line-height:1.6">${team.owners.length ? `Only <b>${esc(ownerNames())}</b> can publish the shared checklist. Others can still edit it in their browser and export their changes for an owner.` : 'Nobody is set yet, so <b>anyone</b> connected can publish the checklist. Switch someone on in the Members list to restrict it.'}</div>
      ${me ? `<div class="note"><span class="ring"></span><span>You ${isOwner(me) ? 'can' : 'can’t'} publish the checklist.</span></div>` : ''}`, { p: 'pen-4' })}
    </div>
    <div class="mt">${snippetsUnit()}</div>`;
}
function snippetsUnit() {
  const list = sharedOn() ? team.snippets.map(s => ({ ...s, shared: true })) : store.get('snippets', []).map((t, i) => ({ id: 'L' + i, text: t }));
  return unit('Saved reviewer comments', `${list.length ? `<div class="rank">${list.map(s => `<div class="rr"><span class="tx" style="white-space:normal">${esc(s.text)}</span><span class="v"><button class="iconbtn x" data-a="delSnippet" data-id="${esc(s.id)}" title="Remove">✕</button></span></div>`).join('')}</div>` : '<div class="empty"><span>No saved comments yet. Save one from any reviewer comment with ☆, or add it here.</span></div>'}
    <div class="frm" style="margin-top:12px;grid-template-columns:1fr auto;align-items:end"><label class="field"><span class="k">New comment</span><input class="inp sans" id="snipNew" placeholder="e.g. Please remove the commented-out code — the transport history is the backup." autocomplete="off"></label><button class="btn" data-a="addSnippet">Add</button></div>
    <div class="note"><span class="ring"></span><span>Reviewers get these as suggestions while typing a comment on a check. ${sharedOn() ? 'Shared with the whole team.' : 'Kept in this browser until you connect the shared folder.'}</span></div>`, { p: 'pen-5', meta: `${list.length}` });
}

const waitingCount = () => { const me = myId(); if (!me || !sharedOn()) return 0; const q = queues(me); return q.review.length + q.changes.length; };

