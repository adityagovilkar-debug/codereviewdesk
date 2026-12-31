/* ============================================================ identity + theme */
function askReason(title, msg, okLabel) {
  return new Promise(res => {
    dlgResolve = res;
    openDlg(`<h2>${esc(title)}</h2><p>${esc(msg)}</p><label class="field"><span class="k">Reason <b>*</b></span><textarea class="inp" id="reasonIn" rows="3"></textarea></label>
      <div class="dlg-act"><button class="btn" data-a="dlgNo">Cancel</button><button class="btn pri" data-a="reasonOk">${esc(okLabel)}</button></div>`);
    setTimeout(() => $('#reasonIn')?.focus(), 30);
  });
}
function askIdentity() {
  openDlg(`<h2>Who are you?</h2>
    <div class="frm"><label class="field"><span class="k">SAP ID <b>*</b></span><input class="inp" id="idId" value="${esc(myId())}" list="dl-team" style="text-transform:uppercase" autocomplete="off"></label>
    <label class="field"><span class="k">Name</span><input class="inp sans" id="idName" value="${esc(myName())}" placeholder="e.g. Priya S." autocomplete="off"></label></div>${teamDl()}
    ${sharedOn() && !memberOf(myId()) ? `<label class="tog" style="margin-top:10px"><span>Add me to the team list in <b class="mono">${esc(shared.name)}</b></span><input type="checkbox" class="ck" id="idJoin" checked></label>` : ''}
    <p class="small dim" style="margin-top:12px">Kept only in this browser. Your queue on the home page is built from this ID, and new reviews are filled in with it. Use the same ID your colleagues type when they assign you a review.</p>
    <div class="dlg-act"><button class="btn" data-a="closeDlg">Cancel</button><button class="btn pri" data-a="saveWho">Save</button></div>`);
  setTimeout(() => $('#idId')?.focus(), 30);
}
function applyTheme() {
  let t = store.get('theme', 'system');
  if (t === 'light') t = 'paper'; if (t === 'dark') t = 'backlit';
  const dark = t === 'backlit' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  readColors();
}
function cycleTheme() {
  const order = ['system', 'paper', 'backlit'];
  let t = store.get('theme', 'system'); if (t === 'light') t = 'paper'; if (t === 'dark') t = 'backlit';
  store.set('theme', order[(order.indexOf(t) + 1) % 3]); applyTheme(); render();
  toast('Theme: ' + { system: 'follow Windows', paper: 'Paper', backlit: 'Backlit' }[store.get('theme')]);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (store.get('theme', 'system') === 'system') { applyTheme(); render(); } });

