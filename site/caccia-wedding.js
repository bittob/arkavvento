import * as T from './vendor/three.min.js';
import { createAvatarModel } from './avatar-model.js';
import { avatarColorHex, avatarWithDefaults } from './avatar-options.js';

const duration = 7900;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const phase = (elapsed, still) => {
  const t = still ? .46 : T.MathUtils.clamp(elapsed / (duration - 780), 0, 1);
  return { travel: t * t * (3 - 2 * t), clock: still ? .61 : elapsed / 1000, moving: !still && t < 1 };
};

function loop(frame, renderer) {
  let raf = 0;
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function play() {
    stop();
    const still = reduced();
    if (still) { frame(phase(0, true)); return; }
    let started;
    function tick(now) {
      started ??= now;
      const elapsed = Math.min(now - started, duration);
      frame(phase(elapsed, false));
      if (elapsed < duration) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }
  return { play, stop, renderer };
}

const material = (color, roughness = .78, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
function mesh(group, geometry, paint, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, paint);
  object.position.set(x, y, z);
  group.add(object);
  return object;
}
const box = (g, m, x, y, z, w, h, d) => mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
const ball = (g, m, x, y, z, rx, ry, rz) => {
  const item = mesh(g, new T.SphereGeometry(1, 10, 8), m, x, y, z);
  item.scale.set(rx, ry, rz);
  return item;
};
const yAxis = new T.Vector3(0, 1, 0);
const silk = material(0xf9e3ce), leaf = material(0x45684b), moss = material(0x527852);
const petals = [material(0xf6d8d1), material(0xc4575f), material(0xffeed9), material(0xdd8a85)];
const gold = material(0xcd9f59, .41, .32), darkGold = material(0xa67242);
const ink = material(0x171415);
const limbGeo = new T.CylinderGeometry(1, 1, 1, 7);
const clapPaint = new T.MeshBasicMaterial({ color: 0xffe6aa });
function stroke(object, a, b, width) {
  const direction = b.clone().sub(a);
  object.position.copy(a).lerp(b, .5);
  object.quaternion.setFromUnitVectors(yAxis, direction.clone().normalize());
  object.scale.set(width, direction.length(), width);
}
function vine(g, points, paint, width) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
  return mesh(g, new T.TubeGeometry(curve, Math.max(12, points.length * 3), width, 7), paint);
}
function bouquet(g, x, y, z, scale, salt) {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + salt, reach = (.1 + .046 * i) * scale;
    const ax = Math.cos(a) * reach, az = Math.sin(a) * reach;
    const ay = (.65 - .058 * i) * scale;
    const stem = mesh(g, limbGeo, i % 2 ? leaf : moss);
    stroke(stem, new T.Vector3(x, y, z), new T.Vector3(x + ax, y + ay, z + az), .017 * scale);
    const spray = ball(g, i % 2 ? leaf : moss, x + ax * .85, y + ay * .66, z + az * .7, .07 * scale, .17 * scale, .045 * scale);
    spray.rotation.z = Math.cos(a) * .8;
    ball(g, petals[(i + salt) % petals.length], x + ax, y + ay, z + az, .13 * scale, .09 * scale, .13 * scale);
  }
}

