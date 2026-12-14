/* The workshop itself: oak floor, plaster walls, one daylight window,
   a long bench, and the perforated pegboard wall as the room's main character. */
import * as THREE from '../vendor/three.module.min.js';
import { box, cyl, group, contactShadow, pillow } from './parts.js';

export const ROOM = { x0: -5.0, x1: 5.0, z0: -4.4, z1: 4.2, h: 3.3 };

const PEG = { x: -1.3, y: 1.55, w: 3.6, h: 1.2, z: -4.345 };

function windowBackdrop() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#fdfbf4');
  sky.addColorStop(.42, '#efe6d2');
  sky.addColorStop(.75, '#cfd3bd');
  sky.addColorStop(1, '#8e9b7d');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 512);
  // blurred foliage masses — just enough to read as a courtyard outside
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 512, y = 250 + Math.random() * 240;
    const r = 30 + Math.random() * 70;
    const rad = g.createRadialGradient(x, y, 0, x, y, r);
    const hue = 78 + Math.random() * 22;
    rad.addColorStop(0, `hsla(${hue}, 18%, ${28 + Math.random() * 18}%, .5)`);
    rad.addColorStop(1, 'hsla(80, 20%, 30%, 0)');
    g.fillStyle = rad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function plant(mats, scale = 1) {
  const g = new THREE.Group();
  const pot = cyl(0.15, 0.115, 0.24, mats.paintWarm, { y: 0.12, seg: 22 });
  g.add(pot);
  g.add(cyl(0.148, 0.148, 0.012, mats.walnut, { y: 0.235, seg: 22 }));
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4C6340, roughness: .78, side: THREE.DoubleSide });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x5E7748, roughness: .78, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const h = 0.42 + (i % 3) * 0.12;
    const stem = cyl(0.006, 0.008, h, leafMat, { y: 0.24 + h / 2, seg: 6 });
    stem.position.x = Math.cos(a) * 0.03;
    stem.position.z = Math.sin(a) * 0.03;
    stem.rotation.z = Math.cos(a) * 0.24;
    stem.rotation.x = -Math.sin(a) * 0.24;
    g.add(stem);
    const leaf = pillow(0.19, 0.012, 0.13, i % 2 ? leafMat : leafMat2);
    leaf.position.set(Math.cos(a) * (0.12 + h * 0.18), 0.24 + h, Math.sin(a) * (0.12 + h * 0.18));
    leaf.rotation.set(-0.2 + Math.sin(a) * 0.25, -a, 0.25 * Math.cos(a));
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

function handSaw(mats) {
  const g = new THREE.Group();
  const w = 0.42, top = 0.052, bot = -0.062, teeth = 20;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, top);
  shape.lineTo(w / 2, top);
  shape.lineTo(w / 2 - 0.012, bot + 0.014);
  for (let i = 0; i <= teeth; i++) {
    const x = w / 2 - 0.012 - (i / teeth) * (w - 0.012);
    shape.lineTo(x, i % 2 === 0 ? bot : bot + 0.008);
  }
  shape.lineTo(-w / 2, top);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0018, bevelEnabled: false });
  const blade = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xB9B3A6, roughness: .34, metalness: .82 }));
  blade.castShadow = true;
  g.add(blade);
  g.add(box(0.012, 0.016, 0.006, new THREE.MeshStandardMaterial({ color: 0xB9B3A6, roughness: .3, metalness: .85 }), { x: -0.16, y: top - 0.004 }));
  // closed wooden handle at the right end
  g.add(box(0.115, 0.115, 0.026, mats.walnut, { x: 0.245, y: 0.03 }));
  g.add(box(0.07, 0.035, 0.03, mats.oakDeep, { x: 0.245, y: 0.075 }));
  g.rotation.z = -0.06;
  return g;
}

function fClamp(mats, len = 0.34) {
  const g = new THREE.Group();
  g.add(box(0.016, len, 0.016, mats.metal, { y: 0 }));
  g.add(box(0.09, 0.014, 0.03, mats.metal, { y: len / 2 - 0.007, x: 0.028 }));
  g.add(box(0.09, 0.014, 0.03, mats.metal, { y: -len / 2 + 0.007, x: 0.028 }));
  g.add(box(0.02, 0.05, 0.02, mats.walnut, { y: -len / 2 + 0.03, x: 0.06 }));
  g.add(cyl(0.005, 0.005, 0.07, mats.metal, { y: -len / 2 + 0.02, x: 0.075 }));
  return g;
}

