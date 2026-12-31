/* ============================================================ self-test (Code Review Desk.html?selftest)
   Everything happens in a folder that only exists in memory, and under its own names in the browser's storage:
   your folder, your reviews and your checklist are never read or written. Two made-up people take reviews through every step
   by pressing the real buttons, old files are opened, the checklist is changed and published, and every page is drawn in both looks.
   Run it after every update of the tool. */
function memFolder(name) {
  const dirs = new Map(), files = new Map();
  const missing = () => new DOMException('A requested file or directory could not be found.', 'NotFoundError');
  const handle = n => ({
    kind: 'file', name: n,
    async getFile() { const f = files.get(n); if (!f) throw missing(); return new File([f.text], n, { lastModified: f.mod }); },
    async createWritable() { let buf = ''; return { async write(t) { buf += typeof t === 'string' ? t : await t.text(); }, async close() { files.set(n, { text: buf, mod: ++memFolder.clock }); } }; },
  });
  return {
    kind: 'directory', name, files, dirs,
    async getDirectoryHandle(n, o) { if (!dirs.has(n)) { if (!o?.create) throw missing(); dirs.set(n, memFolder(n)); } return dirs.get(n); },
    async getFileHandle(n, o) { if (!files.has(n)) { if (!o?.create) throw missing(); files.set(n, { text: '', mod: ++memFolder.clock }); } return handle(n); },
    async removeEntry(n) { if (!files.delete(n) && !dirs.delete(n)) throw missing(); },
    async *entries() { for (const [n, d] of [...dirs]) yield [n, d]; for (const n of [...files.keys()]) yield [n, handle(n)]; },
  };
}
memFolder.clock = Date.now();
const ST = { saved: [], copied: [] }; /* what the test would have downloaded or copied */

