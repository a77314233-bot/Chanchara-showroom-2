/* The five pieces. Each is assembled from primitives, carries its own
   open/close state, and knows where the camera should stand to look at it. */
import * as THREE from '../vendor/three.module.min.js';
import { box, cyl, group, pillow, slab, framedPanel, contactShadow } from './parts.js';
import { ease } from './tween.js';

const PALETTE = {
  record: [0x2B2723, 0xC9B58C, 0x8A5B3B, 0x5B6B5E, 0xD9CCB3, 0x3C4A56],
  book: [0xB9A88C, 0x7C6A55, 0x54604F, 0x9B5F47, 0xD6C8AF, 0x37414A, 0xA6947A],
};

function recordSleeve(i, mats) {
  const c = PALETTE.record[i % PALETTE.record.length];
  const mat = new THREE.MeshStandardMaterial({ color: c, roughness: .88 });
  const g = new THREE.Group();
  const s = box(0.008, 0.312, 0.312, mat, { cast: true });
  g.add(s);
  const label = box(0.0015, 0.09, 0.09, new THREE.MeshStandardMaterial({ color: 0xE8DDC6, roughness: .9 }), { x: 0.005, y: 0.04, cast: false });
  g.add(label);
  return g;
}

function books(n, mats, spread = 0.5) {
  const g = new THREE.Group();
  let x = -spread / 2;
  for (let i = 0; i < n; i++) {
    const w = 0.028 + (i % 3) * 0.008;
    const h = 0.19 + ((i * 7) % 5) * 0.022;
    const d = 0.15 + ((i * 3) % 4) * 0.012;
    const mat = new THREE.MeshStandardMaterial({ color: PALETTE.book[i % PALETTE.book.length], roughness: .92 });
    const b = box(w, h, d, mat, { x: x + w / 2, y: h / 2, cast: true });
    b.rotation.z = (i % 4 === 0 ? -0.02 : 0.01);
    g.add(b);
    x += w + 0.004;
  }
  return g;
}

/* ───────────────────────────── LP cabinet ───────────────────────────── */

