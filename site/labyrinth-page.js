import { $, api, getSession, message } from './client.js';
import { isLocalDev } from './config.js';
import { accessoryColorHex, avatarAccessories, avatarColorHex, avatarWithDefaults, guestAvatarKey, mustacheKeys, randomAvatar } from './avatar-options.js';
import { createLabyrinth, directions as compass, mazeRouteLimit, shuffleMazeGuards, startWalk, stepInLabyrinth, tilePoint, visibleGuardTiles } from './labyrinth.js';
import { setupEncounter } from './labyrinth-encounter.js';
import { materializeProject, readMazeProject } from './labyrinth-project.js';
import { mazePuzzleId } from './calendar.js';

const keys = Object.freeze({
  arrowup: 'north', w: 'north', arrowright: 'east', d: 'east',
  arrowdown: 'south', s: 'south', arrowleft: 'west', a: 'west',
});
const canvas = $('maze-view');
const directions = [...$('maze-directions').querySelectorAll('button')];
const status = $('maze-status');
const scoreStatus = $('maze-score-status');
const retryScore = $('maze-retry-score');
const resultDialog = $('maze-result');
const showResult = $('maze-show-result');
const markers = $('maze-map-miis');
const encounter = setupEncounter($('maze-encounter'));
const requestedMode = new URLSearchParams(location.search).get('modo');
const mode = requestedMode === 'progetto' && !isLocalDev ? null : requestedMode;
const calendarMode = mode !== 'progetto' && mode !== 'casuale';
let scene, maze, walk, appearance, authoredMaze;
let moving = false, lost = false;
let lastBump, route, spotted;

async function loadAppearance() {
  let guest;
  try { guest = JSON.parse(localStorage.getItem(guestAvatarKey)); } catch { /* optional local draft */ }
  const session = getSession();
  if (session) {
    try {
      const { appearance } = await api('/me/avatar', { session });
      if (appearance) return { appearance };
    } catch (error) {
      const hint = error.status === 401 ? 'Accedi di nuovo al profilo per usare il personaggio che hai salvato.' : 'Non riesco a caricare il personaggio del profilo.';
      return { appearance: avatarWithDefaults(guest), hint: `${hint} Per questa partita uso ${guest ? 'quello salvato su questo browser' : 'quello predefinito'}.` };
    }
  }
  return { appearance: avatarWithDefaults(guest) };
}

function showMap() {
  const coords = tile => {
    const { x, z } = tilePoint(maze, tile);
    return `${x} ${z}`;
  };
  $('maze-trail').setAttribute('d', [...walk.edges.values()].map(([a, b]) => `M${coords(a)}L${coords(b)}`).join(''));
  const { x, z } = tilePoint(maze, walk.position);
  $('maze-map-player').setAttribute('cx', x);
  $('maze-map-player').setAttribute('cy', z);
  for (const tile of visibleGuardTiles(maze, walk.position)) {
    if (spotted.has(tile)) continue;
    spotted.add(tile);
    const guard = maze.blockers.get(tile);
    showGuard(tile, guard.appearance ?? randomAvatar(guard.seed));
  }
}

