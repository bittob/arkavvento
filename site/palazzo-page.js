import { $, api, getSession, message, putText, storeSession } from './client.js';
import { palacePuzzleId } from './calendar.js';
import { columns, rows, entry, table, keys, walls, nearby, walkPalace } from './palazzo-world.js';

const path = `/puzzles/${palacePuzzleId}/palace`;
const status = $('palace-status'), reload = $('palace-reload'), prologue = $('palace-prologue');
const cinematic = $('palace-cinematic'), skip = $('palace-skip'), room = $('palace-room'), map = $('palace-map');
const discovery = $('palace-discovery'), keyProp = $('palace-keys'), logoMessage = $('palace-logo-message');
const note = $('palace-note'), dial = $('palace-dial'), win = $('palace-win');
const interact = $('palace-interact'), safe = $('palace-safe'), unlock = $('palace-unlock'), resetDial = $('palace-reset-dial');
const roomMessage = $('palace-room-feedback'), dialMessage = $('palace-dial-feedback');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const duo = () => `Aut e ${scene.partnerName || 'la complice'}`;
let scene, run, session, entranceTimer, crossing = false, opened = false, loadingInteraction = false, position = entry, unlockedWall;
let dialSpec, rotations = [0, 0, 0], wheels = [], lastMove = 0;

function reveal(section, focus) {
  section.hidden = false;
  focus.focus({ preventScroll: true });
  section.scrollIntoView({ block: 'start' });
}

async function paintCast() {
  try {
    const { comicMii } = await import('./arkinator-comic-mii.js');
    for (const who of ['aut', 'partner']) {
      if (!scene[who]) continue;
      const portrait = comicMii(scene[who]).canvas.toDataURL();
      for (const node of document.querySelectorAll(`[data-face="${who}"]`)) {
        node.style.backgroundImage = `url("${portrait}")`;
        node.classList.add('has-portrait');
        putText(node, '');
      }
    }
  } catch { /* The room can still be played without rendered portraits. */ }
}

async function loadPuzzle() {
  reload.hidden = true;
  message(status, 'Caricamento del prologo…');
  try {
    scene = await api(path);
    document.title = `${scene.title} · Arkavvento`;
    putText($('palace-title'), scene.title);
    putText($('palace-prologue-title'), scene.introTitle);
    putText($('palace-intro'), scene.introduction);
    const partnerName = scene.partnerName || 'Complice';
    putText($('palace-partner-name'), partnerName);
    putText($('palace-partner-tag'), partnerName);
    putText($('palace-start-label'), `Segui ${duo()}`);
    for (const node of document.querySelectorAll('[data-face="partner"]')) putText(node, partnerName.charAt(0));
    putText($('palace-scene-caption'), `${duo()} attraversano il cortile. Il portone è aperto.`);
    $('palace-preview').hidden = !scene.preview;
    prologue.hidden = false;
    status.hidden = true;
    void paintCast();
  } catch (error) {
    message(status, error.message, true);
    reload.hidden = false;
  }
}

async function finishCinematic() {
  if (cinematic.hidden || skip.disabled) return;
  clearTimeout(entranceTimer);
  if (crossing) {
    cinematic.hidden = true;
    reveal(room, map);
    refreshInteraction();
    return;
  }
  const enteredSession = getSession(), feedback = $('palace-scene-feedback');
  skip.disabled = true;
  message(feedback, 'Ingresso nel salone…');
  try {
    const result = await api(`${path}/runs`, { method: 'POST', session: enteredSession });
    run = result.id;
    session = enteredSession;
    place($('palace-table'), table);
    place(keyProp, keys);
    place($('palace-aut'), position);
    place($('palace-complice'), { x: position.x - 1, y: position.y });
    crossing = true;
    cinematic.classList.add('is-entering');
    putText($('palace-scene-title'), 'Dentro il portone');
    putText($('palace-scene-caption'), `${duo()} entrano nel palazzo.`);
    putText(skip, 'Salta la scena');
    message(feedback, '');
    reveal(cinematic, $('palace-scene-title'));
    entranceTimer = setTimeout(finishCinematic, reducedMotion.matches ? 650 : 1350);
  } catch (error) {
    message(feedback, explain(error, enteredSession), true);
    putText(skip, 'Riprova a entrare');
    skip.focus({ preventScroll: true });
  } finally {
    skip.disabled = false;
  }
}

