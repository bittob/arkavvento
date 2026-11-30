import { cardNames, deck } from './briscola-cards.js';

const figures = { 8: 'livio', 9: 'giorgia', 10: 'melia' };
const marks = { 1: 'A', 8: 'F', 9: 'D', 10: 'R' };
const symbols = {
  denara: ['#98601e', '<circle r="9" fill="#ffdb79" stroke="#9b6222" stroke-width="1.5"/><circle r="6.3" fill="none" stroke="#b78137" stroke-width=".9"/><path d="M0-4 1.1-1.1 4 0 1.1 1.1 0 4-1.1 1.1-4 0-1.1-1.1Z" fill="#a66e24"/>'],
  coppe: ['#972d3d', '<path d="M-8-7H8L6-2Q4 2 1.2 2.4V6L5.5 7V9H-5.5V7L-1.2 6V2.4Q-4 2-6-2Z" fill="#b04750" stroke="#76262c" stroke-width=".95"/><path d="M-6.7-6H6.7M-4.4-3H4.4" stroke="#f6ba77" stroke-width="1.25"/>'],
  spade: ['#255467', '<path d="M0-10 2.4-5 1.1 3H4.4V5H1.1V9H-1.1V5H-4.4V3H-1.1L-2.4-5Z" fill="#a2c5d0" stroke="#30576a"/><path d="M0-8V3M-3.6 4H3.6" stroke="#3e6d81" stroke-width=".95"/>'],
  bastoni: ['#3c693b', '<path d="M-4.3 9-6.2 6.6-1.8.7-2.2-3 .8-2.2 2.8-5.2 2.3-8.6 5.3-7.4 7-9 8-6.5 5-2.6 5.8.5 2.8-.1Z" fill="#68904c" stroke="#385c37" stroke-width="1.05"/><path d="M-4 6.5 5-5" stroke="#b1c18a" stroke-width=".9"/>'],
};
const columns = [[35, 42], [65, 42], [35, 103], [65, 103], [35, 72.5], [65, 72.5]];
const pips = [[], [[50, 72.5]], [[50, 42], [50, 103]], [[50, 42], [50, 72.5], [50, 103]],
  columns.slice(0, 4), [...columns.slice(0, 4), [50, 72.5]], columns, [...columns, [50, 72.5]]];

export function makeCard(id, interactive = false) {
  const { suit, rank, name } = deck[id];
  const [ink, symbol] = symbols[suit];
  const mark = marks[rank] ?? rank;
  const element = document.createElement(interactive ? 'button' : 'span');
  element.className = 'briscola-card';
  element.dataset.card = id;
  element.setAttribute('aria-label', name);
  element.title = name;
  if (interactive) element.type = 'button';
  else element.setAttribute('role', 'img');
  const face = figures[rank];
  const corner = `<text x="13.6" y="22.5" text-anchor="middle" fill="${ink}" font-family="Georgia,serif" font-size="16" font-weight="bold">${mark}</text><g transform="translate(13.6 32.8) scale(.68)">${symbol}</g>`;
  const center = face
    ? `<rect x="23" y="11" width="54" height="123" rx="4" fill="#efe2bf" stroke="${ink}" stroke-width=".85"/>
       <path d="M24 67 76 49V78L24 96Z" fill="${ink}" opacity=".25"/>
       <image href="./assets/briscola-${face}.png" x="24.5" y="13" width="51" height="51"/>
       <image href="./assets/briscola-${face}.png" x="24.5" y="13" width="51" height="51" transform="rotate(180 50 72.5)"/>
       <text x="50" y="75.5" text-anchor="middle" fill="${ink}" font-family="Georgia,serif" font-weight="bold" font-size="10">${cardNames[rank].toUpperCase()}</text>`
    : pips[rank].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(${rank === 1 ? 2.1 : rank === 2 ? 1.25 : 1})">${symbol}</g>`).join('');
  element.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 145" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="98" height="143" rx="8" fill="#fff6de" stroke="#b49a76" stroke-width="2"/>
    <rect x="4" y="4" width="92" height="137" rx="5" fill="none" stroke="#e1cca4"/>
    ${center}${corner}<g transform="rotate(180 50 72.5)">${corner}</g>
  </svg>`;
  return element;
}
