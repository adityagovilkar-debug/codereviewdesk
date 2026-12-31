/* ============================================================ handbook (handbook/*.json in the shared folder)
   What the team should not have to find out twice: what can be reused, how things are done, what was decided,
   and what goes away with S/4HANA. One small file per entry, so two people never save over each other.
   Entries whose words turn up in a review are shown there. */
const HANDBOOK_DIR = 'handbook', SUGGEST_DIR = 'suggestions';
const HB_KINDS = {
  reuse:   { label: 'Reuse this', hint: 'Function modules, classes and includes of your own that others should use instead of writing them again.', ph: 'e.g. ZCL_HR_DATES=>GET_MONTH_END' },
  how:     { label: 'How we do it', hint: 'A pattern, a template or a step-by-step the team follows.', ph: 'e.g. Mass change of infotype records: test run, log, restart' },
  decided: { label: 'Decided', hint: 'What was agreed and why, so the same discussion does not start again.', ph: 'e.g. New reports use CL_SALV_TABLE, not REUSE_ALV_GRID_DISPLAY' },
  s4:      { label: 'S/4HANA', hint: '', ph: '' },
};
/* Source: SAP's Simplification List for S/4HANA 2023, version 1.35 of 25 February 2025, chapter Human Resources.
   k: key · t: what goes away · note: SAP Note · now: what to use instead · how: how to tell whether you use it · w: words that give it away */
