import * as T from './vendor/three.min.js';
import { createAvatarModel, disposeAvatarModel } from './avatar-model.js';
import { avatarTransform, avatarWithDefaults } from './avatar-options.js';

const logoUrl = new URL('./assets/logo-arkavvento.png', import.meta.url);
const cupOrigin = [0, 1.74, 1.22];
const cupGrips = [[-1.02, 2.71, 1.25], [1.02, 2.71, 1.25]];
const cupBase = [[-.29, 1.87, 1.55], [.29, 1.87, 1.55]];

function localArm(origin, elbow, hand) {
  const local = point => point.map((value, i) => value - origin[i]);
  return { elbow: local(elbow), hand: local(hand) };
}

function posedMii(appearance, origin, arms, tilt) {
  const look = avatarWithDefaults(appearance);
  // Fix the arm anchors for the photo while retaining hand size and other avatar details.
  look.transforms = { ...look.transforms, arms: { x: 0, y: 0, size: 100 }, hands: {
    x: 0, y: 0, size: avatarTransform(look, 'hands').size,
  } };
  const mii = createAvatarModel(look, { armPose: arms.map(([elbow, hand]) => localArm(origin, elbow, hand)) });
  mii.position.set(...origin);
  mii.getObjectByName('rig').position.y = 0; // Frame the upper bodies on the photo's stage.
  mii.getObjectByName('head').rotation.set(-.035, tilt * .8, -tilt);
  return mii;
}

function addMesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function makeTrophy(logo) {
  const trophy = new T.Group();
  trophy.name = 'Arkavvento trophy';
  trophy.position.set(...cupOrigin);
  const gold = new T.MeshStandardMaterial({ color: 0xffb834, roughness: .25, metalness: .44 });
  const accent = new T.MeshStandardMaterial({ color: 0xffde7a, roughness: .20, metalness: .24 });
  const wood = new T.MeshStandardMaterial({ color: 0x822936, roughness: .45 });
  const cylinder = (material, top, bottom, height, y) => addMesh(trophy, new T.CylinderGeometry(top, bottom, height, 48), material, 0, y);
  cylinder(wood, .38, .46, .20, .12);
  cylinder(accent, .40, .45, .05, .038);
  cylinder(accent, .36, .39, .035, .226);
  cylinder(gold, .18, .32, .12, .30);
  cylinder(gold, .22, .116, .29, .48);
  cylinder(accent, .27, .17, .064, .64);
  const bowl = [[0,.63], [.21,.64], [.34,.69], [.47,.77], [.57,.87], [.64,1.00], [.69,1.15],
    [.72,1.30], [.67,1.30], [.64,1.16], [.58,1.02], [.51,.90], [.40,.82], [.28,.77], [0,.76]];
  addMesh(trophy, new T.LatheGeometry(bowl.map(([r, y]) => new T.Vector2(r, y)), 64), gold);
  addMesh(trophy, new T.TorusGeometry(.695, .035, 12, 64), accent, 0, 1.292).rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    const points = [[.68,1.20,0], [.89,1.21,.018], [1.035,1.06,.027], [1.02,.97,.030], [.90,.82,.04], [.57,.81,.064]];
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(side * x, y, z)));
    addMesh(trophy, new T.TubeGeometry(curve, 40, .059, 10, false), accent);
  }
  // Keep both the badge and the printed logo below the rim and inside the bowl's silhouette.
  const badgeY = .99;
  const badge = addMesh(trophy, new T.CylinderGeometry(.26, .26, .042, 48), accent, 0, badgeY, .658);
  badge.name = 'trophy badge';
  badge.rotation.x = Math.PI / 2;
  if (logo) addMesh(trophy, new T.PlaneGeometry(.47, .47), new T.MeshBasicMaterial({
    map: logo, transparent: true, toneMapped: false,
  }), 0, badgeY, .686);
  return trophy;
}

function makeConfetti() {
  const confetti = new T.Group();
  const palette = [0xf6d997, 0xe87465, 0xa1c9a9, 0xffefd9].map(color => new T.MeshBasicMaterial({
    color, side: T.DoubleSide, toneMapped: false,
  }));
  const flake = new T.PlaneGeometry(.10, .19);
  let state = 42;
  const roll = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 54; i++) {
    const mesh = addMesh(confetti, flake, palette[i % palette.length], (roll() - .5) * 9, .6 + roll() * 5.3, -1.9 - roll());
    mesh.rotation.set(roll() * 1.5, roll() * 2.2, roll() * 6.28);
    mesh.scale.setScalar(.58 + roll() * .66);
  }
  return confetti;
}

export function buildBriscolaVictory({ melia, user, livio }, logo, aspect) {
  const scene = new T.Scene();
  const team = [
    posedMii(melia, [-2.45, 0, -.05], [[[-3.22, 2.83, .33], [-3.78, 3.61, .66]], [[-1.66, 2.35, .73], cupGrips[0]]], .12),
    posedMii(user, [0, .40, -.05], [[[-.57, 2.16, .74], cupBase[0]], [[.57, 2.16, .74], cupBase[1]]], -.03),
    posedMii(livio, [2.45, 0, -.05], [[[1.65, 2.37, .76], cupGrips[1]], [[3.23, 2.83, .33], [3.77, 3.69, .66]]], -.14),
  ];
  const trophy = makeTrophy(logo);
  const confetti = makeConfetti();
  scene.add(...team, trophy, confetti);
  const key = new T.DirectionalLight(0xffe5c4, 3.2);
  key.position.set(-3.8, 7.5, 5.8);
  const fill = new T.DirectionalLight(0xffefdb, 1.4);
  fill.position.set(4, 3.8, 4.7);
  const edge = new T.DirectionalLight(0xf9d67c, 3.1);
  edge.position.set(2.4, 5, -5);
  scene.add(new T.HemisphereLight(0xffefdc, 0xa2bea7, 1.85), key, fill, edge);
  const bounds = new T.Box3();
  for (const mii of team) bounds.union(new T.Box3().setFromObject(mii, true));
  const top = bounds.max.y + .32;
  const height = Math.max(top - .91, (bounds.max.x - bounds.min.x + .64) / aspect);
  const middle = top - height / 2;
  const camera = new T.OrthographicCamera(-height * aspect / 2, height * aspect / 2, height / 2, -height / 2, .1, 28);
  const x = (bounds.max.x + bounds.min.x) / 2;
  camera.position.set(x, middle + .48, 12);
  camera.lookAt(x, middle, 0);
  return { scene, camera, team, trophy, dispose() {
    for (const mii of team) disposeAvatarModel(mii);
    disposeAvatarModel(trophy);
    disposeAvatarModel(confetti);
  } };
}

export async function renderBriscolaVictory(target, cast) {
  const surface = document.createElement('canvas');
  const context = surface.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return false;
  let renderer, logo, shot;
  try {
    logo = await new T.TextureLoader().loadAsync(logoUrl.href);
    logo.colorSpace = T.SRGBColorSpace;
    renderer = new T.WebGLRenderer({ canvas: surface, context, alpha: true, antialias: true });
    renderer.setSize(target.width, target.height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    shot = buildBriscolaVictory(cast, logo, target.width / target.height);
    renderer.render(shot.scene, shot.camera);
    const paper = target.getContext('2d');
    if (!paper || context.isContextLost()) return false;
    paper.clearRect(0, 0, target.width, target.height);
    paper.drawImage(surface, 0, 0);
    return true;
  } finally {
    shot?.dispose();
    logo?.dispose();
    renderer?.dispose();
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
