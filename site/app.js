import { $, api, getSession, message, putText, storeSession } from './client.js';
import { isLocalDev } from './config.js';
import { calendarDays, formatCountdown, indexPublishedPuzzles, isPuzzleActive, selectPuzzle } from './calendar.js';

const date = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome',
});
const cards = new Map();
const menu = $('calendar-days');
const status = $('puzzle-status');
const tiles = calendarDays.map(day => {
  const row = $('calendar-slot').content.firstElementChild.cloneNode(true);
  const [link, locked] = row.children;
  for (const label of row.querySelectorAll('.slot-date')) putText(label, `${day} dicembre`);
  menu.append(row);
  return { day, link, locked, state: link.querySelector('.slot-status') };
});
let calendar;
const localPreviews = isLocalDev ? import('./local-previews.js').then(({ puzzles }) => puzzles, () => []) : Promise.resolve([]);

function addPuzzle(puzzle) {
  const card = $('puzzle-card').content.firstElementChild.cloneNode(true);
  const form = card.querySelector('form');
  const feedback = card.querySelector('.feedback');
  card.dataset.puzzleId = puzzle.id;
  const maze = puzzle.kind === 'maze';
  const briscola = puzzle.kind === 'briscola';
  const arkinator = puzzle.kind === 'arkinator';
  const mosaic = puzzle.kind === 'mosaic';
  const palace = puzzle.kind === 'palace';
  const studio = puzzle.kind === 'studio';
  const hunt = puzzle.kind === 'hunt';
  form.hidden = maze || briscola || arkinator || mosaic || palace || studio || hunt;
  const play = card.querySelector('.puzzle-play');
  play.hidden = !form.hidden;
  if (briscola) {
    play.href = './briscola.html';
    play.textContent = 'Leggi il prologo →';
  } else if (arkinator) {
    play.href = './arkinator.html';
    play.textContent = 'Leggi il prologo →';
  } else if (mosaic || palace || studio) {
    play.href = mosaic ? './mosaico.html' : palace ? './palazzo.html' : './studio.html';
    play.textContent = studio ? 'Entra nello studio →' : 'Leggi il prologo →';
  } else if (hunt) {
    play.href = './caccia.html';
    play.textContent = 'Apri la caccia →';
  }
  if (maze) {
    const portrait = card.querySelector('.puzzle-portrait');
    const image = portrait.querySelector('img');
    image.src = image.dataset.src;
    portrait.hidden = false;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    const session = getSession();
    button.disabled = true;
    message(feedback, 'Verifica in corso…');
    try {
      const result = await api(`/puzzles/${puzzle.id}/attempts`, {
        method: 'POST', body: { answer: form.elements.answer.value }, session,
      });
      if (!result.correct) message(feedback, 'Non è la soluzione. Riprova!');
      else if (result.alreadySolved) message(feedback, 'Esatto! Avevi già risolto questo puzzle.');
      else if (result.awardedPoints) message(feedback, `Esatto! +${result.awardedPoints} punti.`);
      else if (result.saved) message(feedback, 'Esatto! Risultato salvato, ma il puzzle non assegna più punti.');
      else message(feedback, 'Esatto! Come ospite puoi giocare, ma il risultato non viene salvato.');
    } catch (error) {
      message(feedback, error.message, true);
      if (error.status === 401 && session === getSession()) storeSession(null);
    } finally {
      button.disabled = false;
    }
  });
  $('puzzle-list').append(card);
  cards.set(puzzle.id, card);
  return card;
}

