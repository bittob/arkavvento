import { $, api, getSession, message, storeSession } from './client.js';
import { briscolaPuzzleId } from './calendar.js';
import { deck, seats } from './briscola-cards.js';
import { makeCard } from './briscola-art.js';
import { guestAvatarKey } from './avatar-options.js';

const endpoint = `/puzzles/${briscolaPuzzleId}/games`;
const status = $('briscola-status');
const intro = $('briscola-intro');
const enter = $('briscola-start');
const hand = $('briscola-hand');
const partner = $('briscola-partner');
const box = $('briscola-box');
const ticket = $('briscola-ticket');
const resultDialog = $('briscola-result');
const reload = $('briscola-reload');
const review = $('briscola-review');
const nextButton = $('briscola-next');
const slots = [...document.querySelectorAll('.trick-slot')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let game, session, bonusThisGame = 0;
let busy = false, ticketBusy = false, prologueLoaded = false;
let resumeReview;
const lastTicketKey = 'arkavvento.briscola-last-ticket.v1';
let previousTicket = null;
try { previousTicket = localStorage.getItem(lastTicketKey); }
catch { /* Remember the previous ticket in this tab instead. */ }

function post(path, body) {
  return api(path, { method: 'POST', body, session });
}

function showError(error) {
  if (error.status === 401 && session === getSession()) storeSession(null);
  message(status, error.message, true);
}

function wait(ms) {
  return reducedMotion.matches ? Promise.resolve() : new Promise(resolve => setTimeout(resolve, ms));
}

function updateControls() {
  box.disabled = !game || game.finished || ticketBusy || (busy && !resumeReview);
  nextButton.disabled = ticketBusy;
  reload.disabled = busy || ticketBusy;
  enter.disabled = busy || ticketBusy;
  for (const button of hand.querySelectorAll('button')) button.disabled = busy || ticketBusy;
}

function setBusy(value) {
  busy = value;
  updateControls();
}

function showScores([melia, abi]) {
  $('briscola-score-melia').textContent = melia;
  $('briscola-score-abi').textContent = abi;
}

function showBacks(target, count) {
  target.setAttribute('aria-label', `${count} carte coperte`);
  target.setAttribute('role', 'img');
  target.replaceChildren(...Array.from({ length: count }, () => document.createElement('i')));
}

function showHands({ hand: own, partner: visible, counts, pool, known }) {
  const cards = own.map(id => {
    const button = makeCard(id, true);
    button.disabled = busy || ticketBusy;
    button.addEventListener('click', () => void play(id));
    return button;
  });
  hand.replaceChildren(...cards);
  partner.replaceChildren(...visible.map(id => {
    const figure = document.createElement('span');
    const suit = document.createElement('small');
    figure.className = 'briscola-partner-card';
    suit.className = 'briscola-suit-label';
    suit.setAttribute('aria-hidden', 'true');
    suit.textContent = deck[id].suit;
    figure.append(makeCard(id), suit);
    return figure;
  }));
  showBacks($('briscola-abi-cards'), counts[1]);
  showBacks($('briscola-zio-cards'), counts[3] - Number(Boolean(known)));
  const revealed = $('briscola-zio-known');
  if (known) {
    const face = makeCard(known);
    const label = `${deck[known].name}, carta di briscola scoperta di Zio Sciortino`;
    face.setAttribute('aria-label', label);
    face.title = label;
    revealed.replaceChildren(face);
  } else revealed.replaceChildren();
  $('briscola-pool').replaceChildren(...pool.map(id => {
    const item = document.createElement('li');
    item.textContent = deck[id].name;
    return item;
  }));
  $('briscola-pool-empty').hidden = pool.length > 0;
}

function clearTrick() {
  for (const slot of slots) {
    slot.replaceChildren();
    slot.classList.remove('is-winner');
  }
}

function showPlay({ seat, card }) {
  const art = makeCard(card);
  art.setAttribute('aria-label', `${seats[seat]}: ${deck[card].name}`);
  slots[seat].replaceChildren(art);
}

function reviewTrick(final) {
  return new Promise(resolve => {
    resumeReview = resolve;
    nextButton.textContent = final ? 'Vedi risultato' : 'Prossimo turno';
    review.hidden = false;
    updateControls();
    nextButton.focus();
  });
}

async function animate(next) {
  // Update the hands as each play appears, not with cards from an as-yet unseen trick.
  const visible = { hand: game.hand, partner: game.partner, counts: [...game.counts], pool: game.pool, known: game.known };
  for (const [index, event] of next.events.entries()) {
    if (event.type === 'play') {
      showPlay(event);
      const { card, seat } = event;
      visible.counts[seat]--;
      if (seat === 0) visible.hand = visible.hand.filter(id => id !== card);
      else if (seat === 2) visible.partner = visible.partner.filter(id => id !== card);
      else {
        visible.pool = visible.pool.filter(id => id !== card);
        if (visible.known === card) visible.known = null;
      }
      showHands(visible);
      message(status, seat === 0 ? `Hai giocato ${deck[card].name}.` : `${seats[seat]} gioca ${deck[card].name}.`);
      await wait(360);
    } else {
      showScores(event.scores);
      slots[event.winner].classList.add('is-winner');
      const who = event.winner === 0 ? 'Hai preso' : `${seats[event.winner]} prende`;
      message(status, `${who} ${event.taken} ${event.taken === 1 ? 'punto' : 'punti'}.`);
      const final = next.finished && index === next.events.length - 1;
      await reviewTrick(final);
      if (!final) clearTrick();
    }
  }
}

nextButton.addEventListener('click', () => {
  if (!resumeReview || ticketBusy) return;
  const resume = resumeReview;
  resumeReview = undefined;
  review.hidden = true;
  updateControls();
  resume();
});

async function loadWinnerAppearance(profileSession) {
  if (profileSession) {
    try {
      const { appearance } = await api('/me/avatar', { session: profileSession });
      if (appearance) return appearance;
    } catch { /* Use the local Mii if the profile cannot be reached. */ }
  }
  try { return JSON.parse(localStorage.getItem(guestAvatarKey)); }
  catch { return null; }
}

async function showVictoryPhoto(cast) {
  const canvas = $('briscola-victory-canvas');
  const fallback = $('briscola-victory-fallback');
  const progress = $('briscola-victory-status');
  let photo;
  try {
    if (cast) {
      const [{ renderBriscolaVictory }, user] = await Promise.all([import('./briscola-victory.js'), loadWinnerAppearance(session)]);
      if (await renderBriscolaVictory(canvas, { ...cast, user })) photo = canvas;
    }
  } catch { /* Use the static photo only if we cannot render the personalized one. */ }
  if (!photo) {
    try {
      fallback.src = fallback.dataset.src;
      await fallback.decode();
      photo = fallback;
    } catch {
      message(progress, 'La foto non è disponibile.');
      return;
    }
  }
  progress.hidden = true;
  photo.hidden = false;
}

function showResult({ scores: [melia, abi], result, victoryCast }) {
  const win = melia > abi;
  message(status, `Partita conclusa: Team Melia ${melia} – ${abi} Team Abi.`);
  $('briscola-result-title').textContent = win ? 'Complimenti, hai vinto!' : melia === abi ? 'Pareggio, riprova!' : 'Peccato, riprova!';
  $('briscola-final-score').textContent = `Team Melia ${melia} – ${abi} Team Abi`;
  let points = '';
  if (win && result.awardedPoints) points = `+${result.awardedPoints} punti in classifica per la vittoria.`;
  else if (win && result.alreadySolved) points = 'Avevi già registrato un risultato per questo puzzle.';
  else if (win && result.saved) points = 'Risultato salvato in allenamento, senza punti.';
  else if (win) points = 'Come ospite puoi giocare, ma il risultato non entra in classifica.';
  if (bonusThisGame) points = `${points} +${bonusThisGame} punti bonus dalla scatola.`.trim();
  message($('briscola-final-points'), points);
  $('briscola-calendar').hidden = !win;
  $('briscola-restart').hidden = win;
  $('briscola-result-kicker').textContent = win ? 'Team Melia · Vittoria' : 'Fine partita';
  $('briscola-victory').hidden = !win;
  resultDialog.classList.toggle('has-victory-photo', win);
  if (!resultDialog.open) resultDialog.showModal();
  if (win) void showVictoryPhoto(victoryCast);
}

async function loadPrologue() {
  if (busy) return;
  setBusy(true);
  reload.hidden = true;
  status.hidden = false;
  message(status, 'Caricamento del prologo…');
  try {
    const { story } = await api(`/puzzles/${briscolaPuzzleId}/briscola`);
    $('briscola-story').replaceChildren(...story.map(line => {
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    }));
    prologueLoaded = true;
    intro.hidden = false;
    status.hidden = true;
  } catch (error) {
    showError(error);
    reload.hidden = false;
  } finally {
    setBusy(false);
  }
}

async function start() {
  if (busy || ticketBusy) return;
  setBusy(true);
  const previous = game?.id;
  const fromIntro = !intro.hidden;
  session = getSession();
  status.hidden = false;
  message(status, 'Preparazione del tavolo…');
  reload.hidden = true;
  try {
    game = await post(endpoint, { previous });
    bonusThisGame = 0;
    clearTrick();
    showScores(game.scores);
    showHands(game);
    intro.hidden = true;
    $('briscola-game').hidden = false;
    message(status, 'Inizi tu: scegli una delle tue carte.');
    const afterResult = resultDialog.open;
    if (afterResult) resultDialog.close();
    if (afterResult || fromIntro) {
      setBusy(false);
      hand.querySelector('button')?.focus({ preventScroll: true });
    }
  } catch (error) {
    if (resultDialog.open) resultDialog.close();
    $('briscola-game').hidden = true;
    showError(error);
    reload.hidden = fromIntro;
  } finally {
    setBusy(false);
  }
}

async function play(card) {
  if (!game || game.finished || busy || ticketBusy) return;
  const restoreFocus = hand.contains(document.activeElement);
  setBusy(true);
  message(status, 'La mano è in corso…');
  try {
    const next = await post(`${endpoint}/${game.id}/play`, { card, turn: game.turn });
    await animate(next);
    game = next;
    showScores(next.scores);
    showHands(next);
    if (next.finished) showResult(next);
    else message(status, 'Tocca a te: scegli una carta.');
  } catch (error) {
    showError(error);
    reload.hidden = error.status !== 404 && error.status !== 401;
  } finally {
    setBusy(false);
    if (restoreFocus && !resultDialog.open) hand.querySelector('button')?.focus({ preventScroll: true });
  }
}

box.addEventListener('click', async () => {
  if (box.disabled) return;
  ticketBusy = true;
  updateControls();
  try {
    const { ticket: question, awardedPoints, alreadyClaimed, practice, saved } = await post(`${endpoint}/${game.id}/ticket`, { previousTicket });
    if (question) {
      previousTicket = question;
      try { localStorage.setItem(lastTicketKey, question); }
      catch { /* The current tab still remembers it. */ }
    }
    bonusThisGame += awardedPoints;
    $('briscola-question').textContent = question ?? 'Non c’è ancora una domanda su questo bigliettino.';
    const feedback = awardedPoints ? `+${awardedPoints} punti bonus in classifica!` : alreadyClaimed ? 'Hai già ricevuto il bonus della scatola.'
      : practice ? 'In allenamento il bigliettino non assegna punti.' : !saved ? 'Accedi al tuo profilo per ottenere il bonus quando il puzzle è in corso.' : '';
    message($('briscola-bonus'), feedback);
    ticket.showModal();
  } catch (error) {
    showError(error);
    reload.hidden = error.status !== 404 && error.status !== 401;
  } finally {
    ticketBusy = false;
    updateControls();
  }
});
$('briscola-ticket-close').addEventListener('click', () => ticket.close());
ticket.addEventListener('close', () => box.focus({ preventScroll: true }));
resultDialog.addEventListener('cancel', event => event.preventDefault());
$('briscola-restart').addEventListener('click', () => void start());
enter.addEventListener('click', () => void start());
reload.addEventListener('click', () => void (prologueLoaded ? start() : loadPrologue()));
void loadPrologue();
