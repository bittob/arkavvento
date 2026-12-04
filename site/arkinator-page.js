import { $, api, getSession, message, putText, storeSession } from './client.js';
import { arkinatorPuzzleId } from './calendar.js';
import { avatarColorHex, avatarWithDefaults, guestAvatarKey } from './avatar-options.js';
import { apiBase } from './config.js';

const path = `/puzzles/${arkinatorPuzzleId}`;
const status = $('ark-status'), reload = $('ark-reload'), stage = $('ark-stage'), prologue = $('ark-prologue');
const form = $('ark-answer-form'), answer = $('ark-answer'), submit = $('ark-submit'), feedback = $('ark-feedback');
const genie = $('ark-genie'), talk = $('ark-talk'), remark = $('ark-remark'), bonus = $('ark-bonus');
const win = $('ark-win'), comic = $('ark-comic'), comicProgress = $('ark-comic-progress');
let comicRequest = 0;

function sessionError(error, session) {
  if (error.status !== 401 || session !== getSession()) return error.message;
  storeSession(null);
  return 'Sessione scaduta. Accedi di nuovo per giocare con il tuo profilo.';
}

async function loadPuzzle() {
  reload.hidden = true;
  message(status, 'Caricamento del prologo…');
  try {
    const scene = await api(`${path}/arkinator`);
    document.title = `${scene.title} · Arkavvento`;
    putText($('ark-title'), scene.title);
    putText($('ark-game-title'), scene.genie);
    putText($('ark-prologue-title'), scene.introTitle);
    putText($('ark-host'), scene.host);
    $('ark-intro-portrait').alt = `Ritratto del Mii di ${scene.host}`;
    genie.setAttribute('aria-label', `Parla con ${scene.genie}`);
    putText($('ark-talk-title'), `${scene.host} ${scene.genie}`);
    putText($('ark-introduction'), scene.introduction);
    putText($('ark-question'), scene.question);
    $('ark-intro-portrait').src = scene.portrait;
    $('ark-portrait').src = scene.portrait;
    prologue.hidden = false;
    status.hidden = true;
  } catch (error) {
    message(status, error.message, true);
    reload.hidden = false;
  }
}
reload.addEventListener('click', loadPuzzle);
$('ark-start').addEventListener('click', () => {
  prologue.hidden = true;
  document.body.classList.add('ark-playing');
  stage.hidden = false;
  $('ark-game-title').focus({ preventScroll: true });
  stage.scrollIntoView({ block: 'start' });
});

async function playerAppearance(session) {
  if (session) {
    try {
      const { appearance } = await api('/me/avatar', { session });
      if (appearance) return appearance;
    } catch { /* If the profile cannot be reached, try the local draft. */ }
  }
  try { return JSON.parse(localStorage.getItem(guestAvatarKey)); }
  catch { return null; }
}

async function showComic(session) {
  const request = ++comicRequest;
  comic.hidden = true;
  message(comicProgress, 'Preparazione del fumetto…');
  comicProgress.hidden = false;
  try {
    const [{ renderArkinatorComic }, { comicMii }, appearance] = await Promise.all([
      import(`${apiBase}/api${path}/arkinator/comic.js`), import('./arkinator-comic-mii.js'), playerAppearance(session),
    ]);
    if (!win.open || request !== comicRequest) return;
    renderArkinatorComic(comic, appearance, { avatarColorHex, avatarWithDefaults, comicMii });
    comicProgress.hidden = true;
    comic.hidden = false;
  } catch {
    if (request === comicRequest) message(comicProgress, 'La tavola non è disponibile.', true);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const session = getSession();
  const value = answer.value.trim();
  if (!value) { message(feedback, 'Scrivi la tua risposta.', true); return; }
  submit.disabled = true;
  message(feedback, 'Verifica in corso…');
  try {
    const result = await api(`${path}/attempts`, { method: 'POST', body: { answer: value }, session });
    if (!result.correct) message(feedback, 'Non è la risposta giusta. Riprova!', true);
    else {
      message(feedback, 'Esatto!');
      const points = result.awardedPoints ? `+${result.awardedPoints} punti in classifica.` : result.alreadySolved
        ? 'Avevi già risolto questo puzzle.' : result.saved
          ? 'Soluzione salvata. La finestra per fare punti è chiusa.' : 'Come ospite puoi risolvere il puzzle, ma il risultato non viene salvato.';
      putText($('ark-points'), points);
      if (talk.open) talk.close();
      win.showModal();
      void showComic(session);
    }
  } catch (error) {
    message(feedback, sessionError(error, session), true);
  } finally {
    submit.disabled = false;
  }
});

genie.addEventListener('click', async () => {
  if (genie.disabled) return;
  const session = getSession();
  genie.disabled = true;
  putText(remark, '');
  message(bonus, 'Il genio sta per parlare…');
  talk.showModal();
  try {
    const result = await api(`${path}/arkinator/talk`, { method: 'POST', session });
    putText(remark, result.message);
    message(bonus, result.awardedPoints ? `+${result.awardedPoints} punti bonus in classifica.` : result.alreadyClaimed
      ? 'Hai già ricevuto il bonus del genio.' : result.practice
        ? 'La finestra per fare punti è chiusa.' : 'Accedi per ricevere il bonus sul tuo profilo.');
  } catch (error) {
    message(bonus, sessionError(error, session), true);
  } finally {
    genie.disabled = false;
  }
});
talk.addEventListener('close', () => {
  if (!genie.disabled && !win.open) genie.focus();
});

void loadPuzzle();
