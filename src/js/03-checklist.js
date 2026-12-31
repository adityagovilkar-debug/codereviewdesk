/* ============================================================ checklist template */
/* New fields are only written when they are used, so a checklist from version 2 keeps the fingerprint it had. */
const tplHash = t => hash(stable({
  n: t.name, v: t.version, sy: t.systems, s: t.sections, o: t.objectTypes,
  ...(t.questions ? { q: t.questions } : {}), ...(t.rules ? { r: t.rules } : {}), ...(t.skip?.length ? { k: t.skip } : {}),
}));
const cleanList = v => (Array.isArray(v) ? v : []).map(x => String(x).trim()).filter(Boolean);
const QTYPES = { yn: 'Yes / No', choice: 'Pick one', text: 'Free text' };
/* A question the developer answers on every review (or on the reviews its scope matches).
   on: answers that need a detail · detail: what to ask for then · checks: ticked with those answers
   hints: words that make a different answer doubtful · two: answers that need a second approval · atcOn: answers that mean "ATC was clean" */
function normalizeQ(q) {
  const type = QTYPES[q?.type] ? q.type : 'yn';
  const o = { id: String(q?.id || 'Q-' + uid()), text: String(q?.text ?? ''), type };
  if (type === 'choice') o.opts = cleanList(q.opts);
  for (const k of ['detail', 'why']) if (q?.[k]) o[k] = String(q[k]);
  for (const k of ['on', 'types', 'mods', 'checks', 'hints', 'two', 'atcOn']) { const l = cleanList(q?.[k]); if (l.length) o[k] = l; }
  if (q?.off) o.off = true;
  return o;
}
function normalizeTpl(t) {
  const out = {
    name: String(t?.name || 'Code Review Checklist'), version: String(t?.version || '1'),
    systems: Array.isArray(t?.systems) ? t.systems.map(String) : [],
    sections: (t?.sections || []).map(s => ({
      id: String(s.id), title: String(s.title ?? ''),
      next: +s.next || (s.items?.length || 0) + 1,
      ...(cleanList(s.mods).length ? { mods: cleanList(s.mods) } : {}),
      items: (s.items || []).map(i => ({
        id: String(i.id), text: String(i.text ?? ''), ...(i.why ? { why: String(i.why) } : {}), ...(i.ex ? { ex: String(i.ex) } : {}),
        ...(i.core ? { core: true } : {}), ...(i.atc ? { atc: true } : {}), ...(i.off ? { off: true } : {}),
      })),
    })),
    objectTypes: (t?.objectTypes || []).map(o => ({ id: String(o.id), label: String(o.label ?? ''), secs: (o.secs || []).map(String) })),
  };
  if (Array.isArray(t?.questions)) out.questions = t.questions.map(normalizeQ);
  if (t?.rules && typeof t.rules === 'object') out.rules = { days: +t.rules.days > 0 ? +t.rules.days : 2, own: t.rules.own !== false, ...(t.rules.how ? { how: String(t.rules.how) } : {}), ...(t.rules.skip ? { skip: String(t.rules.skip) } : {}) };
  if (cleanList(t?.skip).length) out.skip = cleanList(t.skip);
  for (const s of out.sections) {
    /* moved checks keep the ID of the section they came from: only this section's own numbers count */
    const maxN = Math.max(0, ...s.items.filter(i => i.id.startsWith(s.id + '-')).map(i => +i.id.split('-').pop() || 0));
    s.next = Math.max(s.next, maxN + 1);
  }
  return out;
}
/* BASE is the checklist everyone starts from: the one built into this file, or the shared folder's checklist.json once connected.
   Edits live in this browser (crd.template, tagged with the BASE they were made against) until published or baked into a copy of the tool. */
