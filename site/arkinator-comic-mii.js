import * as T from './vendor/three.min.js';
import { createAvatarHead, disposeAvatarModel } from './avatar-model.js';

// Draw the existing Mii geometry with ink-like shadows. The portrait uses a
// small orthographic CPU raster so the saved face also works without WebGL.
const light = new T.Vector3(-.43, .69, .73).normalize();
const inks = Array.from({ length: 1025 }, (_, i) => Math.round(T.ColorManagement.workingToColorSpace(new T.Color().setRGB(i / 1024, 0, 0), T.SRGBColorSpace).r * 255));
const inkByte = value => inks[Math.min(1024, Math.max(0, Math.round(value * 1024)))];
const edge = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

function paintMesh(mesh, pixels, depth, width, height, center, scale) {
  const { geometry, material, matrixWorld } = mesh;
  const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal');
  if (!positions || !normals || !material.color) return;
  const colors = material.vertexColors ? geometry.getAttribute('color') : null;
  const index = geometry.getIndex(), count = index?.count ?? positions.count;
  const normalMatrix = new T.Matrix3().getNormalMatrix(matrixWorld);
  const xyz = new T.Vector3(), normal = new T.Vector3();
  const vertices = new Float32Array(positions.count * 4);
  for (let i = 0; i < positions.count; i++) {
    xyz.fromBufferAttribute(positions, i).applyMatrix4(matrixWorld);
    normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
    const offset = i * 4;
    vertices[offset] = width / 2 + (xyz.x - center.x) * scale;
    vertices[offset + 1] = height / 2 - (xyz.y - center.y) * scale;
    vertices[offset + 2] = xyz.z;
    vertices[offset + 3] = normal.dot(light);
  }
  const base = material.color;
  const at = i => index ? index.getX(i) : i;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = at(i), b = at(i + 1), c = at(i + 2);
    const ia = a * 4, ib = b * 4, ic = c * 4;
    const ax = vertices[ia], ay = vertices[ia + 1], bx = vertices[ib], by = vertices[ib + 1], cx = vertices[ic], cy = vertices[ic + 1];
    const area = edge(ax, ay, bx, by, cx, cy);
    if (Math.abs(area) < .001) continue;
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx))), maxX = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy))), maxY = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)));
    const az = vertices[ia + 2], bz = vertices[ib + 2], cz = vertices[ic + 2];
    const al = vertices[ia + 3], bl = vertices[ib + 3], cl = vertices[ic + 3];
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const u = edge(bx, by, cx, cy, x + .5, y + .5) / area;
      if (u < 0 || u > 1) continue;
      const v = edge(cx, cy, ax, ay, x + .5, y + .5) / area, w = 1 - u - v;
      if (v < 0 || w < 0) continue;
      const z = az * u + bz * v + cz * w, p = y * width + x;
      if (z <= depth[p]) continue;
      depth[p] = z;
      const d = al * u + bl * v + cl * w;
      const shade = .61 + .22 * d + (d > .15 ? .17 : 0) + (d > .64 ? .13 : 0);
      const r = colors ? colors.getX(a) * u + colors.getX(b) * v + colors.getX(c) * w : 1;
      const g = colors ? colors.getY(a) * u + colors.getY(b) * v + colors.getY(c) * w : 1;
      const blue = colors ? colors.getZ(a) * u + colors.getZ(b) * v + colors.getZ(c) * w : 1;
      pixels[p * 4] = inkByte(base.r * r * shade * 1.07);
      pixels[p * 4 + 1] = inkByte(base.g * g * shade);
      pixels[p * 4 + 2] = inkByte(base.b * blue * shade * .93);
      pixels[p * 4 + 3] = 255;
    }
  }
}

export function comicMii(appearance) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const head = createAvatarHead(appearance);
  head.rotation.set(.022, -.115, -.048);
  head.updateMatrixWorld(true);
  try {
    const box = new T.Box3().setFromObject(head, true);
    const size = box.getSize(new T.Vector3());
    const center = box.getCenter(new T.Vector3());
    const scale = 355 / Math.max(size.x, size.y);
    const width = canvas.width = Math.ceil(size.x * scale) + 10;
    const height = canvas.height = Math.ceil(size.y * scale) + 10;
    const buffer = ctx.createImageData(width, height);
    const depth = new Float32Array(width * height).fill(-Infinity);
    head.traverseVisible(mesh => {
      if (mesh.isMesh) paintMesh(mesh, buffer.data, depth, width, height, center, scale);
    });
    ctx.putImageData(buffer, 0, 0);
    return { canvas, width: width / scale, height: height / scale };
  } finally {
    disposeAvatarModel(head);
  }
}
