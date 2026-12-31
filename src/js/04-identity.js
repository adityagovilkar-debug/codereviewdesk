/* ============================================================ identity */
const myId = () => String(store.get('whoami') ?? store.get('me', {}).devId ?? store.get('rev', {}).revId ?? '').trim().toUpperCase();
const myName = () => String(store.get('whoname') ?? store.get('me', {}).devName ?? store.get('rev', {}).revName ?? '').trim();
const sameId = (a, b) => !!a && !!b && String(a).trim().toUpperCase() === String(b).trim().toUpperCase();
const who = (id, name) => [id, name ? `(${name})` : ''].filter(Boolean).join(' ');
const myWho = () => who(myId(), myName());

