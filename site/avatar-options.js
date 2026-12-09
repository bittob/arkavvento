// Shared by the browser editor and the Worker that validates saved avatars.
export const guestAvatarKey = 'arkavvento.guest-avatar.v1';

export const avatarOptions = {
  body: { label: 'Corpo stick', values: { flat: 'Senza seno', chest: 'Con seno' } },
  face: { label: 'Forma del viso', values: { oval: 'Ovale', round: 'Tondo', square: 'Squadrato', heart: 'A cuore' } },
  skin: { label: 'Tonalità della pelle', values: { ivory: 'Avorio', peach: 'Pesca', sand: 'Sabbia', honey: 'Miele', copper: 'Rame', cocoa: 'Cacao', ebony: 'Ebano', lavender: 'Lilla' } },
  hair: { label: 'Acconciatura', values: { fringe: 'Frangia', cropped: 'Corti', waves: 'Mossi', curls: 'Ricci', buns: 'Due chignon', bob: 'Caschetto con riga centrale', longStraight: 'Lunghi lisci', pixie: 'Pixie', ponytail: 'Coda alta', braids: 'Due trecce', afro: 'Afro', quiff: 'Ciuffo alto', mohawk: 'Cresta', tightCurls: 'Corti a ricci stretti', curlyFade: 'Ricci con sfumatura', mullet: 'Mullet classico', curlyMullet: 'Mullet riccio', shagMullet: 'Mullet sfilato', spiky: 'Corti mossi con punte sfilate', tousled: 'Corti spettinati', softCrop: 'Corti sbarazzini senza punte', curtainCrop: 'Corti con frangia a tendina', longMens: 'Lunghi sciolti all’indietro', longFlow: 'Lunghi sciolti ondulati', longLayers: 'Lunghi scalati con ciuffo laterale', longFine: 'Lunghi lisci e fini con riga centrale', saltCrop: 'Corti brizzolati', saltFade: 'Corti brizzolati con sfumatura', buzz: 'Rasati uniformi', freshShave: 'Rasatura fresca', scalpRegrowth: 'Rasatura con ricrescita', bald: 'Senza capelli' } },
  hairColor: { label: 'Colore dei capelli', values: { chestnut: 'Castano', black: 'Nero', blonde: 'Biondo', auburn: 'Ramato', silver: 'Argento', violet: 'Viola', mint: 'Menta' } },
  eyes: { label: 'Forma degli occhi', values: { bright: 'Tondi', almond: 'A mandorla', lashes: 'Con ciglia', sleepy: 'Sognanti', happy: 'A mezzaluna', sparkle: 'Brillanti', focused: 'Decisi' } },
  iris: { label: 'Colore degli occhi', values: { brown: 'Marrone', blue: 'Azzurro', green: 'Verde', grey: 'Grigio', violet: 'Viola' } },
  brows: { label: 'Sopracciglia', values: { soft: 'Morbide', bold: 'Folte', arched: 'Arcuate', straight: 'Dritte', slanted: 'Inclinate', none: 'Senza' } },
  nose: { label: 'Naso', values: { tiny: 'Piccolo', lifted: 'All’insù', round: 'Tondo', wide: 'Largo' } },
  mouth: { label: 'Bocca', values: { smile: 'Sorriso', grin: 'Sorriso aperto', quiet: 'Neutra', wow: 'Sorpresa', smirk: 'Mezzo sorriso', pout: 'Labbra a cuore' } },
  accessory: { label: 'Dettaglio', values: { none: 'Nessuno', glasses: 'Occhiali tondi', frames: 'Occhiali squadrati', freckles: 'Lentiggini', star: 'Stellina', balaclava: 'Passamontagna', bandana: 'Bandana sul viso', sunglasses: 'Occhiali da sole', beanie: 'Berretto con pon pon', cap: 'Cappellino con visiera', headband: 'Fascia per capelli', bow: 'Fiocco', earrings: 'Orecchini a cerchio', headphones: 'Cuffie', wayfarer: 'Occhiali da sole Wayfarer', aviator: 'Occhiali da sole Aviator', skullMask: 'Maschera a teschio', chevron: 'Baffi folti a V', handlebar: 'Baffi a manubrio', pencil: 'Baffi sottili', horseshoe: 'Baffi a ferro di cavallo', noseRing: 'Anello alla narice', noseStud: 'Punto luce alla narice', septum: 'Septum', browPiercing: 'Piercing al sopracciglio', lipRing: 'Anello al labbro', labret: 'Labret', snakeBites: 'Due piercing al labbro', earStuds: 'Punti luce ai lobi', helix: 'Helix all’orecchio', beardShort: 'Barba corta rifinita', beardFull: 'Barba piena', goatee: 'Pizzetto', beardStubble: 'Barba in ricrescita', mustacheStubble: 'Baffi in ricrescita' } },
};

