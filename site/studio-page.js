import { api, getSession, message, storeSession } from './client.js';
import { apiBase } from './config.js';
import { studioPuzzleId } from './calendar.js';
import { guestAvatarKey } from './avatar-options.js';
import { columns as roomColumns, rows as roomRows, entrance, cutoutSpot, witnessSpots, nearbyWitness, walkStudy } from './studio-world.js';

const $ = id => document.getElementById(id);
const puzzlePath = `/puzzles/${studioPuzzleId}`;
const status = $('study-status');
const scene = await api(`${puzzlePath}/studio`).catch(error => {
  message(status, error.message, error.status !== 404);
  return null;
});
const { facts = [], locations = [], suspects = [] } = scene ?? {};
const room = $('studio'), board = $('board'), interview = $('study-interview'), form = $('studio-answer');
const map = $('study-map'), player = $('study-player'), playerHead = $('study-player-head');
const talk = $('study-talk'), roomHint = $('study-nearby');
const playerMii = { id: 'you', name: 'Tu' };
const labels = new Map([['lie', 'Bugia'], ['truth', 'Verità'], ['doubt', 'Dubbio']]);
const notesKey = 'arkavvento.studio-hypotheses.v1';
const statementKey = (person, index) => `${person.id}:${index}`;
const notes = new Map(), columns = new Map(), heads = new Map(), portraits = new Map();
const people = new Map(suspects.map(person => [person.id, person]));
let speaking, position = entrance, lastStep = -Infinity;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function show(section, focus) {
  room.hidden = section !== room;
  board.hidden = section !== board;
  focus.focus({ preventScroll: true });
  section.scrollIntoView({ block: 'start' });
}

try {
  const saved = JSON.parse(localStorage.getItem(notesKey));
  for (const person of suspects) person.statements.forEach((_, index) => {
    const key = statementKey(person, index);
    if (labels.has(saved?.[key])) notes.set(key, saved[key]);
  });
} catch { /* An empty board if storage is unavailable or invalid. */ }

function saveNotes() {
  try { localStorage.setItem(notesKey, JSON.stringify(Object.fromEntries(notes))); }
  catch { /* The notes still work in this tab. */ }
}
function refreshProgress() {
  const count = suspects.filter(person => person.statements.every((_, index) => notes.has(statementKey(person, index)))).length;
  $('interview-progress').textContent = `Sospetti ascoltati: ${count} su ${suspects.length}`;
  for (const [id, { button, info }] of heads) {
    const person = people.get(id);
    const heard = person.statements.every((_, index) => notes.has(statementKey(person, index)));
    button.classList.toggle('is-heard', heard);
    info.textContent = heard ? 'Ascoltato' : '';
  }
}

