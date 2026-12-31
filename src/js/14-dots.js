/* ======================================================================
   Dot drawing (Instrument) + one shared animation loop
   ====================================================================== */
const TAU = Math.PI * 2;
const C = {};
const CKEYS = ['paper', 'paper-2', 'ink', 'ink-2', 'ink-3', 'ink-4', 'rule', 'rule-strong', 'pen-1', 'pen-2', 'pen-3', 'pen-4', 'pen-5', 'pen-6', 'good', 'watch', 'bad'];
let MONO = 'monospace', SANS = 'sans-serif';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function readColors() {
  const cs = getComputedStyle(document.documentElement);
  CKEYS.forEach(k => C[k] = cs.getPropertyValue('--' + k).trim());
  MONO = cs.getPropertyValue('--mono').trim(); SANS = cs.getPropertyValue('--sans').trim();
  scopes.forEach(s => { s.w = 0; s.dirty = true; });
}
function dot(ctx, x, y, r, col, a = 1) { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ring(ctx, x, y, r, col, a = 1, lw = 1) { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
function line(ctx, x1, y1, x2, y2, col, a = 1, dash) { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); }
function label(ctx, text, x, y, { font = SANS, size = 9, weight = 600, color = C['ink-3'], align = 'center', base = 'middle', spacing = 0 } = {}) {
  ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = base;
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
/* Proportion: dots round a circle, filled clockwise from 12 o'clock. Unlit dots are always drawn. */
function dotRing(ctx, cx, cy, R, frac, n, col) {
  for (let i = 0; i < n; i++) {
    const t = i / n, a = -Math.PI / 2 + t * TAU, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    if (t < frac - 1e-9) dot(ctx, x, y, 1.6 + 0.6 * (t / frac), col, 0.5 + 0.5 * (t / frac)); else dot(ctx, x, y, 1.05, C['ink-4']);
  }
}
function dotBar(frac, n = 14, p = 'var(--ink)') {
  let s = `<svg class="dbar" width="${n * 5}" height="6" aria-hidden="true">`;
  const lit = Math.round(clamp(frac || 0, 0, 1) * n);
  for (let i = 0; i < n; i++) s += i < lit ? `<circle cx="${i * 5 + 2.5}" cy="3" r="2" style="fill:${p}"/>` : `<circle cx="${i * 5 + 2.5}" cy="3" r="1.1" style="fill:var(--ink-4)"/>`;
  return s + '</svg>';
}

/* scheduler: animated scopes draw every frame; static ones draw once (plus a short intro, and on hover). */
const scopes = [];
function scope(cv, draw, opts = {}) {
  const s = { cv, draw, ctx: cv.getContext('2d'), w: 0, h: 0, anim: !!opts.anim, dirty: true, t0: 0, hits: [], hi: -1, intro: opts.intro !== false && !reduced };
  scopes.push(s);
  cv.addEventListener('mousemove', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let k = -1; for (let i = 0; i < s.hits.length; i++) { const h = s.hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { k = i; break; } }
    if (k !== s.hi) { s.hi = k; s.dirty = true; }
    if (k >= 0) { showTip(s.hits[k].tip, e.clientX, e.clientY); cv.style.cursor = s.hits[k].go ? 'pointer' : 'default'; }
    else { hideTip(); cv.style.cursor = 'default'; }
  });
  cv.addEventListener('mouseleave', () => { s.hi = -1; s.dirty = true; hideTip(); });
  cv.addEventListener('click', () => { const h = s.hits[s.hi]; if (h?.go) h.go(); });
  return s;
}
let lastT = performance.now();
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) { lastT = t; return; }
  const minGap = document.hasFocus() ? 1000 / 30 - 2 : 1000 / 8;
  if (t - lastT < minGap) return;
  const dt = Math.min(120, t - lastT); lastT = t;
  const dpr = window.devicePixelRatio || 1;
  for (let i = scopes.length - 1; i >= 0; i--) {
    const s = scopes[i];
    if (!s.cv.isConnected) { scopes.splice(i, 1); continue; }
    if (s.cv.offsetParent === null) continue;
    const w = s.cv.clientWidth, h = s.cv.clientHeight;
    if (!w || !h) continue;
    if (w !== s.w || h !== s.h) { s.w = w; s.h = h; s.cv.width = Math.round(w * dpr); s.cv.height = Math.round(h * dpr); s.dirty = true; }
    if (!s.t0) s.t0 = t;
    const p = s.intro ? clamp((t - s.t0) / 750, 0, 1) : 1;
    if (!s.anim && !s.dirty && p >= 1 && s.lastP === 1) continue;
    s.lastP = p; s.dirty = false;
    s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.ctx.clearRect(0, 0, w, h);
    s.ctx.globalAlpha = 1;
    s.hits = [];
    try { s.draw(s.ctx, w, h, t, dt, s, 1 - Math.pow(1 - p, 3)); } catch (e) { console.error(e); scopes.splice(i, 1); }
  }
}
requestAnimationFrame(frame);
function showTip(html, x, y) { const el = $('#ctip'); el.innerHTML = html; el.style.display = 'block'; const r = el.getBoundingClientRect(); el.style.left = Math.min(innerWidth - r.width - 8, x + 14) + 'px'; el.style.top = Math.max(8, y - r.height - 10) + 'px'; }
function hideTip() { const el = $('#ctip'); if (el) el.style.display = 'none'; }

