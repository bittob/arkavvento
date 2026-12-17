import { api, getSession, message, storeSession } from './client.js';
import { apiBase, isLocalDev } from './config.js';
import { huntPuzzleId } from './calendar.js';

const $ = id => document.getElementById(id);
const intro = $('hunt-intro'), desk = $('hunt-desk'), finale = $('hunt-finale'), stage = $('hunt-stage');
const stageStatus = $('hunt-stage-status'), replay = $('hunt-replay'), notes = $('hunt-notes');
const nav = [...document.querySelectorAll('[data-panel]')], tools = [...document.querySelectorAll('[data-tool]')];
const results = $('hunt-results'), source = $('hunt-source'), query = $('hunt-query'), filter = $('hunt-filter');
const meta = $('hunt-metadata'), fileData = $('hunt-file-data'), status = $('hunt-status');
const puzzlePath = `/puzzles/${huntPuzzleId}`, huntPath = `${puzzlePath}/hunt`;
const remoteImage = name => `${apiBase}/api${huntPath}/media/${name}`;
const remote = {
  scene: () => api(huntPath),
  search: async (mode, term, site) => (await api(`${huntPath}/search?${new URLSearchParams({ mode, q: term, site })}`)).entries,
  source: id => api(`${huntPath}/sources/${encodeURIComponent(id)}`),
  image: remoteImage,
  downloadOriginal: `${remoteImage('originale')}?download=1`,
  verify: (body, session) => api(`${puzzlePath}/attempts`, { method: 'POST', body, session }),
  reward: async ticket => {
    const path = `${huntPath}/wedding/${encodeURIComponent(ticket)}`;
    return { ...await api(`${path}/cast`), imageUrl: `${apiBase}/api${path}/image` };
  },
};
let backend, scene;
try {
  backend = isLocalDev ? (await import('./caccia-local.js')).backend : remote;
  scene = await backend.scene();
} catch (error) { message(status, error.message, error.status !== 404); }
const { districts = [], platforms = {} } = scene ?? {};
const pinStore = 'arkavvento.hunt-pins.v2', notesStore = 'arkavvento.hunt-notes.v1';
const attached = new Set(), pinned = new Set();
const draftQueries = new Map(), sourceCache = new Map();
let film, loading, tab = 'traccia', tool = 'index', activeSource = null, readingMetadata = false, searchVersion = 0, sourceVersion = 0;
function getSource(id) {
  if (!sourceCache.has(id)) sourceCache.set(id, backend.source(id).catch(error => { sourceCache.delete(id); throw error; }));
  return sourceCache.get(id);
}
const documents = new Map();
async function readSource(id) {
  if (documents.has(id)) return documents.get(id);
  const entry = await getSource(id);
  documents.set(id, entry);
  return entry;
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, onClick, className) {
  const node = el('button', text, className);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}
function show(section, focus) {
  for (const screen of [intro, desk, finale]) screen.hidden = section !== screen;
  if (section !== finale) film?.stop();
  focus?.focus({ preventScroll: true });
  section.scrollIntoView({ block: 'start' });
}
function selectPanel(id, focus = false) {
  tab = id;
  for (const choice of nav) {
    const selected = id === choice.dataset.panel;
    choice.setAttribute('aria-pressed', String(selected));
    $(`hunt-${choice.dataset.panel}`).hidden = !selected;
  }
  if (id === 'bacheca' || id === 'verifica') refreshPins();
  if (focus) $(`hunt-${id}-title`).focus({ preventScroll: true });
}
$('hunt-start').addEventListener('click', () => show(desk, $('hunt-desk-title')));
for (const choice of nav) {
  choice.addEventListener('click', () => selectPanel(choice.dataset.panel));
  $(`hunt-${choice.dataset.panel}-title`).tabIndex = -1;
}
try {
  notes.value = localStorage.getItem(notesStore) ?? '';
  for (const id of JSON.parse(localStorage.getItem(pinStore) ?? '[]').slice(0, 24)) if (typeof id === 'string' && /^[a-z0-9-]{1,25}$/.test(id)) pinned.add(id);
} catch { /* Optional local storage. */ }
notes.addEventListener('input', () => {
  try { localStorage.setItem(notesStore, notes.value); } catch { /* Notes still work in this tab. */ }
});
function savePins() {
  try { localStorage.setItem(pinStore, JSON.stringify([...pinned])); } catch { /* In-memory pins still work. */ }
}
for (const place of districts) $('hunt-answer').elements.place.add(new Option(place.name, place.id));
for (const [site, label] of Object.entries(platforms)) if (site !== 'memoria') filter.add(new Option(label, site));