const BUILTIN = normalizeTpl(BUILTIN_TPL);
const BUILTIN_HASH = tplHash(BUILTIN);
let BASE = { tpl: normalizeTpl(BUILTIN_TPL), hash: BUILTIN_HASH, source: 'builtin', mod: 0 };
let TPL = (() => {
  const saved = store.get('template');
  if (!saved?.tpl) return structuredClone(BASE.tpl);
  const t = normalizeTpl(saved.tpl);
  if (tplHash(t) === BUILTIN_HASH) { store.del('template'); return structuredClone(BASE.tpl); }
  return t;
})();
const tplIsCustom = () => tplHash(TPL) !== BASE.hash;
const tplBasedOnOld = () => { const s = store.get('template'); return BASE.source === 'builtin' && tplIsCustom() && s?.basedOn && s.basedOn !== BUILTIN_HASH; };
/* A checklist published from version 2 has no questions or rules yet: the built-in ones apply until somebody edits and publishes them. */
const tplQuestions = () => TPL.questions || BUILTIN.questions || [];
const rules = () => ({ days: 2, own: true, how: '', skip: '', ...(TPL.rules || BUILTIN.rules || {}) });
const ownQuestions = () => (TPL.questions ||= structuredClone(tplQuestions()));
const ownRules = () => (TPL.rules ||= structuredClone(BUILTIN.rules || { days: 2, own: true }));
let tplSaveT;
function saveTplNow() {
  clearTimeout(tplSaveT);
  /* switched something on and off again: back to "not set", so it doesn't count as a change */
  for (const k of ['questions', 'rules']) if (TPL[k] && !BASE.tpl[k] && stable(TPL[k]) === stable(BUILTIN[k])) delete TPL[k];
  if (tplIsCustom()) store.set('template', { tpl: TPL, basedOn: store.get('template')?.basedOn || BASE.hash, savedAt: nowIso() });
  else store.del('template');
}
function saveTpl() {
  clearTimeout(tplSaveT);
  tplSaveT = setTimeout(() => {
    saveTplNow();
    const st = $('#tplState'); if (st) st.innerHTML = tplStateHtml();
    const ac = $('#tplActions'); if (ac) ac.innerHTML = tplActionsHtml();
  }, 250);
}
/* Switch BASE to the shared checklist. Local edits survive only if they were made against this exact shared version. */
function adoptSharedTpl(raw, mod) {
  const t = normalizeTpl(raw), h = tplHash(t);
  BASE = { tpl: t, hash: h, source: 'shared', mod };
  const draft = store.get('template');
  const draftHash = draft?.tpl ? tplHash(normalizeTpl(draft.tpl)) : '';
  if (draft?.tpl && draft.basedOn === h && draftHash !== h) { TPL = normalizeTpl(draft.tpl); return; }
  if (draft?.tpl && draftHash !== h && draftHash !== BUILTIN_HASH) store.set('template.stale', draft);
  store.del('template');
  TPL = structuredClone(t);
}
const typeLabelOf = o => TPL.objectTypes.find(t => t.id === o.type)?.label || o.typeLabel || '';
/* What a new review offers: switched-off checks are left out. */
function tplSections() {
  return TPL.sections.map(s => ({
    id: s.id, title: s.title.trim() || 'Untitled section',
    items: s.items.filter(i => i.text.trim() && !i.off).map((i, k) => ({ id: i.id, text: i.text.trim(), n: k + 1 })),
  }));
}
const tplItem = id => { for (const s of TPL.sections) { const i = s.items.find(x => x.id === id); if (i) return i; } return null; };
/* Per-check guidance (why it matters + an example), looked up in this browser's checklist by check id. */
function guideOf(id) { const i = tplItem(id); return i && (i.why || i.ex) ? i : null; }
const guideBtn = id => guideOf(id) ? `<span role="button" tabindex="0" class="gbtn${ui.guideOpen[id] ? ' on' : ''}" data-a="guide" data-id="${esc(id)}" title="Why this check matters">?</span>` : '';
function guideBlock(id) { const g = guideOf(id); return g ? `<div class="guide" data-guide="${esc(id)}" ${ui.guideOpen[id] ? '' : 'hidden'}>${g.why ? `<span class="lbl">Why it matters</span>${esc(g.why)}` : ''}${g.ex ? `<span class="lbl"${g.why ? ' style="margin-top:8px"' : ''}>Example</span><pre>${esc(g.ex)}</pre>` : ''}</div>` : ''; }
function newSectionId(title) {
  const base = (String(title).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'SEC');
  const used = new Set([...TPL.sections.map(s => s.id), ...BUILTIN.sections.map(s => s.id)]);
  if (!used.has(base)) return base;
  for (let k = 2; ; k++) if (!used.has(base + k)) return base + k;
}
function addCheck(sec, text, extra = {}) {
  const it = { id: `${sec.id}-${String(sec.next).padStart(2, '0')}`, text, ...extra };
  sec.items.push(it); sec.next++;
  return it;
}

/* ---- what a newer copy of the tool can add to a team's own checklist (never added without asking) ----
   Only things marked "since" in the built-in list count: a check the team deleted on purpose is not offered again. */