const S4_LIST = [
  { k: 'h4s4', t: 'Classic HR inside S/4HANA (compatibility pack)', note: '3443536', now: 'SAP HCM for S/4HANA, switched on with business function H4S4_1. From S/4HANA 2025 it is always on, so everything in this list applies from the first day. Whether you may still use classic HR is a licence question: note 2269324.', how: 'HR runs inside S/4HANA and H4S4_1 is not active yet.', w: ['H4S4_1', 'H4S4'] },
  { k: 'time', t: 'Parts of Time Management: infotypes 0005, 0083 and 2005, and some RPTIME00 operations', note: '3224341', now: 'Usually infotype 2006 for 0005, 0416 for 0083 and 2002 for 2005. Notes 3139908 and 3138281 list the reports, function modules and operations.', how: 'Entries in PA0005, PA0083 or PA2005, T77S0 switch TIMGT PT40 = X, or the operations UPDLE, HRS1H, HRS1Q, VARST, TIMQU, TQUxx in your schemas and rules.', w: ['PA0005', 'PA0083', 'PA2005', 'P0005', 'P0083', 'P2005', 'infotype 0005', 'infotype 0083', 'infotype 2005', 'IT0005', 'IT0083', 'IT2005', 'UPDLE', 'HRS1H', 'HRS1Q', 'VARST', 'TIMQU'] },
  { k: 'badi', t: 'Time: BAdIs TIM00ABSCOUNTRY_DAY and TIM00ATTABSCOUNTING, and the old time recording interface CC1 (KK1)', note: '3138644', now: 'See notes 3138644 and 3140931 for what replaces them. These two are gone in the compatibility pack as well.', how: 'Own implementations (Y* or Z*) of the two BAdIs, or entries for CC1 in table CC1PAR.', w: ['TIM00ABSCOUNTRY_DAY', 'TIM00ATTABSCOUNTING', 'CC1PAR', 'PT41', 'PT42', 'PT43', 'PT44'] },
  { k: 'payrep', t: 'Old payroll reports: RPCIPE00_OLD, RPCIPI00, RPCIPX00, RPCIPT00, RPCIPL00, RPCIPM00, RPCS0000, RPCSC000', note: '3224325', now: 'RPCIPE00 and RPCIPE01 for posting, distribution through ALE, and process models (transactions PEST and PUST) instead of RPCS0000.', how: 'Jobs, variants or own programs that call one of these reports.', w: ['RPCIPE00_OLD', 'RPCIPE00_OLD_CE', 'RPCIPI00', 'RPCIPX00', 'RPCIPT00', 'RPCIPL00', 'RPCIPM00', 'RPCS0000', 'RPCSC000'] },
  { k: 'bp', t: 'Employees have to be business partners', note: '2340095', now: 'Switch on the HCM integration (T77S0 HRALX HRAC = X), then run /SHCM/RH_SYNC_BUPA_EMPL_SINGLE once and /SHCM/RH_SYNC_BUPA_FROM_EMPL every day. Newer model: note 2954033.', how: 'Every S/4HANA system with employees.', w: ['HRALX', 'RH_SYNC_BUPA', 'employee vendor', 'vendor master'] },
  { k: 'forms', t: 'HCM Processes and Forms with Java or Adobe forms', note: '3224318', now: 'The same processes with SAP Fiori or Web Dynpro forms without Adobe.', how: 'Report RPASR_RPT_START_TX_PASR_WD is used.', w: ['RPASR_RPT_START_TX_PASR_WD', 'PASR_WD'] },
  { k: 'renewal', t: 'HR Renewal landing pages (Suite Page Builder)', note: '3224337', now: 'The SAP Fiori role HR Specialist. From S/4HANA 2025 the old landing pages no longer work at all.', how: 'Services ARSRVC_SPB_ADMN or ARSRVC_SUITE_PB are active in table ICFSERVLOC.', w: ['ARSRVC_SPB_ADMN', 'ARSRVC_SUITE_PB', 'Suite Page Builder', 'HR Renewal'] },
  { k: 'essold', t: 'Old ESS and MSS: ITS, HTMLB, Web Dynpro Java, the HR Renewal UI5 apps', note: '2383879', now: 'SAP Fiori apps or Web Dynpro ABAP.', how: 'Which technology your self-service pages use.', w: ['HTMLB', 'Web Dynpro Java', 'ITS service'] },
  { k: 'recruit', t: 'Old Recruiting (PA-RC)', note: '3224353', now: 'E-Recruiting or SuccessFactors Recruiting.', how: 'Entries in PB4000, or transactions PB10 to PB50 are used.', w: ['PB4000', 'PB10', 'PB20', 'PB30', 'PB40', 'PB50'] },
  { k: 'tem', t: 'Training and Event Management', note: '3224320', now: 'SAP Learning Solution or SuccessFactors Learning.', how: 'Transactions PSV1, PSV2, PSV3 or PVCT are used.', w: ['PSV1', 'PSV2', 'PSV3', 'PVCT', 'Training and Event Management'] },
  { k: 'pd', t: 'Old Personnel Development: appraisals, development plans, career and succession planning', note: '3224316', now: 'Objective Settings and Appraisals (PA-PD-PM) and Talent Management (PA-TM), or SuccessFactors. The first two are not part of RISE private edition. If you only use PPPM for qualifications, T77S0 HAP00 REPLA has to be A.', how: 'Object types BA, BS, B, BL or LB in HRP1000, relationships 038, 042, 043 or 049 in HRP1001, or T77S0 HAP00 REPLA is not A.', w: ['PPPM', 'PA-PD-AP', 'PA-PD-DP', 'PA-PD-SP', 'HAP00', 'succession planning'] },
  { k: 'mdt', t: 'Manager’s Desktop', note: '3224315', now: 'Manager Self-Service with SAP Fiori or Web Dynpro ABAP.', how: 'Transaction PPMDT is used.', w: ['PPMDT', 'Manager’s Desktop', "Manager's Desktop", 'Managers Desktop'] },
  { k: 'comp', t: 'Old Compensation Management (PA-CM)', note: '3224317', now: 'Enterprise Compensation Management (PA-EC). Not part of RISE private edition.', how: 'Entries in PA0380 or PA0381.', w: ['PA0380', 'PA0381', 'P0380', 'P0381', 'PA-CM'] },
  { k: 'cost', t: 'Old Personnel Cost Planning (PA-CM-CP)', note: '3224288', now: 'Personnel Cost Planning and Simulation (PA-CP).', how: 'Entries in T77KD or HRP1015.', w: ['T77KD', 'HRP1015', 'PA-CM-CP'] },
  { k: 'pm', t: 'Old HR Funds and Position Management (PA-PM)', note: '3224336', now: 'Position Budgeting and Control (PA-PM-PB).', how: 'Field BSTAT is filled in HRP1500.', w: ['Funds and Position Management', 'PA-PM'] },
  { k: 'eic', t: 'Employee Interaction Center', note: '3224334', now: 'No direct replacement: the interaction center in S/4HANA, SAP Service Cloud or Employee Central Service Center. It is not in the compatibility pack either.', how: 'Business function HCM_EIC_CI_1 is active and transaction HREIC is used.', w: ['HREIC', 'HCM_EIC_CI_1', 'Employee Interaction Center'] },
  { k: 'ssc', t: 'HR Shared Service Framework', note: '3224338', now: 'The Shared Service Framework in S/4HANA, SAP CRM or Employee Central Service Center.', how: 'Business functions HCM_SSC_EIC_1 to 3 and HCM_ERC_EIC_1 to 2.', w: ['HCM_SSC_EIC_1', 'HCM_SSC_EIC_2', 'HCM_SSC_EIC_3', 'HCM_ERC_EIC_1'] },
  { k: 'soa', t: 'Enterprise services for personnel administration and time (PAOC_PAD_SE_PROXY, PAOC_TIM_SE_PROXY)', note: '3224335', now: 'None. Build the interface another way.', how: 'Business function HCM_SRV_CI_2, and the services are called from outside.', w: ['PAOC_PAD_SE_PROXY', 'PAOC_TIM_SE_PROXY', 'HCM_SRV_CI_2'] },
  { k: 'expert', t: 'Expert Finder', note: '3224305', now: 'None.', how: 'Entries in HRP5030 or HRP5031.', w: ['HRP5030', 'HRP5031', 'Expert Finder'] },
  { k: 'viewer', t: 'Workforce Viewer', note: '3224339', now: 'The apps My Team and Org Chart.', how: 'Business function HCM_PD_ORGVIS_1.', w: ['HCM_PD_ORGVIS_1', 'Workforce Viewer'] },
  { k: 'his', t: 'HR Information System and Structural Graphics', note: '3224340', now: 'None.', how: 'Transaction PPIS is used.', w: ['PPIS', 'Structural Graphics'] },
  { k: 'pack', t: 'Packages PDEL, PZ1R and PBAS_BPO', note: '3224319', now: 'Copy what you still need into your own namespace. SAP does not support the copy. Transaction PA48 stays.', how: 'Own code that uses objects of these packages.', w: ['PDEL', 'PZ1R', 'PBAS_BPO'] },
  { k: 'ec', t: 'Employee Central integration add-on PA_SE_IN', note: '3255864', now: 'The integration in ECS4HCM and SAP Master Data Integration. PA_SE_IN is released only up to S/4HANA 2023.', how: 'Component PA_SE_IN in table CVERS.', w: ['PA_SE_IN', 'ODTFINCC'] },
  { k: 'ecp', t: 'Employee Central Payroll: BAdIs of the replication', note: '3394928', now: 'Payroll events, internal numbering, filtering by infotype, and the BAdIs of HRSFEC_CE_MASTER_DATA_REPL instead of your own implementations of HRPAD00INFTYDB.', how: 'You run Employee Central Payroll and have implemented HRSFEC_B_CE_CHANGE_IT0000, HRSFEC_B_CE_EXT_PERNR_MAP, HRSFEC_B_EXCLUDE_FROM_DELET or HRPAD00INFTYDB.', w: ['HRSFEC_B_CE_CHANGE_IT0000', 'HRSFEC_B_CE_EXT_PERNR_MAP', 'HRSFEC_B_EXCLUDE_FROM_DELET'] },
  { k: 'travel', t: 'Travel: the first version of the app My Travel Requests', note: '3062197', now: 'Version 2 of the app, with the service TRV_MTR_SRV. Roles have to be adjusted.', how: 'The OData service SRA004_SRV is active on the front-end server.', w: ['SRA004_SRV', 'SRA004'] },
  { k: 'bbb', t: 'Add-on: budget-based benefits selection', note: '3493409', now: 'None. SAP does not release it for S/4HANA 2025 and higher. Save the data you need and uninstall it before the upgrade.', how: 'The add-on is installed.', w: ['budget-based benefits'] },
  { k: 'lso', t: 'Learning Solution and E-Recruiting stay, with conditions', note: '2383837', now: 'Learning Solution is part of SAP HCM for S/4HANA, E-Recruiting comes with its own add-on: version 2.0 with business function H4S4_ERC (note 2383888). Version 1.0 is out of maintenance since 1 January 2026. Neither is part of RISE private edition.', how: 'You use one of them.', w: [] },
  { k: 'us', t: 'USA: federal packages P10PA and PAOC_PAD_US_FD, effort reporting in ESS and MSS', note: '3238079', now: 'None. For effort reporting see note 3218111.', how: 'Entries in infotypes 0656, 0814, 1660 or 1661.', w: ['P10PA', 'PAOC_PAD_US_FD', 'PA0656', 'PA0814', 'HRP1660', 'HRP1661', 'effort reporting'], c: 'USA' },
  { k: 'in', t: 'India: HR Policy Management apps (HR_IN_P2E_…)', note: '3218356', now: 'None.', how: 'Switch HRLOCIN_SFWS_UI_07 is active.', w: ['HR_IN_P2E', 'HRLOCIN_SFWS_UI_07'], c: 'India' },
  { k: 'gb', t: 'United Kingdom: flexible benefits in ESS', note: '3221404', now: 'None.', how: 'You use this ESS service.', w: [], c: 'United Kingdom' },
  { k: 'au', t: 'Australia: public sector ESS in Java', note: '3238213', now: 'Web Dynpro ABAP.', how: 'Self-services for infotypes 0507, 0573 or 0509.', w: ['PA0507', 'PA0573', 'PA0509'], c: 'Australia' },
  { k: 'dk', t: 'Denmark: master data and payroll', note: '3213848', now: 'None from SAP. Danish master data can then only be shown and deleted.', how: 'You use objects of package PC09_SIMPLIFICATION.', w: ['PC09_SIMPLIFICATION'], c: 'Denmark' },
  { k: 'br', t: 'Brazil: E-Recruiting for the public sector', note: '3219250', now: 'None.', how: 'You use this solution.', w: [], c: 'Brazil' },
];
const S4_STATUS = { '': { label: 'Not checked', pen: 'ink-4' }, no: { label: 'Not used here', pen: 'ink-3' }, yes: { label: 'Affects us', pen: 'bad' }, done: { label: 'Sorted', pen: 'good' } };