function buildLP(mats) {
  const g = new THREE.Group();
  const W = 1.5, D = 0.42, H = 0.72, legH = 0.10;

  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.045, legH, 0.045, mats.oakDeep, { x: sx * (W / 2 - 0.05), y: legH / 2, z: sz * (D / 2 - 0.05) }));
  }
  const by = legH + 0.02;
  g.add(box(W, 0.035, D, mats.oak, { y: by + 0.017 }));            // bottom
  g.add(box(W + 0.03, 0.03, D + 0.02, mats.oak, { y: H - 0.015 })); // top
  g.add(box(0.028, H - by, D, mats.oak, { x: -W / 2 + 0.014, y: (H + by) / 2 }));
  g.add(box(0.028, H - by, D, mats.oak, { x: W / 2 - 0.014, y: (H + by) / 2 }));
  g.add(box(W, 0.018, 0.012, mats.oakDeep, { y: 0.40, z: -D / 2 + 0.006 }));
  g.add(box(W, 0.022, D, mats.oakDeep, { y: 0.395, z: 0 }));       // middle shelf
  const back = box(W - 0.06, H - by - 0.04, 0.01, mats.oakDeep, { y: (H + by) / 2, z: -D / 2 + 0.012 });
  g.add(back);
  // vertical divider between the record bay and the right bay
  g.add(box(0.02, H - by - 0.05, D - 0.03, mats.oakDark, { x: 0.18, y: (H + by) / 2 }));

  // records standing in the left bay
  const recs = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const r = recordSleeve(i, mats);
    r.position.set(-0.62 + i * 0.058, 0.405 + 0.156, 0.02);
    r.rotation.y = 0.02 * (i % 3);
    recs.add(r);
  }
  g.add(recs);
  const inner = books(4, mats, 0.3);
  inner.position.set(0.44, 0.41, 0.02);
  inner.scale.setScalar(0.82);
  g.add(inner);

  // sliding doors
  const doorL = new THREE.Group();
  const doorR = new THREE.Group();
  const doorMatFace = mats.oak;
  doorL.add(framedPanel(0.74, 0.5, 0.018, doorMatFace, mats.oakDeep, 0.022));
  doorR.add(framedPanel(0.74, 0.5, 0.018, doorMatFace, mats.oakDeep, 0.022));
  const doorY = by + 0.05 + 0.25;
  doorL.position.set(-0.37, doorY, D / 2 + 0.034);   // front rail
  doorR.position.set(0.37, doorY, D / 2 + 0.012);    // back rail
  g.add(doorL, doorR);
  // brass pulls
  const pullL = cyl(0.005, 0.005, 0.11, mats.brass, { seg: 8 });
  pullL.rotation.z = Math.PI / 2;
  pullL.position.set(0.30, 0, 0.02);
  doorL.add(pullL);
  const pullR = pullL.clone();
  pullR.position.set(-0.30, 0, 0.02);
  doorR.add(pullR);

  // turntable + speakers on top
  const deck = new THREE.Group();
  const plinth = box(0.42, 0.065, 0.36, mats.walnut, { y: 0.0325 });
  deck.add(plinth);
  const platter = cyl(0.148, 0.148, 0.016, mats.metal, { y: 0.078, seg: 32 });
  deck.add(platter);
  const disc = cyl(0.145, 0.145, 0.004, new THREE.MeshStandardMaterial({ color: 0x171614, roughness: .45 }), { y: 0.088, seg: 32 });
  deck.add(disc);
  const label = cyl(0.048, 0.048, 0.0045, new THREE.MeshStandardMaterial({ color: 0xD8B46A, roughness: .8 }), { y: 0.0895, seg: 20 });
  deck.add(label);
  const armPivot = new THREE.Group();
  armPivot.position.set(0.17, 0.075, -0.115);
  const arm = box(0.012, 0.008, 0.2, mats.metal, { y: 0.006, z: 0.1 });
  armPivot.add(arm);
  armPivot.add(cyl(0.022, 0.022, 0.03, mats.metal, { y: 0.01, seg: 12 }));
  armPivot.rotation.y = -0.42;
  deck.add(armPivot);
  deck.position.set(-0.02, H, 0);
  g.add(deck);

  const speaker = (x) => {
    const s = new THREE.Group();
    s.add(box(0.15, 0.225, 0.16, mats.walnut, { y: 0.1125 }));
    const woofer = cyl(0.045, 0.045, 0.012, mats.metal, { y: 0.075, z: 0.081, seg: 20 });
    woofer.rotation.x = Math.PI / 2;
    const tweeter = cyl(0.017, 0.017, 0.01, mats.metal, { y: 0.16, z: 0.081, seg: 14 });
    tweeter.rotation.x = Math.PI / 2;
    s.add(woofer, tweeter);
    s.position.set(x, H, 0.02);
    return s;
  };
  g.add(speaker(-0.58), speaker(0.58));

  g.add(contactShadow(2.0, 0.8, 0.3));
  return { group: g, doorL, doorR, platter, disc, label, armPivot, records: recs };
}

/* ───────────────────────────── 2단 선반 ───────────────────────────── */

function buildShelf(mats) {
  const g = new THREE.Group();
  const W = 1.02, D = 0.34, H = 0.95;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.038, H, 0.038, mats.oak, { x: sx * (W / 2 - 0.02), y: H / 2, z: sz * (D / 2 - 0.02) }));
  }
  for (const y of [H - 0.018, 0.55, 0.14]) {
    g.add(box(W, 0.032, D, mats.oak, { y }));
  }
  // side stretchers
  for (const sz of [-1, 1]) {
    g.add(box(0.02, 0.02, D - 0.06, mats.oakDeep, { x: -W / 2 + 0.02, y: 0.80, z: 0 }));
    g.add(box(0.02, 0.02, D - 0.06, mats.oakDeep, { x: W / 2 - 0.02, y: 0.80, z: 0 }));
  }

  const bookStack = books(9, mats, 0.62);
  bookStack.position.set(-0.08, 0.566, 0.01);
  g.add(bookStack);
  const bookStack2 = books(6, mats, 0.3);
  bookStack2.position.set(0.28, 0.156, 0);
  bookStack2.scale.setScalar(0.9);
  g.add(bookStack2);

  // ceramic bowl
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xE4DAC6, roughness: .55, side: THREE.DoubleSide })
  );
  bowl.position.set(-0.3, 0.72, 0.02);
  bowl.rotation.x = Math.PI;
  bowl.castShadow = true;
  g.add(bowl);

  // plant on top
  const pot = cyl(0.055, 0.045, 0.10, mats.paintWarm, { y: H + 0.05, x: 0.30, seg: 16 });
  g.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x51683F, roughness: .8, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const leaf = pillow(0.075, 0.006, 0.08, leafMat);
    leaf.position.set(0.30 + Math.cos(a) * 0.05, H + 0.14 + (i % 2) * 0.03, 0.02 + Math.sin(a) * 0.05);
    leaf.rotation.set(0.3 * Math.sin(a), -a, 0.4 * Math.cos(a));
    g.add(leaf);
  }

  const pullBook = books(1, mats, 0);
  pullBook.position.set(-0.34, 0.566, 0.06);
  g.add(pullBook);

  g.add(contactShadow(1.3, 0.6, 0.3));
  return { group: g, pullBook };
}