function builtinNews() {
  const have = new Map(TPL.sections.flatMap(s => s.items.map(i => [i.id, i]))), skip = new Set(TPL.skip || []);
  const secs = [], reword = [], guides = [];
  for (const s of BUILTIN_TPL.sections || []) {
    const fresh = [];
    for (const i of s.items || []) {
      const mine = have.get(i.id);
      if (!mine) { if (i.since && !skip.has(i.id)) fresh.push(i); continue; }
      if (i.was && mine.text === i.was && !skip.has('W:' + i.id)) reword.push(i);
      if (i.why && !mine.why && !mine.ex && (mine.text === i.text || mine.text === i.was) && !skip.has('G:' + i.id)) guides.push(i);
    }
    if (fresh.length) secs.push({ id: s.id, title: s.title, mods: s.mods, isNew: !TPL.sections.some(x => x.id === s.id), items: fresh });
  }
  const types = (BUILTIN_TPL.objectTypes || []).filter(o => o.since && !TPL.objectTypes.some(x => x.id === o.id) && !skip.has('T:' + o.id));
  const qs = TPL.questions ? (BUILTIN.questions || []).filter(q => !TPL.questions.some(x => x.id === q.id) && !skip.has(q.id)) : [];
  return { secs, types, reword, guides, qs, checks: secs.reduce((a, s) => a + s.items.length, 0), n: secs.length + types.length + reword.length + guides.length + qs.length };
}
function takeNews(news, pick) {
  const bt = new Map((BUILTIN_TPL.objectTypes || []).map(o => [o.id, o.secs]));
  const strip = i => { const { since, was, ...x } = i; return structuredClone(x); };
  for (const s of news.secs) {
    const items = s.items.filter(i => pick.has(i.id)); if (!items.length) continue;
    let sec = TPL.sections.find(x => x.id === s.id);
    if (!sec) {
      const src = BUILTIN_TPL.sections.find(x => x.id === s.id);
      sec = { id: s.id, title: s.title, next: src.next, ...(s.mods ? { mods: [...s.mods] } : {}), items: [] };
      TPL.sections.push(sec);
      /* suggest the new section for the same object types the built-in list does */
      for (const o of TPL.objectTypes) if (bt.get(o.id)?.includes(s.id) && !o.secs.includes(s.id)) o.secs.push(s.id);
    }
    sec.items.push(...items.map(strip));
  }
  if (pick.has('reword')) for (const i of news.reword) tplItem(i.id).text = i.text;
  if (pick.has('guides')) for (const i of news.guides) { const m = tplItem(i.id); m.why = i.why; if (i.ex) m.ex = i.ex; if (i.core) m.core = true; if (i.atc) m.atc = true; }
  if (pick.has('types')) for (const o of news.types) TPL.objectTypes.push({ id: o.id, label: o.label, secs: o.secs.filter(x => TPL.sections.some(s => s.id === x)) });
  if (pick.has('qs')) for (const q of news.qs) TPL.questions.push({ ...structuredClone(q), off: true });
  TPL = normalizeTpl(TPL);
}

/* What changed between two checklists, by ID: shown before publishing and to everyone afterwards. */
function tplDiff(a, b) {
  const flat = t => new Map([
    ...t.sections.flatMap(s => s.items.filter(i => i.text.trim()).map(i => [i.id, { kind: 'check', t: i.text.trim(), sec: s.title, off: !!i.off, x: stable([i.text, i.why || '', i.ex || '']), y: stable([!!i.core, !!i.atc, s.id]) }])),
    ...(t.questions || BUILTIN.questions || []).filter(q => q.text.trim()).map(q => [q.id, { kind: 'question', t: q.text.trim(), sec: 'Questions', off: !!q.off, x: stable({ ...q, off: 0 }), y: '' }]),
  ]);
  const A = flat(a), B = flat(b), d = { added: [], changed: [], removed: [], other: 0 };
  for (const [id, n] of B) {
    const o = A.get(id);
    if (!n.off && (!o || o.off)) d.added.push(n); else if (n.off && o && !o.off) d.removed.push(n);
    else if (o && !n.off && o.x !== n.x) d.changed.push({ ...n, from: o.t }); else if (o && o.y !== n.y) d.other++;
  }
  for (const [id, o] of A) if (!B.has(id) && !o.off) d.removed.push(o);
  if (stable(a.objectTypes) !== stable(b.objectTypes)) d.other++;
  if (stable(a.rules || BUILTIN.rules || null) !== stable(b.rules || BUILTIN.rules || null)) d.other++;
  d.n = d.added.length + d.changed.length + d.removed.length;
  return d;
}
const diffWords = d => [d.added.length && `${d.added.length} added`, d.changed.length && `${d.changed.length} changed`, d.removed.length && `${d.removed.length} switched off or removed`].filter(Boolean).join(' · ') || (d.other ? 'settings only' : 'nothing yet');
/* 2026.1 → 2026.2 · 3 → 4 · "v2 final" stays as it is */
const bumpVersion = v => { const m = String(v).match(/^(.*?)(\d+)(\D*)$/); return m ? m[1] + (+m[2] + 1) + m[3] : v; };