const hb = { entries: [], s4: {}, mods: new Map() };
const sugg = { list: [], mods: new Map() };
/* Read a folder of small JSON files, only the ones that changed. */
async function readFolder(dirName, mods, keep) {
  let dir; try { dir = await shared.handle.getDirectoryHandle(dirName); } catch { mods.clear(); return []; }
  const seen = new Set(), out = [];
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !/\.json$/i.test(name) || name.startsWith('~')) continue;
    try {
      const f = await h.getFile(); let c = mods.get(name);
      if (!c || c.mod !== f.lastModified || c.size !== f.size) { const j = JSON.parse(await f.text()); if (!keep(j)) continue; c = { mod: f.lastModified, size: f.size, j: { ...j, file: name } }; mods.set(name, c); }
      seen.add(name); out.push(c.j);
    } catch { /* still syncing */ }
  }
  for (const k of [...mods.keys()]) if (!seen.has(k)) mods.delete(k);
  return out;
}
async function syncHandbook() {
  const all = await readFolder(HANDBOOK_DIR, hb.mods, j => j.app === 'code-review-desk-handbook' && j.id);
  /* OneDrive keeps clashing edits as a second file: the newest version of an entry counts. */
  const byId = new Map(); for (const e of all) if (!byId.has(e.id) || (e.at || '') > (byId.get(e.id).at || '')) byId.set(e.id, e);
  hb.s4 = {}; hb.entries = [];
  for (const e of byId.values()) if (e.kind === 's4') hb.s4[e.id.slice(3)] = e; else if (!e.gone && HB_KINDS[e.kind]) hb.entries.push(e);
  hb.entries.sort((a, b) => a.title.localeCompare(b.title));
}
async function saveEntry(e) {
  if (!sharedOn()) { toast('Connect the shared folder first: the handbook lives there.', true); return false; }
  const { file, ...body } = { app: 'code-review-desk-handbook', schema: 1, ...e, at: nowIso(), by: myId(), byName: myName() };
  try { await writeText(HANDBOOK_DIR, `${safeName(body.id)}.json`, JSON.stringify(body, null, 1)); await syncHandbook(); return true; }
  catch (err) { toast(`Couldn’t save to the handbook: ${err.message}`, true); return false; }
}
async function syncSuggestions() {
  sugg.list = (await readFolder(SUGGEST_DIR, sugg.mods, j => j.app === 'code-review-desk-suggestion' && j.id)).sort((a, b) => (a.at || '').localeCompare(b.at || ''));
}
const openSugg = () => sugg.list.filter(s => !s.state);
async function saveSugg(s) {
  const { file, ...body } = { app: 'code-review-desk-suggestion', schema: 1, ...s };
  try { await writeText(SUGGEST_DIR, `${safeName(body.id)}.json`, JSON.stringify(body, null, 1)); await syncSuggestions(); return true; }
  catch (err) { toast(`Couldn’t save the suggestion: ${err.message}`, true); return false; }
}

