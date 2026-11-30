import * as T from './vendor/three.min.js';
import { createAvatarModel, disposeAvatarModel } from './avatar-model.js';

export function createEncounterPortrait(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); canvas.hidden = true; });

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2, 2, 3, -3, .1, 24);
  const fill = new T.HemisphereLight(0xfff4ec, 0xb46062, 1.75);
  const key = new T.DirectionalLight(0xffe8d8, 3.15);
  key.position.set(-3, 6, 7);
  const rim = new T.DirectionalLight(0xff998a, 3.6);
  rim.position.set(3, 5, -7);
  scene.add(fill, key, rim);

  return appearance => {
    if (renderer.getContext().isContextLost()) return false;
    const avatar = createAvatarModel(appearance, { pose: 'encounter' });
    try {
      avatar.rotation.y = -.32;
      avatar.getObjectByName('head').rotation.set(-.055, .18, -.082);
      scene.add(avatar);
      const bounds = new T.Box3().setFromObject(avatar, true);
      const center = bounds.getCenter(new T.Vector3());
      const size = bounds.getSize(new T.Vector3());
      const aspect = canvas.width / canvas.height;
      const height = Math.max(size.y + .43, (size.x + .44) / aspect);
      camera.left = -height * aspect / 2;
      camera.right = -camera.left;
      camera.top = height / 2;
      camera.bottom = -camera.top;
      camera.position.set(center.x, center.y + .48, 10);
      camera.lookAt(center);
      camera.updateProjectionMatrix();
      renderer.clear();
      renderer.render(scene, camera);
      return true;
    } finally {
      scene.remove(avatar);
      disposeAvatarModel(avatar);
    }
  };
}
