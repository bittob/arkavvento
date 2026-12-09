import { $, api, getSession, message, putText, storeSession } from './client.js';
import { apiBase } from './config.js';
import { mosaicPuzzleId } from './calendar.js';

const path = `/puzzles/${mosaicPuzzleId}`;
const status = $('mosaic-status'), reload = $('mosaic-reload'), start = $('mosaic-start');
const stage = $('mosaic-stage'), board = $('mosaic-board'), feedback = $('mosaic-feedback');
const undo = $('mosaic-undo'), reset = $('mosaic-reset'), retry = $('mosaic-retry');
const artwork = $('mosaic-reference-image'), finished = $('mosaic-finished'), win = $('mosaic-win');
const buttons = [], history = [];
let scene, placement, selected = null, phase = 'playing';

async function loadPuzzle() {
  reload.hidden = true;
  message(status, 'Caricamento del prologo…');
  try {
    scene = await api(`${path}/mosaic`);
    document.title = `${scene.title} · Arkavvento`;
    putText($('mosaic-title'), scene.title);
    putText($('mosaic-prologue-title'), scene.introTitle);
    putText($('mosaic-intro'), scene.introduction);
    if (scene.portrait) {
      const portrait = $('mosaic-portrait');
      portrait.addEventListener('load', () => {
        $('mosaic-emblem').hidden = true;
        portrait.hidden = false;
        const host = $('mosaic-host');
        host.src = portrait.src;
        host.hidden = false;
      }, { once: true });
      portrait.src = scene.portrait;
    }
    $('mosaic-prologue').hidden = false;
    $('mosaic-preview').hidden = !scene.preview;
    status.hidden = true;
  } catch (error) {
    message(status, error.message, true);
    reload.hidden = false;
  }
}

async function startPuzzle() {
  start.disabled = true;
  const progress = $('mosaic-start-status');
  message(progress, 'Preparazione delle tessere…');
  try {
    artwork.src = `${apiBase}/api${path}/mosaic/image`;
    await artwork.decode();
  } catch {
    message(progress, 'Non è stato possibile caricare il mosaico. Riprova.', true);
    start.disabled = false;
    return;
  }
  artwork.alt = finished.alt = scene.imageAlt;
  finished.src = artwork.src;
  board.style.setProperty('--mosaic-image', `url("${artwork.src}")`);
  board.style.setProperty('--image-ratio', `${artwork.naturalWidth} / ${artwork.naturalHeight}`);
  board.style.setProperty('--columns', scene.columns);
  board.style.setProperty('--rows', scene.rows);
  board.style.setProperty('--scale', `${scene.columns * 100}% ${scene.rows * 100}%`);
  putText($('mosaic-rules'), `Ricomponi le ${scene.tiles.length} tessere. Tocca due tessere per scambiarle di posto.`);
  scene.tiles.forEach((_, slot) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.tabIndex = slot === 0 ? 0 : -1;
    tile.className = 'mosaic-tile';
    tile.addEventListener('click', () => choose(slot));
    tile.addEventListener('focus', () => {
      for (const [index, button] of buttons.entries()) button.tabIndex = index === slot ? 0 : -1;
    });
    tile.addEventListener('keydown', event => moveFocus(event, slot));
    buttons.push(tile);
    board.append(tile);
  });
  restart();
  $('mosaic-prologue').hidden = true;
  stage.hidden = false;
  $('mosaic-stage-title').focus({ preventScroll: true });
  stage.scrollIntoView({ block: 'start' });
}

function moveFocus(event, slot) {
  const { columns } = scene, col = slot % columns;
  const next = { ArrowRight: col < columns - 1 ? slot + 1 : slot, ArrowLeft: col > 0 ? slot - 1 : slot,
    ArrowUp: slot >= columns ? slot - columns : slot, ArrowDown: slot + columns < buttons.length ? slot + columns : slot }[event.key];
  if (Number.isInteger(next)) {
    event.preventDefault();
    buttons[next].focus();
  } else if (event.key === 'Escape' && selected !== null) {
    selected = null;
    message(feedback, 'Selezione annullata.');
    draw();
  }
}

