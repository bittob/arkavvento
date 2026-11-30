import { randomAvatar } from './avatar-options.js';

const pixelSize = 3;
const frameStep = 24;
const colors = { red: '#ce3936', green: '#236b45' }; // The red is sampled from the logo's outer ring.
const logoFiles = { red: './assets/logo-arkavvento.png', green: './assets/logo-arkavvento-verde.png' };
// The top and fourth bands lead. The others fill the gaps, with the middle last.
const schedule = [[0, 328], [254, 332], [598, 318], [163, 342], [408, 354]];

function drawLogo(ctx, logo, x, y, radius, angle) {
  if (!logo.complete || !logo.naturalWidth) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(logo, -radius, -radius, 2 * radius, 2 * radius);
  ctx.restore();
}

function drawBars(ctx, width, height, elapsed, logos) {
  ctx.clearRect(0, 0, width, height);
  schedule.forEach(([start, travel], row) => {
    if (elapsed < start) return;
    const top = Math.round(row * height / schedule.length);
    const bottom = Math.round((row + 1) * height / schedule.length);
    const radius = (bottom - top) / 2;
    if (radius < 2) return;
    const fromRight = row % 2 === 0;
    const band = fromRight ? colors.red : colors.green;
    const logo = fromRight ? logos.green : logos.red;
    const progress = Math.min(1, (elapsed - start) / travel);
    const distance = (width + radius * 2) * progress;
    const x = Math.round(fromRight ? width + radius - distance : distance - radius);
    const edge = Math.min(width, Math.max(0, x));
    ctx.fillStyle = band;
    if (fromRight) ctx.fillRect(edge, top, width - edge, bottom - top);
    else ctx.fillRect(0, top, edge, bottom - top);
    if (progress < 1) {
      const angle = (fromRight ? -1 : 1) * (.52 + distance / radius);
      drawLogo(ctx, logo, x, top + radius, radius, angle);
    }
  });
}

export function setupEncounter(root) {
  const canvas = root.querySelector('.maze-encounter-art');
  const panel = root.querySelector('.maze-reveal');
  const portrait = root.querySelector('.maze-reveal-model');
  const name = root.querySelector('#maze-reveal-name');
  const kicker = root.querySelector('#maze-reveal-kicker');
  const revealedGuards = new WeakSet();
  const close = root.querySelector('#maze-reveal-close');
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Begin loading before the player enters the maze, using paths relative to this module on Pages.
  const logos = Object.fromEntries(Object.entries(logoFiles).map(([color, file]) => {
    const image = new Image();
    image.src = new URL(file, import.meta.url).href;
    return [color, image];
  }));
  let frame = 0, timer, opener, portraitLoader, currentIdentity;
  let encounterId = 0;

  function stopWipe() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
  }

  function stop() {
    if (root.hidden) return;
    stopWipe();
    encounterId++;
    root.hidden = panel.hidden = portrait.hidden = true;
    delete root.dataset.phase;
    opener?.focus({ preventScroll: true });
    opener = currentIdentity = null;
  }

  function reveal() {
    if (root.dataset.phase !== 'wipe') return;
    stopWipe();
    const alreadyRevealed = revealedGuards.has(currentIdentity);
    revealedGuards.add(currentIdentity);
    kicker.hidden = alreadyRevealed;
    panel.setAttribute('aria-describedby', alreadyRevealed ? 'maze-reveal-help' : 'maze-reveal-kicker maze-reveal-help');
    root.dataset.phase = 'reveal';
    panel.hidden = false;
    close.focus({ preventScroll: true });
  }

  function play(guard) {
    if (!root.hidden) return;
    const id = ++encounterId;
    opener = document.activeElement;
    currentIdentity = guard.identity ?? guard;
    name.textContent = guard.name;
    portraitLoader ??= import('./encounter-portrait.js').then(({ createEncounterPortrait }) => createEncounterPortrait(portrait));
    portraitLoader.then(draw => {
      if (id === encounterId && draw(guard.appearance ?? randomAvatar(guard.seed))) portrait.hidden = false;
    }).catch(() => { /* The card remains dismissible with its title if WebGL is unavailable. */ });

    root.dataset.phase = 'wipe';
    root.hidden = false;
    // Do not leave movement locked in the wipe if the animation event never fires.
    timer = setTimeout(reveal, reducedMotion.matches ? 270 : 1350);
    if (reducedMotion.matches || !ctx) return;
    const transition = root.getAnimations().find(animation => animation.animationName === 'maze-encounter-wipe');
    const started = performance.now();
    let previousTick = -1;
    function draw(now) {
      const width = Math.max(1, Math.ceil(canvas.clientWidth / pixelSize));
      const height = Math.max(1, Math.ceil(canvas.clientHeight / pixelSize));
      const elapsed = Math.max(0, Number(transition?.currentTime ?? now - started));
      const tick = Math.floor(elapsed / frameStep);
      if (tick !== previousTick || canvas.width !== width || canvas.height !== height) {
        previousTick = tick;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        drawBars(ctx, width, height, tick * frameStep, logos);
      }
      frame = requestAnimationFrame(draw);
    }
    draw(started);
  }

  root.addEventListener('animationend', event => {
    if (event.target === root && ['maze-encounter-wipe', 'maze-encounter-fade'].includes(event.animationName)) reveal();
  });
  window.addEventListener('click', event => {
    if (root.dataset.phase !== 'reveal' || event.button !== 0) return;
    // Clicking outside also dismisses the card, but never activates the control underneath.
    event.preventDefault();
    event.stopPropagation();
    stop();
  }, true);

  function handleKey(event) {
    if (root.hidden) return false;
    const key = event.key;
    const visible = root.dataset.phase === 'reveal';
    if (visible && key === 'Tab') {
      event.preventDefault();
      close.focus({ preventScroll: true });
      return true;
    }
    if (key === 'Escape' || (visible && key === 'Enter')) {
      event.preventDefault();
      if (key === 'Escape' || !event.repeat) stop();
      return true;
    }
    return false;
  }
  return { get active() { return !root.hidden; }, play, stop, handleKey };
}
