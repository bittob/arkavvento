import { randomAvatar } from './avatar-options.js';
import { createLabyrinth, nearbyPassages, walkableFromEntry } from './labyrinth.js';
import { normalizeMii } from './mii-file.js';

export const projectKey = 'arkavvento.maze-project.v1';
export const maxGuards = 12;
export const maxProjectSize = 64 * 1024;

export function projectFromMaze(maze) {
  return {
    version: 1, seed: maze.seed,
    guards: Array.from(maze.blockers, ([tile, guard], index) => ({
      tile, name: `Mii ${index + 1}`, appearance: randomAvatar(guard.seed),
    })),
  };
}

export function availableTile(maze, tile) {
  return Number.isInteger(tile) && maze.tiles[tile] === 0 && tile !== maze.entry && tile !== maze.exit;
}

export function materializeProject(input, existingBase) {
  if (input?.version !== 1 || !Number.isInteger(input.seed) || input.seed < 0 || input.seed > 0xffffffff ||
      !Array.isArray(input.guards) || input.guards.length > maxGuards) {
    throw new Error('Il file non è un progetto del labirinto Arkavvento valido.');
  }
  const base = existingBase?.seed === input.seed ? existingBase : createLabyrinth(input.seed);
  const blockers = new Map();
  const guards = input.guards.map(guard => {
    if (!availableTile(base, guard?.tile)) throw new Error('Posiziona i Mii sui passaggi liberi, non su pareti, ingresso o uscita.');
    if (blockers.has(guard.tile)) throw new Error('La casella è già occupata da un altro Mii.');
    const normalized = { tile: guard.tile, ...normalizeMii(guard) };
    blockers.set(guard.tile, normalized);
    return normalized;
  });
  const reachable = walkableFromEntry(base, blockers);
  if (!reachable.has(base.exit)) throw new Error('Con un Mii qui l’uscita non sarebbe più raggiungibile.');
  for (const guard of guards) {
    const options = nearbyPassages(base, guard.tile).filter(tile => reachable.has(tile));
    if (!options.length) throw new Error('Questa posizione renderebbe un Mii irraggiungibile dall’ingresso.');
    const approach = options.reduce((a, b) => reachable.get(b) < reachable.get(a) ? b : a);
    blockers.set(guard.tile, { ...guard, approach });
  }
  return { base, project: { version: 1, seed: base.seed, guards }, maze: { ...base, blockers } };
}

export function readMazeProject() {
  const raw = localStorage.getItem(projectKey);
  return raw === null ? null : parseMazeProject(raw);
}

export function parseMazeProject(raw) {
  if (raw.length > maxProjectSize) throw new Error('Il progetto è troppo grande.');
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error('Il file non contiene un progetto JSON valido.'); }
  return materializeProject(data);
}

export function saveMazeProject(project) {
  localStorage.setItem(projectKey, JSON.stringify(project));
}