function draw() {
  const { columns, rows } = scene;
  const offset = (coordinate, slices) => coordinate * 100 / (slices - 1);
  buttons.forEach((button, slot) => {
    const fragment = scene.tiles[placement[slot]];
    button.style.backgroundPosition = `${offset(fragment % columns, columns)}% ${offset(Math.floor(fragment / columns), rows)}%`;
    button.setAttribute('aria-label', `Tessera ${placement[slot] + 1}: riga ${1 + Math.floor(slot / columns)}, colonna ${1 + slot % columns}`);
    button.setAttribute('aria-pressed', String(slot === selected));
    button.setAttribute('aria-disabled', String(phase === 'checking'));
  });
  putText($('mosaic-count'), history.length === 1 ? '1 scambio' : `${history.length} scambi`);
  board.hidden = phase === 'complete';
  finished.hidden = !board.hidden;
  undo.disabled = phase !== 'playing' || history.length === 0;
  reset.disabled = phase === 'checking' || history.length === 0;
}

function swap(first, second) {
  [placement[first], placement[second]] = [placement[second], placement[first]];
}

function choose(slot) {
  if (phase !== 'playing') return;
  if (selected === null) {
    selected = slot;
    message(feedback, 'Tessera selezionata: scegli quella con cui scambiarla.');
  } else if (selected === slot) {
    selected = null;
    message(feedback, 'Selezione annullata.');
  } else {
    swap(selected, slot);
    history.push([selected, slot]);
    selected = null;
    message(feedback, 'Tessere scambiate.');
  }
  retry.hidden = true;
  draw();
  if (placement.every((tile, position) => scene.tiles[tile] === position)) void verify();
}

function restart() {
  placement = scene.tiles.map((_, slot) => slot);
  selected = null;
  history.length = 0;
  phase = 'playing';
  retry.hidden = true;
  message(feedback, '');
  draw();
}

async function verify() {
  phase = 'checking';
  retry.hidden = true;
  draw();
  message(feedback, 'Controllo del mosaico…');
  const session = getSession();
  try {
    const result = await api(`${path}/attempts`, { method: 'POST', body: { placement }, session });
    if (!result.correct) throw new Error('L’ordine delle tessere non è più aggiornato. Ricarica la pagina per riprovare.');
    phase = 'complete';
    putText($('mosaic-points'), scene.preview ? 'Anteprima locale: questa prova non assegna punti.' :
      result.awardedPoints ? `+${result.awardedPoints} punti in classifica.` : result.alreadySolved
        ? 'Avevi già completato questo puzzle.' : result.saved
          ? 'Soluzione salvata. La finestra per fare punti è chiusa.' : 'Come ospite puoi giocare, ma il risultato non viene salvato.');
    message(feedback, 'Mosaico completato!');
    win.showModal();
  } catch (error) {
    phase = 'playing';
    if (error.status === 401 && session === getSession()) {
      storeSession(null);
      message(feedback, 'Sessione scaduta. Accedi di nuovo o riprova come ospite.', true);
    } else message(feedback, error.message, true);
    retry.hidden = false;
  }
  draw();
}

reload.addEventListener('click', loadPuzzle);
start.addEventListener('click', startPuzzle);
undo.addEventListener('click', () => {
  if (!history.length || phase !== 'playing') return;
  swap(...history.pop());
  selected = null;
  retry.hidden = true;
  message(feedback, 'Ultimo scambio annullato.');
  draw();
  if (undo.disabled) buttons[0].focus();
});
reset.addEventListener('click', () => {
  if (phase === 'checking') return;
  restart();
  buttons[0].focus();
  message(feedback, 'Tessere riportate alla posizione iniziale.');
});
retry.addEventListener('click', verify);
win.addEventListener('close', () => $('mosaic-stage-title').focus());
void loadPuzzle();
