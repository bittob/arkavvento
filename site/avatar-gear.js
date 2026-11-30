import * as T from './vendor/three.min.js';
import { accessoryColorHex, avatarAccessories, avatarColorHex, avatarTransform, beardKeys, mustacheKeys, piercingKeys } from './avatar-options.js';

const tau = Math.PI * 2;
const ringSteps = 56;

function strip(rows, columns, point) {
  const vertices = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      vertices.push(...point(row / rows, col / columns));
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col, b = a + columns + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function hairNoise(seed) {
  let value = Math.imul(seed + 43, 0x9e3779b1);
  value = Math.imul(value ^ value >>> 16, 0x85ebca77);
  return ((value ^ value >>> 13) >>> 0) / 0x100000000;
}

// Batch the tiny strands into one mesh rather than a mesh for every hair.
export function bristleMesh(holder, samples, name) {
  const vertices = [], colors = [], indices = [];
  for (const { point, normal, color, length, radius } of samples) {
    const a = new T.Vector3(0, Math.abs(normal.y) > .9 ? 0 : 1, Math.abs(normal.y) > .9 ? 1 : 0).cross(normal).normalize();
    const b = normal.clone().cross(a).normalize();
    const base = vertices.length / 3;
    for (let i = 0; i < 3; i++) {
      const angle = i / 3 * tau;
      vertices.push(...point.clone().addScaledVector(a, radius*Math.cos(angle)).addScaledVector(b, radius*Math.sin(angle)).toArray());
      colors.push(color.r,color.g,color.b);
      indices.push(base+i, base+(i+1)%3, base+3);
    }
    vertices.push(...point.clone().addScaledVector(normal, length).addScaledVector(b, -.75*length).toArray());
    colors.push(color.r,color.g,color.b);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const object = new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: .93 }));
  object.name = name;
  holder.add(object);
}

function ellipseRing(x, y, z, rx, ry, points = 24) {
  return Array.from({ length: points }, (_, i) => {
    const angle = tau * i / points;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry, z];
  });
}

function balaclava(holder, appearance, skull, cloth, trim, { mesh, stroke, headDepth }) {
  const bottom = -1.27, top = skull.top + .115;
  const eyes = avatarTransform(appearance, 'eyes');
  const mouth = avatarTransform(appearance, 'mouth');
  const slots = [
    { x: eyes.x / 100, y: -.032 + eyes.y / 100, rx: .49 + .27 * eyes.size / 100, ry: .263 * Math.sqrt(eyes.size / 100), power: 4 },
    { x: mouth.x / 100, y: -.638 + mouth.y / 100, rx: .347 * Math.sqrt(mouth.size / 100), ry: .165 * Math.sqrt(mouth.size / 100), power: 2 },
  ];
  function radius(y) {
    const dome = T.MathUtils.smoothstep(y, .41, top);
    const scalp = skull.radius(Math.min(skull.top, y - .115 * dome));
    const collar = (.451 + .029 * (1 - T.MathUtils.smoothstep(y, bottom, -1.10))) * (1 - T.MathUtils.smoothstep(y, -.91, -.74));
    return Math.max(.0001, scalp + .137 * Math.sqrt(1 - dome), collar);
  }
  function shellPoint(y, angle) {
    const r = radius(y) + .007 * Math.cos(angle * 44) * (1 - T.MathUtils.smoothstep(y, -1.22, -1.06));
    const front = Math.max(0, Math.cos(angle));
    const nose = .075 * front ** 12 * Math.exp(-(((y + .34) / .30) ** 2));
    return [Math.sin(angle) * r, y, Math.cos(angle) * r * headDepth + nose];
  }
  function slotEdges(slot, y) {
    const level = Math.abs((y - slot.y) / slot.ry);
    const half = slot.rx * Math.max(0, 1 - level ** slot.power) ** (1 / slot.power);
    const angle = x => Math.asin(T.MathUtils.clamp(x / radius(y), -.925, .925));
    return [angle(slot.x - half), angle(slot.x + half)];
  }
  function opening(y) {
    const visible = slots.filter(slot => Math.abs(y - slot.y) <= slot.ry);
    if (!visible.length) return [0, 0];
    const edges = visible.map(slot => slotEdges(slot, y));
    return [Math.min(...edges.map(pair => pair[0])), Math.max(...edges.map(pair => pair[1]))];
  }
  // Both halves meet at the front except around the two real openings in the knit.
  const rows = Array.from({ length: 65 }, (_, i) => T.MathUtils.lerp(bottom, top, i / 64));
  for (const slot of slots) rows.push(slot.y - slot.ry, slot.y + slot.ry);
  rows.sort((a, b) => a - b);
  const openings = rows.map(opening);
  for (const side of [0, 1]) {
    const section = strip(rows.length - 1, 36, (v, u) => {
      const row = Math.round(v * (rows.length - 1));
      const edge = openings[row][side];
      const angle = side === 0 ? T.MathUtils.lerp(-Math.PI, edge, u) : T.MathUtils.lerp(edge, Math.PI, u);
      return shellPoint(rows[row], angle);
    });
    mesh(holder, section, cloth, { shadow: true }).name = 'knit-shell';
  }
  for (const slot of slots) {
    const rim = [];
    for (const side of [0, 1]) {
      for (let i = 0; i < 28; i++) {
        const y = slot.y - slot.ry * Math.cos(Math.PI * (side === 0 ? i : 28 - i) / 28);
        const angle = slotEdges(slot, y)[side];
        const [x, , z] = shellPoint(y, angle);
        rim.push([x, y, z + .011]);
      }
    }
    stroke(holder, trim, rim, .018, true).name = 'knit-opening';
  }
  stroke(holder, trim, Array.from({ length: ringSteps }, (_, i) => shellPoint(bottom + .055, tau * i / ringSteps)), .024, true);
}

