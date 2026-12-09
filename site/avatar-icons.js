const ns = 'http://www.w3.org/2000/svg';
const ink = '#34251f';
const skin = '#f4dbc6';
const hair = '#674536';

function element(parent, tag, attrs) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
}

function icon(viewBox) {
  return element(null, 'svg', { viewBox, 'aria-hidden': 'true', focusable: 'false' });
}

function path(svg, d, { fill = 'none', stroke = ink, width = 2.5 } = {}) {
  element(svg, 'path', { d, fill, stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
}

function oval(svg, cx, cy, rx, ry, fill = ink) {
  element(svg, 'ellipse', { cx, cy, rx, ry, fill });
}

export function avatarSwatch(color) {
  const svg = icon('0 0 24 24');
  element(svg, 'rect', { x: 1, y: 1, width: 22, height: 22, rx: 4, fill: color, stroke: '#24352d', 'stroke-opacity': .25 });
  return svg;
}

const faces = {
  oval: 'M32 6C44 6 48 14 47 25C45 36 39 44 32 45C25 44 19 36 17 25C16 14 20 6 32 6Z',
  round: 'M32 7C45 7 52 15 52 25C52 36 44 44 32 44C20 44 12 36 12 25C12 15 19 7 32 7Z',
  square: 'M27 7H37Q49 7 49 20V31Q49 43 37 43H27Q15 43 15 31V20Q15 7 27 7Z',
  heart: 'M32 6C49 6 52 17 48 27C44 37 37 44 32 45C27 44 20 37 16 27C12 17 15 6 32 6Z',
};
const hairstyles = {
  fringe: 'M14 21Q14 4 33 4Q51 5 51 22L49 40Q46 45 43 43Q47 33 46 21Q40 18 37 11Q28 25 17 26L21 43Q15 42 14 34Z',
  cropped: 'M15 25L14 18Q17 6 30 7L35 3L36 7Q48 7 50 19L48 23Q45 17 40 16L21 17Z',
  waves: 'M15 19Q13 5 33 5Q50 4 51 21Q50 28 54 32Q57 39 47 44L43 39Q48 35 45 30L46 21Q39 19 35 13Q30 20 19 21Q17 31 22 35L20 44Q8 41 11 34Q16 26 15 19Z',
  curls: 'M15 25Q9 23 14 17Q10 13 17 11Q16 5 24 7Q26 2 33 6Q38 2 42 7Q49 5 49 12Q55 14 51 19Q55 23 49 26L46 20Q42 22 39 16Q34 22 30 17Q25 23 21 19Z',
  buns: 'M15 22Q12 10 24 7Q19 2 15 4Q7 6 9 14L14 18M49 22Q52 10 40 7Q45 2 49 4Q57 6 55 14L50 18M15 22Q11 7 32 7Q53 7 49 22Q44 19 38 18L32 13L26 18Q20 19 15 22Z',
  bob: 'M14 24Q12 5 32 5Q52 5 50 24L51 38Q48 41 43 40L45 22Q38 20 32 12Q28 20 19 22L21 40Q17 41 13 38Z',
  longStraight: 'M14 23Q13 5 32 5Q51 5 50 23L55 47H41L45 24Q38 21 32 13Q26 22 19 24L23 47H9Z',
  pixie: 'M14 24Q11 11 24 8L20 5L33 7L38 4L45 9Q54 15 48 25L44 19L35 22L38 16L25 22L28 15L18 25Z',
  ponytail: 'M45 12Q53 5 58 11Q61 16 57 27Q54 40 60 43Q49 43 49 32L51 21L45 20ZM14 23Q12 5 32 5Q50 5 50 21L46 25Q39 17 35 14Q26 23 16 26Z',
  braids: 'M14 23Q12 5 32 5Q52 5 50 23L46 26L45 40L43 44L39 46L37 43L39 38L41 29L43 22Q36 19 32 12Q27 20 21 22L23 29L25 38L27 43L25 46L21 44L19 40L18 26Z',
  afro: 'M15 28Q8 29 8 23Q5 17 10 14Q8 8 15 8Q15 2 22 4Q26 0 32 3Q38 0 42 4Q49 2 49 8Q56 8 54 14Q59 17 56 23Q56 29 49 28L46 24Q40 27 36 22Q32 27 28 22Q24 27 18 24Z',
  quiff: 'M15 23Q13 15 22 11Q28 8 37 8Q41 7 45 2Q50 11 44 15Q51 15 49 24L46 21Q42 15 34 16Q25 22 15 23Z',
  mohawk: 'M25 15Q23 10 28 6L28 3L33 6L36 2L40 5L43 3Q44 11 36 16Q29 18 25 15Z',
  tightCurls: 'M14 26Q10 23 14 20Q10 15 16 14Q13 10 19 10Q17 5 23 7Q23 2 29 6Q32 2 36 6Q42 2 43 8Q48 5 49 10Q54 11 50 15Q56 17 51 21Q54 26 48 26L45 22Q41 24 39 19Q35 22 32 19Q27 23 24 19Q20 23 18 21Z',
  curlyFade: 'M16 22L15 14Q12 10 18 10Q17 5 23 7Q23 2 28 6Q30 1 35 5Q39 1 42 6Q48 4 48 9Q55 10 51 15L48 22L44 16Q40 21 36 16Q31 21 27 16Q23 20 19 16Z',
  mullet: 'M15 21Q12 13 20 8Q32 3 41 7Q49 9 49 19L46 23L44 21L44 30Q46 37 53 42L49 44L42 43L39 46L36 44L24 44L19 46L11 42Q19 37 20 29L20 21Z',
  curlyMullet: 'M16 23Q11 20 15 17Q11 13 18 11Q16 6 22 8Q23 2 30 7Q34 2 37 6Q43 2 45 8Q52 7 50 13Q54 16 50 21L46 23L45 29Q51 28 51 34Q56 36 53 40Q56 45 50 46Q47 49 42 45Q36 49 32 45Q27 48 23 45Q16 48 14 43Q8 43 11 38Q9 34 16 32L19 25Z',
  shagMullet: 'M13 22L17 16L16 11L24 9L24 5L31 7L38 4L42 8L49 10L47 14L54 20L48 24L47 31L54 38L49 39L54 46L45 43L43 47L36 43L25 45L21 43L12 47L15 39L10 40L17 32L17 25Z',
  spiky: 'M14 24Q12 19 15 15Q11 15 9 13Q15 13 21 9Q25 6 30 6Q34 5 35 3Q37 6 35 8Q43 7 46 4Q47 8 43 10Q49 10 53 8Q52 12 49 13Q52 15 53 19Q52 18 48 18Q52 22 50 26Q47 21 44 20Q46 24 43 25Q41 20 36 18Q39 23 36 26Q34 21 28 19Q29 23 26 25Q25 22 21 22Q19 24 14 24Z',
  tousled: 'M16 25Q11 19 14 13L20 10L18 6L30 7L34 4L42 9L48 8L46 13Q54 15 49 25L43 17Q40 21 34 24L34 18Q27 25 24 20L26 16Q20 23 16 25Z',
  softCrop: 'M15 24C12 18 14 12 19 9C24 5 33 4 38 6C44 6 49 11 50 17Q51 21 48 24Q46 25 45 20Q43 16 40 16Q36 20 29 21Q25 22 24 20Q20 23 15 24Z',
  curtainCrop: 'M15 29Q11 19 15 13Q19 5 30 7Q34 4 42 8Q53 12 50 24Q49 27 46 29Q47 21 44 19Q42 22 39 22Q39 18 35 15L33 13Q32 17 28 20Q25 24 21 23Q20 26 15 29Z',
  longMens: 'M14 24Q12 7 31 6Q50 6 50 24L52 40L47 45L46 40L40 44L43 24Q44 18 40 15Q33 12 26 12Q22 13 19 17L21 43L16 41L12 45Z',
  longFlow: 'M13 26Q10 8 32 5Q53 6 51 26Q48 32 53 36Q59 42 53 48L45 46L41 49L42 40Q38 36 44 29Q48 23 44 19L32 12Q29 17 20 20Q15 25 20 31Q25 36 20 41L21 49L15 45L10 48Q5 42 11 36Q16 32 13 26Z',
  longLayers: 'M13 25Q11 7 31 5Q52 5 50 24L55 37L50 36L55 46L47 44L44 48L41 40L45 29L42 20Q37 24 25 23L29 17Q24 19 19 22L20 32L24 40L19 48L15 44L8 47L13 38L9 40Z',
  longFine: 'M32 6C42 5 48 12 48 22C47 32 46 42 43 49Q40 50 39 47C42 40 43 30 43 23C37 21 34 16 32 12C29 17 25 21 20 23C20 33 21 43 24 48Q22 50 19 48C16 41 15 31 15 22C15 12 22 5 32 6Z',
  buzz: 'M15 22Q15 6 32 6Q49 6 49 22L46 21L43 16Q32 14 21 16L18 21Z',
  saltCrop: 'M15 23Q14 13 20 9Q25 5 30 5Q37 4 42 8Q50 11 49 24L45 21L43 16Q34 13 21 17L18 23Z',
  saltFade: 'M17 22Q15 14 21 9Q26 5 33 5Q43 5 48 12L47 22L44 16Q35 12 22 17Z',
  freshShave: 'M17 21Q17 8 32 7Q47 8 47 21L43 17Q32 13 21 17Z',
  scalpRegrowth: 'M16 22Q15 8 32 6Q49 7 48 22L43 17Q32 13 21 17Z',
};

const mustacheIcons = {
  chevron: 'M8 37Q14 23 28 19L32 22L36 19Q50 23 56 37Q44 29 32 30Q20 29 8 37Z',
  handlebar: 'M8 17Q3 23 10 27Q16 29 25 21Q29 18 32 22Q36 18 40 21Q49 29 54 27Q61 23 56 17Q65 19 61 29Q56 39 43 34Q34 30 32 29Q27 33 21 34Q8 39 3 29Q-1 19 8 17Z',
  pencil: 'M9 30Q19 23 29 24L32 26L35 24Q45 23 55 30Q44 27 35 28L32 29L29 28Q19 27 9 30Z',
  horseshoe: 'M14 43Q12 20 25 18L32 21L39 18Q52 20 50 43H44Q46 28 37 27Q33 27 32 26Q31 27 27 27Q18 28 20 43Z',
};

const beardIcons = {
  beardShort: 'M17 23Q20 29 25 32L25 35Q32 38 39 35V32Q44 29 47 23L48 29Q47 38 40 42Q32 49 24 42Q17 38 16 29Z',
  beardFull: 'M15 20Q20 29 25 30L24 35Q32 38 40 35L39 30Q44 28 49 20L51 29Q50 41 43 45Q38 50 32 49Q25 49 20 44Q13 38 13 28Z',
  goatee: 'M25 33Q32 38 39 33L40 38Q39 46 32 46Q25 46 24 38Z',
};

const piercingIcons = {
  noseRing: 'M15 26a5 6 0 1 0 10 0a5 6 0 1 0-10 0',
  noseStud: 'M21 22h.1', septum: 'M29 26a5 6 0 1 0 7 0',
  browPiercing: 'M43 13l4 8', lipRing: 'M21 34a5 6 0 1 0 10 0a5 6 0 1 0-10 0',
  labret: 'M32 41h.1', snakeBites: 'M23 38h.1M41 38h.1',
  earStuds: 'M11 29h.1M53 29h.1', helix: 'M6 17q4 -4 9 1',
};

export function avatarIcon(part, choice) {
  const svg = icon('0 0 64 50');
  if (part === 'body') {
    oval(svg, 32, 10, 7, 7, skin);
    path(svg, 'M32 17V32M32 20L20 31M32 20L44 31M32 32L24 45M32 32L40 45', { width: 3 });
    if (choice === 'chest') path(svg, 'M25 23Q24 29 29 29L32 27L35 29Q40 29 39 23', { width: 2 });
  } else if (part === 'face' || part === 'hair') {
    path(svg, faces[part === 'face' ? choice : 'oval'], { fill: skin, width: 1.2 });
    if (part === 'hair' && hairstyles[choice]) {
      const color = { saltCrop: '#777575', saltFade: '#777575', freshShave: '#ddd0bd', scalpRegrowth: '#ad9c8c' }[choice];
      path(svg, hairstyles[choice], { fill: color ?? hair, stroke: color ?? ink, width: 1.4 });
      if (color) {
        for (const [i,[x,y]] of [[22,13],[25,11],[29,9],[32,11],[35,9],[40,12],[43,14],[28,14],[37,13],[20,16]].entries()) {
          oval(svg, x, y, choice === 'freshShave' ? .5 : .83, choice === 'freshShave' ? .5 : .92, choice.startsWith('salt') && i%3 !== 0 ? '#d2ccc1' : '#655749');
        }
        if (choice === 'saltFade') path(svg, 'M17 21L20 19M44 19L47 22', { stroke: '#ad9a8b', width: 2.3 });
      }
    }
    if (part === 'hair' && choice === 'longFine') path(svg, 'M32 7V11M17.5 24Q17.5 40 21.5 46M45 24Q45 39 41.5 46', { stroke: '#ad8470', width: .9 });
    if (part === 'hair' && choice === 'softCrop') path(svg, 'M19 18Q28 17 39 11M23 20Q33 20 40 15', { stroke: '#ad8470', width: .9 });
    if (part === 'hair' && choice === 'curtainCrop') path(svg, 'M33 8Q26 10 22 19M34 9Q41 11 45 16', { stroke: '#ad8470', width: .9 });
    if (part === 'hair' && choice === 'spiky') path(svg, 'M16 17Q26 9 37 11Q43 11 48 8M21 19Q29 13 35 17L40 21', { stroke: '#ad8470', width: .85 });
  } else if (part === 'eyes') {
    if (choice === 'happy') {
      path(svg, 'M9 30Q18 13 27 30M37 30Q46 13 55 30', { width: 3.2 });
    } else {
      const ry = choice === 'sleepy' || choice === 'focused' ? 3.1 : choice === 'almond' ? 5.3 : choice === 'sparkle' ? 8.3 : 7;
      const y = choice === 'sleepy' ? 30 : 23;
      path(svg, choice === 'focused' ? 'M8 24Q15 19 28 29M36 29Q49 19 56 24' : `M8 28Q18 ${y - 13} 28 28M36 28Q46 ${y - 13} 56 28`);
      oval(svg, 18, 28, 6.4, ry);
      oval(svg, 46, 28, 6.4, ry);
      if (choice === 'lashes') path(svg, 'M11 24L6 21M53 24L58 21', { width: 2.7 });
      if (choice === 'sparkle') for (const x of [18, 46]) { oval(svg, x - 1.8, 25, 2, 2, '#fffdf5'); oval(svg, x + 2, 30, 1.05, 1.05, '#fffdf5'); }
    }
  } else if (part === 'brows') {
    if (choice === 'none') path(svg, 'M15 30H25M39 30H49', { stroke: '#867971', width: 1.6 });
    else if (choice === 'arched') path(svg, 'M9 32Q17 12 27 23M37 23Q47 12 55 32');
    else if (choice === 'straight') path(svg, 'M9 25H26M38 25H55', { width: 3.3 });
    else if (choice === 'slanted') path(svg, 'M8 21L27 29M37 29L56 21', { width: 3.3 });
    else path(svg, 'M9 27Q16 20 26 24M38 24Q48 20 55 27', { width: choice === 'bold' ? 5.6 : 2.8 });
  } else if (part === 'nose') {
    if (choice === 'wide') path(svg, 'M29 18Q34 15 39 25Q47 26 43 33Q38 38 32 34Q26 38 21 33Q17 27 25 25Z', { fill: skin });
    else if (choice === 'round') path(svg, 'M30 15Q40 17 40 28Q39 37 27 35Q21 31 24 24Q26 20 30 15Z', { fill: skin });
    else if (choice === 'lifted') path(svg, 'M31 14L28 22Q23 30 31 32L38 29', { width: 3.1 });
    else path(svg, 'M33 12Q32 21 27 27Q22 37 34 37', { width: 3.1 });
  } else if (part === 'mouth') {
    if (choice === 'wow') oval(svg, 32, 26, 9, 11);
    else if (choice === 'quiet') path(svg, 'M18 26H46', { width: 3.5 });
    else if (choice === 'smirk') path(svg, 'M17 30Q35 36 46 21M41 22L46 19L50 22', { width: 3 });
    else if (choice === 'pout') path(svg, 'M16 25Q24 21 27 20Q29 20 32 23Q35 20 37 20Q40 21 48 25Q32 43 16 25ZM17 25Q32 29 47 25', { fill: '#b75c64', width: 1.5 });
    else if (choice === 'grin') {
      path(svg, 'M16 20Q32 27 48 20Q44 37 32 37Q20 37 16 20Z', { fill: ink });
      path(svg, 'M22 23Q32 29 42 23', { stroke: '#fffdf5', width: 3 });
    } else path(svg, 'M15 21Q32 40 49 21', { width: 3.5 });
  } else if (part === 'accessory') {
    if (choice === 'star') {
      path(svg, 'M32 6L38 19L52 20L42 30L44 44L32 37L20 44L22 30L12 20L26 19Z', { fill: '#f5ba4f', width: 2 });
    } else if (choice === 'freckles') {
      for (const [x, y, r] of [[12,22,2.4],[19,28,3],[26,23,2.2],[39,23,2.2],[46,28,3],[53,22,2.4]]) oval(svg, x, y, r, r, '#a16a49');
    } else if (choice === 'glasses') {
      path(svg, 'M7 24H3M28 24Q32 20 36 24M57 24H61M28 25A11 10 0 1 1 6 25A11 10 0 1 1 28 25M58 25A11 10 0 1 1 36 25A11 10 0 1 1 58 25');
    } else if (choice === 'frames') {
      path(svg, 'M6 18H27V32H6ZM37 18H58V32H37ZM27 23H37M6 22H2M58 22H62');
    } else if (choice === 'balaclava') {
      path(svg, 'M16 21Q16 5 32 5Q48 5 48 21L46 34L41 39L42 45H22L23 39L18 34Z', { fill: '#342f3d', width: 1.5 });
      path(svg, 'M20 22Q20 17 25 17H39Q44 17 44 22Q44 26 39 26H25Q20 26 20 22Z', { fill: skin, stroke: '#676170', width: 1.6 });
      oval(svg, 27, 22, 1.65, 2); oval(svg, 37, 22, 1.65, 2);
      path(svg, 'M27 34Q32 30 37 34Q32 38 27 34Z', { fill: skin, stroke: '#676170', width: 1.6 });
    } else if (choice === 'bandana') {
      path(svg, 'M11 16Q32 21 53 16L48 27L32 43L16 27Z', { fill: '#a43444', width: 1.7 });
      path(svg, 'M19 23Q32 27 45 23', { stroke: '#efa2a3', width: 1.7 });
    } else if (choice === 'sunglasses') {
      path(svg, 'M5 20L11 17H25L30 22L34 22L39 17H53L59 20L55 31L51 34H41L36 30L34 25H30L28 30L23 34H13L9 31Z', { fill: '#33252f', width: 1.9 });
      path(svg, 'M12 22L20 21M41 22L49 21', { stroke: '#d5bcca', width: 1.6 });
    } else if (choice === 'wayfarer') {
      path(svg, 'M4 16L27 18L30 22H34L37 18L60 16L56 31Q54 36 44 35Q37 35 35 28L34 25H30L29 28Q27 35 20 35Q10 36 8 31Z', { fill: '#1e302e', width: 2.5 });
      for (const x of [9,55]) oval(svg, x, 20, 1.4, .8, '#e5dad0');
      path(svg, 'M14 23L22 24M41 23L49 23', { stroke: '#839893', width: 1.4 });
    } else if (choice === 'aviator') {
      path(svg, 'M8 18Q16 13 25 17Q31 19 28 27Q24 37 18 38Q12 38 7 28Q4 21 8 18ZM56 18Q48 13 39 17Q33 19 36 27Q40 37 46 38Q52 38 57 28Q60 21 56 18ZM28 18H36M29 24Q32 21 35 24', { fill: '#28443d', stroke: '#b8934c', width: 2 });
    } else if (choice === 'skullMask') {
      path(svg, 'M9 29Q9 15 23 10L29 8L26 5L38 2L35 7L38 8L33 10Q53 12 55 29L59 34L55 35Q52 47 32 48Q12 47 9 35L5 34Z', { fill: '#141218', width: 1.3 });
      path(svg, 'M13 30Q17 13 32 13Q47 13 51 30Q53 38 40 39L38 45H26L24 39Q11 38 13 30Z', { fill: '#fff4e3', width: 1.1 });
      for (const x of [23,41]) { oval(svg,x,28,6,6,'#141218'); oval(svg,x,28,3.15,3.15,'#d4ec4c'); oval(svg,x,28,1.15,1.15,'#141218'); }
      path(svg,'M30 36L32 32L34 36M29 40V45M32 39V46M35 40V45',{ stroke: '#141218', width: 1.15 });
    } else if (Object.hasOwn(beardIcons, choice) || choice === 'beardStubble' || choice === 'mustacheStubble') {
      path(svg, faces.oval, { fill: skin, width: 1.15 });
      path(svg, 'M30 25Q29 28 33 28M27 34Q32 36 37 34', { stroke: '#925f4c', width: 1.2 });
      if (beardIcons[choice]) path(svg, beardIcons[choice], { fill: hair, width: 1.4 });
      else {
        const beard = choice === 'beardStubble';
        const dots = beard ? [[19,28],[21,31],[19,34],[23,35],[22,38],[25,39],[27,40],[30,42],[33,41],[36,41],[39,39],[42,37],[43,34],[45,31],[44,29],[25,36],[38,36]] : [[23,32],[25,30],[27,30],[27,32],[29,31],[34,31],[36,30],[36,32],[39,30],[41,32]];
        for (const [i,[x,y]] of dots.entries()) oval(svg, x, y, .55+(i%3)*.20, .75, '#785d52');
      }
    } else if (Object.hasOwn(mustacheIcons, choice)) {
      path(svg, mustacheIcons[choice], { fill: hair, width: 1.5 });
    } else if (Object.hasOwn(piercingIcons, choice)) {
      oval(svg, 12, 26, 4.5, 8, skin); oval(svg, 52, 26, 4.5, 8, skin);
      path(svg, 'M32 7C45 7 51 14 51 26C51 38 43 46 32 46C21 46 13 38 13 26C13 14 19 7 32 7Z', { fill: skin, width: 1 });
      oval(svg, 23, 20, 1.7, 2); oval(svg, 41, 20, 1.7, 2);
      path(svg, 'M31 23L29 28Q30 30 34 29M25 34Q32 36 39 34', { stroke: '#8b5e47', width: 1.25 });
      const dots = choice === 'noseStud' || choice === 'earStuds' || choice === 'labret' || choice === 'snakeBites';
      path(svg, piercingIcons[choice], { stroke: '#3b4c63', width: dots ? 5.7 : 3.2 });
      path(svg, piercingIcons[choice], { stroke: '#dfe8f8', width: dots ? 3.15 : 1.5 });
    } else if (choice === 'beanie') {
      oval(svg, 32, 8, 5.5, 5.5, '#be729e');
      path(svg, 'M13 32Q13 11 32 11Q51 11 51 32L48 39H16Z', { fill: '#7c3d68', width: 1.7 });
      path(svg, 'M13 30H51V39H13Z', { fill: '#9c547e', width: 1.5 });
      path(svg, 'M20 31V37M26 31V37M32 31V37M38 31V37M44 31V37', { stroke: '#613350', width: 1.3 });
    } else if (choice === 'cap') {
      path(svg, 'M12 32Q12 11 31 11Q51 11 51 32Z', { fill: '#3c658c', width: 1.6 });
      path(svg, 'M14 31Q38 28 53 29Q61 30 60 35Q55 38 43 37L14 35Z', { fill: '#294a6b', width: 1.5 });
      path(svg, 'M31 13Q38 18 39 28', { stroke: '#91b3cf', width: 1.5 });
    } else if (choice === 'headband') {
      path(svg, 'M11 35Q7 8 32 8Q57 8 53 35L47 35Q53 14 32 14Q11 14 17 35Z', { fill: '#ad587a', width: 1.7 });
    } else if (choice === 'bow') {
      path(svg, 'M32 23Q17 10 10 15Q5 22 11 35Q18 38 32 27Q46 38 53 35Q59 22 54 15Q47 10 32 23Z', { fill: '#bf3c59', width: 1.8 });
      oval(svg, 32, 25, 5, 6, '#ec7e93');
    } else if (choice === 'earrings') {
      for (const x of [21, 43]) {
        oval(svg, x, 13, 3, 3, '#eeb65e');
        path(svg, `M${x} 15a8 11 0 1 1 0 22a8 11 0 1 1 0-22Z`, { stroke: '#b67836', width: 2.8 });
      }
    } else if (choice === 'headphones') {
      path(svg, 'M12 32Q10 9 32 9Q54 9 52 32', { stroke: '#426d68', width: 5 });
      path(svg, 'M9 26H17Q22 26 22 31V40H12Q8 40 8 36ZM55 26H47Q42 26 42 31V40H52Q56 40 56 36Z', { fill: '#53847d', width: 1.7 });
    }
  }
  return svg;
}
