import * as T from './vendor/three.min.js';
import { createAvatarModel, disposeAvatarModel } from './avatar-model.js';
import { randomAvatar } from './avatar-options.js';
import { distanceToWall, tilePoint, torchRadius } from './labyrinth.js';

const sectors = 1536;
const rays = Array.from({ length: sectors }, (_, i) => {
  const a = (i + .5) * Math.PI * 2 / sectors - Math.PI;
  return [Math.cos(a), Math.sin(a)];
});
// A cutaway height keeps the moving character readable from above. The
// torch still treats each stone tile as a solid, full-width occluder.
const wallHeight = .91;
const entranceAngle = Math.PI / 8;

function torchLighting(depth, origin) {
  const seen = new WeakSet();
  return function shade(material, surface = 'prop') {
    if (seen.has(material)) return material;
    seen.add(material);
    const wall = surface === 'wall';
    material.customProgramCacheKey = () => `maze-torch-${surface}`;
    material.onBeforeCompile = shader => {
      shader.uniforms.torchDepth = { value: depth };
      shader.uniforms.torchOrigin = { value: origin };
      shader.vertexShader = `varying vec3 mazeWorld;\n${wall ? 'varying vec3 stoneNormal;' : ''}\n` + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec4 mazeVertex = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mazeVertex = instanceMatrix * mazeVertex;
        #endif
        mazeWorld = (modelMatrix * mazeVertex).xyz;
        ${wall ? 'stoneNormal = mat3(modelMatrix) * normal;' : ''}
      `);
      shader.fragmentShader = `uniform sampler2D torchDepth;\n uniform vec2 torchOrigin;\n varying vec3 mazeWorld;\n${wall ? 'varying vec3 stoneNormal;' : ''}\n` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 fromTorch = mazeWorld.xz - torchOrigin;
        float d = length(fromTorch);
        ${wall ? `
          // Sample just outside the face; without this bias, the face would shadow itself.
          fromTorch += stoneNormal.xz * 0.024;
          if (stoneNormal.y > 0.5) fromTorch *= 1.0 - 0.085 / max(d, 0.1);
          vec2 bricks = vec2(dot(mazeWorld.xz, vec2(abs(stoneNormal.z), abs(stoneNormal.x))), mazeWorld.y);
          bricks.y *= 3.9;
          bricks.x = bricks.x * 2.1 + mod(floor(bricks.y), 2.0) * 0.5;
          vec2 seam = min(fract(bricks), 1.0 - fract(bricks));
          float stone = smoothstep(0.012, 0.049, min(seam.x, seam.y));
          float shade = fract(sin(dot(floor(bricks), vec2(23.7, 91.4))) * 3785.8);
          if (abs(stoneNormal.y) < 0.5) outgoingLight *= mix(0.49, 0.91 + 0.17 * shade, stone);
          outgoingLight += vec3(0.012, 0.021, 0.013) * (1.0 - smoothstep(0.0, 0.32, mazeWorld.y));
        ` : ''}
        ${surface === 'floor' ? `
          vec2 tile = fract(mazeWorld.xz);
          vec2 border = min(tile, 1.0 - tile);
          float bevel = smoothstep(0.007, 0.038, min(border.x, border.y));
          float specks = fract(sin(dot(floor(mazeWorld.xz * 37.0), vec2(19.33, 71.85))) * 11342.7);
          outgoingLight *= (0.91 + specks * 0.13) * mix(0.66, 1.0, bevel);
        ` : ''}
        float ray = dot(fromTorch, fromTorch) > 0.000001 ? fract(atan(fromTorch.y, fromTorch.x) / 6.2831853 + 0.5) : 0.5;
        float firstStone = texture2D(torchDepth, vec2(ray, 0.5)).r;
        float sight = 1.0 - smoothstep(firstStone - 0.019, firstStone + 0.013, length(fromTorch));
        float falloff = 1.0 - smoothstep(0.33, ${torchRadius.toFixed(2)}, d);
        vec3 copper = vec3(1.16, 0.93, 0.68);
        outgoingLight = (outgoingLight * copper + vec3(0.027, 0.015, 0.006) * falloff) * sight * falloff;
        #include <opaque_fragment>
      `);
    };
    return material;
  };
}

