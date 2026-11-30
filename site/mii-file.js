import { avatarWithDefaults, validAvatar } from './avatar-options.js';

const format = 'arkavvento-mii';
export const maxMiiSize = 16 * 1024;
export const miiLibraryKey = 'arkavvento.mii-library.v1';
export const maxLibraryMiis = 120;

export function normalizeMii(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 32 || !validAvatar(input?.appearance)) throw new Error('Un Mii ha un nome o un aspetto non valido.');
  return { name, appearance: avatarWithDefaults(input.appearance) };
}

export function serializeMii(mii) {
  return JSON.stringify({ format, version: 1, ...normalizeMii(mii) }, null, 2) + '\n';
}

export function parseMiiFile(raw) {
  if (raw.length > maxMiiSize) throw new Error('Il file del Mii è troppo grande.');
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error('Il file non contiene un JSON valido.'); }
  if (data?.format !== format || data.version !== 1) throw new Error('Scegli un file di un singolo Mii, non il progetto del labirinto.');
  return normalizeMii(data);
}

export function readMiiLibrary(storage = localStorage) {
  const value = storage.getItem(miiLibraryKey);
  if (value === null) return [];
  const data = JSON.parse(value);
  if (data?.version !== 1 || !Array.isArray(data.miis) || data.miis.length > maxLibraryMiis) throw new Error('Libreria non valida.');
  return data.miis.map(normalizeMii);
}

export function saveMiiLibrary(entries, storage = localStorage) {
  if (entries.length > maxLibraryMiis) throw new Error(`La libreria può contenere al massimo ${maxLibraryMiis} Mii.`);
  storage.setItem(miiLibraryKey, JSON.stringify({ version: 1, miis: entries.map(normalizeMii) }));
}

export function miiFilename(name, prefix = 'mii') {
  const slug = name.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${prefix}-${slug || 'personaggio'}.json`;
}