/* Handbook entries and S/4HANA items that fit what was typed into a review. */
function hbMatches(d) {
  const own = hb.entries.filter(e => { const ws = cleanList(String(e.words || '').split(/[,;\n]/)); return ws.length && wordsIn(d, ws).length; }).map(e => ({ e, hit: wordsIn(d, cleanList(String(e.words).split(/[,;\n]/)))[0] }));
  const s4 = S4_LIST.map(x => ({ x, st: hb.s4[x.k]?.status || '', hit: x.w.length ? wordsIn(d, x.w)[0] : null })).filter(m => m.hit && m.st !== 'no' && m.st !== 'done');
  return { own, s4 };
}
function hbMatchHtml(d) {
  const m = hbMatches(d);
  if (!m.own.length && !m.s4.length) return '';
  return `<div class="seen">${m.s4.length ? `<div class="sh"><span class="lbl" style="margin-right:8px">S/4HANA</span>This may not work any more after the move:</div>${m.s4.slice(0, 4).map(({ x, hit }) => `<div class="sr hbm"><span class="kb" style="--pen:var(--watch)"><i></i>${esc(hit.w)}</span><span class="ink2">${esc(x.t)}. <span class="dim">Instead: ${esc(x.now)} SAP Note <span class="mono">${esc(x.note)}</span></span></span></div>`).join('')}` : ''}
    ${m.own.length ? `<div class="sh"><span class="lbl" style="margin-right:8px">From the handbook</span></div>${m.own.slice(0, 5).map(({ e }) => `<div class="sr hbm"><span class="kb" style="--pen:var(--pen-3)"><i></i>${esc(HB_KINDS[e.kind].label)}</span><span class="ink2"><b>${esc(e.title)}</b>${e.body ? ` <span class="dim">${esc(e.body.slice(0, 180))}${e.body.length > 180 ? '…' : ''}</span>` : ''}</span></div>`).join('')}` : ''}</div>`;
}