meta.addEventListener('click', async () => {
  if (readingMetadata) return;
  if (meta.getAttribute('aria-expanded') === 'true') {
    fileData.hidden = true;
    meta.setAttribute('aria-expanded', 'false');
    return;
  }
  fileData.hidden = false;
  meta.setAttribute('aria-expanded', 'true');
  if (fileData.dataset.loaded) return;
  readingMetadata = true;
  fileData.textContent = 'Lettura del file originale…';
  try {
    const response = await fetch(backend.image('originale'), { credentials: 'omit' });
    if (!response.ok) throw Error('File indisponibile');
    const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw Error('Metadati non leggibili');
    const dc = 'http://purl.org/dc/elements/1.1/';
    const desc = el('dl');
    for (const [name, label] of [['creator', 'Firma nel file'], ['title', 'Titolo del file'], ['date', 'Data indicata nel file'], ['source', 'Origine dichiarata']]) {
      desc.append(el('dt', label), el('dd', doc.getElementsByTagNameNS(dc, name)[0]?.textContent ?? 'Non indicata'));
    }
    fileData.replaceChildren(el('strong', 'Metadati incorporati nel file SVG'), desc);
    fileData.dataset.loaded = 'true';
  } catch { fileData.textContent = 'I metadati non si possono leggere qui. Riprova o scarica l’originale.'; }
  finally { readingMetadata = false; }
});

const toolCopy = {
  index: ['Cerca nelle pagine indicizzate', 'Firma, titolo o termine', 'Cerca', 'L’indice non include le vecchie copie né tutto il testo delle pagine.'],
  address: ['Indirizzo della pagina', 'sito.arka.test/percorso', 'Apri', 'Apri un indirizzo del mini-web. I siti sono fittizi e non vengono cercati su Internet.'],
  memory: ['Indirizzo da cercare nelle copie', 'sito.arka.test/percorso', 'Cerca copie', 'Inserisci l’indirizzo della pagina originale, non il suo titolo.'],
};
function setTool(id, value) {
  searchVersion++;
  draftQueries.set(tool, query.value);
  tool = id;
  const [label, placeholder, caption, help] = toolCopy[id];
  $('hunt-query-label').textContent = label;
  query.value = value ?? draftQueries.get(id) ?? '';
  query.placeholder = placeholder;
  $('hunt-search-go').textContent = caption;
  $('hunt-search-help').textContent = help;
  $('hunt-filter-label').hidden = id !== 'index';
  for (const choice of tools) choice.setAttribute('aria-pressed', String(choice.dataset.tool === id));
  results.replaceChildren();
  $('hunt-search-status').textContent = '';
}
for (const choice of tools) choice.addEventListener('click', () => setTool(choice.dataset.tool));