function svg(tag, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function showGuard(tile, look) {
  const { x, z } = tilePoint(maze, tile);
  const marker = svg('g', { transform: `translate(${x} ${z}) scale(.056)`, 'data-mii-tile': tile });
  const title = svg('title', {});
  title.textContent = maze.blockers.get(tile)?.name ?? 'Mii avvistato';
  const ink = ['copper', 'cocoa', 'ebony'].includes(look.skin) ? '#fff1d8' : '#38291f';
  const accessories = avatarAccessories(look);
  const masked = accessories.includes('balaclava');
  const skull = accessories.includes('skullMask');
  const shades = accessories.find(key => ['aviator', 'wayfarer', 'sunglasses'].includes(key));
  const mustache = accessories.find(key => mustacheKeys.includes(key));
  const skin = avatarColorHex('skin', look.skin);
  marker.append(
    title,
    svg('circle', { r: 11.5, fill: '#fff4db', stroke: '#704323', 'stroke-width': 1.6 }),
    svg('ellipse', { cy: 1, rx: 7.5, ry: 8.2, fill: masked ? accessoryColorHex(look, 'balaclava') : skin }),
  );
  if (masked) marker.append(
    svg('rect', { x: -5.7, y: -.45, width: 11.4, height: 4.2, rx: 1.5, fill: skin }),
    svg('ellipse', { cy: 5.4, rx: 2.6, ry: 1.3, fill: skin }),
  );
  if (!masked && look.hair !== 'bald') marker.append(svg('path', {
    d: 'M-7.8-.7C-7.7-10 7.7-10 7.8-.7Q3.8-1 1-4.1Q-2.7-.6-7.8-.7Z', fill: avatarColorHex('hairColor', look.hairColor),
  }));
  marker.append(
    svg('circle', { cx: -3, cy: 1.5, r: 1.35, fill: ink }),
    svg('circle', { cx: 3, cy: 1.5, r: 1.35, fill: ink }),
    svg('path', { d: 'M-2 5Q0 6.3 2 5', fill: 'none', stroke: ink, 'stroke-width': 1.25, 'stroke-linecap': 'round' }),
  );
  if (mustache && !masked && !skull) marker.append(svg('path', {
    d: 'M-4 4.6Q-2.3 2.7 0 3.6Q2.3 2.7 4 4.6Q2 4.3 0 4.5Q-2 4.3-4 4.6Z', fill: accessoryColorHex(look, mustache),
  }));
  if (skull) marker.append(
    svg('path', { d: 'M-9.2 1Q-8-6-2-8.4L-3-9.2L2-10.1L1-8.5Q8-6 9.2 1Q10 9 0 10Q-10 9-9.2 1Z', fill: '#17121a' }),
    svg('path', { d: 'M-7 2Q-5.8-6.7 0-6.7Q5.8-6.7 7 2Q7.5 6 3 6L2.9 8.4H-2.9L-3 6Q-7.5 6-7 2Z', fill: accessoryColorHex(look, 'skullMask') }),
    ...[-3,3].flatMap(cx => [svg('circle', { cx, cy: 1.3, r: 2.1, fill: '#17121a' }), svg('circle', { cx, cy: 1.3, r: 1, fill: '#c6e244' })]),
    svg('path', { d: 'M-1 5L0 3.25L1 5ZM0 6.65V8.35', fill: '#17121a', stroke: '#17121a', 'stroke-width': .6 }),
  );
  if (shades) marker.append(svg('path', {
    d: 'M-7-1L-1-.5L-.5.3H.5L1-.5L7-1L6.45 2.6Q4.3 4.7 1.2 3L.4 1.4H-.4L-1.2 3Q-4.3 4.7-6.45 2.6Z', fill: '#243631', stroke: accessoryColorHex(look, shades), 'stroke-width': .8,
  }));
  markers.append(marker);
}

async function submitResult() {
  if (!walk.won) return;
  if (!calendarMode) {
    message(scoreStatus, 'Questa modalità non assegna punti in classifica.');
    return;
  }
  const finished = walk;
  retryScore.hidden = true;
  const session = getSession();
  if (!session) {
    message(scoreStatus, 'Come ospite puoi giocare, ma il risultato non entra in classifica.');
    return;
  }
  if (route.length > mazeRouteLimit) {
    message(scoreStatus, 'Il percorso è troppo lungo per essere salvato.', true);
    return;
  }
  message(scoreStatus, 'Salvataggio del risultato…');
  try {
    const result = await api(`/puzzles/${mazePuzzleId}/attempts`, { method: 'POST', body: { route }, session });
    if (walk !== finished) return;
    if (result.alreadySolved) message(scoreStatus, 'Hai già registrato un risultato per questo puzzle.');
    else if (result.awardedPoints) message(scoreStatus, `+${result.awardedPoints} punti in classifica!`);
    else message(scoreStatus, 'Risultato salvato in allenamento, senza punti.');
  } catch (error) {
    if (walk !== finished) return;
    message(scoreStatus, error.message, true);
    retryScore.hidden = Boolean(error.status && error.status < 500);
  }
}

function reset() {
  encounter.stop();
  lastBump = null;
  maze = authoredMaze ? (calendarMode ? shuffleMazeGuards(authoredMaze) : authoredMaze) : createLabyrinth();
  walk = startWalk(maze);
  route = '';
  spotted = new Set();
  retryScore.hidden = true;
  showResult.hidden = true;
  if (resultDialog.open) resultDialog.close();
  message(scoreStatus, '');
  moving = false;
  markers.replaceChildren();
  $('maze-map').setAttribute('viewBox', `0 0 ${maze.width} ${maze.height}`);
  const { x, z } = tilePoint(maze, maze.entry);
  $('maze-map-entry').setAttribute('cx', x);
  $('maze-map-entry').setAttribute('cy', z);
  showMap();
  scene.replaceWorld(maze, appearance);
  for (const button of directions) button.disabled = false;
  message(status, 'Raggiungi la palestra.');
  canvas.focus({ preventScroll: true });
}

function move(direction, repeated = false) {
  if (!walk || moving || lost || walk.won || encounter.active) return;
  const result = stepInLabyrinth(maze, walk, direction);
  if (result === 'blocker') {
    if (!repeated || direction !== lastBump) {
      lastBump = direction;
      const [dx, dz] = compass[direction];
      const guard = maze.blockers.get(walk.position + dx + dz * maze.width);
      message(status, `${guard.name} ti sbarra il passaggio. Prova un’altra strada.`);
      encounter.play(guard);
    }
    return;
  }
  if (result === 'wall') {
    message(status, 'Qui c’è un muro.');
    return;
  }
  if (result === 'inactive') return;
  if (calendarMode && route.length <= mazeRouteLimit) route += direction[0].toUpperCase();
  lastBump = null;
  moving = true;
  message(status, 'Raggiungi la palestra.');
  scene.move(walk.position, () => {
    moving = false;
    showMap();
    if (walk.won) {
      message(status, 'Hai raggiunto la palestra!');
      showResult.hidden = false;
      for (const button of directions) button.disabled = true;
      resultDialog.showModal();
      void submitResult();
    }
  });
}

async function loadCalendarMaze(button) {
  button.disabled = true;
  message($('maze-load-status'), 'Caricamento del prologo…');
  try {
    const { project, story } = await api(`/puzzles/${mazePuzzleId}/maze`);
    authoredMaze = materializeProject(project).maze;
    $('maze-story').querySelector('p').textContent = story;
    $('maze-story').hidden = false;
    button.textContent = 'Entra nel labirinto';
    message($('maze-load-status'), '');
  } catch (error) {
    message($('maze-load-status'), error.message, true);
    button.textContent = 'Riprova a caricare';
  } finally {
    button.disabled = false;
  }
}

$('maze-start').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (calendarMode && !authoredMaze) {
    await loadCalendarMaze(button);
    return;
  }
  button.disabled = true;
  message($('maze-load-status'), 'Preparazione del labirinto…');
  if (mode === 'progetto') {
    try { authoredMaze = readMazeProject()?.maze; }
    catch { /* the workshop can restore a project from an exported copy */ }
    if (!authoredMaze) {
      message($('maze-load-status'), 'Non trovo un progetto valido in questo browser. Apri l’Officina dei Mii per crearne o importarne uno.', true);
      button.disabled = false;
      return;
    }
  }
  try {
    const [{ createLabyrinthScene }, avatar] = await Promise.all([import('./labyrinth-scene.js'), loadAppearance()]);
    scene = createLabyrinthScene(canvas, {
      reportFailure(failed) {
        lost = failed;
        if (failed) encounter.stop();
        $('maze-restart').disabled = failed;
        for (const button of directions) button.disabled = failed || walk.won;
        message(status, failed ? 'Vista 3D interrotta. Attendi il ripristino, oppure ricarica la pagina.' : (walk.won ? 'Hai raggiunto la palestra!' : 'Raggiungi la palestra.'), failed);
      },
    });
    appearance = avatar.appearance;
    if (avatar.hint) {
      $('maze-avatar-note').hidden = false;
      message($('maze-avatar-note'), avatar.hint);
    }
    $('maze-intro').hidden = true;
    $('maze-game').hidden = false;
    reset();
  } catch (error) {
    console.error(error);
    $('maze-intro').hidden = false;
    $('maze-game').hidden = true;
    message($('maze-load-status'), 'Non è stato possibile avviare la vista 3D. Verifica che WebGL 2 sia disponibile nel browser.', true);
    button.disabled = false;
  }
});