export const defaultAvatar = Object.freeze({
  body: 'flat', face: 'oval', skin: 'ivory', hair: 'fringe', hairColor: 'chestnut',
  eyes: 'lashes', iris: 'brown', brows: 'soft', nose: 'tiny', mouth: 'quiet', accessory: 'none',
});

export function randomAvatar(seed = Math.floor(Math.random() * 4294967296)) {
  return Object.fromEntries(Object.entries(avatarOptions).map(([part, { values }]) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const choices = Object.keys(values);
    return [part, choices[Math.floor(seed * choices.length / 4294967296)]];
  }));
}

export const avatarPalettes = {
  skin: { ivory: '#f4dbc6', peach: '#edb190', sand: '#d9a47a', honey: '#bb8052', copper: '#9b593a', cocoa: '#784935', ebony: '#503229', lavender: '#bc9edc' },
  hairColor: { chestnut: '#493123', black: '#302b37', blonde: '#e3b454', auburn: '#ac472e', silver: '#c8c5ce', violet: '#8b559e', mint: '#68aa91' },
  iris: { brown: '#18100d', blue: '#24486c', green: '#294a37', grey: '#464452', violet: '#4a2f61' },
};

const hex = /^#[\da-f]{6}$/i;
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const optionalKeys = ['biceps', 'accessories', 'accessoryColors', 'transforms'];
export const accessoryKeys = Object.keys(avatarOptions.accessory.values).filter(key => key !== 'none');
export const mustacheKeys = ['chevron', 'handlebar', 'pencil', 'horseshoe', 'mustacheStubble'];
export const beardKeys = ['beardShort', 'beardFull', 'goatee', 'beardStubble'];
export const facialHairSet = key => mustacheKeys.includes(key) ? mustacheKeys : beardKeys.includes(key) ? beardKeys : null;
export const piercingKeys = ['noseRing', 'noseStud', 'septum', 'browPiercing', 'lipRing', 'labret', 'snakeBites', 'earStuds', 'helix'];
export const accessoryGroups = {
  'Occhiali': ['glasses', 'frames', 'sunglasses', 'wayfarer', 'aviator'],
  'Viso e maschere': ['freckles', 'balaclava', 'bandana', 'skullMask'],
  'Baffi': mustacheKeys,
  'Barbe': beardKeys,
  'Piercing': piercingKeys,
  'Capelli e testa': ['beanie', 'cap', 'headband', 'bow', 'star', 'headphones'],
  'Orecchie': ['earrings'],
};
export const accessoryDefaults = {
  glasses: '#2e3540', frames: '#2e3540', sunglasses: '#33252f', star: '#f6b950',
  balaclava: '#292732', bandana: '#a43444', beanie: '#7c3d68', cap: '#3c658c',
  headband: '#a95076', bow: '#bf3c59', earrings: '#eeb65e', headphones: '#426d68',
  wayfarer: '#24232a', aviator: '#bd9c52', skullMask: '#fff4e3',
  ...Object.fromEntries(piercingKeys.map(key => [key, '#c5cbd5'])),
};

export function canColorAccessory(key) {
  return Object.hasOwn(accessoryDefaults, key) || Boolean(facialHairSet(key));
}
export const identityTransform = Object.freeze({ x: 0, y: 0, size: 100 });
export const transformParts = {
  torso: { label: 'Busto', group: 'Corpo', x: 30, y: 35 },
  chest: { label: 'Seno', group: 'Corpo', x: 16, y: 18, minSize: 60, maxSize: 210 },
  arms: { label: 'Braccia', group: 'Corpo', x: 32, y: 40 },
  biceps: { label: 'Bicipiti', group: 'Corpo', x: 8, y: 10, minSize: 60, maxSize: 210 },
  hands: { label: 'Mani', group: 'Corpo', x: 22, y: 24 },
  legs: { label: 'Gambe', group: 'Corpo', x: 32, y: 40 },
  feet: { label: 'Piedi', group: 'Corpo', x: 22, y: 24 },
  head: { label: 'Testa', group: 'Viso', x: 55, y: 56 },
  eyes: { label: 'Occhi', group: 'Viso', x: 18, y: 21 },
  brows: { label: 'Sopracciglia', group: 'Viso', x: 18, y: 19 },
  nose: { label: 'Naso', group: 'Viso', x: 20, y: 22 },
  mouth: { label: 'Bocca', group: 'Viso', x: 22, y: 18 },
  ears: { label: 'Orecchie', group: 'Viso', x: 17, y: 20 },
  hair: { label: 'Capelli', group: 'Viso', x: 20, y: 21, minSize: 75, maxSize: 135 },
  ...Object.fromEntries(accessoryKeys.map(key => [key, { label: avatarOptions.accessory.values[key], group: 'Accessori', x: 28, y: 29 }])),
  balaclava: { label: 'Passamontagna', group: 'Accessori', x: 7, y: 8, minSize: 97, maxSize: 115 },
};

