export const suits = Object.freeze(['denara', 'coppe', 'spade', 'bastoni']);
export const cardNames = Object.freeze({ 1: 'Asso', 8: 'Fante', 9: 'Donna', 10: 'Re' });
export const seats = Object.freeze(['Tu', 'Abicocca', 'Livio', 'Zio Sciortino']);
export const trump = 'denara';
export const deck = Object.freeze(Object.fromEntries(suits.flatMap(suit => Array.from({ length: 10 }, (_, i) => {
  const rank = i + 1;
  const id = `${suit}-${rank}`;
  return [id, Object.freeze({ id, suit, rank, name: `${cardNames[rank] ?? rank} di ${suit}`, points: ({ 1: 11, 3: 10, 8: 2, 9: 3, 10: 4 })[rank] ?? 0 })];
}))));