function trySquare(mats) {
  const g = new THREE.Group();
  g.add(box(0.03, 0.30, 0.003, mats.metal, { y: 0 }));
  g.add(box(0.20, 0.03, 0.006, mats.walnut, { x: 0.085, y: -0.135 }));
  return g;
}

function hammer(mats) {
  const g = new THREE.Group();
  g.add(cyl(0.012, 0.014, 0.3, mats.oakDeep, { y: 0, seg: 10 }));
  const head = box(0.10, 0.035, 0.035, mats.metal, { y: 0.15 });
  g.add(head);
  g.add(cyl(0.017, 0.017, 0.04, mats.metal, { y: 0.15, x: 0.05 }));
  return g;
}

function chiselRack(mats) {
  const g = new THREE.Group();
  g.add(box(0.34, 0.02, 0.03, mats.ply, { y: 0.02 }));
  for (let i = 0; i < 4; i++) {
    const x = -0.12 + i * 0.08;
    g.add(box(0.012, 0.16, 0.004, mats.metal, { x, y: -0.06 }));
    g.add(cyl(0.013, 0.013, 0.07, mats.walnut, { x, y: 0.055, seg: 10 }));
  }
  return g;
}

function handPlane(mats) {
  const g = new THREE.Group();
  g.add(box(0.26, 0.05, 0.07, mats.walnut, { y: 0 }));
  g.add(box(0.05, 0.02, 0.055, mats.metal, { x: -0.02, y: 0.055 }));
  g.add(cyl(0.008, 0.008, 0.16, mats.oakDeep, { x: 0.03, y: 0.075, seg: 8 }));
  return g;
}

function cordCoil(mats) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x2B2724, roughness: .9 });
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.075 - i * 0.004, 0.0075, 8, 20), mat);
    t.castShadow = true;
    t.position.z = -i * 0.012;
    g.add(t);
  }
  return g;
}

function jarShelf(mats) {
  const g = new THREE.Group();
  g.add(box(0.74, 0.018, 0.13, mats.ply, { y: 0 }));
  g.add(box(0.02, 0.07, 0.11, mats.walnut, { x: -0.36, y: -0.045 }));
  g.add(box(0.02, 0.07, 0.11, mats.walnut, { x: 0.36, y: -0.045 }));
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd9cdb5, roughness: .18, metalness: 0, transparent: true, opacity: .55,
  });
  const colors = [0xA9B49A, 0xC9A47C, 0x8E9AA6];
  for (let i = 0; i < 3; i++) {
    const x = -0.24 + i * 0.24;
    g.add(cyl(0.045, 0.045, 0.12, glass, { x, y: 0.07, seg: 16 }));
    g.add(cyl(0.047, 0.047, 0.012, mats.brass, { x, y: 0.135, seg: 16 }));
    const fill = new THREE.MeshStandardMaterial({ color: colors[i], roughness: .9 });
    g.add(cyl(0.038, 0.038, 0.05, fill, { x, y: 0.04, seg: 14 }));
  }
  return g;
}