function displayPortrait(target, person) {
  const url = portraits.get(person.id);
  target.classList.toggle('has-mii', Boolean(url));
  if (!url) {
    target.textContent = person.initial ?? person.name.charAt(0);
    return;
  }
  const image = el('img');
  image.src = url;
  image.alt = '';
  target.replaceChildren(image);
}
function guestAppearance() {
  try { return JSON.parse(localStorage.getItem(guestAvatarKey)); }
  catch { return null; }
}
async function profileAppearance(session) {
  if (!session) return null;
  try {
    const { appearance } = await api('/me/avatar', { session });
    return session === getSession() ? appearance : null;
  } catch { return null; }
}
async function paintCast() {
  const profile = profileAppearance(getSession());
  try {
    const { comicMii } = await import('./arkinator-comic-mii.js');
    function paintPlayer(appearance, source) {
      try {
        portraits.set(playerMii.id, comicMii(appearance).canvas.toDataURL());
        displayPortrait(playerHead, playerMii);
        player.dataset.avatarSource = source;
      } catch { /* The player can still walk with initials. */ }
    }
    const guest = guestAppearance();
    paintPlayer(guest, guest ? 'guest' : 'default');
    void profile.then(appearance => { if (appearance) paintPlayer(appearance, 'profile'); });
    for (const person of suspects) {
      if (!person.appearance) continue;
      await new Promise(resolve => requestAnimationFrame(resolve));
      try {
        portraits.set(person.id, comicMii(person.appearance).canvas.toDataURL());
        displayPortrait(heads.get(person.id).head, person);
        if (interview.open && speaking === person.id) displayPortrait($('interview-portrait'), person);
      } catch { /* A missing portrait does not make the suspect inaccessible. */ }
    }
  } catch { /* The initials remain usable if artwork cannot load. */ }
}
function place(node, tile) {
  node.style.left = `${(tile.x + .5) / roomColumns * 100}%`;
  node.style.top = `${(tile.y + .5) / roomRows * 100}%`;
  node.dataset.x = tile.x;
  node.dataset.y = tile.y;
}
function refreshNearby() {
  const near = nearbyWitness(position), target = people.get(near);
  for (const [id, { button }] of heads) button.classList.toggle('is-near', id === near);
  talk.disabled = !target;
  talk.textContent = target ? `Parla con ${target.name}` : 'Parla';
  const hint = target ? `${target.name} è accanto a te.` : 'Avvicinati a un sospetto.';
  if (roomHint.textContent !== hint) roomHint.textContent = hint;
}
function move(direction) {
  if (room.hidden || interview.open) return;
  const next = walkStudy(position, direction);
  if (next === position) return;
  position = next;
  place(player, position);
  refreshNearby();
}
function speak(person) {
  if (!person || room.hidden || interview.open) return;
  if (nearbyWitness(position) !== person.id) {
    roomHint.textContent = `Avvicinati al Mii di ${person.name} per parlare.`;
    return;
  }
  speaking = person.id;
  for (const [index] of person.statements.entries()) {
    const key = statementKey(person, index);
    if (!notes.has(key)) notes.set(key, 'doubt');
  }
  saveNotes();
  refreshProgress();
  $('interview-name').textContent = person.name;
  displayPortrait($('interview-portrait'), person);
  $('interview-statements').replaceChildren(...person.statements.map(text => {
    const item = el('li');
    item.append(el('q', text));
    return item;
  }));
  interview.showModal();
}

function refreshColumns() {
  for (const { list, empty } of columns.values()) empty.hidden = Boolean(list.children.length);
}
function noteCard(person, index, state) {
  const key = statementKey(person, index);
  const card = el('li', null, 'study-note');
  const select = el('select', null, 'study-state');
  for (const [id, label] of labels) select.add(new Option(label, id));
  select.value = state;
  select.setAttribute('aria-label', `Classifica la dichiarazione ${index + 1} di ${person.name}`);
  select.addEventListener('change', () => {
    notes.set(key, select.value);
    columns.get(select.value).list.append(card);
    refreshColumns();
    saveNotes();
    select.focus({ preventScroll: true });
    select.scrollIntoView({ block: 'nearest' });
  });
  card.dataset.statement = key;
  const speech = el('p');
  speech.append(el('q', person.statements[index]));
  card.append(el('strong', `${person.name} · ${index + 1}`), speech, select);
  return card;
}
function openBoard() {
  for (const { list } of columns.values()) list.replaceChildren();
  for (const person of suspects) person.statements.forEach((_, index) => {
    const state = notes.get(statementKey(person, index));
    if (state) columns.get(state).list.append(noteCard(person, index, state));
  });
  refreshColumns();
  show(board, $('board-title'));
}

