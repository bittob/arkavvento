import * as T from './vendor/three.min.js';
import { createAvatarModel, disposeAvatarModel } from './avatar-model.js';

const startAngle = -.18;
const turnStep = Math.PI / 6;

export function setupAvatarPreview(root) {
  const canvas = root.querySelector('canvas');
  const error = root.querySelector('[data-avatar-error]');
  const tools = root.querySelector('[data-avatar-tools]');
  let renderer;
  function available(ready) {
    canvas.hidden = !ready;
    error.hidden = ready;
    tools.hidden = !ready;
  }
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    available(false);
    return { update() {} };
  }

  renderer.setClearColor(0xffffff, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2.4, 2.4, 2.85, -2.85, .1, 40);
  camera.position.set(0, 3.94, 10);
  camera.lookAt(0, 2.42, 0);

  const fill = new T.HemisphereLight(0xfff7ed, 0xbcaa9f, 1.75);
  const key = new T.DirectionalLight(0xffeed7, 2.65);
  key.position.set(-3.8, 7.1, 5.4);
  key.castShadow = true;
  key.target.position.set(0, 2.25, 0);
  key.shadow.mapSize.set(768, 768);
  key.shadow.camera.left = -3.4;
  key.shadow.camera.right = 3.4;
  key.shadow.camera.top = 3.6;
  key.shadow.camera.bottom = -3.2;
  key.shadow.camera.near = .3;
  key.shadow.camera.far = 16;
  key.shadow.normalBias = .027;
  key.shadow.bias = -.00012;
  const edge = new T.DirectionalLight(0xc5dcff, 1.6);
  edge.position.set(3.4, 5, -4.0);
  scene.add(fill, key, key.target, edge);

  function pedestal(rt, rb, height, y, color) {
    const piece = new T.Mesh(new T.CylinderGeometry(rt, rb, height, 72), new T.MeshStandardMaterial({ color, roughness: .90 }));
    piece.position.y = y;
    piece.receiveShadow = true;
    scene.add(piece);
  }
  pedestal(1.51, 1.47, .10, -.18, 0x8eae9e);
  pedestal(1.48, 1.51, .13, -.065, 0xb9d3c4);
  const accent = new T.Mesh(new T.TorusGeometry(1.38, .012, 8, 72), new T.MeshStandardMaterial({ color: 0xa2bdaf, roughness: 1 }));
  accent.rotation.x = -Math.PI / 2;
  accent.position.y = .007;
  scene.add(accent);

  const turntable = new T.Group();
  turntable.rotation.y = startAngle;
  scene.add(turntable);
  let model;
  let signature;
  let pendingAppearance;
  let heightNeeded = 5.68;
  let widthNeeded = 3.68;
  let frame = 0;
  let contextLost = false;
  let previousWidth = 0;
  let previousHeight = 0;
  let previousPixelRatio = 0;
  function draw() {
    frame = 0;
    if (contextLost) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const changedModel = Boolean(pendingAppearance);
    if (changedModel) {
      if (model) {
        turntable.remove(model);
        disposeAvatarModel(model);
      }
      model = createAvatarModel(pendingAppearance);
      pendingAppearance = null;
      const bounds = new T.Box3().setFromObject(model, true);
      const radius = Math.hypot(Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x)), Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z)));
      heightNeeded = Math.max(5.68, bounds.max.y + .56);
      widthNeeded = Math.max(3.68, radius * 2.23);
      const centerY = Math.max(2.42, (bounds.max.y - .3) / 2);
      camera.position.y = centerY + 1.52;
      camera.lookAt(0, centerY, 0);
      turntable.add(model);
    }
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (changedModel || width !== previousWidth || height !== previousHeight || pixelRatio !== previousPixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      const aspect = width / height;
      const vertical = Math.max(heightNeeded, widthNeeded / aspect);
      camera.left = -vertical * aspect / 2;
      camera.right = vertical * aspect / 2;
      camera.top = vertical / 2;
      camera.bottom = -vertical / 2;
      camera.updateProjectionMatrix();
      previousWidth = width;
      previousHeight = height;
      previousPixelRatio = pixelRatio;
    }
    renderer.render(scene, camera);
  }
  function queueDraw() {
    if (!frame && !contextLost) frame = requestAnimationFrame(draw);
  }
  function turn(angle) {
    turntable.rotation.y = angle % (Math.PI * 2);
    queueDraw();
  }

  root.querySelector('[data-avatar-left]').addEventListener('click', () => turn(turntable.rotation.y - turnStep));
  root.querySelector('[data-avatar-right]').addEventListener('click', () => turn(turntable.rotation.y + turnStep));
  root.querySelector('[data-avatar-front]').addEventListener('click', () => turn(0));
  canvas.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') turn(0);
    else turn(turntable.rotation.y + (event.key === 'ArrowLeft' ? -turnStep : turnStep));
  });

  let drag;
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, start: turntable.rotation.y };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) turn(drag.start + (event.clientX - drag.x) * .012);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      canvas.classList.remove('dragging');
    });
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    available(false);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    previousWidth = 0;
    available(true);
    queueDraw();
  });
  new ResizeObserver(queueDraw).observe(root.querySelector('.avatar-stage'));
  window.addEventListener('resize', queueDraw);
  available(true);

  return {
    update(appearance) {
      const next = JSON.stringify(appearance);
      if (next === signature) return;
      pendingAppearance = appearance;
      signature = next;
      queueDraw();
    },
  };
}