function buildPegboardWall(mats) {
  const g = new THREE.Group();
  const frameMat = mats.ply;

  // front skin with real holes
  const front = new THREE.Mesh(new THREE.PlaneGeometry(PEG.w, PEG.h), mats.pegboard);
  front.position.set(PEG.x, PEG.y, PEG.z);
  front.castShadow = true;
  front.receiveShadow = true;
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaMap: mats.pegboard.alphaMap,
    alphaTest: 0.5,
  });
  front.customDepthMaterial = depthMat;
  g.add(front);

  // 45 mm cavity behind the holes
  const cavity = new THREE.Mesh(new THREE.PlaneGeometry(PEG.w, PEG.h), mats.cavity);
  cavity.position.set(PEG.x, PEG.y, PEG.z - 0.045);
  cavity.receiveShadow = true;
  g.add(cavity);

  // battens that hold the panel off the wall
  for (const x of [PEG.x - PEG.w / 2 + 0.02, PEG.x, PEG.x + PEG.w / 2 - 0.02]) {
    // dark battens: anything light behind the holes would read as a seam
    g.add(box(0.045, PEG.h, 0.045, mats.darkVoid, { x, y: PEG.y, z: PEG.z - 0.028, cast: false }));
  }

  // frame
  const t = 0.045, fz = PEG.z - 0.01;
  g.add(box(PEG.w + 2 * t, t, 0.055, frameMat, { x: PEG.x, y: PEG.y + PEG.h / 2 + t / 2, z: fz }));
  g.add(box(PEG.w + 2 * t, t, 0.055, frameMat, { x: PEG.x, y: PEG.y - PEG.h / 2 - t / 2, z: fz }));
  g.add(box(t, PEG.h + 2 * t, 0.055, frameMat, { x: PEG.x - PEG.w / 2 - t / 2, y: PEG.y, z: fz }));
  g.add(box(t, PEG.h + 2 * t, 0.055, frameMat, { x: PEG.x + PEG.w / 2 + t / 2, y: PEG.y, z: fz }));

  // pegs, all in one instanced mesh
  const pegGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.075, 7);
  pegGeo.rotateX(Math.PI / 2);
  const pegMat = new THREE.MeshStandardMaterial({ color: 0x9A9287, roughness: .38, metalness: .6 });
  const spots = [
    [-1.62, 0.34], [-1.20, 0.34], [-1.20, -0.02], [-0.82, 0.34], [-0.42, 0.30],
    [-0.42, -0.12], [0.36, 0.26], [0.36, -0.22], [-1.62, -0.10], [0.02, 0.30],
    [0.86, 0.28], [1.42, 0.24], [1.42, -0.30], [-0.02, -0.34],
  ];
  const pegs = new THREE.InstancedMesh(pegGeo, pegMat, spots.length);
  const m4 = new THREE.Matrix4();
  spots.forEach(([dx, dy], i) => {
    m4.makeTranslation(PEG.x + dx, PEG.y + dy, PEG.z + 0.036);
    pegs.setMatrixAt(i, m4);
  });
  pegs.castShadow = true;
  pegs.receiveShadow = true;
  g.add(pegs);

  const hangers = [
    [handSaw(mats), -1.62, 0.36, 0.02],
    [fClamp(mats, 0.34), -1.20, 0.30, 0.06],
    [fClamp(mats, 0.26), -0.82, 0.32, 0.06],
    [hammer(mats), -0.42, 0.16, 0.03],
    [trySquare(mats), -0.10, 0.24, 0.02],
    [chiselRack(mats), 0.40, 0.30, 0.05],
    [cordCoil(mats), -1.62, -0.16, 0.04],
    [handPlane(mats), 0.20, -0.30, 0.05],
    [jarShelf(mats), 1.20, -0.24, 0.09],
  ];
  for (const [obj, dx, dy, dz] of hangers) {
    obj.position.set(PEG.x + dx, PEG.y + dy, PEG.z + dz);
    if (obj.children.length) {
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    }
    g.add(obj);
  }
  return g;
}

function buildBench(mats) {
  const g = new THREE.Group();
  const x = -1.3, z = -4.02;
  const topY = 0.90;
  g.add(box(4.4, 0.058, 0.66, mats.paint, { x, y: topY, z }));
  g.add(box(4.4, 0.02, 0.66, mats.oakDeep, { x, y: topY - 0.039, z }));
  // apron
  g.add(box(4.34, 0.09, 0.03, mats.oak, { x, y: topY - 0.10, z: z - 0.30 }));
  g.add(box(4.34, 0.09, 0.03, mats.oak, { x, y: topY - 0.10, z: z + 0.30 }));
  for (const lx of [x - 2.1, x - 0.7, x + 0.7, x + 2.1]) {
    g.add(box(0.075, topY - 0.05, 0.075, mats.oak, { x: lx, y: (topY - 0.05) / 2, z: z + 0.27 }));
    g.add(box(0.075, topY - 0.05, 0.075, mats.oak, { x: lx, y: (topY - 0.05) / 2, z: z - 0.27 }));
  }
  g.add(box(4.3, 0.024, 0.56, mats.ply, { x, y: 0.20, z }));
  // vise at the left end
  const viseX = x - 2.0, viseZ = z + 0.27;
  g.add(box(0.16, 0.09, 0.14, mats.metal, { x: viseX, y: topY + 0.075, z: viseZ }));
  g.add(box(0.05, 0.06, 0.16, mats.metal, { x: viseX + 0.09, y: topY + 0.08, z: viseZ }));
  g.add(cyl(0.008, 0.008, 0.30, mats.metal, { x: viseX + 0.09, y: topY + 0.10, z: viseZ, seg: 8 }));
  // stack of boards on the lower shelf
  g.add(box(0.85, 0.028, 0.30, mats.oak, { x: x + 0.75, y: 0.225, z }));
  g.add(box(0.82, 0.024, 0.28, mats.oakDark, { x: x + 0.72, y: 0.25, z: z + 0.01 }));
  g.add(box(0.6, 0.02, 0.26, mats.walnut, { x: x + 0.62, y: 0.272, z }));
  // tools resting on the bench
  const plane = handPlane(mats);
  plane.position.set(x + 0.62, topY + 0.055, z - 0.04);
  plane.rotation.y = 0.4;
  g.add(plane);
  const saw = handSaw(mats);
  saw.position.set(x - 0.15, topY + 0.05, z + 0.02);
  saw.rotation.set(-Math.PI / 2, 0, 0.2);
  g.add(saw);
  g.add(box(0.11, 0.11, 0.11, mats.brass, { x: x + 1.25, y: topY + 0.055, z: z - 0.08 }));
  // sawdust curl
  g.add(contactShadow(4.6, 0.95, 0.26));
  return g;
}