export function avatarColorHex(part, value) {
  if (typeof value === 'string' && hex.test(value)) return value.toLowerCase();
  const palette = avatarPalettes[part];
  return Object.hasOwn(palette, value) ? palette[value] : palette[defaultAvatar[part]];
}

export function parseAvatarHex(raw) {
  const value = raw.trim().replace(/^#/, '').toLowerCase();
  if (/^[\da-f]{3}$/.test(value)) return '#' + [...value].map(char => char.repeat(2)).join('');
  return /^[\da-f]{6}$/.test(value) ? '#' + value : null;
}

export function rgbAvatarHex(channels) {
  if (channels.length !== 3 || !channels.every(value => Number.isInteger(value) && value >= 0 && value <= 255)) return null;
  return '#' + channels.map(value => value.toString(16).padStart(2, '0')).join('');
}

export function avatarAccessories(input) {
  const selections = Array.isArray(input?.accessories) ? input.accessories : [input?.accessory];
  return accessoryKeys.filter(key => {
    if (!selections.includes(key)) return false;
    const set = facialHairSet(key);
    return !set || selections.find(item => set.includes(item)) === key;
  });
}

export function accessoryColorHex(appearance, key) {
  const value = appearance?.accessoryColors?.[key];
  return typeof value === 'string' && hex.test(value) ? value.toLowerCase() :
    facialHairSet(key) ? avatarColorHex('hairColor', appearance?.hairColor) : accessoryDefaults[key];
}

export function avatarTransform(appearance, part) {
  return appearance.transforms?.[part] ?? identityTransform;
}

function validChoice(part, value) {
  return typeof value === 'string' && (Object.hasOwn(avatarOptions[part].values, value) ||
    (Object.hasOwn(avatarPalettes, part) && hex.test(value)));
}

function validTransform(part, value) {
  const limits = transformParts[part];
  return object(value) && Object.keys(value).length === 3 &&
    [value.x, value.y, value.size].every(Number.isInteger) &&
    Math.abs(value.x) <= limits.x && Math.abs(value.y) <= limits.y &&
    value.size >= (limits.minSize ?? 60) && value.size <= (limits.maxSize ?? 150);
}

export function avatarWithDefaults(input) {
  const base = Object.fromEntries(Object.keys(avatarOptions).map(part => {
    const value = input?.[part];
    return [part, validChoice(part, value) ? (hex.test(value) ? value.toLowerCase() : value) : defaultAvatar[part]];
  }));
  if (input?.biceps === true) base.biceps = true;
  const accessories = avatarAccessories(input);
  base.accessory = accessories[0] ?? 'none';
  if (accessories.length > 1) base.accessories = accessories;
  const colors = {};
  for (const key of Object.keys(input?.accessoryColors ?? {})) {
    const value = input.accessoryColors[key];
    if (canColorAccessory(key) && typeof value === 'string' && hex.test(value) && value.toLowerCase() !== accessoryDefaults[key]) colors[key] = value.toLowerCase();
  }
  if (Object.keys(colors).length) base.accessoryColors = colors;
  const transforms = {};
  for (const part of Object.keys(transformParts)) {
    const value = input?.transforms?.[part];
    if (validTransform(part, value) && (value.x || value.y || value.size !== 100)) transforms[part] = { x: value.x, y: value.y, size: value.size };
  }
  if (Object.keys(transforms).length) base.transforms = transforms;
  return base;
}

export function publicAvatarFace(input) {
  const { body, biceps, transforms, ...head } = avatarWithDefaults(input);
  const visible = Object.entries(transforms ?? {}).filter(([part]) => transformParts[part].group !== 'Corpo');
  if (visible.length) head.transforms = Object.fromEntries(visible);
  return head;
}

export function validAvatar(input) {
  if (!object(input) || !Object.keys(input).every(key => Object.hasOwn(avatarOptions, key) || optionalKeys.includes(key))) return false;
  if (!Object.keys(avatarOptions).every(part => Object.hasOwn(input, part) && validChoice(part, input[part]))) return false;
  if (Object.hasOwn(input, 'biceps') && typeof input.biceps !== 'boolean') return false;
  if (Object.hasOwn(input, 'accessories')) {
    const list = input.accessories;
    if (!Array.isArray(list) || list.length > accessoryKeys.length || list.length !== new Set(list).size || !list.every(key => accessoryKeys.includes(key))) return false;
  }
  if (Object.hasOwn(input, 'accessoryColors') && (!object(input.accessoryColors) ||
      !Object.entries(input.accessoryColors).every(([key, value]) => canColorAccessory(key) && typeof value === 'string' && hex.test(value)))) return false;
  return !Object.hasOwn(input, 'transforms') || (object(input.transforms) &&
    Object.entries(input.transforms).every(([part, value]) => Object.hasOwn(transformParts, part) && validTransform(part, value)));
}