function explain(error, activeSession) {
  if (error.status !== 401 || !activeSession) return error.message;
  if (activeSession === getSession()) storeSession(null);
  return 'Sessione scaduta. Accedi di nuovo dal profilo e riparti dal portone.';
}

function noteAnswerForm(handler) {
  const form = $('palace-note-form'), feedback = $('palace-note-feedback');
  const submit = form.querySelector('button');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const answer = form.elements.answer.value.trim();
    if (!answer) return message(feedback, 'Scrivi la risposta.', true);
    submit.disabled = true;
    message(feedback, 'Verifica in corso…');
    try { await handler(answer, feedback); }
    catch (error) { message(feedback, explain(error, session), true); }
    finally { submit.disabled = false; }
  });
}

const runPath = action => `${path}/runs/${run}/${action}`;
function place(element, { x, y }) {
  element.style.left = `${(x + .5) / columns * 100}%`;
  element.style.top = `${(y + .5) / rows * 100}%`;
}
function refreshInteraction() {
  const target = nearby(position, unlockedWall);
  interact.disabled = loadingInteraction || opened || !target;
  putText(interact, { table: 'Leggi il biglietto', safe: 'Esamina la cassaforte', keys: 'Esamina le chiavi', logo: 'Esamina il logo' }[target] ?? 'Esamina');
}
function move(direction) {
  if (room.hidden || loadingInteraction || document.querySelector('dialog[open]')) return;
  const next = walkPalace(position, direction);
  if (next === position) return;
  putText(logoMessage, '');
  place($('palace-complice'), position);
  place($('palace-aut'), next);
  position = next;
  refreshInteraction();
}

noteAnswerForm(async (answer, feedback) => {
  const result = await api(runPath('direction'), { method: 'POST', body: { answer }, session });
  if (!result.correct) return message(feedback, 'Il messaggio non è esatto. Trascrivi tutte le parole.', true);
  unlockedWall = result.wall;
  const letter = [...map.querySelectorAll('.palace-wall')].find(label => label.textContent === unlockedWall);
  letter?.classList.add('is-target');
  place(safe, walls[unlockedWall]);
  safe.hidden = false;
  const direction = { N: 'nord', E: 'est', S: 'sud' }[unlockedWall];
  putText($('palace-goal'), `La cassaforte è a ${direction}. Cerca la parete con la lettera ${unlockedWall}.`);
  message(feedback, '');
  note.close();
});

function examineKeys() {
  putText(logoMessage, '');
  putText(discovery, scene.discoveries.keys);
}
function examineLogo() {
  putText(discovery, '');
  putText(logoMessage, scene.discoveries.logo);
}

async function examine() {
  const target = nearby(position, unlockedWall);
  if (!target || room.hidden || opened || loadingInteraction || document.querySelector('dialog[open]')) return;
  if (target === 'keys') return examineKeys();
  if (target === 'logo') return examineLogo();
  putText(logoMessage, '');
  loadingInteraction = true;
  refreshInteraction();
  message(roomMessage, '');
  try {
    if (target === 'safe') {
      if (!dialSpec) makeDials(await api(runPath('dial'), { session }));
      dial.showModal();
    } else {
      const clue = await api(runPath('table'), { session });
      putText($('palace-note-signature'), clue.signature);
      putText($('palace-note-code'), clue.ciphertext);
      putText($('palace-note-hint'), clue.hint);
      note.showModal();
    }
  } catch (error) {
    message(roomMessage, explain(error, session), true);
  } finally {
    loadingInteraction = false;
    refreshInteraction();
  }
}