function renderCalendar({ focus = false } = {}) {
  if (!calendar) return;
  const { slots, nextOpensAt, serverTime, receivedAt } = calendar;
  const now = serverTime + (performance.now() - receivedAt);
  const requested = new URLSearchParams(location.search).get('puzzle');
  const selected = selectPuzzle(slots, now, requested);
  status.hidden = Boolean(selected) && !status.classList.contains('error');
  if (!status.classList.contains('error')) {
    const upcoming = nextOpensAt === null ? 'Non ci sono ancora puzzle disponibili.'
      : now < nextOpensAt ? `Prossima uscita: ${date.format(nextOpensAt)}.` : 'Controllo della prossima uscita…';
    message(status, selected ? '' : upcoming);
  }
  for (const { day, link, locked, state } of tiles) {
    const puzzle = slots.get(day);
    link.hidden = !puzzle;
    locked.hidden = Boolean(puzzle);
    if (!puzzle) {
      link.removeAttribute('href');
      link.removeAttribute('aria-current');
      continue;
    }
    const url = `?puzzle=${encodeURIComponent(puzzle.id)}`;
    if (link.getAttribute('href') !== url) {
      link.setAttribute('href', url);
      link.dataset.puzzle = puzzle.id;
    }
    if (selected === puzzle) {
      if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'true');
    } else link.removeAttribute('aria-current');
    const active = isPuzzleActive(puzzle, now);
    link.classList.toggle('in-progress', active);
    putText(state, puzzle.kind === 'hunt' && puzzle.preview ? 'Anteprima locale' : active ? 'In corso' : 'Già aperto');
    const card = cards.get(puzzle.id);
    card.hidden = selected !== puzzle;
    if (card.hidden) continue;
    const badge = card.querySelector('.badge');
    const deadline = puzzle.scoringUntil;
    const practicePreview = (puzzle.kind === 'mosaic' || puzzle.kind === 'palace' || puzzle.kind === 'studio' || puzzle.kind === 'hunt') && puzzle.preview;
    putText(badge, practicePreview ? 'Anteprima locale' : puzzle.scoringPending ? 'Gioca senza punti' : active ? `Fino a ${puzzle.points} punti base` : 'Allenamento');
    badge.classList.toggle('active', active && !practicePreview);
    const countdown = card.querySelector('.puzzle-countdown');
    countdown.hidden = !active || practicePreview;
    if (!countdown.hidden) putText(countdown.querySelector('.countdown-value'), formatCountdown(deadline - now));
    const note = practicePreview ? 'La prova non assegna punti.' : puzzle.scoringPending ? 'Per ora questo puzzle non assegna punti.' : active
      ? `Scadenza punti: ${date.format(deadline)}. Accedi per salvare il risultato.`
      : 'Puoi ancora giocare: la finestra per fare punti è chiusa.';
    putText(card.querySelector('.scoring-note'), note);
    if (focus) card.querySelector('h2').focus();
  }
}

let loadingCalendar = false;
let releaseTimer;
function scheduleReleaseCheck({ nextOpensAt, serverTime }) {
  clearTimeout(releaseTimer);
  const delay = nextOpensAt - serverTime;
  if (delay > 0 && delay <= 2 ** 31 - 1) {
    releaseTimer = setTimeout(() => void loadPuzzles(), delay);
  }
}

async function loadPuzzles() {
  if (loadingCalendar) return;
  loadingCalendar = true;
  try {
    const previews = await localPreviews;
    const data = await api('/puzzles').catch(error => {
      if (!previews.length || (calendar && !calendar.previewOnly)) throw error;
      return { puzzles: [], nextOpensAt: null, serverTime: Date.now(), previewOnly: true };
    });
    const slots = indexPublishedPuzzles([...previews, ...data.puzzles]);
    calendar = { ...data, slots, receivedAt: performance.now() };
    scheduleReleaseCheck(data);
    const ids = new Set([...slots.values()].map(puzzle => puzzle.id));
    for (const [id, card] of cards) {
      if (!ids.has(id)) { card.remove(); cards.delete(id); }
    }
    for (const [day, puzzle] of slots) {
      const card = cards.get(puzzle.id) ?? addPuzzle(puzzle);
      putText(card.querySelector('.opens-at'), `${day} dicembre`);
      putText(card.querySelector('h2'), puzzle.title);
      putText(card.querySelector('.prompt'), puzzle.prompt);
    }
    message(status, '');
    renderCalendar();
  } catch (error) {
    status.hidden = false;
    message(status, error.message, true);
  } finally {
    loadingCalendar = false;
  }
}

menu.addEventListener('click', event => {
  const link = event.target.closest('a[data-puzzle]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.href !== link.href) history.pushState(null, '', link.href);
  renderCalendar({ focus: true });
});
window.addEventListener('popstate', () => renderCalendar());
window.addEventListener('pageshow', event => { if (event.persisted) void loadPuzzles(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) void loadPuzzles(); });
void loadPuzzles();
setInterval(renderCalendar, 1000);
setInterval(loadPuzzles, 15000);
