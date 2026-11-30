import {
  accessoryColorHex, accessoryGroups, avatarAccessories, avatarColorHex, canColorAccessory,
  avatarOptions, avatarPalettes, avatarTransform, avatarWithDefaults, identityTransform, facialHairSet, parseAvatarHex, rgbAvatarHex, transformParts,
} from './avatar-options.js';
import { avatarIcon, avatarSwatch } from './avatar-icons.js';

const groups = {
  body: 'body', skin: 'skin', face: 'face', eyes: 'eyes', iris: 'eyes', brows: 'eyes',
  nose: 'nose', mouth: 'mouth', hair: 'hair', hairColor: 'hair', accessory: 'accessories',
};

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function button(text, click, className = 'secondary') {
  const control = node('button', text, className);
  control.type = 'button';
  control.addEventListener('click', click);
  return control;
}

function label(text, input, className) {
  const field = node('label', text, className);
  field.append(input);
  return field;
}

const accessorySwatches = ['#292732', '#a43444', '#316a55', '#3c658c', '#7c3d68', '#f6b950', '#f4dbc6'];

function colorEditor({ caption = 'Colore personalizzato', resolve, select, reset }) {
  const wrapper = node('details', '', 'avatar-custom-color');
  const summary = node('summary', caption);
  const sample = node('span', '', 'avatar-custom-sample');
  summary.append(sample);
  wrapper.append(summary);
  const custom = node('div', '', 'avatar-color-forms');
  wrapper.append(custom);

  const swatches = [];
  if (reset) {
    const palette = node('div', '', 'avatar-choice-grid avatar-palette');
    palette.setAttribute('role', 'group');
    palette.setAttribute('aria-label', 'Colori pronti');
    for (const value of accessorySwatches) {
      const control = button('', () => select(value), 'secondary avatar-choice-tile');
      control.title = value.toUpperCase();
      control.setAttribute('aria-label', value.toUpperCase());
      control.append(avatarSwatch(value));
      palette.append(control);
      swatches.push([value, control]);
    }
    custom.append(palette);
  }
  const picker = node('input');
  picker.type = 'color';
  picker.addEventListener('input', () => select(picker.value));
  custom.append(label('Selettore colore', picker, 'avatar-native-color'));

  const msg = node('p', '', 'avatar-color-status');
  msg.setAttribute('role', 'status');
  const apply = (color, help) => {
    msg.textContent = color ? '' : help;
    if (color) select(color);
  };
  const applyOnEnter = (input, apply) => input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      apply();
    }
  });
  const hex = node('input');
  hex.maxLength = 7;
  hex.autocomplete = 'off';
  hex.spellcheck = false;
  hex.placeholder = '#12AB34';
  const applyHex = () => apply(parseAvatarHex(hex.value), 'Inserisci un HEX valido, ad esempio #12AB34 o #ABC.');
  applyOnEnter(hex, applyHex);
  const hexRow = node('div', '', 'avatar-color-row');
  hexRow.append(label('HEX', hex), button('Applica HEX', applyHex));
  custom.append(hexRow);

  const rgb = node('div', '', 'avatar-rgb');
  const rgbInputs = ['R', 'G', 'B'].map(channel => {
    const input = node('input');
    input.maxLength = 3;
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', { R: 'Rosso (R)', G: 'Verde (G)', B: 'Blu (B)' }[channel]);
    rgb.append(label(channel, input));
    return input;
  });
  const applyRgb = () => apply(rgbAvatarHex(rgbInputs.map(input => /^\d{1,3}$/.test(input.value.trim()) ? Number(input.value.trim()) : NaN)), 'Ogni valore RGB deve essere un numero da 0 a 255.');
  for (const input of rgbInputs) applyOnEnter(input, applyRgb);
  custom.append(rgb, button('Applica RGB', applyRgb), msg);
  if (reset) custom.append(button('Colore originale', reset));

  let previous = null;
  return {
    wrapper,
    sync(value) {
      if (value === previous) return;
      previous = value;
      const color = resolve(value);
      picker.value = hex.value = color;
      rgbInputs.forEach((input, index) => { input.value = parseInt(color.slice(1 + 2 * index, 3 + 2 * index), 16); });
      sample.replaceChildren(...(reset || value?.startsWith('#') ? [avatarSwatch(color)] : []));
      sample.setAttribute('aria-hidden', 'true');
      for (const [swatch, control] of swatches) control.setAttribute('aria-pressed', String(swatch === color));
      msg.textContent = '';
    },
  };
}

