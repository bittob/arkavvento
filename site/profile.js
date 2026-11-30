import { $, api, getSession, message, putText, sessionKey, storeSession } from './client.js';
import { setupAvatarEditor } from './avatar-editor.js';

let token = null;
let authBusy = false;
const avatarEditor = setupAvatarEditor({ api, onExpired: () => { void loadProfile(); } });

function setSession(nextToken, nickname = null) {
  token = nextToken;
  $('guest').hidden = Boolean(token);
  $('member').hidden = !token;
  putText($('profile-name'), nickname ?? '');
  putText($('profile-stats'), token ? 'Caricamento del profilo…' : '');
  void avatarEditor.setSession(token);
}

async function loadProfile() {
  const session = token;
  if (!session) return;
  try {
    const profile = await api('/me', { session });
    if (session !== token) return;
    putText($('profile-name'), profile.nickname);
    putText($('profile-stats'), `${profile.points} ${profile.points === 1 ? 'punto' : 'punti'} · ${profile.solved} ${profile.solved === 1 ? 'puzzle risolto' : 'puzzle risolti'}`);
  } catch (error) {
    if (session !== token) return;
    if (error.status === 401) {
      if (getSession() === session) storeSession(null);
      setSession(getSession());
      message($('account-status'), error.message, true);
    } else {
      putText($('profile-stats'), error.message);
    }
  }
}

function wireAuth(form, path) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (authBusy) return;
    const { confirmation, ...body } = Object.fromEntries(new FormData(form));
    if (path === '/accounts' && body.password !== confirmation) {
      message($('account-status'), 'Le due password non coincidono.', true);
      $('confirm-password').focus();
      return;
    }
    authBusy = true;
    const button = form.querySelector('button');
    button.disabled = true;
    message($('account-status'), 'Attendi…');
    try {
      const data = await api(path, { method: 'POST', body });
      storeSession(data.token);
      form.reset();
      setSession(data.token, data.nickname);
      message($('account-status'), path === '/accounts' ? 'Profilo creato.' : 'Accesso effettuato.');
      void loadProfile();
    } catch (error) {
      message($('account-status'), error.message, true);
    } finally {
      authBusy = false;
      button.disabled = false;
    }
  });
}

wireAuth($('register-form'), '/accounts');
wireAuth($('login-form'), '/sessions');

$('logout').addEventListener('click', async () => {
  const button = $('logout');
  const session = token;
  button.disabled = true;
  try {
    await api('/session', { method: 'DELETE', session });
    if (getSession() === session) storeSession(null);
    setSession(getSession());
    message($('account-status'), 'Sei uscito dal profilo.');
  } catch (error) {
    message($('account-status'), error.message, true);
  } finally {
    button.disabled = false;
  }
});

function refreshSession() {
  const latest = getSession();
  if (latest !== token) {
    setSession(latest);
    message($('account-status'), '');
  }
  void loadProfile();
}

setSession(getSession());
void loadProfile();
window.addEventListener('storage', event => { if (!event.key || event.key === sessionKey) refreshSession(); });
window.addEventListener('pageshow', event => { if (event.persisted) refreshSession(); });
setInterval(refreshSession, 45000);
