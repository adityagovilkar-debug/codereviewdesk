/* ============================================================ palette (Ctrl K) */
const PAL = { items: [], sel: 0 };
function reviewPool() {
  const list = shared.reviews.map(x => ({ ...x, src: 'shared' }));
  const ids = new Set(list.map(x => x.id));
  for (const d of localDocs()) if (!ids.has(d.id)) list.push({ ...summarize(d, ''), src: 'local', copies: [] });
  return list;
}
function openPalette(q = '') {
  $('#pal').classList.add('on'); $('#scrim').classList.add('on');
  const inp = $('#palIn'); inp.value = q; inp.focus(); palSearch();
}
function closePalette() { $('#pal').classList.remove('on'); $('#scrim').classList.remove('on'); }
function hl(text, q) { let s = esc(text); for (const t of q.split(/\s+/).filter(x => x.length > 1)) s = s.replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); return s; }
function palSearch() {
  const q = $('#palIn').value.trim(), ql = q.toLowerCase();
  const out = [];
  const cmds = [['New review', 'N', () => A.newReview()], ['Open a review file', 'O', () => A.openFile()], ['Reviews', '1', () => go('home')]];
  if (doc) { const t = tabsFor(doc); if (t.dev) cmds.push(['Developer view', '2', () => go('dev')]); if (t.rev) cmds.push(['Reviewer view', '3', () => go('rev')]); cmds.push(['Document', '4', () => go('report')]); }
  cmds.push(['Checklist setup', '5', () => go('checklist')], ['Insights', '6', () => go('insights')], ['Team list and saved comments', '7', () => go('team')], ['Handbook', '8', () => { ui.hbQ = ''; go('handbook'); }],
    ['S/4HANA: what goes away in HR', '', () => { Object.assign(ui, { hbKind: 's4', hbQ: '', hbStatus: 'all' }); go('handbook'); }],
    ['Add a standing question', '', () => { go('checklist'); A.jump({ dataset: { to: 'qNew' } }); }], ['Add a check to the checklist', '', () => { go('checklist'); A.jump({ dataset: { to: 'quickText' } }); }], ['Set your SAP ID', '', () => askIdentity()], ['Switch theme', '', () => cycleTheme()]);
  if (sharedOn()) cmds.push(['Export all reviews as CSV', '', () => A.exportCsv()]);
  cmds.push(sharedOn() ? ['Check the shared folder now', '', () => sharedRefresh()] : ['Connect a shared folder', '', () => A.sharedConnect()]);
  const pool = reviewPool();
  const open = x => () => x.src === 'shared' ? openShared(x.file) : openLocal(x.id);
  const row = (x, why) => ({ x, html: `<span><b class="mono">${hl(x.ticket || 'Untitled', q)}</b> <span class="dim">${hl(x.title, q)}</span><span class="s">${why || `${esc(x.devName || x.devId || '—')}${x.revName || x.revId ? ' → ' + esc(x.revName || x.revId) : ''}${x.src === 'local' ? ' · only in this browser' : ''}`}</span></span>`, hint: `${STAGES[x.stage]?.label || ''}${x.round > 1 ? ' · R' + x.round : ''}`, pen: STAGES[x.stage]?.pen || 'ink-3', go: open(x) });
  if (!q) {
    const me = myId();
    if (me && sharedOn()) { const qq = queues(me), w = [...qq.back, ...qq.review.filter(x => !x.openQ)].slice(0, 6); if (w.length) { out.push({ grp: 'Waiting on you' }); w.forEach(x => out.push(row({ ...x, src: 'shared' }))); } }
    const recent = pool.slice(0, 6);
    if (recent.length) { out.push({ grp: 'Recent' }); recent.forEach(x => out.push(row(x))); }
    out.push({ grp: 'Actions' }); cmds.forEach(([l, k, f]) => out.push({ cmd: true, html: esc(l), hint: k, go: f }));
  } else {
    const hits = [];
    for (const x of pool) {
      const tk = (x.ticket || '').toLowerCase(); let score = 0, why = '';
      if (tk === ql) score = 100; else if (tk.startsWith(ql)) score = 80; else if (tk.includes(ql)) score = 60;
      else if ((x.title || '').toLowerCase().includes(ql)) score = 50;
      else {
        const o = (x.objs || []).find(v => v.toLowerCase().includes(ql)); const t = (x.trs || []).find(v => v.toLowerCase().includes(ql));
        if (o) { score = 45; why = 'object ' + hl(o, q); } else if (t) { score = 45; why = 'transport ' + hl(t, q); }
        else if ([x.devId, x.devName, x.revId, x.revName, x.asgId, x.asgName].join(' ').toLowerCase().includes(ql)) { score = 30; why = 'person: ' + hl(`${x.devName || x.devId}${x.revName || x.revId ? ' → ' + (x.revName || x.revId) : ''}`, q); }
        else if ((x.module || '').toLowerCase() === ql) { score = 20; why = 'module ' + esc(x.module); }
        else if (ql.length > 2) {
          const a = (x.qs || []).find(z => ansText(z).toLowerCase().includes(ql)), f = (x.rounds || []).flatMap(r => r.findings).find(z => (z.c || '').toLowerCase().includes(ql));
          if (a) { score = 18; why = `answer: ${hl(ansText(a).slice(0, 90), q)}`; } else if (f) { score = 15; why = `finding: ${hl(f.c.slice(0, 90), q)}`; }
        }
      }
      if (score) hits.push({ x, score: score + (x.stage !== 'approved' ? 3 : 0), why });
    }
    hits.sort((a, b) => b.score - a.score || (b.x.updatedAt || '').localeCompare(a.x.updatedAt || ''));
    if (hits.length) out.push({ grp: `Reviews · ${hits.length}` });
    hits.slice(0, 14).forEach(h => out.push(row(h.x, h.why)));
    const toHb = kind => () => { Object.assign(ui, { hbKind: kind, hbQ: q, hbStatus: 'all' }); go('handbook'); };
    const inHb = [
      ...hb.entries.filter(e => [e.title, e.body, e.words].join(' ').toLowerCase().includes(ql)).map(e => ({ t: e.title, s: HB_KINDS[e.kind].label + (e.body ? ' · ' + e.body : ''), go: toHb(e.kind) })),
      ...(ql.length > 2 ? S4_LIST.filter(x => [x.t, x.note, x.w.join(' ')].join(' ').toLowerCase().includes(ql)).map(x => ({ t: x.t, s: `S/4HANA · SAP Note ${x.note}`, go: toHb('s4') })) : []),
    ];
    if (inHb.length) { out.push({ grp: `Handbook · ${inHb.length}` }); inHb.slice(0, 5).forEach(e => out.push({ html: `<span><b>${hl(e.t, q)}</b><span class="s">${hl(e.s.slice(0, 110), q)}</span></span>`, pen: 'pen-3', hint: '', go: e.go })); }
    const cm = cmds.filter(([l]) => l.toLowerCase().includes(ql));
    if (cm.length) { out.push({ grp: 'Actions' }); cm.forEach(([l, k, f]) => out.push({ cmd: true, html: hl(l, q), hint: k, go: f })); }
    if (!hits.length && !cm.length && !inHb.length) out.push({ grp: sharedOn() ? 'Nothing in the folder or this browser matches' : 'Nothing in this browser matches — connect the shared folder to search the team’s reviews' });
  }
  PAL.items = out.filter(x => !x.grp); PAL.sel = 0;
  let i = 0;
  $('#palRes').innerHTML = out.map(x => x.grp ? `<div class="grp lbl">${esc(x.grp)}</div>` : `<div class="it ${i === 0 ? 'sel' : ''}" data-i="${i++}" style="--pen:${pen(x.pen || 'ink-3')}"><span class="p"></span><span style="min-width:0">${x.html}</span><span class="h">${esc(x.hint || '')}</span></div>`).join('');
  $('#palCount').textContent = q ? `${PAL.items.filter(x => x.x).length} reviews` : '';
  $$('#palRes .it').forEach(el => { el.onmousemove = () => palSel(+el.dataset.i); el.onclick = () => palGo(+el.dataset.i); });
}
function palSel(i) { PAL.sel = i; $$('#palRes .it').forEach(el => el.classList.toggle('sel', +el.dataset.i === i)); $(`#palRes .it[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' }); }
function palGo(i) { const x = PAL.items[i]; if (!x) return; closePalette(); x.go(); }
$('#palIn').addEventListener('input', palSearch);
$('#palIn').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); palSel(Math.min(PAL.items.length - 1, PAL.sel + 1)); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); palSel(Math.max(0, PAL.sel - 1)); }
  else if (e.key === 'Enter') { e.preventDefault(); palGo(PAL.sel); }
  else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
});
$('#scrim').addEventListener('mousedown', () => closePalette());