function sourceBlock(block, compact = false) {
  if (typeof block === 'string') return el('p', block);
  if (block.note) {
    const note = el('aside', null, 'hunt-source-note');
    note.append(el('strong', block.note), el('p', block.text));
    return note;
  }
  if (block.link) return compact ? el('p', block.label) : button(block.label, () => void openSource(block.link), 'secondary hunt-source-link');
  if (block.src) {
    const figure = el('figure'), image = el('img', null, 'hunt-photo');
    image.src = backend.image(block.src);
    image.alt = block.alt;
    const link = el('a');
    link.href = image.src;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `Ingrandisci la foto: ${block.alt}`);
    link.append(image);
    figure.append(link, el('figcaption', block.caption));
    return figure;
  }
  const frame = el('div', null, 'hunt-table-wrap');
  frame.tabIndex = 0;
  frame.setAttribute('role', 'region');
  frame.setAttribute('aria-label', block.heading.join(', '));
  const table = el('table');
  const heading = el('tr');
  heading.append(...block.heading.map(text => {
    const column = el('th', text);
    column.scope = 'col';
    return column;
  }));
  const thead = el('thead'); thead.append(heading); table.append(thead);
  const tbody = el('tbody');
  for (const row of block.rows) {
    const line = el('tr');
    line.append(...row.map(text => el('td', text)));
    tbody.append(line);
  }
  table.append(tbody); frame.append(table);
  return frame;
}
function sourceDescription(entry) { return `${entry.snapshot ? platforms.memoria : platforms[entry.site]} · ${entry.date}`; }
function linkButton(entry, onClick) {
  const item = button(entry.title, onClick, 'hunt-result');
  item.dataset.entry = entry.id;
  item.append(el('small', sourceDescription(entry)));
  return item;
}
function reveal(entry) {
  activeSource = entry.id;
  source.dataset.source = entry.id;
  const title = el('h4', entry.title);
  title.id = 'hunt-source-title';
  title.tabIndex = -1;
  const address = el('input', null, 'hunt-source-address');
  address.value = entry.address;
  address.readOnly = true;
  address.setAttribute('aria-label', 'Indirizzo della fonte');
  address.addEventListener('focus', () => address.select());
  const pin = button('', () => {
    if (pinned.has(entry.id)) { pinned.delete(entry.id); attached.delete(entry.id); }
    else pinned.add(entry.id);
    savePins();
    refreshPins();
  }, 'secondary hunt-pin');
  const actions = el('div', null, 'hunt-file-actions');
  actions.append(pin);
  if (!entry.snapshot) actions.append(button('Cerca copie di questa pagina', () => {
    setTool('memory', entry.address);
    query.focus({ preventScroll: true });
    $('hunt-search').scrollIntoView({ block: 'nearest' });
    $('hunt-search').requestSubmit();
  }, 'secondary'));
  actions.append(button('Torna alla ricerca', () => {
    query.focus({ preventScroll: true });
    $('hunt-search').scrollIntoView({ block: 'center' });
  }, 'secondary'));
  source.replaceChildren(el('p', sourceDescription(entry), 'hunt-kicker'), title, address,
    ...entry.blocks.map(block => sourceBlock(block)), actions);
  if (entry.owner) source.append(el('small', `A cura di ${entry.owner}`));
  source.hidden = false;
  refreshPins();
  title.focus({ preventScroll: true });
  source.scrollIntoView({ block: 'nearest' });
}
async function openSource(id) {
  const started = ++sourceVersion;
  try {
    const entry = await readSource(id);
    if (started === sourceVersion && tab === 'archivio') reveal(entry);
  } catch (error) {
    if (started === sourceVersion) message($('hunt-search-status'), error.message, true);
  }
}
$('hunt-search').addEventListener('submit', async event => {
  event.preventDefault();
  if (!scene) return;
  const started = ++searchVersion, mode = tool;
  sourceVersion++;
  const feedback = $('hunt-search-status');
  results.replaceChildren();
  message(feedback, 'Ricerca in corso…');
  try {
    const entries = await backend.search(mode, query.value, filter.value);
    if (started !== searchVersion) return;
    results.replaceChildren(...entries.map(entry => linkButton(entry, () => void openSource(entry.id))));
    message(feedback, entries.length ? `${entries.length} ${entries.length === 1 ? 'risultato' : 'risultati'}.`
      : `Nessun risultato. ${mode === 'index' ? 'Prova un’altra ricerca.' : 'Controlla l’indirizzo.'}`);
    if (entries.length && mode === 'address') void openSource(entries[0].id);
  } catch (error) { if (started === searchVersion) message(feedback, error.message, true); }
});

const compareA = $('hunt-compare-a'), compareB = $('hunt-compare-b');
function compare() {
  const chosen = [compareA.value, compareB.value].map(id => documents.get(id));
  const wrapper = $('hunt-compare-results');
  wrapper.replaceChildren();
  if (chosen.some(entry => !entry) || chosen[0] === chosen[1]) return;
  for (const entry of chosen) {
    const card = el('article', null, 'hunt-compare-card');
    card.append(el('strong', entry.title), el('small', sourceDescription(entry)), ...entry.blocks.map(block => sourceBlock(block, true)));
    wrapper.append(card);
  }
}
compareA.addEventListener('change', compare);
compareB.addEventListener('change', compare);
function refreshPins() {
  $('hunt-pin-count').textContent = pinned.size;
  const pin = source.querySelector('.hunt-pin');
  if (pin) {
    pin.setAttribute('aria-pressed', String(pinned.has(activeSource)));
    pin.textContent = pinned.has(activeSource) ? '✓ Salvata · rimuovi' : 'Salva tra le fonti';
  }
  const entries = [...pinned].map(id => documents.get(id)).filter(Boolean);
  const buttons = entries.map(entry => linkButton(entry, () => { selectPanel('archivio'); reveal(entry); }));
  $('hunt-pins').replaceChildren(...(buttons.length ? buttons : [el('p', 'Non hai ancora salvato fonti.')]));
  const toggles = entries.map(entry => {
    const label = el('label', null, 'hunt-attachment');
    const check = el('input');
    check.type = 'checkbox'; check.name = 'evidence'; check.value = entry.id; check.checked = attached.has(entry.id);
    check.addEventListener('change', () => check.checked ? attached.add(entry.id) : attached.delete(entry.id));
    label.append(check, el('span', entry.title));
    return label;
  });
  $('hunt-attachments').replaceChildren(...(toggles.length ? toggles : [el('p', 'Per ora non hai fonti da allegare.')]));
  $('hunt-compare').hidden = entries.length < 2;
  for (const field of [compareA, compareB]) {
    const previous = field.value;
    field.replaceChildren(new Option('Scegli una fonte', ''), ...entries.map(entry => new Option(entry.title, entry.id)));
    if (pinned.has(previous)) field.value = previous;
  }
  compare();
}
refreshPins();