function choiceGrid(part, spec, choose, tint) {
  const picker = node('fieldset', '', 'avatar-picker');
  const gear = part === 'accessory';
  picker.append(node('legend', gear ? 'Accessori indossabili' : spec.label));
  const isColor = Object.hasOwn(avatarPalettes, part);
  const sections = gear ? Object.entries(accessoryGroups) : [['', Object.keys(spec.values)]];
  const controls = [];
  for (const [section, choices] of sections) {
    if (section) picker.append(node('p', section, 'avatar-accessory-group'));
    const grid = node('div', '', 'avatar-choice-grid');
    if (section) { grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', section); }
    if (isColor) grid.classList.add('avatar-palette');
    for (const value of choices) {
      const name = spec.values[value];
      const control = button(null, () => choose(part, value), 'secondary avatar-choice-tile');
      control.setAttribute('aria-label', name);
      control.title = name;
      control.dataset.avatarTile = part;
      control.dataset.value = value;
      control.append(isColor ? avatarSwatch(avatarColorHex(part, value)) : avatarIcon(part, value));
      grid.append(control);
      controls.push([value, control]);
    }
    picker.append(grid);
  }
  const color = isColor ? colorEditor({ resolve: value => avatarColorHex(part, value), select: value => choose(part, value) }) : null;
  if (color) picker.append(color.wrapper);
  const summary = gear ? node('p', '', 'avatar-gear-summary') : null;
  const gearColors = gear ? node('div', '', 'avatar-gear-colors') : null;
  if (gear) picker.append(summary, gearColors);
  const editors = new Map();
  let signature;
  function syncGear(appearance, selected) {
    if (signature !== selected.join('|')) {
      signature = selected.join('|');
      summary.textContent = selected.length ? `Indossati: ${selected.map(key => spec.values[key]).join(', ')}.` : 'Puoi indossarne più di uno.';
      if (selected.includes('balaclava')) summary.textContent += ' Il passamontagna copre i capelli.';
      const displays = [];
      for (const key of selected) {
        if (!canColorAccessory(key)) continue;
        if (!editors.has(key)) {
          editors.set(key, colorEditor({
            caption: `Colore · ${spec.values[key]}`,
            resolve: value => value,
            select: value => tint(key, value),
            reset: () => tint(key, undefined),
          }));
        }
        displays.push(editors.get(key).wrapper);
      }
      gearColors.replaceChildren(...displays);
    }
    for (const key of selected) editors.get(key)?.sync(accessoryColorHex(appearance, key));
  }
  return {
    picker,
    sync(appearance) {
      const selected = gear ? avatarAccessories(appearance) : [appearance[part]];
      for (const [value, control] of controls) control.setAttribute('aria-pressed', String(selected.includes(value)));
      color?.sync(appearance[part]);
      if (gear) syncGear(appearance, selected);
      picker.disabled = (part === 'hairColor' && appearance.hair === 'bald') || (part === 'iris' && appearance.eyes === 'happy');
    },
  };
}

function bodyControls(toggleBiceps, resize) {
  const picker = node('div', '', 'avatar-body-controls');
  const toggle = node('input');
  toggle.type = 'checkbox';
  toggle.id = 'avatar-biceps';
  toggle.addEventListener('change', () => toggleBiceps(toggle.checked));
  const caption = node('label', 'Aggiungi bicipiti', 'avatar-body-toggle');
  caption.htmlFor = toggle.id;
  caption.prepend(toggle);
  picker.append(caption);

  function sizeRow(part, title, visible) {
    const row = node('div', '', 'avatar-ranges');
    const slider = node('input');
    slider.id = `avatar-body-${part}-size`;
    slider.type = 'range';
    slider.min = transformParts[part].minSize;
    slider.max = transformParts[part].maxSize;
    slider.step = 1;
    slider.addEventListener('input', () => resize(part, Number(slider.value)));
    const output = node('output');
    output.setAttribute('for', slider.id);
    const name = label(title, output);
    name.htmlFor = slider.id;
    row.append(name, slider);
    picker.append(row);
    return appearance => {
      row.hidden = !visible(appearance);
      const { size } = avatarTransform(appearance, part);
      slider.value = size;
      output.value = `${size}%`;
    };
  }

  const syncBiceps = sizeRow('biceps', 'Dimensione dei bicipiti', appearance => appearance.biceps);
  const syncChest = sizeRow('chest', 'Dimensione del seno', appearance => appearance.body === 'chest');
  return {
    picker,
    sync(appearance) {
      toggle.checked = appearance.biceps === true;
      syncBiceps(appearance);
      syncChest(appearance);
    },
  };
}

function availableParts(appearance) {
  const accessories = avatarAccessories(appearance);
  return Object.keys(transformParts).filter(part => {
    if (transformParts[part].group === 'Accessori') return accessories.includes(part);
    if (part === 'chest') return appearance.body === 'chest';
    if (part === 'biceps') return appearance.biceps === true;
    if (part === 'hair') return appearance.hair !== 'bald';
    if (part === 'brows') return appearance.brows !== 'none';
    return true;
  });
}

function adjustments(form, changed) {
  const list = form.querySelector('#avatar-adjust-part');
  const ranges = [...form.querySelectorAll('[data-avatar-adjust]')];
  const outputs = new Map([...form.querySelectorAll('[data-avatar-output]')].map(item => [item.dataset.avatarOutput, item]));
  let current;
  let signature;
  function sync(appearance) {
    current = appearance;
    const parts = availableParts(appearance);
    if (signature !== parts.join('|')) {
      signature = parts.join('|');
      const selected = list.value;
      const groups = new Map();
      for (const part of parts) {
        const { label, group } = transformParts[part];
        if (!groups.has(group)) {
          const menu = node('optgroup');
          menu.label = group;
          groups.set(group, menu);
        }
        groups.get(group).append(new Option(label, part));
      }
      list.replaceChildren(...groups.values());
      if (parts.includes(selected)) list.value = selected;
    }
    const part = list.value;
    const values = avatarTransform(appearance, part);
    const limits = transformParts[part];
    for (const range of ranges) {
      const key = range.dataset.avatarAdjust;
      range.min = key === 'size' ? limits.minSize ?? 60 : -limits[key];
      range.max = key === 'size' ? limits.maxSize ?? 150 : limits[key];
      range.value = values[key];
      outputs.get(key).value = key === 'size' ? `${values[key]}%` : String(values[key]);
    }
  }
  list.addEventListener('change', () => sync(current));
  ranges.forEach(range => range.addEventListener('input', () => {
    changed(list.value, { ...avatarTransform(current, list.value), [range.dataset.avatarAdjust]: Number(range.value) });
  }));
  form.querySelector('#avatar-adjust-reset').addEventListener('click', () => changed(list.value, identityTransform));
  return { sync };
}

export function setupAvatarControls(form, onChange) {
  let current;
  const fields = [];
  const summaries = [...form.querySelectorAll('[data-avatar-choice]')];
  const setTransform = (part, value) => set({ ...current, transforms: { ...current.transforms, [part]: value } }, true);
  const transform = adjustments(form, setTransform);

  function choose(part, value) {
    if (part !== 'accessory') set({ ...current, [part]: value }, true);
    else {
      const selected = avatarAccessories(current);
      const exclusive = facialHairSet(value);
      const next = selected.includes(value) ? selected.filter(item => item !== value) :
        [...selected.filter(item => !exclusive?.includes(item)), value];
      set({ ...current, accessories: next }, true);
    }
  }
  const tint = (key, value) => set({ ...current, accessoryColors: { ...current.accessoryColors, [key]: value } }, true);
  for (const [part, spec] of Object.entries(avatarOptions)) {
    const field = choiceGrid(part, spec, choose, tint);
    form.querySelector(`[data-avatar-options="${groups[part]}"]`).append(field.picker);
    fields.push(field);
  }
  const figure = bodyControls(checked => set({ ...current, biceps: checked }, true),
    (part, size) => setTransform(part, { ...avatarTransform(current, part), size }));
  form.querySelector('[data-avatar-options="body"]').append(figure.picker);
  fields.push(figure);

  function set(appearance, notify = false) {
    current = avatarWithDefaults(appearance);
    for (const field of fields) field.sync(current);
    for (const summary of summaries) {
      const part = summary.dataset.avatarChoice;
      const value = current[part];
      if (summary.dataset.value === value) continue;
      summary.dataset.value = value;
      summary.title = avatarOptions[part].values[value] ?? value;
      summary.setAttribute('aria-hidden', 'true');
      summary.replaceChildren(part === 'skin' ? avatarSwatch(avatarColorHex(part, value)) : avatarIcon(part, value));
    }
    transform.sync(current);
    if (notify) onChange(current);
  }
  return { set, get: () => current };
}