function roundedShape(points, size = 1) {
  const contour = points.map(([x,y]) => new T.Vector2(x*size,y*size));
  const shape = new T.Shape();
  const middle = (a, b) => a.clone().lerp(b, .5);
  shape.moveTo(...middle(contour.at(-1), contour[0]).toArray());
  for (let i = 0; i < contour.length; i++) {
    shape.quadraticCurveTo(...contour[i].toArray(), ...middle(contour[i], contour[(i+1)%contour.length]).toArray());
  }
  return shape;
}

// A triangulated concave silhouette can be bent over the head without filling in its notches.
function curvedPatch(holder, shape, surface, mat, lift, mesh) {
  const source = new T.ShapeGeometry(shape, 4);
  const indices = source.index.array, positions = source.attributes.position;
  const vertices = [], normals = [];
  const normal = new T.Vector3();
  const step = .003;
  const emit = (x,y) => {
    vertices.push(x,y,surface(x,y)+lift);
    normal.set(surface(x-step,y)-surface(x+step,y), surface(x,y-step)-surface(x,y+step), 2*step).normalize();
    normals.push(normal.x, normal.y, normal.z);
  };
  const steps = 6;
  for (let i = 0; i < indices.length; i+=3) {
    const coords = [indices[i],indices[i+1],indices[i+2]].map(p => [positions.getX(p),positions.getY(p)]);
    const pt = (a,b) => coords[0].map((value,j) => value + ((coords[1][j]-value)*a + (coords[2][j]-value)*b)/steps);
    for (let a=0; a<steps; a++) for (let b=0; b<steps-a; b++) {
      emit(...pt(a,b)); emit(...pt(a+1,b)); emit(...pt(a,b+1));
      if (a+b+2 <= steps) { emit(...pt(a+1,b)); emit(...pt(a+1,b+1)); emit(...pt(a,b+1)); }
    }
  }
  source.dispose();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  return mesh(holder, geometry, mat);
}