async function openFinale(ticket, points) {
  show(finale, $('hunt-back'));
  $('hunt-points').hidden = !points;
  $('hunt-points').textContent = points ?? '';
  if (film) { $('hunt-credit').hidden = false; film.play(); return; }
  if (loading) return;
  stageStatus.hidden = false;
  stageStatus.textContent = 'Preparazione della scena…';
  try {
    loading = Promise.all([import('./caccia-wedding.js'), backend.reward(ticket)]);
    const [{ wedding }, reward] = await loading;
    stage.setAttribute('aria-label', reward.stageLabel);
    const credit = $('hunt-credit'), info = reward.credit;
    const author = el('a', `foto di ${info.artist}`), license = el('a', info.license);
    author.href = info.source;
    license.href = info.licenseUrl;
    credit.replaceChildren(`${info.label} `, author, ' · ', license, '.');
    credit.hidden = finale.hidden;
    film = await wedding(stage, reward.cast, reward.imageUrl);
    stage.dataset.renderer = film.renderer;
    stageStatus.hidden = true;
    replay.disabled = false;
    if (!finale.hidden) film.play();
  } catch { stageStatus.textContent = 'Non riesco a preparare la scena. Ricarica la pagina per riprovare.'; }
  finally { loading = null; }
}

$('hunt-answer').addEventListener('submit', async event => {
  event.preventDefault();
  if (!scene) return;
  const form = event.currentTarget, submit = form.querySelector('button');
  if (submit.disabled) return;
  const data = new FormData(form), feedback = $('hunt-verdict'), evidence = data.getAll('evidence');
  if (evidence.length !== 8) {
    message(feedback, 'Il rapporto richiede otto allegati. Scegli le fonti che dimostrano le conclusioni, non tutto quello che hai trovato.', true);
    return;
  }
  const session = getSession();
  submit.disabled = true;
  message(feedback, 'Verifica in corso…');
  try {
    const result = await backend.verify({ crate: data.get('crate'), place: data.get('place'), time: data.get('time'), evidence }, session);
    if (!result.correct) { message(feedback, 'Il rapporto non torna ancora: confronta i risultati con gli allegati.', true); return; }
    message(feedback, '');
    const points = scene.preview ? '' : result.alreadySolved ? 'Avevi già risolto questo puzzle.'
      : result.awardedPoints ? `+${result.awardedPoints} punti in classifica.`
      : scene.scoringPending ? 'Partita conclusa senza punti.'
      : result.saved ? 'Risultato salvato. La finestra dei punti è chiusa.' : 'Partita da ospite: il risultato non viene salvato.';
    void openFinale(result.ticket, points);
  } catch (error) {
    if (error.status === 401 && session === getSession()) storeSession(null);
    message(feedback, error.message, true);
  } finally { submit.disabled = false; }
});
replay.addEventListener('click', () => film?.play());
$('hunt-back').addEventListener('click', () => {
  $('hunt-credit').hidden = true;
  show(desk, $('hunt-desk-title'));
  selectPanel(tab);
});
window.addEventListener('pagehide', () => film?.stop());
if (scene) {
  document.title = `${scene.title} · Arkavvento`;
  $('hunt-title').append(scene.heading[0], el('em', scene.heading[1]));
  $('hunt-setting').textContent = scene.setting;
  $('hunt-introduction').textContent = scene.introduction;
  $('hunt-mission').append(...scene.mission.map(part => typeof part === 'string' ? part : el('strong', part.emphasis)));
  $('hunt-traccia-title').textContent = scene.photograph.title;
  $('hunt-photo-caption').textContent = scene.photograph.caption;
  $('hunt-photo-note').textContent = scene.photograph.note;
  for (const image of [$('hunt-polaroid-image'), $('hunt-original')]) {
    image.alt = scene.photograph.alt;
    image.src = backend.image('originale');
  }
  $('hunt-original-link').href = backend.downloadOriginal;
  for (const [summary, text] of scene.hints) {
    const hint = el('details');
    hint.append(el('summary', summary), el('p', text));
    $('hunt-hints').append(hint);
  }
  $('hunt-preview-label').hidden = !scene.preview;
  $('hunt-preview-final').hidden = !scene.preview;
  status.hidden = true;
  intro.hidden = false;
  void Promise.allSettled([...pinned].map(readSource)).then(refreshPins);
  if (scene.preview && new URLSearchParams(location.search).get('scena') === 'finale') void openFinale('preview');
}