async function runSelfTest() {
  const R = [], errs = [], t0 = performance.now();
  const sec = s => R.push({ sec: s });
  const ok = (name, pass, detail) => { R.push({ name, pass: !!pass, detail: pass ? '' : String(detail ?? '') }); return !!pass; };
  const eq = (name, a, b) => ok(name, stable(a) === stable(b), `expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
  const onErr = e => errs.push(String(e?.message || e?.reason?.message || e?.reason || 'error'));
  addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
  const conErr = console.error; console.error = (...a) => { errs.push(a.map(x => x?.stack || x?.message || String(x)).join(' ').slice(0, 300)); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 3000) => { const end = performance.now() + ms; while (performance.now() < end) { try { const v = fn(); if (v) return v; } catch { /* not there yet */ } await wait(8); } return null; };
  const settle = async () => { await wait(70); await until(() => !shared.scanning); };
  const txt = (s = '#view') => ($(s)?.textContent || '').replace(/\s+/g, ' ');
  const click = async (s, must = true) => { const el = typeof s === 'string' ? $(s) : s; if (!el || el.disabled || el.closest('fieldset:disabled')) { if (must) ok(`press ${s}`, false, el ? 'the button is disabled' : 'the button is missing'); return false; } el.click(); await wait(0); return true; };
  const type = (s, v) => { const el = $(s); if (!el) return ok(`type into ${s}`, false, 'the box is missing'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; };
  const dlg = () => $('#dlg').open ? txt('#dlg') : '';
  const press = async a => { const b = await until(() => $('#dlg').open && $(`#dlg [data-a="${a}"]`)); if (!b) return ok(`dialog button ${a}`, false, 'no such dialog'); b.click(); await wait(0); return true; };
  const act = async (fn, ...buttons) => { const p = fn(); for (const b of buttons) await press(b); await p; await settle(); };
  /* two people, each with their own browser: storage, open review, page and checklist edits are swapped */
  const people = {}; let cur = '';
  const as = async (id, name) => {
    if (cur) people[cur] = { ...people[cur], ls: Object.fromEntries(store.keys('').map(k => [k, store.get(k)])), doc, view, ui: structuredClone(ui), TPL, BASE };
    store.keys('').forEach(k => store.del(k));
    const p = people[id] ||= { name, ls: {} }; cur = id;
    for (const [k, v] of Object.entries(p.ls)) store.set(k, v);
    store.set('whoami', id); store.set('whoname', p.name);
    doc = p.doc || null; view = p.view || 'home'; Object.assign(ui, p.ui || { rec: {}, nf: null, newer: null, collapsed: {}, guideOpen: {} });
    if (p.TPL) { TPL = p.TPL; BASE = p.BASE; }
    closeDlg(); await sharedRefresh(true); render(true);
  };
  const folder = memFolder('Self-test'), inFolder = async f => JSON.parse(await (await (await (await folder.getDirectoryHandle('reviews')).getFileHandle(f)).getFile()).text());
  const answer = (id, v) => click(`#qc-${id} [data-v="${v}"]`);
  const markAll = async (half, v = 'F') => { for (const [, i] of selItems(doc)) if (!i[half].s) i[half].s = v; touched(); render(); };

  try {
    sec('Built-in checklist');
    const B = BUILTIN_TPL, ids = B.sections.flatMap(s => s.items.map(i => i.id)), secIds = B.sections.map(s => s.id);
    ok('Every check has its own number', new Set(ids).size === ids.length);
    ok('Object types only point at sections that exist', B.objectTypes.every(o => o.secs.every(s => secIds.includes(s))));
    ok('Questions only point at checks that exist', B.questions.every(q => (q.checks || []).every(c => ids.includes(c))));
    ok('Every object type gets essential checks', B.objectTypes.every(o => B.sections.some(s => o.secs.includes(s.id) && s.items.some(i => i.core))), B.objectTypes.filter(o => !B.sections.some(s => o.secs.includes(s.id) && s.items.some(i => i.core))).map(o => o.id).join());
    ok('The country question is asked by default', qLive().some(q => q.id === 'Q-COUNTRY'));
    const copy = new DOMParser().parseFromString(BASE_HTML, 'text/html');
    ok('A saved copy of the page starts clean', copy.getElementById('crd-template') && !copy.getElementById('stPanel') && !copy.getElementById('view').children.length && !copy.getElementById('dlg').children.length);
    const baked = bakedHTML(), bj = JSON.parse(baked.slice(baked.indexOf('id="crd-template">') + 18, baked.indexOf('</' + 'script>', baked.indexOf('id="crd-template">'))));
    eq('“Download tool with this checklist” carries the checklist', tplHash(normalizeTpl(bj)), tplHash(normalizeTpl(TPL)));

    sec('Files from older versions');
    const old = { name: 'Old', version: '3', systems: ['A'], sections: [{ id: 'GEN', title: 'General', next: 3, items: [{ id: 'GEN-01', text: 'One' }, { id: 'GEN-02', text: 'Two', why: 'Because' }] }], objectTypes: [{ id: 'X', label: 'X', secs: ['GEN'] }] };
    eq('A version 2 checklist keeps its fingerprint', tplHash(normalizeTpl(old)), hash(stable({ n: old.name, v: old.version, sy: old.systems, s: old.sections, o: old.objectTypes })));
    const v2 = {
      app: 'code-review-desk', schema: 2, id: 'st-old-2', template: { name: 'Old', version: '3' }, stage: 'submitted', round: 1, createdAt: '2026-11-01T09:00:00.000Z', updatedAt: '2026-11-02T09:00:00.000Z',
      header: { ticket: 'CHG-OLD2', module: 'PA', title: 'Old review', summary: 'Text', devId: 'DEVONE', devName: 'Dev One', created: '2026-11-01', devSystem: 'DEV.100', importSystem: 'QAS.200', transports: '' },
      objects: [{ name: 'ZOLD', type: 'REPORT', note: '', typeLabel: 'Report' }], transports: [{ tr: 'DEVK900001', system: 'DEV.100', note: '', checked: false, revNote: '' }], assignee: { id: '', name: '' }, backupOn: false, backup: [],
      items: { 'GEN-01': { sel: true, by: 'dev', dev: { s: 'F', c: '' }, rev: { s: '', c: '' }, reply: '' } }, checklist: [{ id: 'GEN-01', sec: 'GEN', secTitle: 'General', n: 1, text: 'One' }],
      review: { revId: '', revName: '', date: '', effort: '', verdict: '', comment: '' }, history: [{ at: '2026-11-02T09:00:00.000Z', who: 'DEVONE (Dev One)', role: 'Developer', action: 'Submitted for review', note: '' }], pastRounds: [], seals: { dev: '', rev: '' },
    };
    v2.seals.dev = devSealOf(v2);
    const m2 = migrate(structuredClone(v2));
    ok('A version 2 review opens with its fingerprint intact', devIntact(m2) && m2.header.due === undefined);
    m2.header.title = 'Changed on the way'; ok('…and a change made on the way is noticed', !devIntact(m2));
    const v1 = migrate({ app: 'code-review-desk', id: 'st-old-1', stage: 'approved', round: 1, header: { ticket: 'CHG-OLD1', transports: 'DEVK900002, DEVK900003', devSystem: 'DEV.100' }, objects: [], items: {}, checklist: [], review: {}, history: [] });
    eq('A version 1 review gets its transports as rows', v1.transports.map(t => [t.tr, t.system]), [['DEVK900002', 'DEV.100'], ['DEVK900003', 'DEV.100']]);
    ok('…and can be shown as a document', reportHTML(v1).includes('CHG-OLD1') && wikiMarkup(v1).includes('CHG-OLD1'));

    sec('Developer: start and send');
    await as('DEVONE', 'Dev One'); await connectHandle(folder); await settle();
    await teamOp(t => { t.members = [{ id: 'DEVONE', name: 'Dev One' }, { id: 'REVONE', name: 'Rev One' }, { id: 'REVTWO', name: 'Rev Two' }]; t.owners = ['DEVONE']; });
    A.newReview(); await wait(0);
    type('[data-b="header.ticket"]', 'CHG-1'); type('[data-b="header.title"]', 'Statutory leave change for India'); type('[data-b="header.summary"]', 'New rule for carry forward.');
    type('[data-b="header.focus"]', 'The retro logic'); type('[data-b="header.due"]', todayLocal());
    type('[data-b="objects.0.name"]', 'ZHR_LEAVE_RPT'); type('[data-b="objects.0.type"]', 'REPORT'); type('[data-b="transports.0.tr"]', 'DEVK900123');
    ok('It can’t be sent before the questions are answered', $('[data-a="submit"]').disabled && txt('#side').includes('1 question to answer'));
    await answer('Q-COUNTRY', 'Yes');
    ok('“Yes” asks which countries', $('#qa-Q-COUNTRY') && !qReady(doc.qs[0]));
    ok('…and ticks the linked checks', ['GEN-05', 'CNTRY-01', 'CNTRY-02'].every(id => doc.items[id]?.sel));
    await answer('Q-COUNTRY', 'No');
    ok('“No” takes the untouched ones out again', !['GEN-05', 'CNTRY-01', 'CNTRY-02'].some(id => doc.items[id]?.sel));
    await click('[data-a="tickCore"]'); const nCore = selItems(doc).length;
    ok('“Tick the essentials” ticks a handful, not everything', nCore > 3 && nCore < 25, nCore);
    ok('Essentials that ATC finds can be filled in with one click', atcOpen(doc) === 0 || (await click('[data-a="atcFill"]'), atcOpen(doc) === 0));
    await click('[data-a="mainObj"]', false);
    await markAll('dev');
    await click('[data-a="pickRev"][data-id="REVONE"]'); eq('A suggested reviewer is one click away', doc.assignee.id, 'REVONE');
    ok('Everything on the list is done', !$('[data-a="submit"]').disabled, txt('#side'));
    await act(() => A.submit()); ok('Sent, with a message for Teams', /Sent for review/.test(dlg()) && /CHG-1/.test($('#msgText')?.textContent || '')); closeDlg();
    const f1 = doc.shared.file; eq('The folder has it as “In review”', (await inFolder(f1)).stage, 'submitted');

    sec('Reviewer: ask back while reviewing');
    await as('REVONE', 'Rev One');
    eq('It is in the reviewer’s queue', queues('REVONE').review.map(x => x.ticket), ['CHG-1']);
    await openShared(f1); eq('It opens on the reviewer’s side', view, 'rev');
    ok('The answer is doubted: the title mentions India', /Worth a second look/.test(txt('#u-rqs')) && /India/.test(txt('#u-rqs')));
    ok('It can’t be approved before the answer is agreed', revChecks(doc).some(c => !c.ok && /question/.test(c.t)));
    await click('#qr-Q-COUNTRY .doubt [data-a="qAsk"]');
    ok('Asking back starts with the reason', /India/.test($('#qk-Q-COUNTRY')?.value || ''));
    await act(() => A.sendQs()); ok('The question is sent and the review stays with the reviewer', /Question sent/.test(dlg()) && doc.stage === 'submitted' && doc.round === 1); closeDlg();
    ok('It shows as waiting for the developer', /waiting for Dev One/i.test(txt('#u-rqs')));
    const firstTwo = selItems(doc).slice(0, 2).map(([id]) => id); for (const id of firstTwo) await click(`[data-a="revS"][data-id="${id}"][data-v="F"]`);
    ok('Marks made meanwhile are not saved yet', isUnsaved(doc));

    await as('DEVONE'); eq('The developer sees it under “Back with me”', queues('DEVONE').back.map(x => [x.ticket, x.openQ]), [['CHG-1', 1]]);
    await openShared(f1); eq('It opens on the developer’s side', view, 'dev');
    ok('Everything else is read-only', $('fieldset.fs').disabled && !$('#qc-Q-COUNTRY').closest('fieldset'));
    ok('An answer has to be given again on purpose', $('[data-a="sendAnswers"]').disabled);
    await answer('Q-COUNTRY', 'Yes'); type('#qa-Q-COUNTRY', 'India only (40), decoupled by country grouping');
    await act(() => A.sendAnswers()); ok('The answer is sent', /Answer sent/.test(dlg())); closeDlg();
    eq('The queue of the developer is empty again', queues('DEVONE').back.length, 0);

    await as('REVONE'); await followOpenDoc();
    const q1 = doc.qs.find(q => q.id === 'Q-COUNTRY');
    ok('The reviewer’s open page picks the answer up', q1.ans.v === 'Yes' && q1.ans.n === 2 && qState(q1) === 'new');
    ok('…and keeps the marks that were not saved', firstTwo.every(id => doc.items[id].rev.s === 'F'));
    ok('The changed answer is kept in the thread', /changed the answer from “No” to “Yes”/.test(txt('#u-rqs')));
    ok('Checks that go with “Yes” are offered', /usually comes with 3 checks/.test(txt('#u-rqs')));
    await click('#qr-Q-COUNTRY [data-a="qAddChecks"]'); ok('…and added as the reviewer’s', doc.items['CNTRY-01']?.by === 'rev');
    await click('#qr-Q-COUNTRY [data-a="qOk"]'); eq('Agreed', qState(doc.qs.find(q => q.id === 'Q-COUNTRY')), 'ok');

    sec('Reviewer: findings and sending back');
    type('#nfText', 'Company code is hard-coded'); type('#nfWhere', 'form GET_DATA'); await click('[data-a="fAdd"]');
    type('#nfText', 'The log could say more'); await click('[data-a="nfSev"][data-v="should"]'); await click('[data-a="fAdd"]');
    type('#nfText', 'Nice test class'); await click('[data-a="nfSev"][data-v="good"]'); await click('[data-a="fAdd"]');
    eq('Three findings, each with how serious it is', doc.findings.map(f => f.sev), ['must', 'should', 'good']);
    doc.transports[0].checked = true; await markAll('rev'); type('#f_review_effort', '1.5');
    await click('[data-a="verdict"][data-v="approve"]'); ok('A must-fix finding holds the approval back', $('[data-a="finish"]').disabled);
    await click('[data-a="verdict"][data-v="changes"]'); ok('Sending back is possible', !$('[data-a="finish"]').disabled, txt('#side'));
    await act(() => A.finish()); ok('Sent back, saying with what', /1 to fix, 1 follow-up/.test(dlg()), dlg()); closeDlg();
    eq('An empty review date becomes today', doc.review.date, todayLocal());

    await as('DEVONE'); await openShared(f1);
    ok('What came back is listed first', /What came back/.test(txt('#u-back')) && /hard-coded/.test(txt('#u-back')) && /Nice test class/.test(txt('#u-back')));
    ok('It can’t be resubmitted without an answer to each point', $('[data-a="submit"]').disabled);
    const iMust = doc.findings.findIndex(f => f.sev === 'must'), iShould = doc.findings.findIndex(f => f.sev === 'should');
    await click(`[data-a="fDev"][data-i="${iMust}"][data-v="fixed"]`); await click(`[data-a="fDev"][data-i="${iShould}"][data-v="wont"]`); type(`[data-b="findings.${iShould}.reply"]`, 'Next release'); await markAll('dev');
    await act(() => A.submit()); closeDlg(); eq('Round 2 starts', [doc.stage, doc.round], ['submitted', 2]); ok('…with a new fingerprint', devIntact(doc));

    await as('REVONE'); await openShared(f1);
    ok('The developer’s answers stand next to the findings', /From earlier rounds/.test(txt('#u-findings')) && /Next release/.test(txt('#u-findings')));
    ok('The agreed answer doesn’t have to be agreed again', qState(doc.qs.find(q => q.id === 'Q-COUNTRY')) === 'ok');
    ok('Transports have to be ticked again', !doc.transports[0].checked && doc.transports[0].checkedRound === 1);
    await click(`[data-a="fRev"][data-i="${iMust}"][data-v="ok"]`); doc.transports[0].checked = true; await markAll('rev'); type('#f_review_effort', '0.5'); type('#f_review_comment', 'Good work');
    await click('[data-a="verdict"][data-v="approve"]'); ok('Now it can be approved: a follow-up doesn’t block', !$('[data-a="finish"]').disabled, txt('#side'));
    await act(() => A.finish()); closeDlg(); eq('Approved', doc.stage, 'approved');
    const done = migrate(await inFolder(f1));
    ok('Both fingerprints fit', devIntact(done) && revIntact(done));
    const bad = structuredClone(done); bad.qs[0].ans.c = 'All countries'; ok('…and a changed answer would be noticed', !devIntact(bad) || !revIntact(bad));
    const bad2 = structuredClone(done); bad2.findings[0].sev = 'nit'; ok('…a changed finding too', !revIntact(bad2));
    const arch = [...(await folder.getDirectoryHandle('archive')).files.keys()]; ok('The archive copy is there', arch.length === 1 && /^CR_CHG-1_R2/.test(arch[0]), arch.join());
    const archText = await (await (await (await folder.getDirectoryHandle('archive')).getFileHandle(arch[0])).getFile()).text();
    ok('…with the answers, findings and follow-ups in it', ['India only (40)', 'hard-coded', 'Follow-ups agreed', 'Next release'].every(x => archText.includes(x)));
    ok('…and it can be opened again as data', JSON.parse(archText.match(/<script type="application\/json" id="crd-data">([\s\S]*?)<\/script>/)[1]).id === doc.id);
    eq('Total effort adds up', totalEffort(doc), 2);
    ok('The document and the Confluence text both keep the first round', [reportHTML(doc), wikiMarkup(doc)].every(t => /Earlier review rounds/.test(t) && /outside the checklist, see above/.test(t)));
    ok('Headings repeat on every printed page', (t => (t.match(/<table/g) || []).length - 1 === (t.match(/<thead>/g) || []).length)(reportHTML(doc)));

    sec('Follow-ups');
    await as('DEVONE'); go('home'); ok('The follow-up is on the developer’s start page', /Follow-ups you agreed to/.test(txt()) && /The log could say more/.test(txt()));
    await act(() => A.fuDone($('[data-a="fuDone"]'))); ok('Ticked off, it is gone', !/Follow-ups you agreed to/.test(txt()));
    ok('…and the approved review is still intact', (d => devIntact(d) && revIntact(d) && d.stage === 'approved')(migrate(await inFolder(f1))));

    sec('Same object, second approval, own work');
    await as('DEVONE'); await openShared(f1); await click('[data-a="similar"]'); ok('A similar review starts with the same objects and checks', doc.stage === 'draft' && doc.objects[0].name === 'ZHR_LEAVE_RPT' && Object.values(doc.items).some(i => i.sel && !i.dev.s));
    ok('Earlier findings on the object are shown', /Seen before/.test(txt('#seenBox')) && /hard-coded/.test(txt('#seenBox')));
    ownQuestions().find(q => q.id === 'Q-COUNTRY').two = ['Yes']; saveTplNow(); render();
    type('[data-b="header.ticket"]', 'CHG-2'); type('[data-b="transports.0.tr"]', 'DEVK900124'); await answer('Q-COUNTRY', 'Yes'); type('#qa-Q-COUNTRY', 'Germany (01)'); await markAll('dev');
    ok('The new question setting reaches the draft', doc.qs[0].two?.[0] === 'Yes');
    await act(() => A.submit()); closeDlg(); const f2 = doc.shared.file;
    A.newReview(); type('[data-b="objects.0.name"]', 'zhr_leave_rpt'); await wait(420); ok('Another open review on the same object is pointed out', /Being changed twice/.test(txt('#seenBox')) && /CHG-2/.test(txt('#seenBox'))); store.del('draft.' + doc.id); doc = null;
    await openShared(f2); view = 'rev'; render(); ok('Nobody can approve their own change', revChecks({ ...doc, review: { ...doc.review, revId: 'DEVONE', verdict: 'approve' } }).some(c => !c.ok && !c.soft && /own change/.test(c.t)));
    const finishAs = async () => { for (const q of doc.qs) if (qState(q) === 'new') await click(`#qr-${q.id} [data-a="qOk"]`); doc.transports.forEach(t => { t.checked = true; }); await markAll('rev'); type('#f_review_effort', '1'); await click('[data-a="verdict"][data-v="approve"]'); await act(() => A.finish()); };
    await as('REVONE'); await openShared(f2); await finishAs(); ok('The first approval keeps it in review', /First approval given/.test(dlg()) && doc.stage === 'submitted' && doc.approvals.length === 1); closeDlg();
    eq('It leaves the first person’s queue', queues('REVONE').review.filter(x => x.ticket === 'CHG-2').length, 0);
    await as('REVTWO', 'Rev Two'); eq('…and is in the second person’s', queues('REVTWO').review.filter(x => x.ticket === 'CHG-2').length, 1);
    await openShared(f2); ok('The second person sees who approved first', /Second approval/.test(txt()) && /Rev One/.test(txt())); await finishAs(); closeDlg();
    ok('Approved by two people', doc.stage === 'approved' && doc.approvals[0].id === 'REVONE' && doc.review.revId === 'REVTWO' && revIntact(migrate(await inFolder(f2))));

    sec('Two people at the same time');
    await as('DEVONE'); A.newReview(); type('[data-b="header.ticket"]', 'CHG-3'); type('[data-b="objects.0.name"]', 'ZCL_HR_DATES'); type('[data-b="objects.0.type"]', 'CLASS'); type('[data-b="transports.0.tr"]', 'DEVK900125'); await answer('Q-COUNTRY', 'No'); await click('[data-a="tickCore"]'); await markAll('dev');
    await act(() => A.submit()); closeDlg(); const f3 = doc.shared.file;
    await as('REVONE'); await openShared(f3); await click('#qr-Q-COUNTRY [data-a="qAsk"]'); ok('An empty ask-back can’t be sent', $('[data-a="sendQs"]').disabled); type('#qk-Q-COUNTRY', 'Are you sure?'); await act(() => A.sendQs()); closeDlg();
    await click(`[data-a="revS"][data-id="${selItems(doc)[0][0]}"][data-v="N"]`); type(`[data-b="items.${selItems(doc)[0][0]}.rev.c"]`, 'Unsaved remark');
    await as('DEVONE'); await openShared(f3); await answer('Q-COUNTRY', 'No'); type('#qa-Q-COUNTRY', 'Checked with the country team'); await act(() => A.sendAnswers()); closeDlg();
    await as('REVONE'); await act(() => A.saveProgress()); ok('Saving puts the answer and the marks together without asking', !$('#dlg').open && doc.qs[0].ans.n === 2 && Object.values((await inFolder(f3)).items).some(i => i.rev.c === 'Unsaved remark') && (await inFolder(f3)).qs[0].ans.c === 'Checked with the country team');
    ok('“Kept the same answer” is what the thread says', /kept “No”/.test(txt('#u-rqs')));
    await as('DEVONE'); await openShared(f3); await act(() => A.recall(), 'dlgYes'); ok('Recalled: the reviewer’s work is still in it', doc.stage === 'draft' && Object.values(doc.items).some(i => i.rev.c === 'Unsaved remark'));
    await as('REVONE'); touched(); await followOpenDoc(); ok('The reviewer is told that the folder has a newer version', ui.newer?.stage === 'draft' && /saved a newer version/.test(txt()));
    await act(() => A.loadNewer()); eq('…and can load it', doc.stage, 'draft');
    await as('DEVONE'); { const p = A.withdraw(); await until(() => $('#reasonIn')); $('#reasonIn').value = 'Not needed'; await press('reasonOk'); await p; await settle(); }
    eq('Withdrawn with a reason', [(await inFolder(f3)).stage, shared.reviews.find(x => x.ticket === 'CHG-3').withdrawnNote], ['withdrawn', 'Not needed']);

    sec('Files instead of a folder');
    const asFile = o => new File([JSON.stringify(o)], 'CR_test.json', { type: 'application/json' });
    const fd = migrate(structuredClone(await inFolder(f2))); Object.assign(fd, { id: 'st-file', stage: 'submitted', round: 1, approvals: [], updatedAt: '2026-12-01T08:00:00.000Z', savedAt: '2026-12-01T08:00:00.000Z' }); delete fd.shared; fd.header.ticket = 'CHG-F';
    for (const q of fd.qs) Object.assign(q, { rev: { s: 'ask', c: 'Which ones?', n: q.ans.n, sent: '2026-12-01T08:00:00.000Z' }, log: [{ k: 'ask', at: '2026-12-01T08:00:00.000Z', by: 'Rev One', n: q.ans.n, c: 'Which ones?' }] });
    for (const i of Object.values(fd.items)) i.rev = { s: '', c: '' };
    await as('REVONE'); await loadFile(asFile(fd)); const k0 = selItems(doc)[0][0]; doc.items[k0].rev.c = 'Mine'; touched(); saveLocal(true);
    const back = structuredClone(fd); back.qs[0].ans = { ...back.qs[0].ans, c: 'Germany and Austria', n: back.qs[0].ans.n + 1 }; back.updatedAt = '2026-12-02T08:00:00.000Z';
    await loadFile(asFile(back)); ok('A file that comes back with answers is added to the work already done', doc.items[k0].rev.c === 'Mine' && doc.qs[0].ans.c === 'Germany and Austria');
    store.del('draft.st-file'); doc = null;

    sec('Changing the checklist');
    await as('DEVONE'); go('checklist'); ok('Checklist setup opens', /Questions for every review/.test(txt()));
    type('#quickText', 'Quick check'); await click('[data-a="quickAdd"]'); ok('One line and Enter adds a check', TPL.sections.some(s => s.items.some(i => i.text === 'Quick check')));
    eq('Pasted lists lose their bullets and numbers', linesToChecks('• First\n2. Second\tBecause\n\n[x] Third\n4\tFourth\tReason'), [{ text: 'First' }, { text: 'Second', why: 'Because' }, { text: 'Third' }, { text: 'Fourth', why: 'Reason' }]);
    type('#qNew', 'Is the interface partner told?'); await click('[data-a="qAdd"]'); const nq = TPL.questions.at(-1); ok('A new question is one line as well', nq.text === 'Is the interface partner told?' && nq.type === 'yn');
    await click(`[data-a="qOff"][data-i="${TPL.questions.findIndex(q => q.id === 'Q-ATC')}"]`); ok('Ready-made questions are switched on with one click', qLive().some(q => q.id === 'Q-ATC'));
    await act(() => A.tplPublish()); ok('The first publish says what everyone will get', /first checklist in the folder/.test(dlg()), dlg()); eq('…under the version it has', $('#pubVer').value, TPL.version);
    type('#pubNote', 'First one'); await act(() => A.tplPublishGo()); const pub = JSON.parse(folder.files.get('checklist.json').text);
    ok('The folder has it', pub.tpl.questions.some(q => q.text === 'Is the interface partner told?') && BASE.source === 'shared' && !tplIsCustom());
    TPL.sections[0].items[0].text = 'Reworded check'; saveTplNow(); await act(() => A.tplPublish()); ok('From then on it lists what changed', /Reworded check/.test(dlg()) && !/Quick check/.test(dlg()), dlg()); eq('…and the version goes up by itself', $('#pubVer').value, bumpVersion(pub.tpl.version)); await act(() => A.tplPublishGo());
    eq('Two lines in the log', JSON.parse(folder.files.get('checklist.json').text).log.length, 2);
    await as('REVONE'); await sharedRefresh(true); go('home'); ok('Colleagues get it and are told', BASE.source === 'shared' && tplItem(TPL.sections[0].items[0].id).text === 'Reworded check');
    await as('DEVONE'); TPL.sections[0].items[1].text = 'Reworded again'; saveTplNow(); await act(() => A.tplPublish()); await act(() => A.tplPublishGo());
    await as('REVONE'); await sharedRefresh(true); go('home'); ok('…with what changed, once', /The checklist changed/.test(txt())); A.tplNews(); ok('The list names it', /Reworded again/.test(dlg())); closeDlg(); go('home'); ok('…and then it is quiet', !/The checklist changed/.test(txt()));
    go('checklist'); ok('Only owners publish; others suggest', $('[data-a="tplPublish"]').disabled && $('[data-a="suggestNew"]'));
    A.suggestNew(); type('#sgText', 'Suggested check'); type('#sgWhy', 'It broke once'); await act(() => A.suggestGo());
    await as('DEVONE'); await sharedRefresh(true); go('checklist'); ok('The owner sees the suggestion', /Suggested check/.test(txt()) && /It broke once/.test(txt()));
    await act(() => A.sgAdd($('[data-a="sgAdd"]'))); ok('…and adds it with one click', TPL.sections.some(s => s.items.some(i => i.text === 'Suggested check' && i.why === 'It broke once')) && !openSugg().length);
    /* a checklist published from version 2 */
    store.del('template'); folder.files.set('checklist.json', { text: JSON.stringify({ app: 'code-review-desk-checklist', schema: 1, publishedAt: nowIso(), publishedBy: 'DEVONE', tpl: { ...old, sections: [...old.sections, { id: 'CUS', title: 'Our own', next: 2, items: [{ id: 'CUS-01', text: 'Team check' }] }] } }), mod: ++memFolder.clock }); BASE.mod = 0; TPL = structuredClone(BASE.tpl); await sharedRefresh(true); go('checklist');
    ok('A checklist from version 2 is used as it is', TPL.sections.length === 2 && !tplIsCustom());
    ok('…the standing questions work with it', qLive().some(q => q.id === 'Q-COUNTRY'));
    const news = builtinNews(); ok('…and the new sections are offered, not forced', news.checks > 40 && /has more to offer/.test(txt()));
    go('home'); ok('Owners read that on the start page as well', /has more for your checklist/.test(txt())); await click('[data-a="offerLater"]'); ok('…once', !/has more for your checklist/.test(txt())); go('checklist');
    A.tplTake(); $$('#dlg .pk input').forEach(x => { x.checked = x.value.startsWith('CNTRY') || x.value === 'types'; }); A.tplTakeGo();
    ok('Only what was picked is added', TPL.sections.some(s => s.id === 'CNTRY') && !TPL.sections.some(s => s.id === 'PAYR') && TPL.sections.some(s => s.id === 'CUS') && TPL.objectTypes.length > 1);
    eq('…and the rest is not offered again', builtinNews().n, 0);

    sec('Handbook and S/4HANA');
    await saveEntry({ id: 'st-hb', kind: 'reuse', title: 'ZCL_HR_DATES=>MONTH_END', body: 'Use this', words: 'month end, ZCL_HR_DATES' });
    A.newReview(); type('[data-b="header.title"]', 'Month end job'); type('[data-b="objects.0.name"]', 'Z_OLD_RPTIME'); type('[data-b="objects.0.note"]', 'Reads PA0005 directly'); await wait(420);
    ok('A handbook entry shows up where its words are used', /ZCL_HR_DATES=>MONTH_END/.test(txt('#seenBox')));
    ok('Something that goes away with S/4HANA is flagged', /S\/4HANA/.test(txt('#seenBox')) && /3224341/.test(txt('#seenBox')), txt('#seenBox'));
    await saveEntry({ id: 's4-time', kind: 's4', title: 'x', status: 'no', text: '' }); ok('…unless the team marked it as not used', !hbMatches(doc).s4.some(m => m.x.k === 'time'));
    ok('Look-alike words don’t count', !wordsIn({ header: { title: 'Indiana plant', summary: '' }, objects: [], transports: [] }, ['India']).length);
    ok('Every S/4HANA item has a note and a way to check', S4_LIST.every(x => /^\d{6,7}$/.test(x.note) && x.how && x.now), S4_LIST.filter(x => !/^\d{6,7}$/.test(x.note)).map(x => x.k).join());
    store.del('draft.' + doc.id); doc = null;

    sec('Lists, numbers and exports');
    const csv = reviewsCsv(); ok('The CSV has a column per standing question', /Is this change country-specific\?/.test(csv.split('\r\n')[0]) && /India only \(40\)/.test(csv));
    eq('A cell can’t turn into a formula', csvCell('=1+1'), "'=1+1");
    eq('Working days skip the weekend', [workDays('2026-12-25T10:00:00', '2026-12-28T09:00:00'), workDays('2026-12-28T10:00:00', '2026-12-30T09:00:00')], [1, 2]);
    const I = insights('all'), cq = I.qs.find(q => q.id === 'Q-COUNTRY'); ok('Insights know that asking back changed an answer', cq && cq.n === 2 && cq.back === 1 && cq.changed === 1, JSON.stringify(cq && { n: cq.n, back: cq.back, changed: cq.changed }));
    ok('…and count both approvers', I.people.find(p => p.id === 'REVONE')?.reviewed >= 3 && I.people.find(p => p.id === 'REVTWO')?.reviewed === 1);
    ok('Search finds a review by an answer', (openPalette('Germany (01)'), PAL.items.some(x => x.x?.ticket === 'CHG-2'))); closePalette();

    sec('Every page, in both looks');
    const samples = [['draft', () => { A.newReview(); }], ['rework', async () => { const d = migrate(await inFolder(f1)); d.stage = 'changes'; d.id = 'st-rework'; d.findings[0].rev = 'open'; doc = d; go('dev'); }], ['review', async () => { const d = migrate(await inFolder(f1)); d.stage = 'submitted'; d.id = 'st-review'; d.header.emergency = true; d.header.emergencyNote = 'Payroll run'; doc = d; go('rev'); }], ['approved', async () => { doc = migrate(await inFolder(f2)); go('report'); }], ['old', async () => { doc = migrate(structuredClone(v2)); go('rev'); }]];
    TPL.sections.forEach(s => { ui.tplCollapsed[s.id] = false; }); tplQuestions().forEach(q => { ui.qOpen[q.id] = true; });
    for (const th of ['paper', 'backlit']) {
      store.set('theme', th); applyTheme();
      const look = async name => { await wait(0); const t = txt(), broken = /Something went wrong drawing|\bundefined\b|\[object |\bNaN\b/.exec(t); ok(`${name} (${th})`, !broken, broken && `${broken[0]}: ${t.slice(Math.max(0, broken.index - 60), broken.index + 120)}`); };
      for (const v of ['home', 'checklist', 'insights', 'team', 'handbook']) { go(v); await look(VIEW_TITLE[v]); }
      ui.hbKind = 's4'; go('handbook'); await look('Handbook, S/4HANA'); ui.hbKind = 'reuse';
      for (const [n, fn] of samples) { await fn(); await look(`A review: ${n}`); if (n === 'review') { go('report'); await look('…and its document'); } }
    }
    ok('Nobody can break a page with < or " in a text', (() => { const d = migrate(structuredClone(v2)); d.header.title = '<img src=x onerror=1>"\''; d.qs = [{ ...qFrom({ id: 'x', text: '<b id="stx">', type: 'text' }), ans: { ...qNoAns(), c: '<i id="stx">', n: 1 } }]; d.findings = [newFinding(d, { text: '<u id="stx">', obj: '<u id="stx">' })]; doc = d; go('rev'); const a = !$('#stx') && !$('#view img'); go('report'); return a && !$('#stx') && !$('#view img'); })());
    ok('Nothing reported an error on the way', !errs.length, errs.slice(0, 4).join(' | '));
  } catch (e) { ok('The test ran to the end', false, e?.stack || e); }

  /* tidy up: only the test's own names in the browser's storage */
  await releaseLock(); clearTimeout(tplSaveT); clearTimeout(saveT);
  removeEventListener('error', onErr); removeEventListener('unhandledrejection', onErr); console.error = conErr;
  doc = null; closeDlg(); closePalette(); $('#toast').classList.remove('on');
  store.keys('').forEach(k => store.del(k));
  const tests = R.filter(r => !r.sec), failed = tests.filter(r => !r.pass);
  window.__selftest = { passed: tests.length - failed.length, failed: failed.length, list: failed, ms: Math.round(performance.now() - t0) };
  document.title = failed.length ? `Self-test: ${failed.length} failed` : `Self-test: all ${tests.length} passed`;
  const box = document.createElement('div'); box.id = 'stPanel';
  box.style.cssText = 'position:fixed;inset:42px 0 26px 58px;z-index:30;overflow:auto;background:var(--paper);padding:26px 30px 60px';
  box.innerHTML = `<div style="max-width:860px;margin:0 auto"><div class="th" style="--pen:var(--${failed.length ? 'bad' : 'good'})"><div><div class="no">SELF-TEST · v${VER}</div><h1>${failed.length ? `${failed.length} of ${tests.length} failed` : `All ${tests.length} passed`} <span class="t">${(window.__selftest.ms / 1000).toFixed(1)} s</span></h1></div></div>
    <p class="ink2" style="font-size:12.5px;line-height:1.6;margin:0 0 18px">It ran in a folder that only exists in memory. Your reviews and your checklist were not touched. Open the tool without <code>?selftest</code> to go on working.</p>
    ${R.map(r => r.sec ? `<div class="sech"><span class="lbl">${esc(r.sec)}</span></div>` : `<div class="rd ${r.pass ? 'ok' : ''}"><i ${r.pass ? '' : 'style="background:var(--bad);border-color:var(--bad)"'}></i><span>${esc(r.name)}${r.pass ? '' : `<br><span class="mono" style="color:var(--bad);font-size:11px;white-space:pre-wrap">${esc(r.detail.slice(0, 900))}</span>`}</span></div>`).join('')}</div>`;
  document.body.appendChild(box);
}
