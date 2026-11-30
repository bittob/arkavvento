export const directions = Object.freeze({ north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] });
const blockerCount = 6;
const guardNames = ['Alba', 'Arturo', 'Bruna', 'Dario', 'Elia', 'Iris', 'Leo', 'Marta', 'Nina', 'Olmo', 'Tea', 'Tito'];
export const torchRadius = 3.35;
export const mazeRouteLimit = 16_384;
export const routeSteps = Object.freeze({ N: 'north', E: 'east', S: 'south', W: 'west' });

export function tilePoint(maze, tile) {
  return { x: tile % maze.width + .5, z: Math.floor(tile / maze.width) + .5 };
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function distancesFrom(start, neighbours) {
  const depths = new Map([[start, 0]]);
  const frontier = [start];
  for (const room of frontier) {
    for (const next of neighbours(room)) {
      if (depths.has(next)) continue;
      depths.set(next, depths.get(room) + 1);
      frontier.push(next);
    }
  }
  return depths;
}

export function createLabyrinth(seed = Math.floor(Math.random() * 4294967296)) {
  const cols = 15, rows = 11, width = cols * 2 + 1, height = rows * 2 + 1;
  const count = cols * rows;
  const random = seededRandom(seed);
  const roomTile = room => (room % cols) * 2 + 1 + (Math.floor(room / cols) * 2 + 1) * width;
  const grid = Array.from({ length: count }, (_, i) => i);
  const neighbours = grid.flatMap(room => [
    ...(room % cols < cols - 1 ? [[room, room + 1]] : []),
    ...(room < count - cols ? [[room, room + cols]] : []),
  ]);

  // Kruskal opens a corridor only when it connects two previously separate areas.
  let links, leaves;
  for (let attempt = 0; attempt <= 16; attempt++) {
    const roots = [...grid];
    const root = room => {
      while (room !== roots[room]) room = roots[room] = roots[roots[room]];
      return room;
    };
    links = grid.map(() => []);
    // The final fallback connects each row and joins the rows along one edge.
    const edges = attempt < 16 ? shuffle([...neighbours], random) : neighbours.filter(([a, b]) => b === a + 1 || a % cols === 0);
    for (const [a, b] of edges) {
      const first = root(a), second = root(b);
      if (first === second) continue;
      roots[first] = second;
      links[a].push(b);
      links[b].push(a);
    }
    leaves = grid.filter(room => room !== 0 && links[room].length === 1);
    if (leaves.length > blockerCount) break;
  }

  // Join distant corridors into loops, leaving dead ends for the guards.
  const shortcuts = shuffle(neighbours.filter(([a, b]) => links[a].length > 1 && links[b].length > 1 && !links[a].includes(b)), random);
  let opened = 0;
  for (const minimumDetour of [9, 5, 3]) {
    for (const [a, b] of shortcuts) {
      if (opened >= 14) break;
      if (links[a].includes(b) || distancesFrom(a, room => links[room]).get(b) < minimumDetour) continue;
      links[a].push(b);
      links[b].push(a);
      opened++;
    }
  }

  const depths = distancesFrom(0, room => links[room]);
  const exitRoom = leaves.reduce((a, b) => depths.get(b) > depths.get(a) ? b : a);
  const blockedRooms = shuffle(leaves.filter(room => room !== exitRoom), random).slice(0, blockerCount);
  const names = shuffle([...guardNames], seededRandom(seed ^ 0x9e3779b9));
  const tiles = new Uint8Array(width * height).fill(1);
  for (const room of grid) {
    tiles[roomTile(room)] = 0;
    for (const next of links[room]) tiles[(roomTile(room) + roomTile(next)) / 2] = 0;
  }
  const entry = roomTile(0), exit = roomTile(exitRoom);
  return {
    seed: seed >>> 0, width, height, tiles, entry, exit,
    exitApproach: (exit + roomTile(links[exitRoom][0])) / 2,
    blockers: new Map(blockedRooms.map((room, index) => {
      const tile = roomTile(room);
      return [tile, { name: names[index], approach: (tile + roomTile(links[room][0])) / 2, seed: Math.floor(random() * 4294967296) }];
    })),
  };
}

export function shuffleMazeGuards(maze, random = Math.random) {
  const cast = shuffle([...maze.blockers.values()], random);
  const blockers = new Map(Array.from(maze.blockers, ([tile, slot], index) => {
    const guard = cast[index];
    return [tile, { ...guard, tile, approach: slot.approach, identity: guard.identity ?? guard }];
  }));
  return { ...maze, blockers };
}

export function nearbyPassages(maze, tile) {
  const x = tile % maze.width, z = Math.floor(tile / maze.width);
  return Object.values(directions).flatMap(([dx, dz]) => isWall(maze, x + dx, z + dz) ? [] : [tile + dx + dz * maze.width]);
}

export function walkableFromEntry(maze, blockers = maze.blockers) {
  return distancesFrom(maze.entry, tile => nearbyPassages(maze, tile).filter(next => !blockers.has(next)));
}

export function startWalk(maze) {
  return { position: maze.entry, visited: new Set([maze.entry]), edges: new Map(), steps: 0, won: false };
}

export function stepInLabyrinth(maze, walk, direction) {
  if (walk.won || !Object.hasOwn(directions, direction)) return 'inactive';
  const [dx, dz] = directions[direction];
  const x = walk.position % maze.width + dx;
  const z = Math.floor(walk.position / maze.width) + dz;
  const tile = z * maze.width + x;
  if (isWall(maze, x, z)) return 'wall';
  if (maze.blockers.has(tile)) return 'blocker';
  const a = Math.min(walk.position, tile), b = Math.max(walk.position, tile);
  walk.edges.set(a * maze.tiles.length + b, [a, b]);
  walk.position = tile;
  walk.visited.add(tile);
  walk.steps++;
  walk.won = tile === maze.exit;
  return walk.won ? 'exit' : 'move';
}

function isWall(maze, x, z) {
  return x < 0 || z < 0 || x >= maze.width || z >= maze.height || maze.tiles[z * maze.width + x] !== 0;
}

export function inTorchlight(maze, origin, target) {
  const dx = target.x - origin.x, dz = target.z - origin.z;
  const distance = Math.hypot(dx, dz);
  // Near the edge of the light some pixels are lit, but a face is too dim to identify.
  if (distance > torchRadius * .86) return false;
  return distance === 0 || distanceToWall(maze, origin.x, origin.z, dx / distance, dz / distance) > distance;
}

export function visibleGuardTiles(maze, from) {
  const origin = tilePoint(maze, from);
  return [...maze.blockers.keys()].filter(tile => inTorchlight(maze, origin, tilePoint(maze, tile)));
}

// Grid ray cast: stop at the first stone tile, even at a diagonal contact.
// dx and dz are a unit direction; x and z are continuous world coordinates.
export function distanceToWall(maze, x, z, dx, dz, limit = torchRadius) {
  let col = Math.floor(x), row = Math.floor(z);
  if (isWall(maze, col, row)) return 0;
  const sx = Math.sign(dx), sz = Math.sign(dz);
  const strideX = Math.abs(1 / dx), strideZ = Math.abs(1 / dz);
  let crossX = sx ? (sx > 0 ? col + 1 - x : x - col) * strideX : Infinity;
  let crossZ = sz ? (sz > 0 ? row + 1 - z : z - row) * strideZ : Infinity;
  while (true) {
    const distance = Math.min(crossX, crossZ);
    if (distance >= limit) return limit;
    if (Math.abs(crossX - crossZ) < 1e-9) {
      if (isWall(maze, col + sx, row) || isWall(maze, col, row + sz)) return distance;
      col += sx;
      row += sz;
      crossX += strideX;
      crossZ += strideZ;
    } else if (crossX < crossZ) {
      col += sx;
      crossX += strideX;
    } else {
      row += sz;
      crossZ += strideZ;
    }
    if (isWall(maze, col, row)) return distance;
  }
}