function decorate(scene, logo) {
  const platform = material(0x50342e), outside = material(0x38252a);
  const planks = [0x9a6b55, 0x865747, 0x935e4d, 0x996453, 0x8c5c4d].map(color => material(color));
  const runner = material(0x8e2d3f), binding = material(0xce8468);
  box(scene, outside, 0, -.34, 0, 24, .12, 24);
  box(scene, platform, 0, -.16, -.25, 12.6, .28, 12.8);
  for (let i = 0; i < 22; i++) box(scene, planks[(i * 3) % 5], -5.9 + i * .56, -.021, -.25, .548, .06, 12.5);
  box(scene, runner, 0, .023, .15, 2.95, .042, 10.65);
  for (const x of [-1.36, 1.36]) box(scene, binding, x, .048, .15, .043, .011, 10.62);
  const console = material(0x50302f), burgundy = material(0x67313d);
  box(scene, console, 0, .105, -4.95, 4.65, .192, 2.0);
  box(scene, gold, 0, .18, -4.95, 4.58, .039, 1.98);
  box(scene, burgundy, 0, .21, -4.95, 4.51, .048, 1.94);
  box(scene, console, 0, .115, -3.86, 3.2, .16, .29);
  box(scene, binding, 0, .20, -3.86, 3.2, .03, .29);

  // An arch, candlelight and flowers frame the end of the aisle.
  for (const offset of [-.24, .16]) {
    const points = [[-1.82, .25, -5.56 + offset], [-1.82, 2.75, -5.56 + offset]];
    for (let step = 0; step <= 16; step++) {
      const angle = Math.PI - step / 16 * Math.PI;
      points.push([Math.cos(angle) * 1.82, 2.8 + Math.sin(angle) * 1.35, -5.56 + offset]);
    }
    points.push([1.82, .25, -5.56 + offset]);
    vine(scene, points, offset < 0 ? darkGold : gold, .061);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const angle = .16 + i * .20;
    bouquet(scene, side * (1.76 * Math.cos(angle) + .11), 2.56 + Math.sin(angle) * 1.28, -5.37, .39 + (i % 3) * .09, i);
  }
  const altar = new T.Group();
  altar.position.set(0, 0, -4.85);
  scene.add(altar);
  box(altar, silk, 0, .69, 0, 1.80, .97, .68);
  box(altar, gold, 0, 1.19, 0, 1.95, .08, .73);
  box(altar, runner, 0, .71, .35, .39, .87, .026);
  if (logo) mesh(altar, new T.PlaneGeometry(.31, .31), new T.MeshBasicMaterial({ map: logo, transparent: true }), 0, .80, .366);
  bouquet(altar, 0, 1.23, -.04, .6, 2);
  const flame = new T.MeshBasicMaterial({ color: 0xffc475 });
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const h = .46 + .12 * j;
      box(altar, silk, side * (.66 + j * .08), 1.22 + h * .5, .15, .057, h, .065);
      ball(altar, flame, side * (.66 + j * .08), 1.25 + h, .15, .033, .074, .034);
    }
    for (let j = 0; j < 6; j++) {
      const z = 3.37 - (j * 1.23);
      box(scene, console, side * 4.10, .28, z, 2.48, .43, .73);
      box(scene, burgundy, side * 4.10, .55, z, 2.50, .17, .78);
      box(scene, console, side * 4.10, .91, z - .32, 2.51, .72, .12);
      const x = side * 1.69;
      if (j % 2 === 0) {
        mesh(scene, new T.CylinderGeometry(.13, .18, .4, 12), silk, x, .23, z + .18);
        bouquet(scene, x, .35, z + .15, .56, j + 1);
      }
    }
    for (let i = 0; i < 5; i++) {
      const shade = material([0x672c39, 0x6f3440, 0x7b3545, 0x6f3440, 0x672c39][i]);
      const x = side * (2.77 + .33 * i);
      box(scene, shade, x, 1.94, -6.15, .36, 3.79, .16 + .14 * (1 - i % 2));
    }
  }
  const bulbs = new T.MeshBasicMaterial({ color: 0xffdba6 });
  for (const z of [-5.16, -3.34]) {
    const cable = [];
    for (let i = 0; i <= 16; i++) {
      const x = -5.6 + i * .7, y = 4.94 + x * x * .028;
      cable.push([x, y, z]);
      ball(scene, bulbs, x, y - .11, z, .044, .079, .044);
    }
    vine(scene, cable, darkGold, .018);
  }
  // Petals are fixed floor dressing, not a second animated effect.
  const scatter = new T.CircleGeometry(.052, 6);
  for (let i = 0; i < 57; i++) {
    const x = Math.sin(i * 5.19) * 1.22, z = -3.7 + ((37 * i) % 83) / 83 * 8.6;
    const bits = mesh(scene, scatter, petals[i % 4], x, .055, z);
    bits.rotation.set(-Math.PI / 2, 0, i * .9);
    bits.scale.y = .56;
  }
}

const shadowGeom = new T.CircleGeometry(1, 30);
const shadowPaint = new T.MeshBasicMaterial({ color: 0x2d1c1c, transparent: true, opacity: .20, depthWrite: false });
function shadow(g, x = 0, z = 0) {
  const item = mesh(g, shadowGeom, shadowPaint, x, .054, z);
  item.rotation.x = -Math.PI / 2;
  item.scale.set(.55, .28, 1);
  return item;
}

