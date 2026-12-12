export const columns = 15, rows = 10;
export const entry = Object.freeze({ x: 7, y: 9 });
export const table = Object.freeze({ x: 7, y: 6 });
export const keys = Object.freeze({ x: 3, y: 4 });
const westLogo = { x: 0, y: 4 };
export const walls = Object.freeze({ N: { x: 7, y: 0 }, E: { x: 14, y: 4 }, S: { x: 7, y: 9 } });
const directions = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function walkPalace(position, direction) {
  const [dx, dy] = directions[direction];
  const next = { x: position.x + dx, y: position.y + dy };
  const hitsTable = next.y === table.y && Math.abs(next.x - table.x) <= 1;
  return hitsTable || next.x < 0 || next.y < 0 || next.x >= columns || next.y >= rows ? position : next;
}

export function nearby(position, unlockedWall) {
  if (unlockedWall && walls[unlockedWall] && distance(position, walls[unlockedWall]) <= 1) return 'safe';
  if (distance(position, table) <= 2) return 'table';
  if (distance(position, keys) <= 1) return 'keys';
  if (distance(position, westLogo) <= 1) return 'logo';
  return null;
}