/* ---- the page ---- */
function vHandbook() {
  const k = ui.hbKind, q = ui.hbQ.trim().toLowerCase();
  const head = `<div class="th rise" style="--pen:var(--pen-3)"><div><div class="no">08 · HANDBOOK</div><h1>Handbook <span class="t">${sharedOn() ? esc(shared.name) + '/handbook' : 'what the team should not have to find out twice'}</span></h1></div>
    <div class="acts">${sharedOn() && k !== 's4' ? `<button class="btn pri" data-a="hbNew">Add an entry</button>` : ''}</div></div>`;
  const tabs = `<div class="allhead rise"><div class="chips">${Object.entries(HB_KINDS).map(([id, x]) => `<button class="chip${k === id ? ' on' : ''}" data-a="hbKind" data-v="${id}">${x.label}${id === 's4' ? '' : ` <span class="dim">${hb.entries.filter(e => e.kind === id).length}</span>`}</button>`).join('')}</div><span class="sp"></span><input class="inp sans" type="search" id="hbQ" data-hq="1" placeholder="Search the handbook…" value="${esc(ui.hbQ)}"></div>`;
  return head + tabs + `<div id="hbBody">${hbBodyHtml()}</div>`;
}
function hbBodyHtml() {
  const k = ui.hbKind, q = ui.hbQ.trim().toLowerCase();
  if (k === 's4') return s4Html(q);
  if (!sharedOn()) return `<div class="unit rise"><div class="empty"><b>The handbook lives in the shared folder</b><span>Connect the team’s shared folder on the Reviews page. The S/4HANA list works without it.</span><button class="btn pri" data-a="sharedConnect">Connect shared folder</button></div></div>`;
  /* a search looks through all three kinds */
  const list = hb.entries.filter(e => q ? [e.title, e.body, e.words, HB_KINDS[e.kind].label].join(' ').toLowerCase().includes(q) : e.kind === k);
  return unit(q ? `Found for “${esc(ui.hbQ.trim())}”` : HB_KINDS[k].label, `${q ? '' : `<p class="dim small" style="margin:-4px 0 10px">${HB_KINDS[k].hint}</p>`}
    ${list.length ? `<div class="hb">${list.map(e => `<div class="hbe"><div class="hbt"><b class="${e.kind === 'reuse' ? 'mono' : ''}">${esc(e.title)}</b>${q ? `<span class="kb" style="--pen:var(--pen-3)"><i></i>${HB_KINDS[e.kind].label}</span>` : ''}<span class="sp"></span><span class="dim small">${esc(e.byName || e.by || '')} · ${fmtDate(e.at)}</span><button class="btn sm ghost" data-a="hbEdit" data-id="${esc(e.id)}">Edit</button></div>
      ${e.body ? `<p class="cm">${esc(e.body)}</p>` : ''}${e.ex ? `<pre class="hbx">${esc(e.ex)}</pre>` : ''}${e.words ? `<div class="dim small">Shown in reviews that mention: <span class="mono">${esc(e.words)}</span></div>` : ''}${e.from ? `<div class="dim small">From review <span class="mono">${esc(e.from)}</span></div>` : ''}</div>`).join('')}</div>`
      : `<div class="empty"><b>${q ? 'Nothing found' : 'Nothing here yet'}</b><span>${q ? 'Try another word, or look under S/4HANA.' : 'Add the first one, or use “Keep in handbook” on a finding while you review.'}</span></div>`}`, { p: 'pen-3', meta: String(list.length) });
}
function s4Html(q) {
  const st = x => hb.s4[x.k]?.status || '';
  const list = S4_LIST.filter(x => (!q || [x.t, x.note, x.now, x.how, x.w.join(' '), x.c || '', hb.s4[x.k]?.text || ''].join(' ').toLowerCase().includes(q)) && (ui.hbStatus === 'all' || st(x) === (ui.hbStatus === 'open' ? '' : ui.hbStatus)));
  const n = s => S4_LIST.filter(x => st(x) === s).length;
  return unit('What goes away in HR with S/4HANA', `<p class="ink2 small" style="margin:-4px 0 10px;line-height:1.6">Old HR parts that stop working once SAP HCM for S/4HANA is active. <b>From S/4HANA 2025 it is always active.</b> The list comes from SAP’s Simplification List for S/4HANA 2023 (February 2025). For your own target release, check SAP’s catalogue at <span class="mono">me.sap.com/sic</span>. Reviews that mention one of these are flagged automatically${sharedOn() ? ', unless you mark it as not used or sorted' : ''}.</p>
    <div class="chips" style="margin-bottom:10px">${[['all', 'All', S4_LIST.length], ['open', 'Not checked', n('')], ['yes', 'Affects us', n('yes')], ['done', 'Sorted', n('done')], ['no', 'Not used here', n('no')]].map(([v, l, c]) => `<button class="chip${ui.hbStatus === v ? ' on' : ''}" data-a="hbStatus" data-v="${v}">${l} <span class="dim">${c}</span></button>`).join('')}</div>
    ${list.length ? `<div class="hb">${list.map(x => { const e = hb.s4[x.k], s = st(x); return `<div class="hbe s4"><div class="hbt"><b>${esc(x.t)}</b>${x.c ? `<span class="kb"><i style="background:var(--ink-4)"></i>${esc(x.c)}</span>` : ''}<span class="sp"></span>
        ${sharedOn() ? `<select class="inp sans" style="width:auto;height:26px" data-s4="${x.k}" aria-label="Status">${Object.entries(S4_STATUS).map(([v, o]) => `<option value="${v}"${v === s ? ' selected' : ''}>${o.label}</option>`).join('')}</select>` : ''}</div>
        <p class="cm"><span class="lbl">Instead</span> ${esc(x.now)}</p><p class="cm"><span class="lbl">You use it if</span> ${esc(x.how)}</p>
        <div class="dim small">SAP Note <button class="btn sm ghost mono" data-a="copyText" data-v="${esc(x.note)}" title="Copy the note number">${esc(x.note)}</button>${e?.text ? ` · <span class="ink2">${esc(e.text)}</span>` : ''}${e?.byName || e?.by ? ` · ${esc(e.byName || e.by)}, ${fmtDate(e.at)}` : ''}${sharedOn() ? ` <button class="btn sm ghost" data-a="s4Note" data-k="${x.k}">${e?.text ? 'Edit note' : 'Add a note'}</button>` : ''}</div></div>`; }).join('')}</div>` : '<div class="empty"><span>Nothing matches.</span></div>'}`,
    { p: 'pen-3', meta: sharedOn() ? `${S4_LIST.length - n('')} of ${S4_LIST.length} looked at` : `${S4_LIST.length} topics` });
}
function hbDlg(e = {}) {
  const kind = HB_KINDS[e.kind] && e.kind !== 's4' ? e.kind : 'reuse';
  openDlg(`<h2>${e.id ? 'Edit entry' : 'Add to the handbook'}</h2>
    <div class="chips" id="hbKinds" style="margin-bottom:12px">${['reuse', 'how', 'decided'].map(k => `<button type="button" class="chip${k === kind ? ' on' : ''}" data-a="hbPick" data-v="${k}">${HB_KINDS[k].label}</button>`).join('')}</div>
    <div class="stack" style="gap:12px">
      <label class="field"><span class="k">Title <b>*</b></span><input class="inp sans" id="hbTitle" value="${esc(e.title || '')}" placeholder="${esc(HB_KINDS[kind].ph)}" autocomplete="off"></label>
      <label class="field"><span class="k">What to know</span><textarea class="inp" id="hbText" rows="4">${esc(e.body || '')}</textarea></label>
      <label class="field"><span class="k">Example</span><textarea class="inp" id="hbEx" rows="2" style="font-family:var(--mono);font-size:11.5px" placeholder="Optional. Write an example of your own, never code or data from the system.">${esc(e.ex || '')}</textarea></label>
      <label class="field"><span class="k">Show it in reviews that mention</span><input class="inp" id="hbWords" value="${esc(e.words || '')}" placeholder="e.g. month end, retro, ZCL_HR_DATES" autocomplete="off"><span class="hint">Words separated by commas. They are looked for in the title, description, object names and notes of a review.</span></label>
    </div>
    <div class="dlg-act">${e.id ? `<button class="btn ghost danger" data-a="hbGone" data-id="${esc(e.id)}">Remove</button><span class="sp"></span>` : ''}<button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="hbSave" data-id="${esc(e.id || '')}" data-from="${esc(e.from || '')}">Save</button></div>`, true);
  $('#dlg').dataset.kind = kind;
  setTimeout(() => $('#hbTitle')?.focus(), 30);
}