function heading(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function gymSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  context.fillStyle = '#a72f31';
  context.fillRect(0, 0, 384, 96);
  context.fillStyle = '#236b45';
  context.fillRect(0, 84, 384, 12);
  context.fillStyle = '#fff4dd';
  context.font = 'bold 54px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('PALESTRA', 192, 44, 337);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function createLabyrinthScene(canvas, { reportFailure }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  const scene = new T.Scene();
  scene.background = new T.Color(0x000000);
  const camera = new T.OrthographicCamera(-4, 4, 3.1, -3.1, .1, 32);
  const ambient = new T.HemisphereLight(0xffefd9, 0xc3b196, 1.53);
  const sun = new T.DirectionalLight(0xffffff, 1.65);
  sun.position.set(-3, 9, 5);
  scene.add(ambient, sun);

  const depths = new Float32Array(sectors);
  const depth = new T.DataTexture(depths, sectors, 1, T.RedFormat, T.FloatType);
  depth.needsUpdate = true;
  const position = new T.Vector2();
  const gymSign = gymSignTexture();
  const shade = torchLighting(depth, position);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let world, maze, player, tween;
  let characters = [], guards = [];
  let frame = 0, width = 0, height = 0, ratio = 0;
  let lost = false, changedPosition = true;

  function stone(color, surface) {
    return shade(new T.MeshStandardMaterial({ color, roughness: .94 }), surface);
  }

  function model(appearance) {
    const avatar = createAvatarModel(appearance);
    const size = new T.Box3().setFromObject(avatar, true).getSize(new T.Vector3());
    avatar.scale.setScalar(Math.min(1.28 / size.y, .79 / Math.max(size.x, size.z)));
    avatar.traverse(child => { if (child.isMesh) shade(child.material); });
    characters.push(avatar);
    const pivot = new T.Group();
    pivot.add(avatar);
    return pivot;
  }

  function mesh(group, geometry, material, x, y, z) {
    const item = new T.Mesh(geometry, material);
    item.position.set(x, y, z);
    group.add(item);
    return item;
  }

  function torch(holder) {
    const wood = stone(0x76412a);
    const gold = stone(0xad7443);
    const amber = shade(new T.MeshBasicMaterial({ color: 0xffb53d }));
    const white = shade(new T.MeshBasicMaterial({ color: 0xfff5aa }));
    const torch = new T.Group();
    torch.position.set(.226, .51, .078);
    torch.rotation.z = -.19;
    mesh(torch, new T.CylinderGeometry(.021, .013, .30, 7), wood, 0, 0, 0);
    mesh(torch, new T.CylinderGeometry(.048, .023, .074, 9), gold, 0, .124, 0);
    mesh(torch, new T.SphereGeometry(.046, 10, 8), amber, 0, .193, 0).scale.y = 1.66;
    mesh(torch, new T.SphereGeometry(.028, 8, 7), white, -.002, .181, .030).scale.y = 1.37;
    holder.add(torch);
  }

  function tiles() {
    const floors = [], walls = [];
    for (let tile = 0; tile < maze.tiles.length; tile++) (maze.tiles[tile] ? walls : floors).push(tile);
    const matrix = new T.Matrix4();
    const tint = new T.Color();
    function arrange(entries, geometry, material, y, variation) {
      const instances = new T.InstancedMesh(geometry, material, entries.length);
      entries.forEach((tile, index) => {
        const { x, z } = tilePoint(maze, tile);
        instances.setMatrixAt(index, matrix.makeTranslation(x, y, z));
        tint.setScalar(1 - (Math.imul(tile, 1777) % 127) / 127 * variation);
        instances.setColorAt(index, tint);
      });
      world.add(instances);
    }
    arrange(floors, new T.BoxGeometry(1, .1, 1), stone(0x8b8372, 'floor'), -.05, .26);
    arrange(walls, new T.BoxGeometry(1, wallHeight, 1), stone(0x626e74, 'wall'), wallHeight / 2, .28);
  }

  function gym() {
    const exit = tilePoint(maze, maze.exit);
    const approach = tilePoint(maze, maze.exitApproach);
    const building = new T.Group();
    building.position.set(exit.x, 0, exit.z);
    building.rotation.y = heading(exit, approach);
    const brick = stone(0x9d423b);
    const trim = stone(0x236b45);
    const rubber = stone(0x363539);
    const iron = stone(0xa6a8ae);
    const glass = stone(0x588d9e);
    const warm = shade(new T.MeshBasicMaterial({ color: 0xffe0aa }));
    const box = (material, w, h, d, x, y, z) => mesh(building, new T.BoxGeometry(w, h, d), material, x, y, z);
    box(brick, .9, .9, .09, 0, .45, -.45);
    box(rubber, .92, .045, .88, 0, .024, -.045);
    box(trim, .96, .09, .50, 0, .91, -.215);
    box(rubber, .50, .027, .34, 0, .051, .27);
    for (const side of [-1, 1]) {
      box(brick, .105, .88, .61, side * .41, .44, -.165);
      box(trim, .10, .81, .08, side * .245, .405, .12);
      box(trim, .14, .48, .055, side * .34, .51, .12);
      box(glass, .095, .38, .02, side * .34, .51, .155);
      box(warm, .082, .035, .045, side * .33, .81, .138);
      box(iron, .028, .35, .027, side * .205, .218, -.345);
    }
    box(rubber, .30, .042, .24, 0, .16, -.15); // weight bench
    box(iron, .44, .02, .02, 0, .39, -.32);
    for (const side of [-1, 1]) {
      mesh(building, new T.CylinderGeometry(.077, .077, .033, 14), brick, side * .18, .39, -.32).rotation.z = Math.PI / 2;
    }
    box(trim, .89, .09, .08, 0, .855, .14);
    for (const side of [-1, 1]) box(iron, .038, .26, .04, side * .29, 1.05, -.33);
    box(trim, .89, .25, .055, 0, 1.23, -.34).rotation.x = -.62;
    const sign = shade(new T.MeshBasicMaterial({ map: gymSign }));
    mesh(building, new T.PlaneGeometry(.855, .22), sign, 0, 1.247, -.315).rotation.x = -.62;
    world.add(building);
  }

  function markEntrance() {
    const { x, z } = tilePoint(maze, maze.entry);
    const ring = mesh(world, new T.RingGeometry(.28, .304, 36), shade(new T.MeshBasicMaterial({ color: 0xd4a659 })), x, .009, z);
    ring.rotation.x = -Math.PI / 2;
  }

  function replaceWorld(next, appearance) {
    tween = null;
    if (world) {
      scene.remove(world);
      // The avatar module owns shared primitive geometries used on other pages too.
      for (const avatar of characters) {
        avatar.removeFromParent();
        disposeAvatarModel(avatar);
      }
      const geometries = new Set(), materials = new Set();
      world.traverse(item => {
        if (!item.isMesh) return;
        if (item.isInstancedMesh) item.dispose();
        geometries.add(item.geometry);
        materials.add(item.material);
      });
      for (const item of geometries) item.dispose();
      for (const item of materials) item.dispose();
    }
    maze = next;
    characters = [];
    guards = [];
    world = new T.Group();
    scene.add(world);
    tiles();
    gym();
    markEntrance();
    for (const [tile, blocker] of maze.blockers) {
      const p = tilePoint(maze, tile);
      const look = blocker.appearance ?? randomAvatar(blocker.seed);
      const guard = model(look);
      guard.position.set(p.x, 0, p.z);
      guard.rotation.y = heading(p, tilePoint(maze, blocker.approach));
      guards.push(guard);
      world.add(guard);
    }
    player = model(appearance);
    const start = tilePoint(maze, maze.entry);
    player.position.set(start.x, 0, start.z);
    player.rotation.y = entranceAngle;
    torch(player);
    const marker = mesh(player, new T.RingGeometry(.235, .251, 40), shade(new T.MeshBasicMaterial({ color: 0xe5b76a })), 0, .012, 0);
    marker.rotation.x = -Math.PI / 2;
    world.add(player);
    changedPosition = true;
    schedule();
  }

  function move(toTile, arrive) {
    const from = { x: player.position.x, z: player.position.z };
    const to = tilePoint(maze, toTile);
    const facing = player.rotation.y;
    const target = heading(from, to);
    tween = { from, to, facing, angle: Math.atan2(Math.sin(target - facing), Math.cos(target - facing)), start: performance.now(), arrive };
    schedule();
  }

  function draw(now) {
    frame = 0;
    if (!player || lost) return;
    let arrived;
    if (tween) {
      const t = reducedMotion.matches ? 1 : Math.min(1, (now - tween.start) / 126);
      const p = t * t * (3 - 2 * t);
      player.position.x = T.MathUtils.lerp(tween.from.x, tween.to.x, p);
      player.position.z = T.MathUtils.lerp(tween.from.z, tween.to.z, p);
      player.rotation.y = tween.facing + tween.angle * Math.min(t * 1.55, 1);
      changedPosition = true;
      if (t === 1) {
        arrived = tween.arrive;
        tween = null;
      }
    }
    if (changedPosition) {
      const { x, z } = player.position;
      position.set(x, z);
      for (let i = 0; i < sectors; i++) depths[i] = distanceToWall(maze, x, z, ...rays[i]);
      depth.needsUpdate = true;
      for (const guard of guards) guard.visible = Math.hypot(x - guard.position.x, z - guard.position.z) < torchRadius + .8;
      camera.position.set(x, 10.4, z + 4.5);
      camera.lookAt(x, .42, z);
      changedPosition = false;
    }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const r = Math.min(window.devicePixelRatio || 1, 1.65);
    if (w && h && (w !== width || h !== height || r !== ratio)) {
      width = w; height = h; ratio = r;
      renderer.setPixelRatio(r);
      renderer.setSize(w, h, false);
      const vertical = Math.max(5.60, 4.5 * h / w);
      camera.left = -vertical * w / h / 2;
      camera.right = -camera.left;
      camera.top = vertical / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
    }
    if (w && h && !document.hidden) renderer.render(scene, camera);
    if (tween) schedule();
    arrived?.();
  }

  function schedule() {
    if (!frame && !lost) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(schedule).observe(canvas);
  document.addEventListener('visibilitychange', schedule);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    reportFailure(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    width = 0;
    changedPosition = true;
    reportFailure(false);
    schedule();
  });
  return { replaceWorld, move };
}
