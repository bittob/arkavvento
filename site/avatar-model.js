import * as T from './vendor/three.min.js';
import { accessoryColorHex, avatarAccessories, avatarColorHex, avatarTransform, avatarWithDefaults } from './avatar-options.js';
import { bristleMesh, buildWearables, hairNoise } from './avatar-gear.js';
const profiles = {
  oval: [[0, -1.12], [.28, -1.055], [.55, -.901], [.77, -.657], [.96, -.332], [1.075, .09], [1.095, .44], [1, .72], [.78, .954], [.44, 1.065], [0, 1.10]],
  round: [[0, -.95], [.45, -.87], [.82, -.70], [1.06, -.44], [1.18, -.06], [1.18, .29], [1.07, .62], [.86, .88], [.48, 1.02], [0, 1.06]],
  square: [[0, -.96], [.48, -.92], [.81, -.82], [1.02, -.61], [1.09, -.26], [1.10, .30], [1.03, .68], [.87, .89], [.50, 1.01], [0, 1.04]],
  heart: [[0, -.99], [.37, -.91], [.64, -.73], [.87, -.45], [1.07, -.06], [1.17, .31], [1.07, .65], [.83, .91], [.45, 1.06], [0, 1.08]],
};
const headDepth = .78;
const sphere = new T.SphereGeometry(1, 24, 16);
const tubeUnit = new T.CylinderGeometry(1, 1, 1, 16);
const rings = new T.TorusGeometry(1, .082, 10, 36);

function material(color, roughness = .78) {
  return new T.MeshStandardMaterial({ color, roughness });
}

function mesh(parent, geometry, mat, { shadow = false } = {}) {
  const object = new T.Mesh(geometry, mat);
  object.castShadow = shadow;
  parent.add(object);
  return object;
}

function ball(parent, mat, x, y, z, rx, ry, rz, shadow = false) {
  const object = mesh(parent, sphere, mat, { shadow });
  object.position.set(x, y, z);
  object.scale.set(rx, ry, rz);
  return object;
}

function segment(parent, mat, from, to, width) {
  const a = new T.Vector3(...from);
  const b = new T.Vector3(...to);
  const direction = b.clone().sub(a);
  const object = mesh(parent, tubeUnit, mat, { shadow: true });
  object.position.copy(a).lerp(b, .5);
  object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.clone().normalize());
  object.scale.set(width, direction.length(), width);
}

function stroke(parent, mat, points, width, closed = false) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)), closed);
  return mesh(parent, new T.TubeGeometry(curve, 24, width, 8, closed), mat);
}

function partGroup(parent, appearance, part, pivot) {
  const { x, y, size } = avatarTransform(appearance, part);
  const group = new T.Group();
  group.name = `part-${part}`;
  group.position.set(pivot[0] + x / 100, pivot[1] + y / 100, pivot[2]);
  group.scale.setScalar(size / 100);
  const authored = new T.Group();
  authored.position.set(-pivot[0], -pivot[1], -pivot[2]);
  group.add(authored);
  parent.add(group);
  return authored;
}

function buildChest(holder, ink, size) {
  // The attachment plane is fixed: only the forward volume grows with the slider.
  const rows = 20, around = 36;
  const vertices = [], indices = [];
  for (const sign of [-1, 1]) {
    const offset = vertices.length / 3;
    const center = sign * .106;
    const centerY = 2.171;
    for (let row = 1; row <= rows; row++) {
      const theta = row / rows * Math.PI / 2;
      const r = Math.sin(theta);
      for (let col = 0; col < around; col++) {
        const angle = col / around * 2 * Math.PI;
        const h = Math.sin(angle) * r;
        const x = center + Math.cos(angle) * r * (.154 - .029 * h) + sign * .036 * h;
        const y = centerY + .197 * h + .045 * r ** 2;
        const z = .045 + Math.cos(theta) ** 1.36 * .206 * size * (1 - .14 * h);
        vertices.push(x, y, z);
        const a = offset + (row - 1) * around + col, b = offset + (row - 1) * around + (col + 1) % around;
        if (row < rows) indices.push(a, a + around, b, b, a + around, b + around);
      }
    }
    const front = vertices.length / 3, back = front + 1;
    vertices.push(center, centerY, .045 + .206 * size, center, centerY + .045, .045);
    const last = offset + (rows - 1) * around;
    for (let col = 0; col < around; col++) {
      const next = (col + 1) % around;
      indices.push(front, offset + col, offset + next, back, last + next, last + col);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh(holder, geometry, ink, { shadow: true }).name = 'chest-volume';
}

// A ready stance for the encounter card, independent of the avatar's look and walking pose.
const encounterPose = [
  { elbow: [-.61, 2.19, .18], hand: [-.79, 2.76, .53], knee: [-.41, .69, .22], heel: [-.57, .14, .37], foot: [-.59, .084, .415] },
  { elbow: [.64, 2.04, -.06], hand: [.40, 1.92, .39], knee: [.39, .64, -.18], heel: [.48, .14, -.30], foot: [.49, .084, -.252] },
];

function buildBody(body, appearance, skin, pose, armPose) {
  const ink = material(0x111111, 1);
  const torso = partGroup(body, appearance, 'torso', [0, 1.22, 0]);
  segment(torso, ink, [0, 1.19, 0], [0, 2.46, 0], .104);
  ball(torso, ink, 0, 2.37, 0, .155, .155, .119, true);
  ball(torso, ink, 0, 1.19, 0, .137, .126, .107, true);
  if (appearance.body === 'chest') {
    const { x, y, size } = avatarTransform(appearance, 'chest');
    const chest = new T.Group();
    chest.name = 'part-chest';
    chest.position.set(x / 100, y / 100, 0);
    torso.add(chest);
    buildChest(chest, ink, size / 100);
  }
  segment(torso, ink, [0, 2.45, 0], [0, 2.80, 0], .085);
  const arms = partGroup(body, appearance, 'arms', [0, 2.37, 0]);
  const legs = partGroup(body, appearance, 'legs', [0, 1.22, 0]);
  for (const sign of [-1, 1]) {
    const index = sign === -1 ? 0 : 1;
    const stance = pose?.[index];
    const arm = armPose?.[index];
    const elbow = arm?.elbow ?? stance?.elbow ?? [.48 * sign, 1.97, .015];
    const hand = arm?.hand ?? stance?.hand ?? [.63 * sign, 1.62, .11];
    const shoulder = [.098 * sign, 2.37, 0];
    segment(arms, ink, shoulder, elbow, .078);
    if (appearance.biceps) {
      const start = new T.Vector3(...shoulder), end = new T.Vector3(...elbow);
      const center = start.clone().lerp(end, .57).add(new T.Vector3(.022 * sign, -.016, .030));
      const pivot = center.toArray();
      const muscle = partGroup(arms, appearance, 'biceps', pivot);
      const scale = avatarTransform(appearance, 'biceps').size / 100;
      // Increasing the size mostly thickens the upper arm rather than extending past the elbow.
      const shape = ball(muscle, ink, ...pivot, .128, .190 / Math.sqrt(scale), .117, true);
      shape.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
    }
    segment(arms, ink, elbow, hand, .075);
    ball(arms, ink, ...elbow, .079, .079, .079, true);
    const grip = arm ? 1.38 : 1;
    const palm = ball(partGroup(arms, appearance, 'hands', hand), skin, ...hand, .091 * grip, .103 * grip, .088 * grip, true);
    palm.name = 'hand';
    palm.rotation.z = .31 * sign;
    const knee = stance?.knee ?? [.25 * sign, .69, -.035];
    const heel = stance?.heel ?? [.34 * sign, .14, .02];
    segment(legs, ink, [.06 * sign, 1.22, 0], knee, .083);
    segment(legs, ink, knee, heel, .078);
    ball(legs, ink, ...knee, .084, .085, .081, true);
    const location = stance?.foot ?? [.344 * sign, .084, .072];
    const foot = ball(partGroup(legs, appearance, 'feet', location), skin, ...location, .101, .085, .163, true);
    foot.name = 'foot';
    foot.rotation.y = sign * .15;
  }
}

function skullCurve(style) {
  const curve = new T.SplineCurve(profiles[style].map(([x, y]) => new T.Vector2(x, y)));
  const samples = curve.getPoints(68);
  for (const point of samples) point.x = Math.max(0, point.x);
  // Clamp to the actual pole coordinates; interpolation near the ends can overshoot in y.
  for (let i = 1; i < samples.length; i++) samples[i].y = T.MathUtils.clamp(samples[i].y, samples[i - 1].y, samples.at(-1).y);
  function radius(y) {
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i];
      if (y <= b.y) return a.y === b.y ? b.x : T.MathUtils.lerp(a.x, b.x, T.MathUtils.clamp((y - a.y) / (b.y - a.y), 0, 1));
    }
    return 0;
  }
  return { samples, radius, bottom: samples[0].y, top: samples.at(-1).y };
}