/* ───────────────────────────── 낮체어 ───────────────────────────── */

function buildChair(mats) {
  const g = new THREE.Group();
  const seatY = 0.365;
  const seatW = 0.60, seatD = 0.50;

  const seat = pillow(seatW, 0.10, seatD, mats.canvasKhaki);
  seat.position.set(0, seatY, 0.02);
  g.add(seat);
  // seat frame
  g.add(box(seatW + 0.03, 0.045, 0.05, mats.oak, { y: seatY - 0.045, z: seatD / 2 - 0.02 }));
  g.add(box(seatW + 0.03, 0.045, 0.05, mats.oak, { y: seatY - 0.045, z: -seatD / 2 + 0.02 }));
  for (const sx of [-1, 1]) {
    g.add(box(0.045, 0.06, seatD, mats.oak, { x: sx * (seatW / 2 + 0.005), y: seatY - 0.055 }));
  }
  // back: two posts + cushion
  const backTilt = -0.30;
  const back = new THREE.Group();
  back.position.set(0, seatY, -seatD / 2 + 0.03);
  back.rotation.x = backTilt;
  const backCushion = pillow(seatW - 0.02, 0.46, 0.09, mats.canvasKhaki);
  backCushion.position.set(0, 0.26, 0.0);
  back.add(backCushion);
  back.add(box(seatW + 0.04, 0.055, 0.045, mats.oak, { y: 0.50, z: 0 }));
  for (const sx of [-1, 1]) {
    back.add(box(0.045, 0.52, 0.05, mats.oak, { x: sx * (seatW / 2 + 0.005), y: 0.25 }));
  }
  g.add(back);

  // splayed legs
  const legMat = mats.oak;
  const leg = (x, z, rz, rx) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.024, 0.40, 10), legMat);
    l.position.set(x, 0.20, z);
    l.rotation.z = rz;
    l.rotation.x = rx;
    l.castShadow = true;
    l.receiveShadow = true;
    g.add(l);
  };
  leg(-seatW / 2 + 0.02, seatD / 2 - 0.04, 0.10, -0.10);
  leg(seatW / 2 - 0.02, seatD / 2 - 0.04, -0.10, -0.10);
  leg(-seatW / 2 + 0.02, -seatD / 2 + 0.04, 0.10, 0.10);
  leg(seatW / 2 - 0.02, -seatD / 2 + 0.04, -0.10, 0.10);
  // stretchers
  g.add(box(seatW - 0.02, 0.026, 0.03, mats.oakDeep, { y: 0.14, z: seatD / 2 - 0.04 }));
  g.add(box(seatW - 0.02, 0.026, 0.03, mats.oakDeep, { y: 0.14, z: -seatD / 2 + 0.04 }));
  g.add(box(0.03, 0.026, seatD - 0.08, mats.oakDeep, { x: 0, y: 0.14 }));

  g.add(contactShadow(0.9, 0.8, 0.3));

  const seatTop = new THREE.Object3D();
  seatTop.position.set(0, seatY + 0.02, 0.02);
  g.add(seatTop);
  return { group: g, seatTop };
}

/* ───────────────────────────── X테이블 ───────────────────────────── */