function classicShades(holder, surface, frame, light, aviator, lift, { material, mesh, stroke, ball }) {
  const tint = material(aviator ? 0x253c36 : 0x182827, .24);
  const reflection = material(0x75897f, .35);
  const outline = aviator ? [[-.35,.12],[-.25,.204],[.21,.211],[.37,.145],[.32,-.026],[.16,-.222],[-.003,-.254],[-.188,-.172],[-.319,-.051]] :
    [[-.35,.136],[-.21,.186],[.135,.202],[.402,.222],[.338,-.018],[.292,-.172],[.107,-.207],[-.148,-.191],[-.291,-.136]];
  for (const sign of [-1, 1]) {
    const x = sign * .438, z = surface(x, -.028) + lift;
    const lens = new T.Group();
    lens.position.set(x, -.028, z);
    lens.rotation.y = sign * .27;
    holder.add(lens);
    const points = sign === 1 ? outline : outline.map(([a,b]) => [-a,b]);
    const extrude = (scale, depth, bevel) => new T.ExtrudeGeometry(roundedShape(points, scale), { depth, steps: 1, curveSegments: 4, bevelSegments: 2, bevelThickness: bevel, bevelSize: bevel });
    mesh(lens, extrude(1, .036, .020), frame, { shadow: true });
    mesh(lens, extrude(aviator ? .94 : .88, .010, .004), tint).position.z = .055;
    stroke(lens, reflection, [[-.15,.105,.069], [-.067,.133,.070], [.068,.135,.070]], .009);
    if (!aviator) ball(lens, light, sign * .287, .143, .060, .024, .015, .010);
    stroke(holder, frame, [[sign*.73,.10,z-.06],[sign*(1.00 + lift*.12),.089,.50],[sign*1.115,.033,.070]], aviator ? .022 : .035);
  }
  const bridge = (y, rise, width) => {
    const z = surface(0, y) + lift - .034;
    stroke(holder, frame, [[-.14,y,z-.03],[0,y+rise,z],[.14,y,z-.03]], width);
  };
  bridge(.009, .048, aviator ? .022 : .039);
  if (aviator) bridge(.163, .014, .019);
}

function skullMask(holder, surface, porcelain, lift, { material, mesh, ball, stroke, facePatch }) {
  const rim = material(0x141218, .69);
  const socket = material(0x100b14, .91);
  const enamel = material(0xfff3e3, .45);
  const lime = material(0xc6e244, .38);
  const yellow = material(0xe7fa6b, .37);
  const shell = [[-.82,-.76],[-.48,-.98],[0,-1.02],[.48,-.98],[.88,-.76],[1.15,-.51],[1.27,-.24],[1.20,-.13],[1.31,-.07],[1.17,.09],[1.10,.35],[.92,.66],[.64,.91],[.26,1.056],[.39,1.19],[.16,1.25],[.39,1.46],[.01,1.35],[-.27,1.22],[-.18,1.12],[-.43,1.01],[-.68,.84],[-.96,.60],[-1.10,.32],[-1.17,.09],[-1.30,-.07],[-1.20,-.14],[-1.27,-.24],[-1.15,-.51]];
  const face = [[-.20,-.53],[-.42,-.60],[-.68,-.55],[-.83,-.43],[-.92,-.24],[-.89,-.02],[-.81,.22],[-.70,.48],[-.56,.69],[-.33,.846],[0,.901],[.32,.853],[.56,.69],[.71,.48],[.82,.22],[.89,-.02],[.92,-.24],[.83,-.43],[.68,-.55],[.42,-.60],[.20,-.53]].reverse();
  // The outer lip turns back toward the head, so it reads as a mask from the side as well.
  const profile = (x, y) => Math.max(.18, surface(x*.84, T.MathUtils.clamp(y, -.87, .89))) + lift - .075*x*x +
    .13 * T.MathUtils.smoothstep(y, .57, .99) * Math.exp(-1.8*x*x);
  const shaped = roundedShape(shell);
  const edge = shaped.getPoints(4).slice(0,-1).map(({x,y}) => [x,y]);
  const plane = strip(2, edge.length, (v,u) => {
    const [x,y] = edge[Math.round(u*edge.length)%edge.length];
    return [x*(1-v*.046), y*(1-v*.041), profile(x,y) - .09*v];
  });
  mesh(holder, plane, rim, { shadow: true }).material.side = T.DoubleSide;
  curvedPatch(holder, shaped, profile, rim, .003, mesh);
  curvedPatch(holder, roundedShape(face), profile, porcelain, .039, mesh);
  for (const sign of [-1, 1]) {
    const x = sign * .465;
    const oval = (rx, ry) => ellipseRing(0,0,0,rx,ry).map(([a,b]) => [a,b]);
    facePatch(holder, profile, x, -.084, oval(.325,.336), socket, .059);
    facePatch(holder, profile, x, -.083, oval(.166,.173), lime, .072);
    facePatch(holder, profile, x, -.112, oval(.118,.129), yellow, .081);
    facePatch(holder, profile, x, -.080, oval(.061,.066), socket, .091);
    ball(holder, enamel, x-.069, -.031, profile(x-.069,-.031)+.088, .023, .019, .012);
  }
  const notch = [[-.092,-.087],[-.065,.025],[-.009,.105],[.027,.099],[.077,.007],[.090,-.086],[.055,-.103],[0,-.040],[-.050,-.105]].reverse();
  curvedPatch(holder, roundedShape(notch.map(([x,y]) => [x,y-.408])), profile, socket, .065, mesh);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .159;
    const y = -.711 + Math.abs(x) * .15;
    const tooth = ball(holder, enamel, x, y, profile(x,y)+.029, .074, .164 - Math.abs(x)*.16, .048, true);
    tooth.rotation.z = x * .65;
    const border = ellipseRing(x, y, 0, .078, .165 - Math.abs(x)*.16).map(([a,b]) => [x + (a-x)*Math.cos(tooth.rotation.z) - (b-y)*Math.sin(tooth.rotation.z), y + (a-x)*Math.sin(tooth.rotation.z) + (b-y)*Math.cos(tooth.rotation.z)]);
    stroke(holder, rim, border.map(([a,b]) => [a,b,profile(a,b)+.045]), .011, true);
  }
}

