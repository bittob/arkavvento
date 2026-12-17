export const calendarDays = Object.freeze([1, 4, 7, 10, 13, 16, 19]);
export const mazePuzzleId = 'dic-01';
export const briscolaPuzzleId = 'dic-04';
export const arkinatorPuzzleId = 'dic-07';
export const mosaicPuzzleId = 'dic-10';
export const palacePuzzleId = 'dic-13';
export const studioPuzzleId = 'dic-16';
export const huntPuzzleId = 'dic-19';
const nativeDays = new Map([[mazePuzzleId, 1], [briscolaPuzzleId, 4], [arkinatorPuzzleId, 7], [mosaicPuzzleId, 10], [palacePuzzleId, 13], [studioPuzzleId, 16], [huntPuzzleId, 19]]);
const demoDays = new Map([['demo-stella', 1], ['demo-neve', 4]]);
const romeDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Rome' });

export function indexPublishedPuzzles(puzzles) {
  const slots = new Map();
  const native = [];
  for (const puzzle of puzzles) {
    if (nativeDays.has(puzzle.id)) {
      native.push(puzzle);
      continue;
    }
    // Local demo releases run minutes apart, not on the real December dates.
    const demoDay = demoDays.get(puzzle.id);
    if (demoDay !== undefined) {
      if (!slots.has(demoDay)) slots.set(demoDay, puzzle);
      continue;
    }
    const parts = romeDate.formatToParts(puzzle.opensAt);
    const month = Number(parts.find(part => part.type === 'month').value);
    const day = Number(parts.find(part => part.type === 'day').value);
    if (month === 12 && calendarDays.includes(day)) slots.set(day, puzzle);
  }
  for (const puzzle of native) slots.set(nativeDays.get(puzzle.id), puzzle);
  return slots;
}

export function scoresNow(puzzle, now) {
  return puzzle.opensAt <= now && now < puzzle.scoringUntil;
}

export function isPuzzleActive(puzzle, now) {
  return puzzle.preview ? now < puzzle.scoringUntil : scoresNow(puzzle, now);
}

export function formatCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(seconds / 86400);
  const pad = value => String(value).padStart(2, '0');
  const hours = pad(Math.floor(seconds / 3600) % 24);
  const minutes = pad(Math.floor(seconds / 60) % 60);
  return `${days ? `${days} g · ` : ''}${hours} h ${minutes} m ${pad(seconds % 60)} s`;
}

export function selectPuzzle(slots, now, requested) {
  let active, latest;
  for (const puzzle of slots.values()) {
    if (puzzle.id === requested) return puzzle;
    if (!latest || puzzle.opensAt > latest.opensAt) latest = puzzle;
    if (isPuzzleActive(puzzle, now) && (!active || puzzle.opensAt > active.opensAt)) active = puzzle;
  }
  return active ?? latest;
}