function buildTable(mats) {
  const g = new THREE.Group();
  const W = 1.58, D = 0.82, topY = 0.735;

  const top = new THREE.Group();
  const board = box(W, 0.042, D, mats.oak, { y: 0 });
  top.add(board);
  // breadboard ends
  top.add(box(0.055, 0.044, D + 0.008, mats.oakDeep, { x: -W / 2 + 0.027, y: 0 }));
  top.add(box(0.055, 0.044, D + 0.008, mats.oakDeep, { x: W / 2 - 0.027, y: 0 }));
  top.position.y = topY;
  g.add(top);

  const legs = new THREE.Group();
  const barGeo = new THREE.BoxGeometry(0.052, 0.78, 0.052);
  const barGeo2 = new THREE.BoxGeometry(0.048, 0.78, 0.048);
  const frames = [];
  for (const dz of [-D / 2 + 0.10, D / 2 - 0.10]) {
    const frame = new THREE.Group();
    const a = new THREE.Mesh(barGeo, mats.oak);
    const b = new THREE.Mesh(barGeo2, mats.oakDeep);
    a.position.y = b.position.y = 0.36;
    a.rotation.z = 0.44;
    b.rotation.z = -0.44;
    a.castShadow = b.castShadow = true;
    a.receiveShadow = b.receiveShadow = true;
    frame.add(a, b);
    // pivot plate at the crossing
    const plate = cyl(0.026, 0.026, 0.012, mats.brass, { y: 0.36, seg: 14 });
    plate.rotation.x = Math.PI / 2;
    frame.add(plate);
    frame.position.z = dz;
    legs.add(frame);
    frames.push({ frame, a, b });
  }
  // stretcher runs between the two X frames at the crossing point
  const stretcher = box(0.035, 0.035, D - 0.14, mats.oakDeep, { y: 0.36 });
  legs.add(stretcher);
  g.add(legs);

  // things on the table
  // props ride on the top so they travel when the table folds
  top.add(cyl(0.038, 0.032, 0.075, new THREE.MeshStandardMaterial({ color: 0xE7DFD0, roughness: .4 }), { x: 0.34, y: 0.058, z: 0.12, seg: 18 }));
  const note = box(0.20, 0.008, 0.14, mats.paper, { x: -0.30, y: 0.025, z: 0.10 });
  note.rotation.y = 0.18;
  top.add(note);
  top.add(cyl(0.05, 0.036, 0.13, new THREE.MeshStandardMaterial({ color: 0xB6A88D, roughness: .62 }), { x: -0.52, y: 0.086, z: -0.14, seg: 16 }));
  for (let i = 0; i < 3; i++) {
    const stem = cyl(0.003, 0.003, 0.24, new THREE.MeshStandardMaterial({ color: 0x5E6E48, roughness: .9 }), { x: -0.52 + i * 0.02, y: 0.26, z: -0.14 + i * 0.015, seg: 5 });
    stem.rotation.z = 0.08 - i * 0.06;
    top.add(stem);
  }

  g.add(contactShadow(2.0, 1.1, 0.3));
  return { group: g, top, legs, frames, stretcher, topY };
}

/* ───────────────────────────── 라탄 수납함 ───────────────────────────── */