const cuts = {
  fringe: { sweep: true, mass: .158 },
  cropped: { front: .67, back: -.32, wave: .018, mass: .085 },
  waves: { front: .60, back: -.78, wave: .062, mass: .17 },
  curls: { front: .60, back: -.54, wave: .065, mass: .17 },
  buns: { front: .63, back: -.56, wave: .032, mass: .14 },
  bob: { front: .65, back: -1.00, wave: .018, mass: .164, drape: .77 },
  longStraight: { front: .55, back: -1.08, wave: .012, mass: .155, drape: .91 },
  pixie: { front: .62, back: -.57, wave: .09, mass: .113, cant: -.13 },
  ponytail: { front: .65, back: -.65, wave: .019, mass: .116 },
  braids: { front: .61, back: -.73, wave: .026, mass: .137 },
  afro: { front: .41, back: -.72, wave: .060, mass: .30 },
  quiff: { front: .64, back: -.40, wave: .026, mass: .097 },
  mohawk: { front: .90, back: .77, wave: .010, mass: .058 },
  tightCurls: { front: .60, back: -.29, wave: .033, mass: .117 },
  curlyFade: { front: .66, back: -.22, wave: .027, mass: .056, fade: true },
  mullet: { front: .61, back: -.86, wave: .043, mass: .132, nape: true },
  curlyMullet: { front: .52, back: -.89, wave: .055, mass: .156, nape: true },
  shagMullet: { front: .36, back: -.96, wave: .076, mass: .157, nape: true, cant: .14 },
  spiky: { front: .74, back: -.22, wave: .044, mass: .083, cant: -.11, grain: .011 },
  tousled: { front: .52, back: -.48, wave: .113, mass: .121, cant: -.16 },
  softCrop: { front: .67, back: -.39, wave: .022, mass: .105, cant: -.06, softSweep: true, grain: .009 },
  curtainCrop: { front: .62, back: -.48, wave: .039, mass: .145, cant: .07, centerPart: true, grain: .018 },
  longMens: { front: .83, back: -1.03, wave: .027, mass: .135, drape: .90 },
  longFlow: { front: .63, back: -1.10, wave: .052, mass: .172, drape: .94 },
  longLayers: { front: .60, back: -1.06, wave: .048, mass: .164, cant: -.30, drape: .87 },
  longFine: { front: .58, back: -.99, wave: 0, mass: .072, drape: .64, centerPart: true, grain: .008 },
  buzz: { front: .58, back: -.42, wave: .015, mass: .040 },
  saltCrop: { front: .62, back: -.40, wave: .024, cant: -.09, mass: .079, scalp: .60, salt: true },
  saltFade: { front: .69, back: -.34, wave: .019, cant: -.07, mass: .061, scalp: .53, salt: true, fade: true },
  freshShave: { front: .56, back: -.42, wave: .016, mass: .015, scalp: .10 },
  scalpRegrowth: { front: .56, back: -.42, wave: .016, mass: .030, scalp: .23 },
};

const bobHairline = [
  [-Math.PI, -.99], [-2.1, -1.04], [-1.54, -1.07], [-1.29, -.65], [-1.12, -.27],
  [-.92, -.07], [-.68, .005], [-.44, .125], [-.19, .295], [.04, .48], [.28, .691], [.455, .857],
  [.53, .697], [.63, .425], [.78, .185], [.95, -.047], [1.14, -.239], [1.32, -.671],
  [1.54, -1.07], [2.1, -1.04], [Math.PI, -.99],
];

function sweptEdge(phi) {
  const angle = phi > Math.PI ? phi - Math.PI * 2 : phi;
  const end = bobHairline.findIndex(([x]) => x >= angle);
  if (end === 0) return bobHairline[0][1];
  const [a, low] = bobHairline[end - 1];
  const [b, high] = bobHairline[end];
  return T.MathUtils.lerp(low, high, (angle - a) / (b - a));
}

const hairLobe = (angle, center, sharpness) => Math.exp(-(1 - Math.cos(angle - center)) * sharpness);

function capEdge(skull, shape, angle, adjustment) {
  const frontness = (Math.cos(angle) + 1) * .5;
  const parting = shape.centerPart ? hairLobe(angle, 0, 13) : 0;
  const sideSweep = shape.softSweep ? .34 * hairLobe(angle, -.44, 14) + .11 * hairLobe(angle, .55, 24) - .07 * hairLobe(angle, -.78, 48) : 0;
  const edge = shape.sweep ? sweptEdge(angle) :
    T.MathUtils.lerp(shape.back, shape.front, shape.nape ? 1 - (1 - frontness) ** 3.5 : frontness ** 1.65) + shape.wave * Math.sin(angle * 5 + .8) + (shape.cant ?? 0) * Math.sin(angle) + .24 * parting - sideSweep;
  return T.MathUtils.clamp(edge + adjustment.y / 105 + (1 - adjustment.size / 100) * .42, -1.23, skull.top - .08);
}

