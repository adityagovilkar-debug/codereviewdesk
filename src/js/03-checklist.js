/* ============================================================ checklist template */
const tplHash = t => hash(stable({ n: t.name, v: t.version, sy: t.systems, s: t.sections, o: t.objectTypes }));
const BUILTIN_HASH = tplHash(BUILTIN_TPL);
function normalizeTpl(t) {
  const out = {
    name: String(t?.name || 'Code Review Checklist'), version: String(t?.version || '1'),
    systems: Array.isArray(t?.systems) ? t.systems.map(String) : [],
    sections: (t?.sections || []).map(s => ({
      id: String(s.id), title: String(s.title ?? ''),
      next: +s.next || (s.items?.length || 0) + 1,
      items: (s.items || []).map(i => ({ id: String(i.id), text: String(i.text ?? ''), ...(i.why ? { why: String(i.why) } : {}), ...(i.ex ? { ex: String(i.ex) } : {}) })),
    })),
    objectTypes: (t?.objectTypes || []).map(o => ({ id: String(o.id), label: String(o.label ?? ''), secs: (o.secs || []).map(String) })),
  };
  for (const s of out.sections) {
    const maxN = Math.max(0, ...s.items.map(i => +String(i.id).split('-').pop() || 0));
    s.next = Math.max(s.next, maxN + 1);
  }
  return out;
}
/* BASE is the checklist everyone starts from: the one built into this file, or the shared folder's checklist.json once connected.
   Edits live in this browser (crd.template, tagged with the BASE they were made against) until published or baked into a copy of the tool. */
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
let tplSaveT;
function saveTpl() {
  clearTimeout(tplSaveT);
  tplSaveT = setTimeout(() => {
    if (tplIsCustom()) store.set('template', { tpl: TPL, basedOn: store.get('template')?.basedOn || BASE.hash, savedAt: nowIso() });
    else store.del('template');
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
function tplSections() {
  return TPL.sections.map(s => ({
    id: s.id, title: s.title.trim() || 'Untitled section',
    items: s.items.filter(i => i.text.trim()).map((i, k) => ({ id: i.id, text: i.text.trim(), n: k + 1 })),
  }));
}
/* Per-check guidance (why it matters + an example), looked up in this browser's checklist by check id. */
function guideOf(id) { for (const s of TPL.sections) { const i = s.items.find(x => x.id === id); if (i) return i.why || i.ex ? i : null; } return null; }
const guideBtn = id => guideOf(id) ? `<span role="button" tabindex="0" class="gbtn${ui.guideOpen[id] ? ' on' : ''}" data-a="guide" data-id="${esc(id)}" title="Why this check matters">?</span>` : '';
function guideBlock(id) { const g = guideOf(id); return g ? `<div class="guide" data-guide="${esc(id)}" ${ui.guideOpen[id] ? '' : 'hidden'}>${g.why ? `<span class="lbl">Why it matters</span>${esc(g.why)}` : ''}${g.ex ? `<span class="lbl"${g.why ? ' style="margin-top:8px"' : ''}>Example</span><pre>${esc(g.ex)}</pre>` : ''}</div>` : ''; }
function newSectionId(title) {
  const base = (String(title).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'SEC');
  const used = new Set([...TPL.sections.map(s => s.id), ...BUILTIN_TPL.sections.map(s => s.id)]);
  if (!used.has(base)) return base;
  for (let k = 2; ; k++) if (!used.has(base + k)) return base + k;
}