function buildWindow(mats, scene) {
  const g = new THREE.Group();
  const wz0 = -3.0, wz1 = 0.6, wy0 = 1.0, wy1 = 2.55;
  const x = ROOM.x0;

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 3.0),
    new THREE.MeshBasicMaterial({ map: windowBackdrop(), toneMapped: false })
  );
  backdrop.position.set(x - 0.55, 1.85, (wz0 + wz1) / 2);
  backdrop.rotation.y = Math.PI / 2;
  g.add(backdrop);

  // glass
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xe8f0f2, roughness: .06, metalness: 0, transparent: true, opacity: .13,
    side: THREE.DoubleSide, envMapIntensity: 1.0,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(wz1 - wz0, wy1 - wy0), glass);
  pane.position.set(x + 0.02, (wy0 + wy1) / 2, (wz0 + wz1) / 2);
  pane.rotation.y = Math.PI / 2;
  g.add(pane);

  // frame + mullions
  const fm = mats.walnut;
  const fw = 0.07, depth = 0.14;
  g.add(box(depth, fw, wz1 - wz0 + fw, fm, { x: x + 0.02, y: wy1 + fw / 2, z: (wz0 + wz1) / 2, cast: false }));
  g.add(box(depth, fw, wz1 - wz0 + fw, fm, { x: x + 0.02, y: wy0 - fw / 2, z: (wz0 + wz1) / 2, cast: false }));
  g.add(box(depth, wy1 - wy0 + fw * 2, fw, fm, { x: x + 0.02, y: (wy0 + wy1) / 2, z: wz0 - fw / 2, cast: false }));
  g.add(box(depth, wy1 - wy0 + fw * 2, fw, fm, { x: x + 0.02, y: (wy0 + wy1) / 2, z: wz1 + fw / 2, cast: false }));
  for (const mz of [-1.8, -0.6, 0.6]) {
    g.add(box(0.05, wy1 - wy0, 0.035, fm, { x: x + 0.03, y: (wy0 + wy1) / 2, z: mz, cast: false }));
  }
  g.add(box(0.05, 0.045, wz1 - wz0, fm, { x: x + 0.03, y: 2.16, z: (wz0 + wz1) / 2, cast: false }));
  // sill
  g.add(box(0.24, 0.035, wz1 - wz0 + 0.2, mats.oak, { x: x + 0.1, y: wy0 - 0.017, z: (wz0 + wz1) / 2 }));
  return g;
}