function buildChest(mats) {
  const g = new THREE.Group();
  const W = 1.0, D = 0.5, bodyY = 0.10, H = 0.44;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.05, bodyY + 0.03, 0.05, mats.oakDeep, { x: sx * (W / 2 - 0.03), y: (bodyY + 0.03) / 2, z: sz * (D / 2 - 0.03) }));
  }
  // rattan panels
  g.add(box(W - 0.05, H, 0.014, mats.rattan, { y: bodyY + H / 2, z: D / 2 - 0.007 }));
  g.add(box(W - 0.05, H, 0.014, mats.rattan, { y: bodyY + H / 2, z: -D / 2 + 0.007 }));
  g.add(box(0.014, H, D - 0.05, mats.rattan, { x: W / 2 - 0.007, y: bodyY + H / 2 }));
  g.add(box(0.014, H, D - 0.05, mats.rattan, { x: -W / 2 + 0.007, y: bodyY + H / 2 }));
  g.add(box(W, 0.022, D, mats.oak, { y: bodyY + 0.011 }));
  // oak frame rails
  for (const sz of [-1, 1]) {
    g.add(box(W, 0.03, 0.03, mats.oak, { y: bodyY + H, z: sz * (D / 2 - 0.015) }));
  }
  // interior
  const inside = new THREE.Group();
  inside.add(box(W - 0.07, 0.012, D - 0.07, mats.darkVoid, { y: bodyY + 0.03 }));
  const blanket = pillow(0.36, 0.10, 0.30, new THREE.MeshStandardMaterial({ color: 0xC7B393, roughness: .95 }));
  blanket.position.set(-0.18, bodyY + 0.10, 0);
  inside.add(blanket);
  const blanket2 = pillow(0.30, 0.08, 0.26, new THREE.MeshStandardMaterial({ color: 0x9AA38C, roughness: .95 }));
  blanket2.position.set(0.20, bodyY + 0.08, 0.02);
  inside.add(blanket2);
  const mags = books(4, mats, 0.22);
  mags.position.set(0.02, bodyY + 0.06, -0.12);
  mags.scale.set(1, 1.1, 0.9);
  inside.add(mags);
  g.add(inside);

  // lid on a hinge at the back edge
  const hinge = new THREE.Group();
  hinge.position.set(0, bodyY + H + 0.012, -D / 2 + 0.01);
  const lid = new THREE.Group();
  lid.add(box(W + 0.02, 0.026, D + 0.01, mats.oak, { y: 0.013, z: D / 2 }));
  const lidPanel = box(W - 0.06, 0.012, D - 0.06, mats.rattan, { y: 0.021, z: D / 2 });
  lid.add(lidPanel);
  hinge.add(lid);
  g.add(hinge);
  const knob = cyl(0.012, 0.012, 0.02, mats.brass, { y: 0.026, z: D - 0.06, seg: 10 });
  lid.add(knob);

  g.add(contactShadow(1.3, 0.8, 0.3));
  return { group: g, hinge, lid };
}

/* ───────────────────────────── factory ───────────────────────────── */

