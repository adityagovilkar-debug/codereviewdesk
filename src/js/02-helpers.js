/* ============================================================ helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pen = k => `var(--${k})`;
const nowIso = () => new Date().toISOString();
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDate = iso => iso ? iso.slice(0, 10).split('-').reverse().join('.') : '';
const fmtWhen = iso => iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const daysSince = iso => iso ? (Date.now() - Date.parse(iso)) / 864e5 : Infinity;
function ageText(iso) {
  const d = daysSince(iso);
  if (!isFinite(d)) return '';
  if (d < 1 / 24) return 'just now';
  if (d < 1) return Math.round(d * 24) + ' h';
  return Math.floor(d) + ' d';
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const splitList = s => String(s || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const store = {
  warned: false,
  get(k, d) { try { const v = localStorage.getItem('crd.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) {
    try { localStorage.setItem('crd.' + k, JSON.stringify(v)); return true; }
    catch {
      if (!store.warned) { store.warned = true; setTimeout(() => toast('This browser’s storage is full, so the automatic local copy has stopped. Save to the shared folder or to a file now.', true), 0); }
      return false;
    }
  },
  del(k) { try { localStorage.removeItem('crd.' + k); } catch { /* ignore */ } },
  keys(prefix) { try { return Object.keys(localStorage).filter(k => k.startsWith('crd.' + prefix)).map(k => k.slice(4)); } catch { return []; } },
};

function getPath(o, p) { return p.split('.').reduce((a, k) => a == null ? a : a[k], o); }
function setPath(o, p, v) {
  const ks = p.split('.'); let a = o;
  for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = {}; a = a[ks[i]]; }
  a[ks.at(-1)] = v;
}

/* Tamper-evidence fingerprint (not a cryptographic signature). */
function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}
function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
const isThisRoundRevAdd = (d, it) => it && it.by === 'rev' && it.addedRound === d.round;
function devSealOf(d) {
  const items = {};
  for (const [id, it] of Object.entries(d.items)) if (it.sel && !isThisRoundRevAdd(d, it)) items[id] = { dev: it.dev, reply: it.reply || '' };
  return hash(stable({
    h: d.header, o: d.objects, b: d.backupOn ? d.backup : [], r: d.round, p: d.pastRounds,
    c: d.checklist.filter(x => !isThisRoundRevAdd(d, d.items[x.id])).map(x => [x.id, x.text]), i: items,
    ...(d.schema >= 2 ? { t: trsOf(d).map(t => [t.tr, t.system, t.note]) } : {}),
  }));
}
function revSealOf(d) {
  const items = {};
  for (const [id, it] of Object.entries(d.items)) if (it.sel) items[id] = it.rev;
  return hash(stable({ dev: d.seals.dev, rv: d.review, i: items, r: d.round, ...(d.schema >= 2 ? { tc: trsOf(d).map(t => [!!t.checked, t.revNote]) } : {}) }));
}