export function buildRoom(scene, mats) {
  const root = new THREE.Group();
  const deco = {};

  // floor + ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((ROOM.x0 + ROOM.x1) / 2, 0, (ROOM.z0 + ROOM.z1) / 2);
  floor.receiveShadow = true;
  root.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0), mats.paint);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ROOM.h, 0.1);
  ceil.receiveShadow = true;
  root.add(ceil);

  // walls — planes facing inward
  const back = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0, ROOM.h), mats.plaster);
  back.position.set(0, ROOM.h / 2, ROOM.z0);
  back.receiveShadow = true;
  root.add(back);

  const right = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.z1 - ROOM.z0, ROOM.h), mats.plaster);
  right.rotation.y = -Math.PI / 2;
  right.position.set(ROOM.x1, ROOM.h / 2, 0.1);
  right.receiveShadow = true;
  root.add(right);

  // left wall with a window opening, built from four pieces so daylight enters
  const wy0 = 1.0, wy1 = 2.55, wz0 = -3.0, wz1 = 0.6;
  const leftMat = mats.plaster;
  const lx = ROOM.x0;
  const addWall = (h, z0, z1, yCenter) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, h), leftMat);
    m.rotation.y = Math.PI / 2;
    m.position.set(lx, yCenter, (z0 + z1) / 2);
    m.receiveShadow = true;
    m.castShadow = true;
    root.add(m);
  };
  // four segments so the window opening is a real hole for the daylight
  addWall(wy0, ROOM.z0, ROOM.z1, wy0 / 2);
  addWall(ROOM.h - wy1, ROOM.z0, ROOM.z1, (ROOM.h + wy1) / 2);
  addWall(wy1 - wy0, ROOM.z0, wz0, (wy0 + wy1) / 2);
  addWall(wy1 - wy0, wz1, ROOM.z1, (wy0 + wy1) / 2);

  // front wall above head height keeps the room from feeling like a stage
  const frontTop = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0, 0.7), mats.plaster);
  frontTop.rotation.y = Math.PI;
  frontTop.position.set(0, ROOM.h - 0.35, ROOM.z1);
  frontTop.receiveShadow = true;
  root.add(frontTop);

  // ceiling beams
  for (const bx of [-2.9, 0.3, 3.3]) {
    root.add(box(0.14, 0.2, ROOM.z1 - ROOM.z0, mats.walnut, { x: bx, y: ROOM.h - 0.1, z: 0.1, cast: false }));
  }

  // rug
  const rugTex = mats.rattan.map.clone();
  rugTex.needsUpdate = true;
  rugTex.repeat.set(9, 7);
  rugTex.wrapS = rugTex.wrapT = THREE.RepeatWrapping;
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xA79475, map: rugTex, roughness: 1 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 3.0), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-1.0, 0.008, 1.2);
  rug.receiveShadow = true;
  root.add(rug);
  const rugInner = new THREE.Mesh(new THREE.PlaneGeometry(3.72, 2.72), new THREE.MeshStandardMaterial({ color: 0xC0AE8E, map: rugTex, roughness: 1 }));
  rugInner.rotation.x = -Math.PI / 2;
  rugInner.position.set(-1.0, 0.0092, 1.2);
  rugInner.receiveShadow = true;
  root.add(rugInner);

  root.add(buildWindow(mats));
  root.add(buildPegboardWall(mats));
  root.add(buildBench(mats));

  // plants
  const p1 = plant(mats, 1.25);
  p1.position.set(-4.3, 0, 2.45);
  p1.rotation.y = 0.5;
  root.add(p1);
  const p2 = plant(mats, 0.85);
  p2.position.set(4.15, 0, 3.25);
  p2.rotation.y = -0.8;
  root.add(p2);

  // leaning boards in the corner
  for (let i = 0; i < 3; i++) {
    const b = box(0.26, 1.5, 0.035, i === 1 ? mats.oakDark : mats.oak, {
      x: 4.32 - i * 0.06, y: 0.75, z: -3.9,
    });
    b.rotation.z = 0.1 + i * 0.015;
    b.rotation.y = 0.06;
    root.add(b);
  }

  // pendant lamp over the table
  const lamp = new THREE.Group();
  lamp.add(cyl(0.002, 0.002, 0.72, mats.ink ?? mats.metal, { y: 2.99, seg: 6 }));
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.17, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2A2622, roughness: .85, side: THREE.DoubleSide })
  );
  shade.position.y = 2.55;
  shade.castShadow = true;
  lamp.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xFFEFD2, emissive: 0xFFD9A0, emissiveIntensity: 3.2 })
  );
  bulb.position.y = 2.5;
  lamp.add(bulb);
  lamp.position.set(0.9, 0, -0.5);
  root.add(lamp);

  // ── lights ───────────────────────────────────────────────────────────
  const sun = new THREE.DirectionalLight(0xFFE3BC, 3.9);
  sun.position.set(-9.5, 5.6, 4.4);
  sun.target.position.set(0.2, 0.5, -2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -6.6;
  sun.shadow.camera.right = 6.6;
  sun.shadow.camera.top = 6.6;
  sun.shadow.camera.bottom = -6.6;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 26;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = 1.1;
  root.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xFFF6E9, 0x6B5240, 0.72);
  root.add(hemi);

  const bounce = new THREE.PointLight(0xFFD9AE, 7, 9, 2);
  bounce.position.set(-3.4, 1.9, 0.8);
  root.add(bounce);

  const pendant = new THREE.PointLight(0xFFD8A0, 5.5, 6, 2);
  pendant.position.set(0.9, 2.45, -0.5);
  root.add(pendant);

  const pegFill = new THREE.PointLight(0xFFEAD0, 3.2, 5, 2);
  pegFill.position.set(-1.4, 2.1, -2.5);
  root.add(pegFill);

  scene.add(root);
  deco.sun = sun;
  deco.hemi = hemi;
  deco.root = root;
  deco.peg = { ...PEG };
  return deco;
}