export function createFurniture(scene, mats, tweens) {
  const items = [];
  const raycastTargets = [];

  const add = (item) => {
    scene.add(item.group);
    item.group.traverse((o) => { if (o.isMesh) { o.userData.furnitureId = item.id; raycastTargets.push(o); } });
    items.push(item);
  };

  /* 1. LP장 */
  {
    const parts = buildLP(mats);
    const group = parts.group;
    group.position.set(4.74, 0, -0.2);
    group.rotation.y = -Math.PI / 2;
    const state = { doorsOpen: false, playing: false, armT: 0 };
    const D2R = 0.74;
    const item = {
      id: 'lp', index: 1, name: 'LP장',
      desc: 'LP와 턴테이블을 낮게 받치는 수납장. 슬라이딩 문을 밀면 레코드가 가지런히 섭니다.',
      wood: '오크 원목 · 월넛 상판', size: '약 1500 × 420 × 720 mm',
      group, state,
      anchor: new THREE.Vector3(4.6, 0, -0.2), radius: 1.25,
      focus: { pos: [3.2, 1.42, 1.05], target: [4.62, 0.82, -0.25] },
      detail: { pos: [3.9, 1.02, -0.2], target: [4.7, 0.86, -0.2] },
      actions: [
        {
          id: 'doors', label: () => (state.doorsOpen ? '문 닫기' : '문 열기'), hint: '슬라이딩',
          run() {
            state.doorsOpen = !state.doorsOpen;
            const open = state.doorsOpen;
            tweens.to({
              tag: 'lp.doors', duration: 1.0,
              onUpdate: (v) => {
                // the front panel slides right and sits over the back panel,
                // uncovering the record bay on the left
                const t = open ? v : 1 - v;
                parts.doorL.position.x = THREE.MathUtils.lerp(-0.37, 0.37, t);
              },
            });
          },
        },
        {
          id: 'record', label: () => (state.playing ? '레코드 멈추기' : '레코드 걸기'), hint: '턴테이블',
          run() {
            state.playing = !state.playing;
            tweens.to({
              tag: 'lp.arm', duration: 1.2,
              onUpdate: (v) => {
                const from = state.playing ? -0.42 : -0.05;
                const to = state.playing ? -0.05 : -0.42;
                parts.armPivot.rotation.y = THREE.MathUtils.lerp(from, to, v);
              },
            });
          },
        },
        { id: 'detail', label: () => '가까이 보기', hint: '턴테이블과 문', view: 'detail' },
      ],
      update(dt) {
        if (state.playing) {
          parts.platter.rotation.y += dt * 3.4;
          parts.disc.rotation.y += dt * 3.4;
          parts.label.rotation.y += dt * 3.4;
        }
      },
      reset() {
        state.doorsOpen = false; state.playing = false;
        parts.doorR.position.x = 0.37; parts.doorL.position.x = -0.37;
        parts.armPivot.rotation.y = -0.42;
      },
    };
    add(item);
  }

  /* 2. 2단 선반 */
  {
    const parts = buildShelf(mats);
    const group = parts.group;
    group.position.set(-4.77, 0, -1.0);
    group.rotation.y = Math.PI / 2;
    const state = { bookOut: false };
    const item = {
      id: 'shelf', index: 2, name: '2단 선반',
      desc: '창가에 두기 좋은 두 단 선반. 책과 그릇, 작은 화분을 함께 올립니다.',
      wood: '오크 원목', size: '약 1020 × 340 × 950 mm',
      group, state,
      anchor: new THREE.Vector3(-4.6, 0, -1.0), radius: 1.1,
      focus: { pos: [-3.3, 1.35, 0.25], target: [-4.72, 0.75, -1.0] },
      detail: { pos: [-3.7, 1.02, -0.45], target: [-4.72, 0.72, -1.0] },
      actions: [
        {
          id: 'book', label: () => (state.bookOut ? '책 꽂기' : '책 꺼내기'), hint: '가운데 단',
          run() {
            state.bookOut = !state.bookOut;
            tweens.to({
              tag: 'shelf.book', duration: 0.8,
              onUpdate: (v) => {
                const t = state.bookOut ? v : 1 - v;
                parts.pullBook.position.z = THREE.MathUtils.lerp(0.06, -0.02, t);
                parts.pullBook.rotation.x = THREE.MathUtils.lerp(0, -0.25, t);
              },
            });
          },
        },
        { id: 'detail', label: () => '가까이 보기', hint: '책과 화분', view: 'detail' },
      ],
      update() {},
      reset() { state.bookOut = false; parts.pullBook.position.z = 0.06; parts.pullBook.rotation.x = 0; },
    };
    add(item);
  }

  /* 3. 낮체어 */
  {
    const parts = buildChair(mats);
    const group = parts.group;
    group.position.set(-3.0, 0, 1.6);
    group.rotation.y = 0.6;
    const state = { sat: false, turned: false };
    const baseYaw = 0.6;
    const item = {
      id: 'chair', index: 3, name: '낮체어',
      desc: '앉으면 시선이 낮아지는 1인 체어. 캔버스 쿠션을 얹어 오래 앉아도 편합니다.',
      wood: '오크 원목 · 캔버스', size: '약 660 × 620 × 720 mm',
      group, state,
      anchor: new THREE.Vector3(-3.0, 0, 1.6), radius: 0.95,
      focus: { pos: [-1.62, 1.15, 2.85], target: [-2.95, 0.62, 1.55] },
      detail: { pos: [-2.2, 0.95, 2.32], target: [-2.95, 0.55, 1.55] },
      sitView: { pos: [-1.2, 1.34, 3.1], target: [-3.0, 0.78, 1.6] },
      actions: [
        { id: 'sit', label: () => (state.sat ? '일어나기' : '앉아 보기'), hint: '이름표가 앉습니다', run(ctx) { ctx.toggleSit(item); } },
        {
          id: 'turn', label: () => (state.turned ? '원래대로' : '의자 돌리기'), hint: '90°',
          run() {
            state.turned = !state.turned;
            const from = group.rotation.y;
            const to = baseYaw + (state.turned ? Math.PI / 2 : 0);
            tweens.to({ tag: 'chair.turn', duration: 1.1, onUpdate: (v) => { group.rotation.y = THREE.MathUtils.lerp(from, to, v); } });
          },
        },
        { id: 'detail', label: () => '가까이 보기', hint: '쿠션과 다리', view: 'detail' },
      ],
      update() {},
      reset() {
        state.sat = false; state.turned = false;
        group.rotation.y = baseYaw;
      },
    };
    add(item);
  }

  /* 4. X테이블 */
  {
    const parts = buildTable(mats);
    const group = parts.group;
    group.position.set(0.9, 0, -0.5);
    group.rotation.y = 0.05;
    const state = { folded: false };
    const item = {
      id: 'table', index: 4, name: 'X테이블',
      desc: 'X자 다리로 상을 받치는 작업 테이블. 다리를 접으면 벽에 세워 둘 수 있습니다.',
      wood: '오크 원목', size: '약 1580 × 820 × 735 mm',
      group, state,
      anchor: new THREE.Vector3(0.9, 0, -0.5), radius: 1.35,
      focus: { pos: [2.5, 1.5, 1.28], target: [0.85, 0.72, -0.53] },
      detail: { pos: [1.86, 1.02, 0.42], target: [0.85, 0.74, -0.5] },
      actions: [
        {
          id: 'fold', label: () => (state.folded ? '다리 펴기' : '다리 접기'), hint: 'X 다리',
          run() {
            state.folded = !state.folded;
            const fold = state.folded;
            tweens.to({
              tag: 'table.fold', duration: 1.25,
              onUpdate: (v) => {
                const t = fold ? v : 1 - v;
                for (const f of parts.frames) {
                  // the scissor opens wider: the top sinks as the legs splay
                  f.a.rotation.z = THREE.MathUtils.lerp(0.44, 1.15, t);
                  f.b.rotation.z = THREE.MathUtils.lerp(-0.44, -1.15, t);
                  f.frame.position.y = THREE.MathUtils.lerp(0, -0.18, t);
                }
                parts.top.position.y = THREE.MathUtils.lerp(parts.topY, 0.42, t);
                parts.stretcher.position.y = THREE.MathUtils.lerp(0.36, 0.16, t);
              },
            });
          },
        },
        { id: 'detail', label: () => '가까이 보기', hint: '상판과 X 다리', view: 'detail' },
      ],
      update() {},
      reset() {
        state.folded = false;
        for (const f of parts.frames) { f.a.rotation.z = 0.44; f.b.rotation.z = -0.44; f.frame.position.y = 0; }
        parts.top.position.y = parts.topY;
        parts.stretcher.position.y = 0.36;
      },
    };
    add(item);
  }

  /* 5. 라탄 수납함 */
  {
    const parts = buildChest(mats);
    const group = parts.group;
    group.position.set(2.6, 0, -4.03);
    const state = { open: false };
    const item = {
      id: 'rattan', index: 5, name: '라탄 수납함',
      desc: '라탄으로 짠 덮개를 여닫는 수납함. 담요와 잡지를 넣어 두었습니다.',
      wood: '오크 원목 · 라탄', size: '약 1000 × 500 × 560 mm',
      group, state,
      anchor: new THREE.Vector3(2.6, 0, -4.0), radius: 1.05,
      focus: { pos: [2.6, 1.35, -2.2], target: [2.6, 0.48, -4.0] },
      detail: { pos: [2.6, 1.02, -2.8], target: [2.6, 0.55, -4.0] },
      actions: [
        {
          id: 'lid', label: () => (state.open ? '덮개 닫기' : '덮개 열기'), hint: '경첩',
          run() {
            state.open = !state.open;
            const open = state.open;
            tweens.to({
              tag: 'rattan.lid', duration: 1.0, ease: open ? ease.outBack : ease.inOutCubic,
              onUpdate: (v) => {
                parts.hinge.rotation.x = THREE.MathUtils.lerp(0, -1.85, open ? v : 1 - v);
              },
            });
          },
        },
        { id: 'detail', label: () => '가까이 보기', hint: '라탄 짜임', view: 'detail' },
      ],
      update() {},
      reset() { state.open = false; parts.hinge.rotation.x = 0; },
    };
    add(item);
  }

  return {
    items,
    raycastTargets,
    byId: (id) => items.find((i) => i.id === id),
    update(dt) { for (const i of items) i.update?.(dt); },
    resetAll() { for (const i of items) i.reset?.(); },
  };
}