/* Home hero: an ambient flow field. Its energy is real — the number of reviews waiting on you. */
function drawFlow(ctx, w, h, t, dt, s) {
  const wait = waitingCount();
  const want = 70 + Math.min(6, wait) * 22, hot = Math.min(want, wait * 9);
  s.ps ||= [];
  while (s.ps.length < want) s.ps.push({ x: Math.random() * w, y: Math.random() * h });
  if (s.ps.length > want) s.ps.length = want;
  const k = reduced ? 0 : dt / 1000, tt = reduced ? 0 : t;
  for (let i = 0; i < s.ps.length; i++) {
    const p = s.ps[i];
    const ang = Math.sin(p.x * .007 + tt * .00011) * 1.5 + Math.cos(p.y * .012 - tt * .00009) * 1.3;
    const sp = i < hot ? 30 : 16;
    p.x += Math.cos(ang) * sp * k; p.y += Math.sin(ang) * sp * k;
    if (p.x < -4 || p.x > w + 4 || p.y < -4 || p.y > h + 4) { p.x = Math.random() * w; p.y = Math.random() * h; }
    const edge = clamp(Math.min(p.x, w - p.x) / 70, 0, 1) * clamp(Math.min(p.y, h - p.y) / 30, 0, 1);
    const side = .25 + .75 * clamp((p.x / w - .25) / .5, 0, 1);
    dot(ctx, p.x, p.y, i < hot ? 1.35 : 1, i < hot ? C['pen-2'] : C['ink-3'], (i < hot ? .75 : .3) * edge * side);
  }
}
/* Home hero, right: the team's pipeline. One dot per review, unlit slots always drawn. */
function drawPipe(ctx, w, h, t, dt, s, p) {
  const R = shared.reviews;
  const cols = [
    { k: 'draft', label: 'DRAFTS', n: R.filter(x => x.stage === 'draft').length, col: C['ink-2'] },
    { k: 'submitted', label: 'IN REVIEW', n: R.filter(x => x.stage === 'submitted').length, col: C.watch },
    { k: 'changes', label: 'BEING FIXED', n: R.filter(x => x.stage === 'changes').length, col: C.bad },
    { k: 'approved', label: 'APPROVED 30 D', n: R.filter(x => x.stage === 'approved' && daysSince(x.updatedAt) <= 30).length, col: C.good },
  ];
  const pad = 22, cw = (w - pad * 2) / cols.length, gx = 9, rows = 6, per = 4, top = 38;
  cols.forEach((c, ci) => {
    const x0 = pad + ci * cw + (cw - (per - 1) * gx) / 2, cap = rows * per, lit = Math.min(c.n, cap) * p;
    for (let j = 0; j < cap; j++) {
      const x = x0 + (j % per) * gx, y = top + rows * gx - Math.floor(j / per) * gx;
      if (j < lit - 1e-6) dot(ctx, x, y, 2.4, c.col, .9); else dot(ctx, x, y, 1.05, C['ink-4']);
    }
    const cx = pad + ci * cw + cw / 2;
    label(ctx, String(Math.round(c.n * p)) + (c.n > cap ? '+' : ''), cx, top + rows * gx + 26, { font: MONO, size: 17, weight: 500, color: C.ink });
    label(ctx, c.label, cx, top + rows * gx + 44, { size: 7.5, spacing: 1.4 });
    s.hits.push({ x: pad + ci * cw, y: 0, w: cw, h, tip: `<b>${c.n}</b> ${c.label.toLowerCase()}${c.n > cap ? ` (first ${cap} shown as dots)` : ''}`, go: () => { ui.sharedStage = c.k; paintShared(); $('#sharedAll')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); } });
    if (s.hi === ci) ring(ctx, cx, top + rows * gx / 2 + 4, Math.max(cw / 2 - 8, 20), c.col, .25);
  });
  label(ctx, 'TEAM PIPELINE', w - pad, 16, { size: 7.5, spacing: 1.6, align: 'right' });
}
/* Progress ring for the side panels: outer = checks, inner = transports (reviewer only). */
function drawProg(ctx, w, h, t, dt, s, p, o) {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 5;
  dotRing(ctx, cx, cy, R, o.total ? (o.done / o.total) * p : 0, 44, o.col);
  if (o.inner) dotRing(ctx, cx, cy, R - 9, o.inner.total ? (o.inner.done / o.inner.total) * p : 0, 34, o.inner.col);
  label(ctx, `${Math.round(o.done * p)}/${o.total}`, cx, cy - 2, { font: MONO, size: 14, weight: 500, color: C.ink });
  label(ctx, o.sub, cx, cy + 13, { size: 7, spacing: 1.3 });
}
function drawWelcome(ctx, w, h, t, dt, s, p, kind) {
  if (kind === 'folder') {
    const n = 7, cw = w / n;
    for (let i = 0; i < n; i++) { const x = i * cw + cw / 2, ph = (t / 900 + i * .45) % 3, a = ph < 1 ? ph : 0; dot(ctx, x, h / 2, 2.2, C['ink-3']); if (!reduced) ring(ctx, x, h / 2, 4 + a * 14, C['pen-2'], .5 * (1 - a)); if (i < n - 1) line(ctx, x + 6, h / 2, x + cw - 6, h / 2, C['rule-strong'], 1, [2, 3]); }
  } else if (kind === 'file') {
    const rows = 5, n = 9, g = 12, x0 = (w - (n - 1) * g) / 2, len = [0, 4, 6, 5, 0], step = reduced ? 99 : Math.floor(t / 260) % 34;
    let k = 0;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      if (r === 0 && i === n - 1) continue; /* the folded corner */
      const edge = r === 0 || r === rows - 1 || i === 0 || i === n - 1, ink = !edge && i > 1 && i <= 1 + len[r], on = edge || (ink && k++ < step);
      dot(ctx, x0 + i * g, 14 + r * 13, on ? (edge ? 1.6 : 2) : 1.05, on ? C[edge ? 'ink-3' : 'pen-3'] : C['ink-4'], 1);
    }
  } else {
    const rows = 5, n = 16, gx = Math.min(12, (w - 20) / n), x0 = (w - (n - 1) * gx) / 2, step = reduced ? 99 : Math.floor(t / 220) % (rows * n + 20);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const k = r * n + i, on = k < step && ((k * 7) % 5 !== 0);
      dot(ctx, x0 + i * gx, 14 + r * 13, on ? 2 : 1.05, on ? C['pen-6'] : C['ink-4'], on ? .85 : 1);
    }
  }
}
function mountCharts(root, quiet) {
  for (const cv of $$('canvas[data-ch]', root)) {
    const k = cv.dataset.ch;
    if (k === 'flow') scope(cv, drawFlow, { anim: true, intro: false });
    else if (k === 'pipe') scope(cv, drawPipe, { intro: !quiet });
    else if (k === 'prog') { const o = JSON.parse(cv.dataset.o); o.col = C[o.pen]; if (o.inner) o.inner.col = C[o.inner.pen]; scope(cv, (c, w, h, t, dt, s, p) => drawProg(c, w, h, t, dt, s, p, o), { intro: !quiet }); }
    else if (k === 'months') { const ms = insights(ui.period).months; scope(cv, (c, w, h, t, dt, s, p) => drawMonths(c, w, h, t, dt, s, p, ms), { intro: !quiet }); }
    else if (k === 'wfolder' || k === 'wchecks' || k === 'wfile') scope(cv, (c, w, h, t, dt, s, p) => drawWelcome(c, w, h, t, dt, s, p, k.slice(1)), { anim: true });
  }
}