function makeDials(spec) {
  dialSpec = spec;
  const numerals = ['I', 'II', 'III'];
  wheels = spec.start.map((_, index) => {
    const unit = document.createElement('div'), label = document.createElement('p');
    const wheel = document.createElement('div'), spin = document.createElement('div'), button = document.createElement('button');
    unit.className = 'palace-dial-unit';
    wheel.className = 'palace-wheel';
    wheel.setAttribute('aria-hidden', 'true');
    spin.className = 'palace-spin';
    putText(label, `${numerals[index]} · ${spec.symbols[spec.target[index]]}`);
    spec.symbols.forEach((symbol, i) => {
      const token = document.createElement('span'), angle = 2 * Math.PI * i / spec.symbols.length;
      putText(token, symbol);
      token.style.left = `${50 + 34 * Math.sin(angle)}%`;
      token.style.top = `${50 - 34 * Math.cos(angle)}%`;
      spin.append(token);
    });
    button.type = 'button';
    putText(button, `Gira ${numerals[index]}`);
    button.addEventListener('click', () => {
      if (unlock.disabled) return;
      rotations[index]++;
      message(dialMessage, '');
      drawDials();
    });
    wheel.append(spin);
    unit.append(label, wheel, button);
    $('palace-dials').append(unit);
    return { spin, button, label: numerals[index] };
  });
  drawDials();
}
function drawDials() {
  const { symbols, start, target } = dialSpec;
  wheels.forEach(({ spin, button, label }, i) => {
    const shift = start[i] + rotations[i] + rotations[(i + 2) % 3];
    spin.style.setProperty('--angle', `${-360 * shift / symbols.length}deg`);
    button.setAttribute('aria-label', `Gira rotella ${label}. Simbolo sotto la freccia: ${symbols[shift % symbols.length]}. Obiettivo: ${symbols[target[i]]}.`);
    button.disabled = unlock.disabled;
  });
  resetDial.disabled = unlock.disabled;
}
async function openSafe() {
  if (unlock.disabled || opened) return;
  unlock.disabled = true;
  drawDials();
  message(dialMessage, 'Controllo dei simboli…');
  try {
    const turns = rotations.map(steps => steps % dialSpec.symbols.length);
    const result = await api(runPath('open'), { method: 'POST', body: { turns }, session });
    if (!result.correct) return message(dialMessage, 'La cassaforte è ancora chiusa. Controlla i simboli sotto le frecce.', true);
    opened = true;
    safe.classList.add('is-open');
    putText($('palace-goal'), 'La cassaforte è aperta. Avete recuperato il documento!');
    putText($('palace-prize'), result.prize.title);
    $('palace-prize-entries').replaceChildren(...result.prize.entries.map(entry => {
      const item = document.createElement('li');
      putText(item, entry);
      return item;
    }));
    putText($('palace-points'), scene.preview ? 'Anteprima locale: questa prova non assegna punti.' :
      result.awardedPoints ? `+${result.awardedPoints} punti in classifica.` : result.alreadySolved
        ? 'Avevi già completato questo puzzle.' : result.saved
          ? 'Soluzione salvata. La finestra per fare punti è chiusa.' : 'Come ospite puoi giocare, ma il risultato non viene salvato.');
    dial.close();
    win.showModal();
  } catch (error) {
    message(dialMessage, explain(error, session), true);
  } finally {
    unlock.disabled = false;
    drawDials();
    refreshInteraction();
  }
}

reload.addEventListener('click', loadPuzzle);
$('palace-start').addEventListener('click', () => {
  prologue.hidden = true;
  reveal(cinematic, $('palace-scene-title'));
  entranceTimer = setTimeout(finishCinematic, reducedMotion.matches ? 1000 : 2800);
});
skip.addEventListener('click', finishCinematic);
$('palace-logo').addEventListener('click', examineLogo);
keyProp.addEventListener('click', examineKeys);
for (const button of document.querySelectorAll('[data-step]')) button.addEventListener('click', () => move(button.dataset.step));
interact.addEventListener('click', examine);
unlock.addEventListener('click', openSafe);
resetDial.addEventListener('click', () => { rotations = [0, 0, 0]; message(dialMessage, 'Rotelle azzerate.'); drawDials(); });
for (const dialog of [note, dial, win]) dialog.addEventListener('close', () => {
  if (win.open) return;
  refreshInteraction();
  (interact.disabled ? map : interact).focus({ preventScroll: true });
});
const keyDirections = { arrowup: 'north', w: 'north', arrowdown: 'south', s: 'south', arrowleft: 'west', a: 'west', arrowright: 'east', d: 'east' };
window.addEventListener('keydown', event => {
  if (room.hidden || document.querySelector('dialog[open]') || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase(), direction = keyDirections[key];
  if (direction) {
    event.preventDefault();
    if (!event.repeat || performance.now() - lastMove > 110) {
      lastMove = performance.now();
      move(direction);
    }
  } else if (key === 'e' || (key === 'enter' && event.target === map)) {
    event.preventDefault();
    if (!event.repeat) void examine();
  }
});
void loadPuzzle();