function cropLoft(shape, t, y, size) {
  const edge = T.MathUtils.smoothstep(t, 0, .28);
  const fade = shape.fade ? .14 + .86*T.MathUtils.smoothstep(y,.05,.77) : 1;
  return {
    radial: .002 + Math.sqrt(1-t*t)*shape.mass*size*edge*fade,
    vertical: .001 + t*.12*size*shape.scalp,
  };
}

function hairShell(skull, shape, adjustment) {
  const geometry = new T.BufferGeometry();
  const points = [];
  const indices = [];
  const around = 64;
  const levels = 28;
  for (let row = 0; row <= levels; row++) {
    const t = shape.scalp ? row / levels : Math.max(0, (row - 1) / (levels - 1));
    for (let col = 0; col < around; col++) {
      const phi = col / around * Math.PI * 2;
      const angle = (phi - adjustment.x / 68 + Math.PI * 2) % (Math.PI * 2);
      const parting = shape.centerPart ? hairLobe(angle, 0, 13) : 0;
      const size = adjustment.size / 100;
      // Adjust the hairline on the scalp rather than shrinking the hair inside the skull.
      const edge = capEdge(skull, shape, angle, adjustment);
      const y = T.MathUtils.lerp(edge, skull.top, t);
      const strands = (shape.grain ?? 0) * Math.cos(19 * angle + 2 * t) * Math.sin(.86 * Math.PI * t);
      const sweepVolume = shape.softSweep ? .036 * hairLobe(angle, -.56 + .9 * t, 16) * Math.sin(Math.PI * t) : 0;
      const loft = Math.sqrt(1 - t * t) * ((shape.mass * (1 - .46 * parting) + sweepVolume) * size + strands);
      const drape = T.MathUtils.smoothstep(Math.min(phi, Math.PI * 2 - phi), .91, 1.47) *
        (1 - T.MathUtils.smoothstep(y, -.86, -.45)) * Math.max(0, .84 - skull.radius(y)) * (shape.sweep ? .70 : shape.drape ?? 0);
      const crop = shape.scalp ? cropLoft(shape, t, y, size) : null;
      const radius = skull.radius(y) + drape + (crop ? crop.radial : row === 0 ? -.014 : loft);
      points.push(Math.sin(phi) * radius, y + (crop ? crop.vertical : row === 0 ? -.024 : .005 + t * .12 * size), Math.cos(phi) * radius * headDepth);
      if (row < levels) {
        const a = row * around + col;
        const b = row * around + (col + 1) % around;
        indices.push(a, b, a + around, b, b + around, a + around);
      }
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildFeatheredCrop(head, skull, hair, move, compact) {
  const size = move.size / 100;
  const turn = move.x / 68;
  const shift = move.y / 105;
  const rows = 20, columns = 12;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const here = (angle, height) => {
    const r = skull.radius(height);
    return V(Math.sin(angle)*r, height, Math.cos(angle)*r*headDepth);
  };

  // Each lock sweeps across the scalp, with a broad, flat section that ends in a single point.
  const feather = (points, width, depth) => {
    const guide = new T.CatmullRomCurve3(points.map(([angle, height, lift]) => V(angle, height, lift)));
    const vertices = [], indices = [];
    const sample = t => {
      const p = guide.getPoint(t);
      const angle = p.x + turn;
      const height = T.MathUtils.clamp(p.y * skull.top + shift + (size - 1) * (.24 - .52*t), skull.bottom + .04, skull.top - .023);
      const slope = (skull.radius(height + .012) - skull.radius(height - .012)) / .024;
      const normal = V(Math.sin(angle), -slope, Math.cos(angle) / headDepth).normalize();
      const underHat = compact ? T.MathUtils.smoothstep(height, .20, .57) : 0;
      const lift = T.MathUtils.lerp(p.z * size, .039, underHat);
      return { center: here(angle, height).addScaledVector(normal, lift), normal, underHat };
    };
    for (let row = 0; row < rows; row++) {
      const t = row / rows;
      const { center, normal, underHat } = sample(t);
      const tangent = sample(Math.min(1, t + .012)).center.sub(sample(Math.max(0, t - .012)).center).normalize();
      const breadth = normal.clone().cross(tangent).normalize();
      const rise = tangent.clone().cross(breadth).normalize();
      const taper = (.84 + .22 * Math.sin(Math.PI * t)) * (1 - t) ** .78;
      const halfWidth = width * size * taper;
      const halfDepth = depth * size * taper * (1 - .7 * underHat);
      for (let col = 0; col < columns; col++) {
        const phi = col / columns * Math.PI * 2;
        const across = Math.sin(phi);
        const vertex = center.clone().addScaledVector(breadth, across * halfWidth)
          .addScaledVector(rise, Math.cos(phi) * halfDepth * (1 - .17 * across));
        vertices.push(vertex.x, vertex.y, vertex.z);
        const a = row * columns + col, b = row * columns + (col + 1) % columns;
        if (row < rows - 1) indices.push(a, a + columns, b, b, a + columns, b + columns);
        else indices.push(a, rows * columns, b);
      }
    }
    const { center: tip } = sample(1);
    vertices.push(tip.x, tip.y, tip.z);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(head, geometry, hair, { shadow: true }).name = 'hair-feather';
  };

  // Side-swept fringe: stagger the lengths, and curl the ends instead of pointing them straight out.
  for (const [angle, end, width] of [[-.91,.38,.18],[-.57,.30,.20],[-.22,.26,.21],[.11,.36,.19],[.46,.30,.18],[.78,.23,.16]]) {
    feather([[angle-.22,.86,-.024],[angle-.08,.72,.070],[angle+.13,end+.18,.121],[angle+.37,end,.136]], width, .044);
  }
  // Short layers across the crown, tipped slightly back toward the sides.
  for (const [angle, reach, lift] of [[-.92,.89,.154],[-.35,.927,.198],[.35,.94,.183],[1.08,.89,.169],[1.80,.885,.165],[2.56,.91,.183],[3.26,.927,.172],[4.05,.89,.159]]) {
    feather([[angle-.64,.70,-.027],[angle-.32,.86,.061],[angle+.02,.914,.105],[angle+.47,reach,lift]], .174, .037);
  }
  // Stagger both lengths and bends at the nape, keeping the overall silhouette short.
  for (const [angle, end, bend, width] of [[1.29,.00,.20,.17],[1.73,-.17,.27,.188],[2.15,-.27,.19,.196],[2.59,-.44,.27,.181],[3.06,-.36,.24,.215],[3.48,-.47,.21,.178],[3.89,-.34,.31,.197],[4.32,-.22,.20,.185],[4.72,-.08,.23,.16]]) {
    feather([[angle-.18,.58,-.028],[angle-.01,.29,.061],[angle+.04,end+.16,.115],[angle+bend,end,.157]], width, .044);
  }
}

function buildCloseCrop(head, skull, appearance, cut, hair, move) {
  const skin = new T.Color(avatarColorHex('skin', appearance.skin));
  const silver = new T.Color(0xd4d2ce);
  const fresh = appearance.hair === 'freshShave';
  function tone(y, shade, strand = false) {
    const hairTone = cut.salt ? hair.color.clone().lerp(silver, strand ? shade**1.6 : .29 + .22*shade) : hair.color;
    const strength = cut.fade ? .10 + .90*T.MathUtils.smoothstep(y,.06,.75) : cut.salt ? 1 : fresh ? .18 : .40;
    return skin.clone().lerp(hairTone, Math.min(1, strength*(strand ? 1.8+.21*shade : 1)));
  }
  if (!fresh) {
    const shell = hairShell(skull, cut, move);
    const colors = [];
    const positions = shell.getAttribute('position');
    for (let i = 0; i < positions.count; i++) colors.push(...tone(positions.getY(i), hairNoise(i)).toArray());
    shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    mesh(head, shell, new T.MeshStandardMaterial({ vertexColors: true, roughness: .90 })).name = 'hair-cap';
  }

  const size = move.size / 100;
  const samples = [];
  for (let row = 0; row < 19; row++) {
    const count = Math.round(48 * Math.cos(row/19 * 1.31));
    for (let col = 0; col < count; col++) {
      const id = row*53+col;
      const angle = (col+.15+.69*hairNoise(id*4))/count * 2*Math.PI;
      const phi = angle+move.x/68;
      const t = (row+.15+.70*hairNoise(id*4+1))/19;
      const edge = capEdge(skull, cut, angle, move);
      const y = T.MathUtils.lerp(edge, skull.top, t);
      const fade = cut.fade ? T.MathUtils.smoothstep(y,.07,.72) : 1;
      if (hairNoise(id*4+2) > (fresh ? .76 : .32+.68*fade)) continue;
      const loft = fresh ? { radial: 0, vertical: 0 } : cropLoft(cut, t, y, size);
      const radius = skull.radius(y) + loft.radial + .004;
      const slope = (skull.radius(Math.min(y+.012,skull.top)) - skull.radius(y-.012))/.024;
      const normal = new T.Vector3(Math.sin(phi),-slope,Math.cos(phi)/headDepth).normalize();
      const variation = hairNoise(id*4+3);
      samples.push({ point: new T.Vector3(Math.sin(phi)*radius,y+loft.vertical,Math.cos(phi)*radius*headDepth), normal,
        color: tone(y,variation,true), length: (.007+(cut.salt ? .043 : fresh ? .004 : .019)*variation)*size, radius: (.012+.010*variation)*size });
    }
  }
  bristleMesh(head, samples, 'scalp-bristles');
}

function buildHair(head, skull, appearance, hair, hairShade, compact) {
  if (appearance.hair === 'bald') return;
  const move = avatarTransform(appearance, 'hair');
  const size = move.size / 100;
  const cut = cuts[appearance.hair];
  if (cut.scalp) {
    buildCloseCrop(head, skull, appearance, cut, hair, move);
    return;
  }
  const shell = hairShell(skull, compact ? { ...cut, mass: Math.min(cut.mass, .105) } : cut, move);
  let capMaterial = hair;
  if (cut.fade) {
    const scalp = new T.Color(avatarColorHex('skin', appearance.skin)).lerp(hair.color, .55);
    const shade = new T.Color();
    const colors = [];
    const pos = shell.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      shade.copy(scalp).lerp(hair.color, T.MathUtils.smoothstep(pos.getY(i), .30, .72));
      colors.push(shade.r, shade.g, shade.b);
    }
    shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    capMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  }
  mesh(head, shell, capMaterial, { shadow: true }).name = 'hair-cap';
  const lock = (mat, x, y, z, rx, ry, rz, tilt = 0) => {
    const underHat = compact && y > .46;
    const object = ball(head, mat, x + move.x / 100, (underHat ? Math.min(y, .76) : y) + move.y / 100, z,
      rx * size * (underHat ? .53 : 1), ry * size * (underHat ? .24 : 1), rz * size * (underHat ? .58 : 1), true);
    object.rotation.z = tilt;
    return object;
  };
  // Shaped locks taper along a curved centerline for loose hair and mullets.
  const ribbon = (mat, points, hem = 0) => {
    const center = new T.CatmullRomCurve3(points.map(([x,y,z]) => new T.Vector3(x + move.x / 100, points[0][1] + (y - points[0][1]) * size + move.y / 100, z)));
    const widths = new T.SplineCurve(points.map(([, , , rx, rz]) => new T.Vector2(rx, rz)));
    const vertices = [], indices = [];
    const rows = 22, sides = 20;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const { x, y, z } = center.getPoint(t);
      const { x: rx, y: rz } = widths.getPoint(t);
      for (let col = 0; col < sides; col++) {
        const phi = col / sides * Math.PI * 2;
        const across = Math.sin(phi);
        const lift = hem * T.MathUtils.smoothstep(t, .68, 1) * across ** 2;
        const grain = hem ? .009 * Math.cos(across * 28 + t * 2) * Math.sin(Math.PI * t) : 0;
        vertices.push(x + across * Math.max(.001, rx) * size, y + lift, z + Math.cos(phi) * Math.max(.001, rz) * size + grain);
        if (row < rows) {
          const a = row * sides + col, b = row * sides + (col + 1) % sides;
          indices.push(a, a + sides, b, b, a + sides, b + sides);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(head, geometry, mat, { shadow: true }).name = 'hair-lock';
  };
  if (['fringe', 'buzz', 'softCrop'].includes(appearance.hair)) return;
  if (appearance.hair === 'longFine') {
    // A light curtain at the back and two narrow, straight locks curving inward at the ends.
    const width = skull.radius(.35);
    ribbon(hair, [[0,.55,-.53,.74,.12], [0,-.29,-.62,.76,.14], [.015,-1.04,-.59,.69,.112],
      [.023,-1.86,-.51,.62,.083], [.026,-2.32,-.47,.53,.041], [.028,-2.45,-.445,.48,.001]], .21);
    for (const sign of [-1, 1]) {
      const end = sign === 1 ? -2.43 : -2.55;
      for (let i = 0; i < 2; i++) {
        const z = .39 - i * .185;
        ribbon(i ? hairShade : hair, [[sign*.79*width,.57,z+.044,.132,.083], [sign*(.94*width+i*.015),.13,z,.124,.098],
          [sign*.87*width,-.58,z-.027,.118,.087], [sign*.72*width,-1.39,z-.085,.111,.070],
          [sign*.63*width,end+.23+i*.09,z-.011,.079,.056], [sign*.55*width,end+i*.09,z+.049,.005,.005]]);
      }
    }
  } else if (appearance.hair === 'waves') {
    for (const sign of [-1, 1]) {
      lock(hair, sign * .91, -.15, -.25, .34, .76, .36, sign * .1);
      lock(hairShade, sign * .84, -.52, -.30, .40, .48, .34, sign * -.25);
    }
    lock(hair, -.45, .68, .67, .52, .215, .226, .41);
    lock(hair, .45, .66, .65, .50, .218, .219, -.51);
  } else if (appearance.hair === 'curls') {
    const curls = [[-.84, .49, .52, .30], [-.60, .69, .68, .34], [-.22, .77, .75, .32], [.15, .78, .76, .32], [.51, .73, .67, .34], [.83, .52, .48, .32], [-.66, .91, .36, .31], [.08, 1.01, .38, .34], [.67, .91, .30, .34], [-.95, .29, -.01, .31], [.91, .30, -.12, .32], [-.49, .97, -.31, .33], [.31, 1.02, -.31, .34]];
    for (const [i, [x, y, z, r]] of curls.entries()) lock(i % 4 === 0 ? hairShade : hair, x, y, z, r, r * .90, r * .87);
  } else if (appearance.hair === 'buns') {
    for (const sign of [-1, 1]) {
      lock(hair, sign * .94, .89, -.37, .45, .44, .42, sign * -.22);
      lock(hairShade, sign * 1.065, .90, -.43, .35, .34, .33, sign * .26);
      lock(hair, sign * .58, .68, .56, .43, .20, .20, sign * -.38);
    }
  } else if (appearance.hair === 'bob' || appearance.hair === 'longStraight') {
    const long = appearance.hair === 'longStraight';
    for (const sign of [-1, 1]) {
      lock(hair, sign * .47, .63, .54, .50, .22, .28, sign * -.56);
      lock(hair, sign * .88, -.28, .16, .25, .72, .30, sign * .13);
      lock(hair, sign * .77, long ? -.84 : -.57, -.26, .33, long ? .92 : .51, .43, sign * -.08);
      if (long) lock(hairShade, sign * .38, -.72, -.53, .43, .89, .26, sign * .04);
    }
  } else if (appearance.hair === 'pixie') {
    for (const [x, y, z, angle] of [[-.43, .68, .58, .18], [-.09, .69, .62, .31], [.24, .75, .56, .42]]) {
      lock(hair, x, y, z, .40, .13, .26, angle);
    }
    lock(hairShade, -.96, .04, .20, .12, .26, .17, -.18);
    lock(hair, .96, .12, .17, .13, .25, .15, .16);
  } else if (appearance.hair === 'ponytail') {
    const tie = material(0x895365, .87);
    lock(tie, .36, .85, -.72, .235, .24, .17, -.22);
    lock(hair, .49, .85, -.91, .31, .33, .32, .34);
    lock(hair, .67, .55, -1.02, .27, .50, .26, .31);
    lock(hairShade, .83, .14, -.98, .19, .37, .19, .19);
    lock(hair, .89, -.21, -.86, .13, .28, .12, .11);
    lock(hair, -.30, .69, .55, .53, .16, .25, .32);
  } else if (appearance.hair === 'braids') {
    const ties = material(0xb47955, .75);
    for (const sign of [-1, 1]) {
      lock(hair, sign * .46, .65, .55, .49, .20, .256, sign * -.54);
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? -1 : 1;
        const width = .218 - i * .013;
        lock(i % 3 === 2 ? hairShade : hair, sign * (.92 - i * .025 + side * .063), -.13 - i * .17, .30 + i * .021, width, .172, .157, side * -.55 * sign);
      }
      lock(ties, sign * .76, -1.25, .43, .105, .050, .102);
      lock(hairShade, sign * .76, -1.36, .43, .111, .145, .104);
    }
  } else if (appearance.hair === 'afro') {
    // Stagger the curls so the outline stays rounded from front, side and back.
    for (const [row, count, y, r, curl] of [[0, 10, .40, .95, .32], [1, 9, .72, .88, .36], [2, 7, .96, .62, .35], [3, 4, 1.18, .32, .31]]) {
      for (let i = 0; i < count; i++) {
        const angle = (i + row * .43) / count * Math.PI * 2;
        lock((i + row) % 5 === 0 ? hairShade : hair, Math.sin(angle) * r, y + .034 * Math.sin(i * 2), Math.cos(angle) * r * .80, curl, curl * .96, curl);
      }
    }
  } else if (appearance.hair === 'quiff') {
    lock(hairShade, -.49, .88, .44, .36, .20, .34, .20);
    lock(hair, -.14, 1.00, .49, .54, .25, .37, .29);
    lock(hair, .13, 1.10, .48, .43, .31, .29, .52);
    lock(hair, .35, 1.24, .43, .28, .29, .21, .70);
  } else if (appearance.hair === 'mohawk') {
    for (const [y, z, peak] of [[1.12, -.46, .27], [1.25, -.22, .32], [1.35, .03, .37], [1.35, .26, .39], [1.23, .49, .32]]) {
      const tuft = lock(z < 0 ? hairShade : hair, 0, y, z, .19, peak, .24);
      tuft.rotation.x = -.23;
    }
  } else if (['tightCurls', 'curlyFade', 'curlyMullet'].includes(appearance.hair)) {
    const fade = cut.fade;
    const rows = [[16,.42], [16,.61], [13,.77], [9,.90], [4,.99]];
    for (const [row, [count, height]] of rows.entries()) {
      for (let i = 0; i < count; i++) {
        const angle = (i + row * .41) / count * Math.PI * 2;
        if (row === 0 && (fade || Math.cos(angle) > .32)) continue;
        if (fade && row === 1 && Math.abs(Math.sin(angle)) > .85) continue;
        const y = height * skull.top + .054 + .030 * Math.sin(i * 2.4);
        const radius = skull.radius(Math.min(skull.top, y - .10)) + (row < 4 ? .032 : 0);
        const r = (fade ? .181 : .172) + .018 * Math.sin(i * 3 + row);
        lock((i + row) % 5 === 0 ? hairShade : hair, Math.sin(angle) * radius, y, Math.cos(angle) * radius * .81, r * 1.09, r, r);
      }
    }
    if (appearance.hair === 'curlyMullet') {
      for (let row = 0; row < 5; row++) {
        for (let i = 0; i < 6; i++) {
          const x = (i - 2.5) * (.28 - row * .013) + .046 * Math.sin(row * 3 + i);
          lock((i + row) % 5 === 0 ? hairShade : hair, x, -.24 - row * .235 - .072 * (i % 2), -.72 + .095 * Math.abs(x) + .11 * Math.cos(i + row), .204, .21, .214);
        }
      }
    }
  } else if (appearance.hair === 'mullet' || appearance.hair === 'shagMullet') {
    const shag = appearance.hair === 'shagMullet';
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = .185 + i * .25;
        ribbon(i === 1 ? hairShade : hair, [[sign*x,.30,-.53,.24,.19],[sign*(x+.012),-.28,-.77+i*.042,.25,.267],[sign*(x-.022),-.80,-.78-i*.038,.221,.22],[sign*(x+(shag ? .15 : -.017)),-1.40+i*.09,-.65-i*.065, .005,.009]]);
      }
    }
    lock(hair,-.24,.84,.47,.54,.185,.30,.26);
    if (shag) {
      for (const [i, x] of [-.62, -.28, .06, .43, .69].entries()) {
        lock(i === 1 ? hairShade : hair, x, .47 + i * .038, .68, .16, .32, .18, -.48 + i * .14);
      }
    }
  } else if (appearance.hair === 'spiky') {
    buildFeatheredCrop(head, skull, hair, move, compact);
  } else if (appearance.hair === 'tousled') {
    for (const [i, [x, y, z, tilt]] of [[-.59,.79,.34,.59],[-.31,.98,.39,.50],[.02,1.03,.37,-.19],[.34,.97,.38,-.52],[.62,.84,.28,-.69],[-.25,1.10,-.19,.24],[.18,1.04,-.29,-.37],[-.64,.67,-.19,.63],[.59,.69,-.27,-.61]].entries()) {
      const tuft = lock(i % 4 === 0 ? hairShade : hair, x, y, z, .21, .24, .24, tilt);
      tuft.rotation.x = -.26 + i * .073;
    }
    lock(hair, -.47,.53,.64,.35,.16,.22,.40);
    lock(hair, .25,.53,.64,.43,.16,.19,-.36);
  } else if (appearance.hair === 'curtainCrop' && !compact) {
    // Two uneven curtains with curved tips, plus short temple locks. Leave a slit
    // of forehead in the middle rather than laying a single fringe across it.
    const curtains = [
      [[-.11,.991,.445,.152,.081],[-.24,.878,.651,.225,.124],[-.33,.723,.829,.189,.112],[-.31,.550,.871,.142,.093],[-.39,.395,.866,.089,.059],[-.48,.327,.82,.006,.008]],
      [[-.36,1.00,.290,.153,.092],[-.55,.875,.526,.21,.128],[-.63,.713,.691,.195,.134],[-.65,.549,.745,.148,.098],[-.73,.421,.721,.086,.055],[-.86,.34,.622,.005,.007]],
      [[.089,1.002,.437,.145,.081],[.23,.90,.646,.211,.116],[.365,.738,.811,.198,.122],[.371,.587,.864,.147,.097],[.446,.446,.844,.104,.057],[.575,.388,.79,.006,.006]],
      [[.365,1.017,.232,.168,.093],[.57,.899,.425,.228,.125],[.731,.762,.579,.21,.131],[.790,.60,.665,.162,.116],[.858,.48,.612,.103,.071],[.997,.435,.469,.006,.008]],
      [[-.54,.94,-.20,.22,.10],[-.88,.75,.05,.22,.14],[-1.02,.52,.24,.135,.145],[-1.04,.23,.31,.095,.102],[-1.02,.04,.32,.009,.009]],
      [[.61,.93,-.31,.24,.12],[.92,.72,-.03,.22,.16],[1.06,.47,.16,.122,.128],[1.04,.16,.25,.081,.099],[1.00,.045,.27,.008,.009]],
    ];
    for (const [i, points] of curtains.entries()) ribbon(i === 1 || i === 4 ? hairShade : hair, points);
  } else if (['longMens', 'longFlow', 'longLayers'].includes(appearance.hair)) {
    const swept = appearance.hair === 'longMens';
    const layered = appearance.hair === 'longLayers';
    for (const sign of [-1, 1]) {
      const long = swept ? -1.84 : layered ? -2.10 : -2.43;
      // A curtain at the back plus longer locks framing the face, with three silhouettes.
      for (let i = 0; i < 4; i++) {
        const x = .11 + .25 * i;
        const bend = swept ? .11 : .16;
        ribbon(i % 3 === 1 ? hairShade : hair, [[sign*x,.54,-.50,.29,.25],[sign*(x+.06),-.17,-.73+i*.041,.30,.294],[sign*(x+bend),-1.17,-.69+i*.027,.285,.241],[sign*(x+.10),long+.093*i,-.63+i*.025,.12,.13],[sign*(x+bend),long-.18+.08*i,-.57+i*.021,.006,.008]]);
      }
      for (let i = 0; i < 2; i++) {
        const forward = (swept ? -.13 : .33) - i * .34;
        ribbon(i ? hairShade : hair, [[sign*.70,.64,forward,.23,.28],[sign*(.99+i*.06),-.12,forward+.095,.249,.229],[sign*(swept ? .91 : 1.13),-.82,forward+(layered ? .16 : .04),.217,.19], [sign*(swept ? .83 : .91),long+.30+i*.09+(layered ? .37 : 0),forward+.13,.156,.149],[sign*(swept ? .87 : 1.05),long+.12+i*.15+(layered ? .48 : 0),forward+.19,.008,.010]]);
      }
      lock(hair, sign*.50, swept ? .82 : .64, .49, .51, .185, .295, sign * -.54);
    }
    if (layered) {
      lock(hair, -.28,.62,.70,.64,.188,.181,.38);
      lock(hairShade, .53,.44,.69,.45,.128,.137,-.53);
    }
  } else {
    lock(hair, -.22, .89, .42, .60, .20, .38, .14);
  }
}

function facePatch(parent, surface, x, y, outline, mat, lift) {
  const vertices = [x, y, surface(x, y) + lift];
  const indices = [];
  const rows = 6;
  const sides = outline.length;
  for (let row = 1; row <= rows; row++) {
    for (let i = 0; i < sides; i++) {
      const [dx, dy] = outline[i];
      const px = x + dx * row / rows;
      const py = y + dy * row / rows;
      vertices.push(px, py, surface(px, py) + lift);
      const a = 1 + (row - 1) * sides + i;
      const b = 1 + (row - 1) * sides + (i + 1) % sides;
      if (row === 1) indices.push(0, a, b);
      else indices.push(a - sides, a, b, a - sides, b, b - sides);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, mat);
}

function faceStroke(parent, surface, points, mat, width, lift = .012) {
  const path = new T.SplineCurve(points.map(point => new T.Vector2(...point))).getPoints(28);
  const vertices = [];
  const indices = [];
  for (let i = 0; i < path.length; i++) {
    const point = path[i];
    const tangent = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    for (const offset of [.5, 0, -.5]) {
      const x = point.x - tangent.y * width * offset;
      const y = point.y + tangent.x * width * offset;
      vertices.push(x, y, surface(x, y) + lift);
    }
    if (i < path.length - 1) {
      for (let lane = 0; lane < 2; lane++) {
        const a = i * 3 + lane;
        indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, mat);
}

const eyeShapes = {
  bright: [.148, .152, .202, .205, 1], almond: [.165, .121, .212, .172, 1.25],
  lashes: [.151, .149, .208, .202, 1.05], sleepy: [.147, .070, .203, .093, 1.20],
  sparkle: [.167, .178, .218, .228, .94], focused: [.168, .080, .212, .110, 1.30],
};

function buildFace(head, appearance, skull, skin, hairShade) {
  const paper = material(0xfff5e3);
  const ink = new T.MeshBasicMaterial({ color: 0x150d0a, toneMapped: false });
  const iris = new T.MeshBasicMaterial({ color: avatarColorHex('iris', appearance.iris), toneMapped: false });
  const darkSkin = skin.color.r * .2126 + skin.color.g * .7152 + skin.color.b * .0722 < .16;
  const lip = material(darkSkin ? 0x713540 : 0x9c574c);
  const accessories = avatarAccessories(appearance);
  const masked = accessories.includes('balaclava');
  const skullMask = accessories.includes('skullMask');
  function surface(x, y) {
    const r = skull.radius(y);
    return Math.sqrt(Math.max(0, r * r - x * x)) * headDepth;
  }
  function graphic(part, anchorX, anchorY) {
    const move = avatarTransform(appearance, part);
    const scale = move.size / 100;
    const point = ([x, y]) => [anchorX + (x - anchorX) * scale + move.x / 100, anchorY + (y - anchorY) * scale + move.y / 100];
    const patch = (x, y, outline, mat, lift) => facePatch(head, surface, ...point([x, y]), outline.map(([dx, dy]) => [dx * scale, dy * scale]), mat, lift);
    return {
      point, scale, patch,
      mark: (points, mat, width, lift) => faceStroke(head, surface, points.map(point), mat, width * scale, lift),
      oval(x, y, rx, ry, mat, lift = .010, slant = 0, form = 1) {
        const outline = Array.from({ length: 32 }, (_, i) => {
          const angle = i / 32 * Math.PI * 2;
          const dx = Math.cos(angle) * rx;
          const sin = Math.sin(angle);
          const dy = Math.sign(sin) * Math.abs(sin) ** form * ry;
          return [dx * Math.cos(slant) - dy * Math.sin(slant), dx * Math.sin(slant) + dy * Math.cos(slant)];
        });
        return patch(x, y, outline, mat, lift);
      },
    };
  }

  const eyeY = -.037;
  const eyeX = .386;
  const brow = appearance.hair === 'bald' ? ink : hairShade;
  for (const side of [-1, 1]) {
    const x = side * eyeX;
    const { mark, oval } = graphic('eyes', x, eyeY);
    if (appearance.eyes === 'happy') {
      mark([[x - .155, eyeY], [x - .081, eyeY + .091], [x, eyeY + .121], [x + .081, eyeY + .091], [x + .155, eyeY]], ink, .047);
    } else {
      const [width, height, lidWidth, lidHeight, form] = eyeShapes[appearance.eyes];
      const lash = appearance.eyes === 'lashes';
      const focus = appearance.eyes === 'focused';
      oval(x, eyeY, width, height, iris, .014, focus ? .22 * side : side * .045, form);
      const lid = Array.from({ length: 13 }, (_, i) => {
        const angle = .04 + i / 12 * (Math.PI - .11);
        return [x + side * Math.cos(angle) * lidWidth, eyeY + Math.sin(angle) * lidHeight + .009 + (focus ? .072 * Math.cos(angle) : 0)];
      });
      mark(lid, ink, lash ? .052 : .045);
      if (lash) mark([[x + side * .183, eyeY + .059], [x + side * .279, eyeY + .111]], ink, .047, .014);
      if (appearance.eyes === 'sparkle') {
        oval(x - .050, eyeY + .065, .042, .047, paper, .025);
        oval(x + .058, eyeY - .051, .022, .026, paper, .025);
      }
    }
    if (appearance.brows !== 'none') {
      const arch = appearance.brows === 'arched';
      const bold = appearance.brows === 'bold';
      const kind = appearance.brows;
      const heights = kind === 'straight' ? [.33, .34, .34, .33] : kind === 'slanted' ? [.224, .302, .375, .405] :
        arch ? [.223, .369, .398, .385] : [.223, .324, .363, .352];
      graphic('brows', x, .325).mark([-.205, -.060, .048, .163].map((offset, i) => [x + side * offset, heights[i]]), brow, bold ? .074 : .052);
    }
  }

  const lifted = appearance.nose === 'lifted';
  const round = appearance.nose === 'round';
  const wide = appearance.nose === 'wide';
  const noseY = lifted ? -.307 : -.345;
  const noseWidth = wide ? .178 : round ? .132 : lifted ? .110 : .098;
  const noseHeight = wide ? .079 : round ? .091 : lifted ? .074 : .115;
  const nose = graphic('nose', 0, noseY);
  const [nx, ny] = nose.point([.020, noseY]);
  ball(head, skin, nx, ny, surface(nx, ny) - .027 * nose.scale, noseWidth * nose.scale, noseHeight * nose.scale, .110 * nose.scale, true).name = 'nose';
  const noseLine = wide ? [[-.157,-.344],[-.144,-.389],[-.086,-.407],[.006,-.415],[.110,-.395],[.157,-.358]] : round
    ? [[-.052, -.270], [-.109, -.312], [-.122, -.371], [-.089, -.418], [.017, -.429]]
    : [[.003, lifted ? -.146 : -.153], [-.016, lifted ? -.221 : -.238], [lifted ? -.096 : -.088, -.303], [-.113, noseY - .037], [-.071, noseY - .095], [.015, noseY - .103]];
  nose.mark(noseLine, ink, .043, .017);

  const mouthY = -.634;
  const mouth = graphic('mouth', 0, mouthY);
  if (appearance.mouth === 'wow') mouth.oval(0, mouthY + .01, .089, .112, ink);
  else if (appearance.mouth === 'grin') {
    mouth.patch(0, mouthY, [[-.241, .062], [-.184, -.037], [-.103, -.081], [0, -.097], [.103, -.081], [.184, -.037], [.241, .062], [.12, .035], [0, .028], [-.12, .035]], ink, .015);
    mouth.mark([[-.139, mouthY + .017], [0, mouthY + .004], [.139, mouthY + .017]], paper, .038, .026);
  } else if (appearance.mouth === 'smile') {
    mouth.mark([[-.232, mouthY + .036], [-.111, mouthY - .007], [0, mouthY - .022], [.111, mouthY - .007], [.232, mouthY + .036]], ink, .047);
  } else if (appearance.mouth === 'smirk') {
    mouth.mark([[-.201, mouthY - .033], [-.074, mouthY - .052], [.076, mouthY - .027], [.195, mouthY + .056]], ink, .046);
    mouth.mark([[.159, mouthY + .056], [.189, mouthY + .072], [.218, mouthY + .055]], ink, .025);
  } else if (appearance.mouth === 'pout') {
    mouth.patch(0, mouthY, [[-.182,.018],[-.118,-.035],[-.061,-.074],[.007,-.079],[.086,-.061],[.172,.018],[.090,.062],[.028,.068],[0,.044],[-.031,.068],[-.084,.063]], lip, .017);
    mouth.mark([[-.143, mouthY+.015], [0, mouthY-.006], [.143, mouthY+.015]], ink, .018, .023);
  } else {
    mouth.mark([[-.236, mouthY], [.236, mouthY]], ink, .053);
  }

  for (const accessory of accessories) {
    if (accessory === 'glasses' || accessory === 'frames') {
      const lens = material(accessoryColorHex(appearance, accessory), .65);
      const holder = partGroup(head, appearance, accessory, [0, eyeY, surface(0, eyeY)]);
      if (skullMask) holder.position.z += masked ? .46 : .36;
      else if (masked) holder.position.z += .075;
      for (const sign of [-1, 1]) {
        const x = sign * eyeX;
        const frame = new T.Group();
        frame.position.set(x, eyeY, surface(x, eyeY) + .088);
        frame.rotation.y = sign * .30;
        holder.add(frame);
        if (accessory === 'glasses') mesh(frame, rings, lens).scale.set(.295, .254, .283);
        else stroke(frame, lens, [[-.231, .109, 0], [-.154, .152, 0], [.154, .152, 0], [.231, .109, 0], [.22, -.107, 0], [.154, -.144, 0], [-.154, -.144, 0], [-.22, -.107, 0]], .025, true);
        stroke(holder, lens, [[sign * .56, eyeY + .025, surface(x, eyeY) + .018], [sign * .89, eyeY + .039, .49], [sign * 1.05, eyeY + .018, .12]], .023);
      }
      stroke(holder, lens, [[-.112, eyeY + .022, surface(-.112, eyeY) + .064], [0, eyeY + .052, surface(0, eyeY) + .061], [.112, eyeY + .022, surface(.112, eyeY) + .064]], .021);
    } else if (accessory === 'freckles') {
      for (const sign of [-1, 1]) {
        const freckles = graphic('freckles', .52 * sign, -.22);
        for (const [x, y, r] of [[.32, -.165, .027], [.46, -.22, .035], [.60, -.172, .028], [.69, -.258, .021]]) freckles.oval(x * sign, y, r, r * .88, lip).name = 'freckle';
      }
    } else if (accessory === 'star') {
      const shape = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const angle = Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 ? .090 : .178;
        const point = [Math.cos(angle) * r, Math.sin(angle) * r];
        if (i === 0) shape.moveTo(...point);
        else shape.lineTo(...point);
      }
      shape.closePath();
      const [x, y] = graphic('star', .69, .62).point([.69, .62]);
      const loc = [x, y, surface(x, y) + (appearance.hair === 'bald' && !masked ? .035 : .235)];
      const move = avatarTransform(appearance, 'star');
      const pin = mesh(head, new T.ExtrudeGeometry(shape, { depth: .030, bevelSize: .014, bevelThickness: .016, bevelSegments: 2, steps: 1 }), material(accessoryColorHex(appearance, 'star'), .48), { shadow: true });
      pin.name = 'part-star';
      pin.position.set(...loc);
      pin.scale.setScalar(move.size / 100);
      pin.rotation.set(-.25, .47, -.16);
    }
  }
  const [mouthX, mouthHeight] = mouth.point([0, mouthY]);
  const [browX, browY] = graphic('brows', eyeX, .325).point([eyeX, .345]);
  buildWearables(head, appearance, skull, surface, { material, mesh, ball, stroke, partGroup, facePatch, headDepth }, {
    nose: { x: nx, y: ny, z: surface(nx, ny) - .027 * nose.scale, scale: nose.scale },
    mouthX, mouthY: mouthHeight, browX, browY,
  });
}

function buildHead(appearance, skin) {
  const hair = material(avatarColorHex('hairColor', appearance.hairColor), .62);
  const hairShade = material(hair.color.clone().multiplyScalar(.78), .76);
  const head = new T.Group();
  head.name = 'head';
  if (appearance.face === 'oval') head.scale.set(.95, 1.11, 1);
  head.scale.multiplyScalar(avatarTransform(appearance, 'head').size / 100);
  const skull = skullCurve(appearance.face);
  const ears = avatarTransform(appearance, 'ears');
  const scale = ears.size / 100;
  const accessories = avatarAccessories(appearance);
  const masked = accessories.includes('balaclava');
  if (!masked) {
    for (const sign of [-1, 1]) {
      const bob = appearance.hair === 'fringe';
      ball(head, skin, sign * (skull.radius(-.125) - (bob ? .108 : .009)) + ears.x / 100, -.125 + ears.y / 100, bob ? -.061 : .020, (bob ? .124 : .163) * scale, .204 * scale, .142 * scale, true).rotation.z = sign * -.14;
    }
    buildHair(head, skull, appearance, hair, hairShade, accessories.includes('beanie') || accessories.includes('cap'));
  }
  mesh(head, new T.LatheGeometry(skull.samples, 64), skin, { shadow: true }).scale.z = headDepth;
  buildFace(head, appearance, skull, skin, hairShade);
  return head;
}

// Thumbnails use exactly the same head geometry and materials as the full preview.
export function createAvatarHead(input) {
  const appearance = avatarWithDefaults(input);
  return buildHead(appearance, material(avatarColorHex('skin', appearance.skin)));
}

// Returns a 3D character in world units, with its origin at the soles of the shoes.
export function createAvatarModel(input, { pose, armPose } = {}) {
  const appearance = avatarWithDefaults(input);
  const skin = material(avatarColorHex('skin', appearance.skin));
  const avatar = new T.Group();
  avatar.name = 'arkavvento-character';
  const rig = new T.Group();
  rig.name = 'rig';
  avatar.add(rig);
  const body = new T.Group();
  body.name = 'body';
  rig.add(body);
  buildBody(body, appearance, skin, pose === 'encounter' ? encounterPose : null, armPose);
  const head = buildHead(appearance, skin);
  const placement = avatarTransform(appearance, 'head');
  head.position.set(placement.x / 100, (appearance.face === 'oval' ? 3.77 : 3.73) + placement.y / 100, 0);
  rig.add(head);
  // Keep the model grounded when shorter or longer legs change the height of the soles.
  rig.position.y -= new T.Box3().setFromObject(rig, true).min.y;
  return avatar;
}

export function disposeAvatarModel(model) {
  const geometry = new Set();
  const materials = new Set();
  model.traverse(item => {
    if (!item.isMesh) return;
    if (![sphere, tubeUnit, rings].includes(item.geometry)) geometry.add(item.geometry);
    materials.add(item.material);
  });
  for (const item of geometry) item.dispose();
  for (const item of materials) item.dispose();
}
