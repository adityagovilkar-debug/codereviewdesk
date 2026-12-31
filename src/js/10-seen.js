/* ============================================================ what the team already knows about these objects
   the same object in another open review · handbook entries that fit · earlier reviews and what was flagged then */
const objNames = d => [...new Set(d.objects.map(o => o.name.trim().toUpperCase()).filter(Boolean))];
const sharesObj = (x, names) => (x.objs || []).filter(o => names.includes(o.toUpperCase()));
const clashes = d => { const names = objNames(d); return names.length && sharedOn() ? shared.reviews.filter(x => x.id !== d.id && ['draft', 'submitted', 'changes'].includes(x.stage) && sharesObj(x, names).length) : []; };
function clashHtml(d) {
  const list = clashes(d), names = objNames(d);
  if (!list.length) return '';
  return `<div class="seen warn"><div class="sh"><span class="lbl" style="margin-right:8px">Being changed twice</span>${list.length === 1 ? 'Another open review has' : `${list.length} other open reviews have`} the same object. Agree on the order: the transport that is imported last wins.</div>${list.slice(0, 5).map(x => `<div class="sr"><button class="btn sm ghost mono" data-a="peek" data-file="${esc(x.file)}">${esc(x.ticket || 'Untitled')}</button><span class="ink2">${esc(x.title)} <span class="dim mono" style="font-size:10.5px">· ${esc(sharesObj(x, names).join(', '))} · ${esc(x.devName || x.devId)}</span></span>${stageKb(x.stage, x.round)}</div>`).join('')}</div>`;
}
const findingLine = (z, ck) => {
  const c = ck?.[z.id];
  return `<span style="color:var(--${SEV[z.sev]?.pen || 'bad'})">●</span> ${esc(c ? `${c.s} #${c.n} — ${c.t.slice(0, 70)}${c.t.length > 70 ? '…' : ''}` : [z.obj, z.where].filter(Boolean).join(' · ') || z.id || 'Comment')}${z.c ? ` <i>“${esc(z.c)}”</i>` : ''} <span class="mono">R${z.round}</span>`;
};
function pastHtml(d) {
  const names = objNames(d);
  if (!sharedOn() || !names.length) return '';
  const hits = shared.reviews.filter(x => x.id !== d.id && x.stage === 'approved' && sharesObj(x, names).length);
  if (!hits.length) return '';
  const rows = hits.slice(0, 8).map(x => {
    const f = (x.rounds || []).flatMap(r => r.findings.map(z => ({ ...z, round: r.round })));
    return `<div class="sr"><button class="btn sm ghost mono" data-a="peek" data-file="${esc(x.file)}" title="Open ${esc(x.ticket)}">${esc(x.ticket || 'Untitled')}</button>
      <span class="ink2">${esc(x.title)} <span class="dim mono" style="font-size:10.5px">· ${esc(sharesObj(x, names).join(', '))} · ${esc(x.devName || x.devId)}${x.approvedAt ? ' · approved ' + fmtDate(x.approvedAt) : ''}</span></span>${stageKb(x.stage, x.round)}
      ${openFf(x).length ? `<div class="sf"><b style="color:var(--watch)">Follow-up still open from then:</b> ${openFf(x).slice(0, 3).map(z => `${z.o ? `<span class="mono">${esc(z.o)}</span> ` : ''}${esc(z.t)}`).join(' · ')}${openFf(x).length > 3 ? ` · +${openFf(x).length - 3} more` : ''}</div>` : ''}
      ${f.length ? `<div class="sf">${f.slice(0, 4).map(z => findingLine(z, x.ck)).join('<br>')}${f.length > 4 ? `<br>+${f.length - 4} more` : ''}</div>` : openFf(x).length ? '' : '<div class="sf">No findings were raised.</div>'}</div>`;
  }).join('');
  return `<div class="seen"><div class="sh"><span class="lbl" style="margin-right:8px">Seen before</span>${hits.length === 1 ? 'This was reviewed once before' : `These objects were reviewed ${hits.length} times before`}. What was flagged then is worth a look now.</div>${rows}${hits.length > 8 ? `<div class="dim small">…and ${hits.length - 8} more. Search for the object with Ctrl K.</div>` : ''}</div>`;
}
const seenHtml = d => clashHtml(d) + hbMatchHtml(d) + pastHtml(d);

/* Who could review this: people who know the objects first, then whoever has the least waiting. */
function reviewerIdeas(d) {
  if (!sharedOn() || !team.members.length) return [];
  const names = objNames(d);
  return team.members.filter(m => !sameId(m.id, d.header.devId)).map(m => {
    const knows = names.length ? shared.reviews.filter(x => x.id !== d.id && sharesObj(x, names).length && (sameId(x.devId, m.id) || (x.rounds || []).some(r => sameId(r.revId, m.id)))).length : 0;
    const load = shared.reviews.filter(x => x.stage === 'submitted' && !x.openQ && (sameId(x.asgId, m.id) || (!x.asgId && sameId(x.revId, m.id)))).length;
    return { ...m, knows, load };
  }).sort((a, b) => (b.knows ? 1 : 0) - (a.knows ? 1 : 0) || a.load - b.load || a.name.localeCompare(b.name)).slice(0, 3);
}
function ideasHtml(d) {
  const list = reviewerIdeas(d);
  return list.length ? `<div class="ideas"><span class="dim small">Who has time?</span>${list.map(m => `<button type="button" class="chip${sameId(m.id, d.assignee.id) ? ' on' : ''}" data-a="pickRev" data-id="${esc(m.id)}" title="${m.knows ? `Has worked on these objects before. ` : ''}${m.load ? pl(m.load, 'review') + ' waiting' : 'Nothing waiting'}">${m.knows ? '<i style="background:var(--good)"></i>' : ''}${esc(m.name || m.id)}<span class="dim">${m.knows ? 'knows it · ' : ''}${m.load ? m.load + ' waiting' : 'free'}</span></button>`).join('')}</div>` : '';
}