function buildBeard(head, appearance, key, skull, surface, features, tools) {
  const { material, partGroup, mesh, headDepth } = tools;
  const hair = new T.Color(accessoryColorHex(appearance, key));
  const skin = new T.Color(avatarColorHex('skin', appearance.skin));
  const full = key === 'beardFull', goatee = key === 'goatee', stubble = key === 'beardStubble';
  const span = goatee ? .61 : 1.55;
  const chin = features.mouthY - .18;
  const holder = partGroup(head, appearance, key, [features.mouthX, chin, surface(features.mouthX, chin)]);
  const lower = (v, u, padding = 0) => {
    const side = Math.abs(u*2-1);
    const angle = (u*2-1)*span;
    const low = skull.bottom + (full ? -.205 : .035) + (goatee ? .11 : .43)*side**1.65;
    const high = Math.max(low + .065, chin + .065 + (goatee ? -.055 : .55)*side**1.8);
    const y = T.MathUtils.lerp(low, high, v);
    const skinRadius = skull.radius(T.MathUtils.clamp(y, skull.bottom+.005, skull.top));
    const bulk = (full ? .26 : goatee ? .089 : .067) * Math.sin(Math.PI*v)**.66 * (1 - .77*side**2);
    const r = skinRadius + (stubble ? padding : .014 + bulk);
    return [Math.sin(angle)*r + (goatee ? features.mouthX : 0), y, Math.cos(angle)*r*headDepth];
  };
  if (!stubble) {
    const geometry = strip(24, 48, lower);
    const colors = [];
    for (let row = 0; row <= 24; row++) for (let col = 0; col <= 48; col++) {
      const shade = .84 + .10*hairNoise(col+27) + .06*hairNoise(row*49+col);
      colors.push(shade, shade, shade);
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const mat = material(hair, .92);
    mat.vertexColors = true;
    const beard = mesh(holder, geometry, mat, { shadow: true });
    beard.name = 'beard-volume';
    return;
  }
  const samples = [];
  for (let row = 0; row < 12; row++) for (let col = 0; col < 40; col++) {
    const id = row*40+col;
    const u = (col+.18+.64*hairNoise(id*3))/40, v = (row+.14+.70*hairNoise(id*3+1))/12;
    if (hairNoise(id*3+2) < .12 + .37*(2*Math.abs(v-.5))**3) continue;
    const angle = (u*2-1)*span;
    samples.push({ point: new T.Vector3(...lower(v,u,.017)), normal: new T.Vector3(Math.sin(angle), -.27, Math.cos(angle)).normalize(),
      color: skin.clone().lerp(hair,.49+.41*hairNoise(id+501)), length: .007+.010*hairNoise(id+818), radius: .014+.007*hairNoise(id+119) });
  }
  bristleMesh(holder, samples, 'beard-bristles');
}

function buildMustache(head, appearance, key, surface, features, tools) {
  const { material, partGroup, stroke, mesh } = tools;
  const hair = material(accessoryColorHex(appearance, key), .84);
  const upperLip = (features.mouthY + features.nose.y) / 2 - .015;
  const x0 = features.mouthX * .72 + features.nose.x * .28;
  const holder = partGroup(head, appearance, key, [x0, upperLip, surface(x0, upperLip)]);
  if (key === 'mustacheStubble') {
    const skin = new T.Color(avatarColorHex('skin', appearance.skin));
    const samples = [];
    for (let i = 0; i < 110; i++) {
      const side = i % 2 ? 1 : -1;
      const angle = tau*hairNoise(i*3), r = Math.sqrt(hairNoise(i*3+1));
      const x = x0 + side*(.157+.132*r*Math.cos(angle));
      const y = upperLip+.042*r*Math.sin(angle)-.17*(Math.abs(x-x0)-.145);
      const slope = (surface(x+.012,y)-surface(x-.012,y))/.024;
      samples.push({ point: new T.Vector3(x,y,surface(x,y)+.013), normal: new T.Vector3(-slope,-.13,1).normalize(),
        color: skin.clone().lerp(hair.color,.48+.44*hairNoise(i+400)), length: .007+.01*hairNoise(i+300), radius: .009+.006*hairNoise(i+590) });
    }
    bristleMesh(holder, samples, 'mustache-bristles');
    return;
  }
  const paths = {
    chevron: [[.013,.055],[.116,.068],[.253,.013],[.390,-.105],[.277,-.087],[.132,-.071],[.034,-.038]],
    handlebar: [[.007,.043],[.136,.073],[.271,.015],[.390,-.045],[.491,-.022],[.525,.062],[.490,.127],[.530,.107],[.568,.060],[.556,-.025],[.485,-.099],[.358,-.120],[.246,-.083],[.106,-.054],[.012,-.026]],
    pencil: [[.017,.019],[.115,.044],[.221,.038],[.320,.008],[.347,-.019],[.240,-.012],[.110,-.004],[.017,-.023]],
    horseshoe: [[.008,.058],[.124,.072],[.248,.034],[.320,-.061],[.335,-.171],[.329,-.270],[.257,-.273],[.252,-.182],[.242,-.110],[.199,-.056],[.106,-.048],[.014,-.023]],
  };
  for (const sign of [-1, 1]) {
    // Use a concave contour for curled tips, and keep it tangent to the face.
    const points = paths[key].map(([x,y]) => [x0 + sign*x, upperLip+y]);
    const shape = roundedShape(points);
    const polygon = shape.getPoints(4).slice(0,-1);
    const surfaceLift = key === 'pencil' ? .023 : .040;
    curvedPatch(holder, shape, surface, hair, surfaceLift, mesh);
    stroke(holder, hair, polygon.map(({x,y}) => [x,y,surface(x,y)+surfaceLift]), key === 'pencil' ? .009 : .016, true);
  }
}

function buildPiercing(head, appearance, key, skull, surface, features, { material, partGroup, ball, stroke }) {
  const metal = material(accessoryColorHex(appearance,key), .26);
  metal.metalness = .36;
  const gem = material(metal.color.clone().lerp(new T.Color(0xffffff), .34), .24);
  const ears = avatarTransform(appearance, 'ears'), earSize = ears.size / 100;
  const earX = skull.radius(-.125) + (appearance.hair === 'fringe' ? -.108 + .12*earSize : .14*earSize);
  const earY = -.224 + ears.y/100;
  const earZ = (appearance.hair === 'fringe' ? -.061 : .02) + .107*earSize;
  const { nose, mouthX, mouthY, browX, browY } = features;
  const locations = {
    noseRing: [nose.x+.108*nose.scale, nose.y-.053*nose.scale, nose.z+.072*nose.scale],
    noseStud: [nose.x+.078*nose.scale, nose.y+.006*nose.scale, nose.z+.104*nose.scale],
    septum: [nose.x, nose.y-.077*nose.scale, nose.z+.097*nose.scale],
    browPiercing: [browX+.177, browY, surface(browX+.177,browY)+.057],
    lipRing: [mouthX-.155, mouthY-.055, surface(mouthX-.155,mouthY-.055)+.058],
    labret: [mouthX, mouthY-.127, surface(mouthX,mouthY-.127)+.045],
    snakeBites: [mouthX, mouthY-.086, surface(mouthX,mouthY-.086)+.048],
    earStuds: [0, earY, earZ],
    helix: [-earX+ears.x/100,earY+.24*earSize,earZ-.015],
  };
  const [x,y,z] = locations[key];
  const holder = partGroup(head, appearance, key, [x,y,z]);
  const stud = (a,b,c,r = .044) => {
    ball(holder, metal, a,b,c,r*1.09,r*1.09,r*.55);
    ball(holder, gem, a,b,c+r*.38,r*.72,r*.74,r*.66);
  };
  function ring(rx, ry, tilt, width, gap = 0) {
    const points = Array.from({ length: 23 }, (_, i) => {
      const angle = Math.PI/2+gap/2+(2*Math.PI-gap)*i/22;
      const dx = Math.cos(angle)*rx;
      return [x+dx*Math.cos(tilt), y+Math.sin(angle)*ry, z+dx*Math.sin(tilt)];
    });
    stroke(holder, metal, gap ? points : points.slice(0,-1), width, !gap);
    if (gap) for (const end of [points[0],points.at(-1)]) ball(holder, gem, ...end, 1.6*width, 1.6*width, 1.6*width);
  }
  if (key === 'noseRing') ring(.054,.065,-.54,.014);
  else if (key === 'septum') ring(.074,.071,0,.015,1.17);
  else if (key === 'lipRing') ring(.060,.079,-.50,.017);
  else if (key === 'helix') ring(.074,.054,.19,.019);
  else if (key === 'browPiercing') {
    const top = [x-.022,y+.059,z-.003], bottom = [x+.024,y-.060,z-.012];
    stroke(holder, metal, [bottom,[x+.026,y,z+.033],top], .016);
    for (const tip of [top,bottom]) stud(...tip,.032);
  } else if (key === 'earStuds') {
    for (const sign of [-1, 1]) stud(sign*earX+ears.x/100,y,z,.053);
  } else if (key === 'snakeBites') {
    for (const sign of [-1, 1]) stud(x+sign*.137,y,surface(x+sign*.137,y)+.039,.034);
  } else stud(x,y,z,key === 'labret' ? .039 : .033);
}

export function buildWearables(head, appearance, skull, surface, tools, features) {
  const { material, partGroup, mesh, stroke, ball, facePatch, headDepth } = tools;
  const accessories = avatarAccessories(appearance);
  const isMasked = accessories.includes('balaclava');
  const isBald = appearance.hair === 'bald';
  const at = (holder, geometry, mat, x, y, z) => {
    const piece = mesh(holder, geometry, mat, { shadow: true });
    piece.position.set(x, y, z);
    return piece;
  };
  const clothRing = (holder, cloth, low, high, padding, wave = 0) => mesh(holder, strip(4, ringSteps, (t, u) => {
    const angle = u * tau;
    const y = T.MathUtils.lerp(low, high, t) + wave * Math.cos(angle);
    const r = skull.radius(Math.min(y, skull.top)) + padding + .012 * Math.sin(t * Math.PI);
    return [Math.sin(angle) * r, y, Math.cos(angle) * r * headDepth];
  }), cloth, { shadow: true });
  const hasSkull = accessories.includes('skullMask');
  const maskLift = isMasked ? .35 : .25;
  const glassesLift = hasSkull ? maskLift + .20 : isMasked ? .245 : .15;
  for (const key of accessories) {
    if (mustacheKeys.includes(key)) {
      buildMustache(head, appearance, key, surface, features, tools);
      continue;
    }
    if (beardKeys.includes(key)) {
      buildBeard(head, appearance, key, skull, surface, features, tools);
      continue;
    }
    if (piercingKeys.includes(key)) {
      if (!isMasked || key === 'earStuds' || key === 'helix') buildPiercing(head, appearance, key, skull, surface, features, tools);
      continue;
    }
    if (!['balaclava', 'bandana', 'sunglasses', 'wayfarer', 'aviator', 'skullMask', 'beanie', 'cap', 'headband', 'bow', 'earrings', 'headphones'].includes(key)) continue;
    const metallic = key === 'earrings' || key === 'aviator';
    const fabric = material(accessoryColorHex(appearance, key), metallic ? .31 : .84);
    if (metallic) fabric.metalness = .38;
    const bright = material(fabric.color.clone().lerp(new T.Color(0xffede1), .15), .74);
    const shade = material(fabric.color.clone().multiplyScalar(.60), .82);
    if (key === 'skullMask') {
      skullMask(partGroup(head, appearance, key, [0,0,.90]), surface, fabric, maskLift, tools);
    } else if (key === 'aviator' || key === 'wayfarer') {
      classicShades(partGroup(head, appearance, key, [0,-.028,.89]), surface, fabric, bright, key === 'aviator', glassesLift, tools);
    } else if (key === 'balaclava') {
      balaclava(partGroup(head, appearance, key, [0, 0, 0]), appearance, skull, fabric, bright, tools);
    } else if (key === 'bandana') {
      const holder = partGroup(head, appearance, key, [0, -.44, surface(0, -.44)]);
      clothRing(holder, fabric, -.37, -.24, isMasked ? .185 : .105, .038);
      const fabricSurface = (x, y) => surface(x, y) + (isMasked ? .24 : .135);
      facePatch(holder, fabricSurface, 0, -.48,
        [[-.88,.25],[-.79,.025],[-.41,-.21],[.01,-.60],[.40,-.30],[.80,.035],[.88,.25],[.43,.27],[.01,.33],[-.43,.27]], fabric, .007);
      stroke(holder, bright, [[-.71,-.30],[-.38,-.17],[0,-.15],[.37,-.19],[.68,-.28]].map(([x,y]) => [x,y,fabricSurface(x,y)+.021]), .018);
      ball(holder, shade, -.10, -.31, -.89, .17, .135, .16, true);
      ball(holder, fabric, -.225, -.46, -.94, .10, .245, .11, true).rotation.z = -.48;
    } else if (key === 'sunglasses') {
      const holder = partGroup(head, appearance, key, [0, -.035, .80]);
      const tint = material(fabric.color.clone().multiplyScalar(.47), .27);
      for (const side of [-1, 1]) {
        const x = side * .405, z = surface(x, -.035) + glassesLift;
        const frame = new T.Group();
        frame.position.set(x, -.035, z);
        frame.rotation.y = side * .31;
        holder.add(frame);
        ball(frame, fabric, 0, 0, 0, .335, .193, .062, true);
        ball(frame, tint, 0, 0, .038, .295, .150, .047, true);
        stroke(frame, bright, [[-.17,.082,.071],[-.06,.106,.082],[.06,.105,.084]], .012);
        stroke(holder, fabric, [[side*.64, .008, z], [side*.96,.036,.57], [side*1.10,.025,.083]], .029);
      }
      const z = surface(0, 0) + glassesLift + .009;
      stroke(holder, fabric, [[-.16,.015,z-.012],[0,.063,z+.012],[.16,.015,z-.012]], .041);
    } else if (key === 'beanie' || key === 'cap') {
      const knit = key === 'beanie';
      const holder = partGroup(head, appearance, key, [0, .69, 0]);
      const bottom = knit ? .405 : .50, top = skull.top + (knit ? .238 : .158);
      const padding = isMasked ? .245 : .14;
      const brim = skull.radius(bottom) + padding;
      const hat = strip(22, ringSteps, (v, u) => {
        const y = T.MathUtils.lerp(bottom, top, v);
        const angle = u * tau;
        const r = brim * Math.max(.0001, Math.sqrt(1 - v ** (knit ? 2.5 : 2))) + (knit ? .009 * Math.cos(angle * 40) * Math.sin(Math.PI * v) : 0);
        return [Math.sin(angle) * r, y, Math.cos(angle) * r * headDepth];
      });
      mesh(holder, hat, fabric, { shadow: true });
      if (knit) {
        const cuff = new T.LatheGeometry([new T.Vector2(brim - .045, bottom - .095), new T.Vector2(brim + .025, bottom - .083), new T.Vector2(brim + .028, bottom + .086), new T.Vector2(brim - .022, bottom + .112)], ringSteps);
        mesh(holder, cuff, shade, { shadow: true }).scale.z = headDepth;
        ball(holder, bright, 0, top + .042, -.035, .236, .215, .229, true);
        stroke(holder, bright, Array.from({ length: ringSteps }, (_, i) => [Math.sin(i*tau/ringSteps) * (brim+.027), bottom-.054, Math.cos(i*tau/ringSteps) * (brim+.027) * headDepth]), .011, true);
      } else {
        const visor = ball(holder, shade, 0, bottom - .002, .80, brim * .74, .076, .52, true);
        visor.rotation.x = -.135;
        ball(holder, bright, 0, top, 0, .136, .06, .113, true);
        const patch = ball(holder, bright, 0, .742, brim * headDepth * .942, .19, .093, .023, true);
        patch.rotation.x = -.18;
      }
    } else if (key === 'headband') {
      const holder = partGroup(head, appearance, key, [0, .58, 0]);
      const pad = isBald && !isMasked ? .066 : .215;
      clothRing(holder, fabric, .53, .68, pad, -.105);
      clothRing(holder, bright, .55, .566, pad + .013, -.105);
    } else if (key === 'bow') {
      const x = -.72, y = .67, z = surface(x, y) + (isBald && !isMasked ? .09 : .247);
      const holder = partGroup(head, appearance, key, [x, y, z]);
      for (const side of [-1, 1]) {
        const wing = ball(holder, fabric, x + side * .232, y + side * .050, z, .266, .154, .096, true);
        wing.rotation.z = side === -1 ? .04 : .37;
        ball(holder, shade, x + side*.14, y - .045 + side*.033, z + .052, .098, .043, .038, true);
      }
      ball(holder, bright, x, y, z + .06, .100, .119, .095, true);
    } else if (key === 'earrings') {
      const holder = partGroup(head, appearance, key, [0, -.37, .025]);
      const adjust = avatarTransform(appearance, 'ears');
      for (const side of [-1, 1]) {
        const x = side * (skull.radius(-.23) + .075) + (isMasked ? 0 : adjust.x / 100);
        const y = -.33 + (isMasked ? 0 : adjust.y / 100);
        ball(holder, bright, x, y, .147, .079, .074, .055, true);
        stroke(holder, fabric, ellipseRing(x, y-.195, .160, .115, .199), .035, true);
      }
    } else if (key === 'headphones') {
      const holder = partGroup(head, appearance, key, [0, .41, 0]);
      // Keep the arch behind taller hairstyles while the cups still sit at the ears.
      const tall = ['afro', 'quiff', 'mohawk', 'buns'].includes(appearance.hair) && !isMasked;
      const spread = tall ? 1.35 : 1.17;
      const arch = Array.from({ length: 21 }, (_, i) => {
        const a = i / 20 * Math.PI;
        return [Math.cos(a) * spread, -.10 + (tall ? 1.77 : 1.48) * Math.sin(a), -.31 - .14 * Math.sin(a)];
      });
      stroke(holder, fabric, arch, .067);
      stroke(holder, bright, arch.map(([x,y,z]) => [x,y+.037,z]), .023);
      for (const side of [-1, 1]) {
        const location = [side * spread, -.103, -.245];
        ball(holder, shade, ...location, .18, .288, .239, true);
        ball(holder, fabric, side*(spread+.115), location[1], location[2], .121, .244, .209, true);
        const accent = at(holder, new T.TorusGeometry(.122,.018,8,20), bright, side*(spread+.216), location[1], location[2]);
        accent.rotation.y = Math.PI / 2;
        accent.scale.y = 1.13;
      }
    }
  }
}