$('search-locations').append(...locations.map(({ name }) => el('li', `${name}.`)));
$('facts').append(...facts.map(text => el('li', text)));
for (const [id, label] of labels) {
  const column = el('section', null, `study-column study-${id}`);
  const title = el('h4', label);
  title.id = `study-heading-${id}`;
  column.setAttribute('aria-labelledby', title.id);
  const list = el('ul', null, 'study-notes');
  list.id = `study-notes-${id}`;
  const empty = el('p', 'Nessuna dichiarazione.', 'study-empty');
  column.append(title, empty, list);
  columns.set(id, { list, empty });
  $('study-columns').append(column);
}
for (const person of suspects) {
  const button = el('button', null, 'study-person');
  button.dataset.suspect = person.id;
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', `Parla con ${person.name}`);
  const figure = el('span', null, 'study-figure');
  figure.setAttribute('aria-hidden', 'true');
  const head = el('span', null, 'study-head'), info = el('span', 'Parla', 'study-person-status');
  figure.append(el('span', null, 'study-body'), head);
  displayPortrait(head, person);
  button.append(figure, el('strong', person.name, 'study-person-name'), info);
  place(button, witnessSpots[person.id]);
  button.addEventListener('click', () => speak(person));
  heads.set(person.id, { button, head, info });
  $('study-cast').append(button);
  form.elements.culprit.add(new Option(person.name, person.id));
}
for (const { id, name } of locations) form.elements.location.add(new Option(name, id));
place($('study-cutout'), cutoutSpot);
place(player, position);
refreshProgress();
refreshNearby();
if (scene) {
  document.title = `${scene.title} · Arkavvento`;
  for (const [id, text] of [
    ['study-title', scene.title], ['study-setting', scene.setting], ['board-setting', scene.setting],
    ['studio-title', scene.roomTitle], ['study-introduction', scene.introduction], ['study-instructions', scene.instructions],
    ['study-context', scene.context], ['study-question', scene.question],
  ]) $(id).textContent = text;
  const cutout = $('study-cutout-image');
  cutout.alt = scene.cutout.alt;
  cutout.src = `${apiBase}/api${puzzlePath}/studio/image`;
  cutout.hidden = false;
  const credit = $('study-photo-credit');
  const author = el('a', `Foto di ${scene.cutout.artist}`), license = el('a', scene.cutout.license);
  author.href = scene.cutout.source;
  license.href = scene.cutout.licenseUrl;
  credit.append(author, ' · ', license, ' · adattata come cartonato (ritaglio e rimozione dello sfondo).');
  credit.hidden = false;
  $('study-preview').hidden = !scene.preview;
  status.hidden = true;
  room.hidden = false;
  void paintCast();
}

$('open-board').addEventListener('click', openBoard);
$('interview-board').addEventListener('click', () => { interview.close(); openBoard(); });
$('back-to-room').addEventListener('click', () => show(room, map));
talk.addEventListener('click', () => speak(people.get(nearbyWitness(position))));
for (const arrow of document.querySelectorAll('[data-walk]')) arrow.addEventListener('click', () => move(arrow.dataset.walk));
const keys = new Map([
  ['arrowup', 'north'], ['w', 'north'], ['arrowdown', 'south'], ['s', 'south'],
  ['arrowleft', 'west'], ['a', 'west'], ['arrowright', 'east'], ['d', 'east'],
]);
window.addEventListener('keydown', event => {
  if (room.hidden || interview.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase(), direction = keys.get(key);
  if (direction) {
    event.preventDefault();
    const now = performance.now();
    if (!event.repeat || now - lastStep >= 105) { lastStep = now; move(direction); }
  } else if (key === 'e' && !event.repeat) {
    event.preventDefault();
    speak(people.get(nearbyWitness(position)));
  }
});
const feedback = $('theory-feedback');
const submit = form.querySelector('button');
form.addEventListener('change', () => message(feedback, ''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!scene || submit.disabled) return;
  const session = getSession();
  const body = { culprit: form.elements.culprit.value, location: form.elements.location.value };
  submit.disabled = true;
  message(feedback, 'Verifica in corso…');
  try {
    const result = await api(`${puzzlePath}/attempts`, { method: 'POST', body, session });
    if (!result.correct) message(feedback, 'Questa ricostruzione non torna con tutte le informazioni certe. Rileggi le testimonianze e riprova.', true);
    else if (result.alreadySolved) message(feedback, 'Caso risolto! Avevi già risolto questo puzzle.');
    else if (result.awardedPoints) message(feedback, `Caso risolto! +${result.awardedPoints} punti.`);
    else if (scene.preview) message(feedback, 'Caso risolto! L’anteprima non assegna punti.');
    else if (result.saved) message(feedback, 'Caso risolto! Risultato salvato, ma la finestra dei punti è chiusa.');
    else message(feedback, 'Caso risolto! Stai giocando come ospite: il risultato non viene salvato.');
  } catch (error) {
    if (error.status === 401 && session === getSession()) storeSession(null);
    message(feedback, error.message, true);
  } finally { submit.disabled = false; }
});