$('maze-restart').addEventListener('click', () => { if (!lost) reset(); });
retryScore.addEventListener('click', () => void submitResult());
showResult.addEventListener('click', () => resultDialog.showModal());
$('maze-close-result').addEventListener('click', () => resultDialog.close());
if (!calendarMode) $('maze-score-note').hidden = true;
for (const button of directions) button.addEventListener('click', () => move(button.dataset.dir));
window.addEventListener('keydown', event => {
  if (!walk || resultDialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (encounter.handleKey(event)) return;
  const key = event.key.toLowerCase();
  if (!Object.hasOwn(keys, key)) return;
  event.preventDefault();
  move(keys[key], event.repeat);
});
if (mode === 'progetto') {
  $('maze-tag').textContent = 'Officina dei Mii · Progetto';
  $('maze-start').textContent = 'Entra nel tuo labirinto';
  $('maze-restart').textContent = 'Ricomincia il progetto';
  $('maze-project-note').hidden = false;
} else if (mode === 'casuale') {
  $('maze-tag').textContent = 'Labirinto casuale';
  $('maze-random-note').hidden = false;
  $('maze-restart').textContent = 'Nuovo labirinto';
}
if (calendarMode) void loadCalendarMaze($('maze-start'));
else $('maze-start').disabled = false;
