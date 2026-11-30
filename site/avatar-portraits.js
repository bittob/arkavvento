import * as T from './vendor/three.min.js';
import { createAvatarHead, disposeAvatarModel } from './avatar-model.js';

const size = 88;
const cache = new Map();
const jobs = new Map();
let renderer;
let pendingFrame = 0;

function portraitRenderer() {
  const draw = new T.WebGLRenderer({ antialias: true, alpha: true });
  draw.setSize(size, size, false);
  draw.setClearColor(0xffffff, 0);
  draw.toneMapping = T.ACESFilmicToneMapping;
  draw.toneMappingExposure = 1.10;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, .1, 15);
  const main = new T.DirectionalLight(0xffeed7, 2.65);
  main.position.set(-3.8, 4.5, 5.4);
  const rim = new T.DirectionalLight(0xc5dcff, 1.6);
  rim.position.set(3.4, 3, -4);
  scene.add(new T.HemisphereLight(0xfff7ed, 0xbcaa9f, 1.75), main, rim);
  draw.domElement.addEventListener('webglcontextlost', () => { renderer = null; jobs.clear(); });
  return appearance => {
    const head = createAvatarHead(appearance);
    head.rotation.y = -.12;
    scene.add(head);
    try {
      const bounds = new T.Box3().setFromObject(head, true);
      const center = bounds.getCenter(new T.Vector3());
      const extent = bounds.getSize(new T.Vector3());
      const half = Math.max(extent.x, extent.y) * .60;
      camera.left = camera.bottom = -half;
      camera.right = camera.top = half;
      camera.position.set(center.x, center.y, 6);
      camera.lookAt(center.x, center.y, 0);
      camera.updateProjectionMatrix();
      draw.render(scene, camera);
      return copyCanvas(draw.domElement);
    } finally {
      scene.remove(head);
      disposeAvatarModel(head);
    }
  };
}

function copyCanvas(source) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d').drawImage(source, 0, 0, size, size);
  return canvas;
}

function flushPortrait() {
  pendingFrame = 0;
  for (const [target, appearance] of jobs) {
    jobs.delete(target);
    if (!target.isConnected) continue;
    try {
      renderer ??= portraitRenderer();
      const key = JSON.stringify(appearance);
      let bitmap = cache.get(key);
      if (!bitmap) {
        bitmap = renderer(appearance);
        cache.set(key, bitmap);
        if (cache.size > 128) cache.delete(cache.keys().next().value);
      }
      target.replaceChildren(copyCanvas(bitmap));
    } catch {
      if (!renderer) {
        renderer = null;
        jobs.clear();
      }
      // Keep the initials if the portrait is unavailable.
    }
    break;
  }
  schedule();
}

function schedule() {
  if (!pendingFrame && jobs.size) pendingFrame = requestAnimationFrame(flushPortrait);
}

export function queuePortrait(target, appearance) {
  if (renderer === null || !target.isConnected) return;
  jobs.set(target, appearance);
  schedule();
}