function actor(scene, person, x, z, scale, guest) {
  const root = new T.Group();
  root.name = person.name;
  root.position.set(x, 0, z);
  scene.add(root);
  const shape = createAvatarModel(person.appearance);
  root.add(shape);
  shape.scale.setScalar(scale);
  const complexion = material(avatarColorHex('skin', avatarWithDefaults(person.appearance).skin));
  const limbParent = shape.getObjectByName('rig');
  shape.getObjectByName('part-arms').visible = false;
  if (!guest) shape.getObjectByName('part-legs').visible = false;
  const limbs = [-1, 1].map(side => ({
    side, upper: mesh(limbParent, limbGeo, ink), fore: mesh(limbParent, limbGeo, ink),
    hand: ball(limbParent, complexion, 0, 0, 0, .13, .14, .108),
    thigh: guest ? null : mesh(limbParent, limbGeo, ink), shin: guest ? null : mesh(limbParent, limbGeo, ink),
    foot: guest ? null : ball(limbParent, complexion, 0, 0, 0, .112, .09, .168),
  }));
  const head = shape.getObjectByName('head');
  const bow = new T.Group();
  bow.position.set(0, 2.54, .12);
  const bowPaint = guest ? silk : material(0x9c3045);
  for (const sign of [-1, 1]) {
    mesh(bow, new T.ConeGeometry(.117, .205, 3), bowPaint, sign * .095, 0, .025).rotation.z = sign * Math.PI / 2;
  }
  ball(bow, bowPaint, 0, 0, .011, .06, .06, .048);
  limbParent.add(bow);
  const clap = guest ? new T.Group() : null;
  if (clap) {
    clap.position.set(0, 2.41, .67);
    for (const sign of [-1, 1]) box(clap, clapPaint, sign * .22, .115, 0, .048, .17, .039).rotation.z = -sign * .69;
    box(clap, clapPaint, 0, .19, 0, .039, .15, .034);
    limbParent.add(clap);
  }
  shadow(root);
  function pose(clock, moving, facing, salt = 0, energy = 1) {
    const beat = clock * (guest ? 9.5 : 6.8) + salt;
    const swing = moving ? Math.sin(beat) * energy : 0;
    if (clap) clap.visible = Math.cos(beat) < -.88;
    shape.rotation.y = facing;
    shape.position.y = guest ? Math.max(0, Math.sin(beat * 2.0)) * .016 : Math.abs(swing) * .092;
    head.rotation.set(guest ? .035 + Math.sin(beat) * .047 : -.08, guest ? Math.sin(beat / 3) * .1 : .16 + swing * .1, guest ? .03 : -.06);
    for (const { side, upper, fore, hand, thigh, shin, foot } of limbs) {
      const shoulder = new T.Vector3(side * .10, 2.37, 0);
      const elbow = guest ? new T.Vector3(side * .46, 1.95, .30) : new T.Vector3(side * .43, 1.87, side * swing * .27);
      const gap = guest ? .102 + (.5 + .5 * Math.cos(beat)) ** 1.8 * .26 : .5;
      const palm = guest ? new T.Vector3(side * gap, 2.27 + .05 * Math.sin(beat), .62) : new T.Vector3(side * .53, 1.51, .15 + side * swing * .39);
      stroke(upper, shoulder, elbow, .078);
      stroke(fore, elbow, palm, .071);
      hand.position.copy(palm);
      hand.rotation.z = guest ? side * .43 : side * .24;
      if (thigh) {
        const stride = -side * swing, lift = Math.max(0, stride) * .26;
        const hip = new T.Vector3(side * .075, 1.23, 0);
        const knee = new T.Vector3(side * .21, .68 + lift * .39, stride * .28 + .03);
        const ankle = new T.Vector3(side * .29, .145 + lift, stride * .55);
        stroke(thigh, hip, knee, .084);
        stroke(shin, knee, ankle, .082);
        foot.position.set(ankle.x, .092 + lift, ankle.z + .08);
      }
    }
  }
  return { root, pose };
}

function standee(scene, texture) {
  const root = new T.Group();
  scene.add(root);
  shadow(root);
  const prop = new T.Group();
  root.add(prop);
  const kraft = material(0xa87654), canvas = new T.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: .44, side: T.DoubleSide });
  const edge = new T.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: .44, color: 0xc49972, side: T.DoubleSide });
  box(prop, kraft, 0, .106, 0, 1.14, .16, .55);
  box(prop, gold, 0, .188, .008, 1.08, .026, .43);
  const support = mesh(prop, limbGeo, kraft);
  stroke(support, new T.Vector3(0, .19, -.22), new T.Vector3(0, 1.28, -.02), .069);
  const portrait = new T.PlaneGeometry(1.34, 2.34);
  mesh(prop, portrait, edge, 0, 1.35, .001).scale.set(1.035, 1.016, 1);
  mesh(prop, portrait, canvas, 0, 1.35, .038);
  return { root, prop };
}

