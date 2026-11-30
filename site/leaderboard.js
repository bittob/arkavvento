import { $, api, getSession, message, putText, sessionKey, storeSession } from './client.js';

let token = null;
let profile = null;

function highlightProfile() {
  for (const row of $('leaderboard-rows').rows) row.classList.toggle('me', row.dataset.nickname === profile?.nickname);
}

function updateProfileLink() {
  $('board-profile').href = profile ? './profilo.html' : './profilo.html#account';
  putText($('board-profile'), profile ? `Profilo di ${profile.nickname}` : 'Accedi o crea un profilo');
  putText($('board-points'), profile ? ` · ${profile.points} ${profile.points === 1 ? 'punto' : 'punti'}` : ' per salvare i tuoi punti.');
  highlightProfile();
}

async function loadProfile() {
  const session = getSession();
  if (session !== token) {
    token = session;
    profile = null;
    updateProfileLink();
  }
  if (!session) return;
  try {
    const info = await api('/me', { session });
    if (session !== getSession()) return;
    profile = info;
    updateProfileLink();
  } catch (error) {
    if (error.status === 401 && session === getSession()) {
      storeSession(null);
      token = null;
      profile = null;
      updateProfileLink();
    }
  }
}

let portraitModule;
const portraits = new WeakMap();
function mountPortrait(element) {
  const avatar = portraits.get(element);
  portraits.delete(element);
  if (!avatar) return;
  portraitModule ??= import('./avatar-portraits.js').catch(() => null);
  void portraitModule.then(renderer => { renderer?.queuePortrait(element, avatar); });
}
const portraitObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    portraitObserver.unobserve(entry.target);
    mountPortrait(entry.target);
  }
}, { rootMargin: '80px' }) : null;

function leaderboardName(player) {
  const name = document.createElement('span');
  name.textContent = player.nickname;
  const face = document.createElement('span');
  face.className = 'player-face';
  face.setAttribute('aria-hidden', 'true');
  face.textContent = player.nickname.slice(0, 2).toUpperCase();
  if (player.avatar) {
    portraits.set(face, player.avatar);
    if (portraitObserver) portraitObserver.observe(face);
    else mountPortrait(face);
  }
  const label = document.createElement('span');
  label.className = 'player-label';
  label.append(face, name);
  return label;
}

let boardSignature;
function renderLeaderboard(players) {
  const signature = JSON.stringify(players);
  if (signature === boardSignature) return;
  boardSignature = signature;
  const body = $('leaderboard-rows');
  if (portraitObserver) for (const face of body.querySelectorAll('.player-face')) portraitObserver.unobserve(face);
  const rows = players.map(player => {
    const row = document.createElement('tr');
    row.dataset.nickname = player.nickname;
    row.insertCell().textContent = player.position;
    row.insertCell().append(leaderboardName(player));
    row.insertCell().textContent = player.points;
    return row;
  });
  body.replaceChildren(...rows);
  $('leaderboard-table').hidden = rows.length === 0;
  highlightProfile();
}

let boardRequest = 0;
async function loadLeaderboard() {
  const sequence = ++boardRequest;
  try {
    const { players } = await api('/leaderboard');
    if (sequence !== boardRequest) return;
    renderLeaderboard(players);
    message($('leaderboard-status'), players.length ? 'I primi 100 profili per punteggio.' : 'Non ci sono ancora giocatori.');
  } catch (error) {
    if (sequence === boardRequest) message($('leaderboard-status'), error.message, true);
  }
}

function refresh() {
  void loadProfile();
  void loadLeaderboard();
}

refresh();
setInterval(refresh, 45000);
window.addEventListener('storage', event => { if (!event.key || event.key === sessionKey) void loadProfile(); });
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
