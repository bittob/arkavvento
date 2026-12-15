export const columns = 13, rows = 10;
export const entrance = Object.freeze({ x: 6, y: 9 });
export const cutoutSpot = Object.freeze({ x: 12, y: 3 });
export const witnessSpots = Object.freeze({
  a: Object.freeze({ x: 2, y: 2 }),
  b: Object.freeze({ x: 6, y: 1 }),
  c: Object.freeze({ x: 10, y: 3 }),
  d: Object.freeze({ x: 1, y: 6 }),
  e: Object.freeze({ x: 8, y: 5 }),
  f: Object.freeze({ x: 11, y: 7 }),
});
const spots = Object.entries(witnessSpots);
const directions = new Map([['north', [0, -1]], ['east', [1, 0]], ['south', [0, 1]], ['west', [-1, 0]]]);
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function nearbyWitness(tile) {
  return spots.find(([, position]) => distance(position, tile) === 1)?.[0] ?? null;
}

export function walkStudy(tile, direction) {
  const offset = directions.get(direction);
  if (!offset) return tile;
  const next = { x: tile.x + offset[0], y: tile.y + offset[1] };
  if (next.x < 0 || next.x >= columns || next.y < 0 || next.y >= rows) return tile;
  const blocked = distance(cutoutSpot, next) === 0 || spots.some(([, position]) => distance(position, next) === 0);
  return blocked ? tile : next;
}