async function wedding3d(target, cast, imageUrl, surface, context) {
  const renderer = new T.WebGLRenderer({ canvas: surface, antialias: true, context });
  const loader = new T.TextureLoader();
  const [cutout, logo] = await Promise.all([
    loader.loadAsync(imageUrl), loader.loadAsync('./assets/logo-arkavvento.png').catch(() => null),
  ]);
  cutout.colorSpace = T.SRGBColorSpace;
  if (logo) logo.colorSpace = T.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  const scene = new T.Scene();
  scene.background = new T.Color(0x33262b);
  decorate(scene, logo);
  const key = new T.DirectionalLight(0xffe1b5, 2.9);
  key.position.set(-2.2, 7, 5);
  const fill = new T.DirectionalLight(0xffe5d7, 1.8);
  fill.position.set(9, 4, 1);
  const rim = new T.DirectionalLight(0xf6b570, 2.35);
  rim.position.set(1, 5, -9);
  scene.add(new T.HemisphereLight(0xf9e2d6, 0xb88470, 1.56), key, fill, rim);
  const livio = actor(scene, cast.livio, -.62, 4.4, .59, false);
  const lisa = standee(scene, cutout);
  const guests = cast.guests.map((person, i) => {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    return { ...actor(scene, person, side * (2.25 + .16 * (row % 2)), 3.4 - row * 1.21, .43, true), side };
  });
  const camera = new T.OrthographicCamera(-7.3, 7.3, 5, -5, .1, 65);
  camera.position.set(10.3, 9.1, 7.5);
  camera.lookAt(0, .77, -.35);
  let last;
  function frame({ travel, clock, moving }) {
    const w = Math.round(target.clientWidth || 900), h = Math.round(target.clientHeight || 620);
    if (!last || last[0] !== w || last[1] !== h) {
      last = [w, h];
      const aspect = w / h, top = Math.max(4.98, 7.24 / aspect);
      Object.assign(camera, { left: -top * aspect, right: top * aspect, top, bottom: -top });
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    const z = T.MathUtils.lerp(4.61, -3.39, travel);
    livio.root.position.z = z;
    livio.pose(clock, moving, 2.42, 0, .9);
    lisa.root.position.set(.66, 0, z - .04);
    lisa.prop.rotation.y = 1.0;
    lisa.prop.rotation.z = moving ? Math.sin(clock * 8.1) * .037 : 0;
    lisa.prop.position.y = moving ? .055 * Math.abs(Math.sin(clock * 8.1)) : 0;
    for (let i = 0; i < guests.length; i++) guests[i].pose(clock, true, guests[i].side < 0 ? 1.04 : -1.02, i * 1.31);
    renderer.render(scene, camera);
  }
  target.append(surface);
  let lastPose = phase(0, true);
  const observer = new ResizeObserver(() => { if (!target.closest('[hidden]')) frame(lastPose); });
  observer.observe(target);
  return loop(pose => { lastPose = pose; frame(pose); }, '3d');
}

function getImage(src) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

async function wedding2d(target, cast, imageUrl) {
  const surface = document.createElement('canvas'), paper = surface.getContext('2d');
  const [{ comicMii }, cutout] = await Promise.all([import('./arkinator-comic-mii.js'), getImage(imageUrl)]);
  const actors = [cast.livio, ...cast.guests].map(person => ({
    face: comicMii(person.appearance).canvas, skin: avatarColorHex('skin', avatarWithDefaults(person.appearance).skin),
  }));
  function path(points, color, line) {
    paper.beginPath(); paper.moveTo(...points[0]);
    for (const point of points.slice(1)) paper.lineTo(...point);
    if (line) { paper.strokeStyle = color; paper.lineWidth = line; paper.stroke(); }
    else { paper.closePath(); paper.fillStyle = color; paper.fill(); }
  }
  function circle(x, y, r, color) {
    paper.fillStyle = color; paper.beginPath(); paper.arc(x, y, r, 0, Math.PI * 2); paper.fill();
  }
  function sprite(person, x, y, scale, beat, guest, side) {
    paper.save(); paper.translate(x, y); paper.scale(scale, scale);
    const pace = Math.sin(beat), lift = guest ? 0 : -Math.abs(pace) * 4;
    const movement = guest ? 0 : pace * 11;
    path([[-12 - movement, 0], [-4, -11], [0, -26], [6, -12], [12 + movement, 0]], '#1a181b', 5);
    path([[0, -24], [0, -50 + lift]], '#1a181b', 8);
    const spread = guest ? 4 + (1 + Math.cos(beat)) * 9 : 18;
    for (const sign of [-1, 1]) {
      const hand = [sign * spread + (guest ? side * 10 : 0), guest ? -45 : -23 + sign * movement];
      path([[0, -45 + lift], [sign * 18, -30], hand], '#1a181b', 4.5);
      circle(...hand, 3.8, person.skin);
    }
    const w = 61 * Math.min(1, person.face.width / person.face.height), h = 59 * Math.min(1, person.face.height / person.face.width);
    paper.drawImage(person.face, -w * .5, -43 - h + lift, w, h);
    paper.restore();
  }
  function frame({ travel, clock, moving }) {
    const width = Math.round(Math.min(1200, Math.max(640, target.clientWidth * 1.35)));
    const height = Math.round(width * (target.clientHeight || 660) / (target.clientWidth || 960));
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }
    paper.setTransform(surface.width / 900, 0, 0, surface.height / 620, 0, 0);
    const glow = paper.createLinearGradient(0, 0, 0, 620);
    glow.addColorStop(0, '#302732'); glow.addColorStop(1, '#8e5446');
    paper.fillStyle = glow; paper.fillRect(0, 0, 900, 620);
    const floor = [[150, 178], [750, 178], [884, 620], [16, 620]];
    path(floor, '#ad7856');
    for (let i = 0; i < 18; i++) path([[151 + i * 35, 182], [14 + i * 51, 620]], '#845940', 1);
    path([[389, 192], [508, 192], [595, 620], [304, 620]], '#ad414c');
    for (const sign of [-1, 1]) path([[450 + sign * 56, 193], [450 + sign * 140, 620]], '#e6ae79', 3);
    const arch = [[365, 199], [365, 135], [374, 101], [399, 73], [450, 62], [503, 73], [527, 99], [536, 135], [536, 199]];
    path(arch, '#e1a961', 8);
    for (let i = 0; i < arch.length; i++) {
      for (let k = 0; k < 4; k++) circle(arch[i][0] + Math.sin(k * 3.5) * 16, arch[i][1] + Math.cos(k * 1.9) * 12, 5, ['#ffe2cb', '#c95e67', '#54784d', '#f7beaf'][k]);
    }
    path([[408, 150], [490, 150], [490, 189], [408, 189]], '#fbe8d5');
    path([[444, 150], [456, 150], [456, 188], [444, 188]], '#b54150');
    for (let i = 0; i < 17; i++) circle(90 + i * 45, 37 + 22 * Math.sin(i * Math.PI / 16), 3.6, '#ffd394');
    for (const side of [-1, 1]) for (let row = 0; row < 6; row++) {
      const y = 230 + row * 53, x = 450 + side * (136 + row * 16);
      path([[x - 86, y - 25], [x + 86, y - 25], [x + 99, y - 8], [x - 99, y - 8]], '#653a42');
    }
    const crowd = actors.slice(1).map((person, i) => {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
      return { x: 450 + side * (143 + row * 14), y: 241 + row * 55, person, scale: .68 + row * .087, guest: true, side, beat: clock * 9.5 + i };
    });
    const y = 535 - travel * 311, scale = 1.23 - travel * .57;
    crowd.push({ x: 450 - 32 * scale, y, person: actors[0], scale, beat: moving ? clock * 7 : 0, guest: false, side: 0 });
    crowd.push({ x: 450 + 35 * scale, y, scale });
    for (const item of crowd.sort((a, b) => a.y - b.y)) {
      if (item.person) sprite(item.person, item.x, item.y, item.scale, item.beat, item.guest, item.side);
      else {
        paper.save(); paper.translate(item.x, item.y); paper.scale(scale, scale);
        paper.rotate(moving ? Math.sin(clock * 8) * .045 : 0);
        const bounce = moving ? 4 * Math.abs(Math.sin(clock * 8)) : 0;
        paper.drawImage(cutout, -31, -113 - bounce, 62, 109);
        path([[-31, -6 - bounce], [31, -6 - bounce], [32, -bounce], [-32, -bounce]], '#946944');
        paper.restore();
      }
    }
  }
  target.append(surface);
  return loop(frame, '2d');
}

export async function wedding(target, cast, imageUrl) {
  const surface = document.createElement('canvas');
  const context = surface.getContext('webgl2', { antialias: true });
  if (context) {
    try { return await wedding3d(target, cast, imageUrl, surface, context); }
    catch { surface.remove(); context.getExtension('WEBGL_lose_context')?.loseContext(); }
  }
  return wedding2d(target, cast, imageUrl);
}
