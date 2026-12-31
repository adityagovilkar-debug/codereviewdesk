/* ============================================================ seen before: earlier reviews of the same objects */
function seenHtml(d) {
  if (!sharedOn()) return '';
  const names = [...new Set(d.objects.map(o => o.name.trim().toUpperCase()).filter(Boolean))];
  if (!names.length) return '';
  const hits = shared.reviews.filter(x => x.id !== d.id && x.stage !== 'withdrawn' && (x.objs || []).some(o => names.includes(o.toUpperCase())));
  if (!hits.length) return '';
  const rows = hits.slice(0, 8).map(x => {
    const f = (x.rounds || []).flatMap(r => r.findings.map(z => ({ ...z, round: r.round })));
    const objs = (x.objs || []).filter(o => names.includes(o.toUpperCase()));
    return `<div class="sr"><button class="btn sm ghost mono" data-a="peek" data-file="${esc(x.file)}" title="Open ${esc(x.ticket)}">${esc(x.ticket || 'Untitled')}</button>
      <span class="ink2">${esc(x.title)} <span class="dim mono" style="font-size:10.5px">· ${esc(objs.join(', '))} · ${esc(x.devName || x.devId)}${x.approvedAt ? ' · approved ' + fmtDate(x.approvedAt) : ''}</span></span>${stageKb(x.stage, x.round)}
      ${f.length ? `<div class="sf">${f.slice(0, 4).map(z => { const c = x.ck?.[z.id]; return `<span style="color:var(--bad)">●</span> ${esc(c ? `${c.s} #${c.n} — ${c.t.slice(0, 70)}${c.t.length > 70 ? '…' : ''}` : z.id)}${z.c ? ` <i>“${esc(z.c)}”</i>` : ''} <span class="mono">R${z.round}</span>`; }).join('<br>')}${f.length > 4 ? `<br>+${f.length - 4} more` : ''}</div>` : '<div class="sf">No findings were raised.</div>'}</div>`;
  }).join('');
  return `<div class="seen"><div class="sh"><span class="lbl" style="margin-right:8px">Seen before</span>${hits.length === 1 ? 'This was reviewed once before' : `These objects were reviewed ${hits.length} times before`}. What was flagged then is worth a look now.</div>${rows}${hits.length > 8 ? `<div class="dim small">…and ${hits.length - 8} more. Search for the object with Ctrl K.</div>` : ''}</div>`;
}

