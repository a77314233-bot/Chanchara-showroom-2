/* Boot, input, and the frame loop. */
import * as THREE from '../vendor/three.module.min.js';
import { loadTextures, makeMaterials, makeEnvironment } from './env.js';
import { buildRoom, ROOM } from './room.js';
import { createFurniture } from './furniture.js';
import { Avatar } from './avatar.js';
import { CameraRig } from './camera.js';
import { Tweens } from './tween.js';
import { UI } from './ui.js';

const DEVICE = {
  coarse: matchMedia('(pointer: coarse)').matches,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
};

const state = {
  contextLost: false,
  entered: false,
  selected: null,
  near: null,
  paused: false,
  frames: 0,
  fps: 0,
};

let renderer, scene, camera, rig, avatar, furniture, roomDeco, tweens, ui;
let clock;
const keys = new Set();
const joy = { x: 0, y: 0, active: false, id: null };

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

/* ───────────────────────────── build ───────────────────────────── */

async function boot() {
  ui = new UI({
    onEnter: handleEnter,
    onSelect: (id) => selectFurniture(id, { fromUI: true }),
    onAction: (id, actionId) => runAction(id, actionId),
    onClose: () => deselect(),
    onAvatarEdit: () => ui.toast('이름은 화면을 새로 열면 다시 정할 수 있습니다.'),
    onGalleryClose: () => { /* nothing to restore */ },
  });

  if (!webglAvailable()) { ui.showFatal(); return; }

  try {
    const images = await loadTextures((p, key) => {
      ui.setLoading(p * 0.9, stageLabel(key));
    });
    ui.setLoading(0.94, '작업실 조명을 켜는 중');

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(DEVICE.dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.getElementById('stage').appendChild(renderer.domElement);

    const { mats } = makeMaterials(images, renderer.capabilities.getMaxAnisotropy());
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xEFE8DB);
    scene.environment = makeEnvironment(renderer);

    roomDeco = buildRoom(scene, mats);
    tweens = new Tweens();
    furniture = createFurniture(scene, mats, tweens);

    camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.06, 60);
    rig = new CameraRig(camera, ROOM);
    rig.place([1.6, 1.8, 5.4], [-1.6, 1.3, -3.6]);

    avatar = new Avatar(scene, { name: ui.prefs().name || '게스트' });
    rig.setAvatarHeight(avatar.height);

    // entry background is the room; keep the canvas rendering behind the veil
    clock = new THREE.Clock();
    renderer.setAnimationLoop(frame);
    bindInput();
    window.addEventListener('resize', onResize);
    // iOS drops the WebGL context under memory pressure; tell the guest instead
    // of leaving a blank paper screen
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      state.contextLost = true;
      ui.toast('3D 화면이 잠시 끊겼습니다. 새로고침하면 이어집니다.', 6000);
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      state.contextLost = false;
      ui.toast('3D 화면을 다시 연결했습니다.', 3000);
    });

    ui.setFurnitureList(furniture.items);
    ui.setLoading(1, '준비가 끝났습니다');
  } catch (err) {
    console.error(err);
    ui.showFatal();
  }
}

function stageLabel(key) {
  const map = {
    floor: '마룻바닥을 까는 중',
    oak: '원목을 대는 중',
    pegboard: '타공판을 거는 중',
    plaster: '벽을 바르는 중',
    rattan: '라탄을 짜는 중',
  };
  return map[key] || '작업실을 짓는 중';
}

function handleEnter({ name, shirt, hair }) {
  state.entered = true;
  avatar.setName(name);
  avatar.setLook({ shirt, hair });
  ui.showLoading(false);
  rig.yaw = 0.32;
  rig.pitch = 0.15;
  applyFraming();
  setTimeout(() => ui.toast('화면을 끌어 둘러보세요', 2400), 700);
}

/* ───────────────────────────── interaction ───────────────────────────── */

function bindInput() {
  const el = renderer.domElement;

  // camera drag / pick
  let down = null;
  el.addEventListener('pointerdown', (e) => {
    if (!state.entered) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, id: e.pointerId };
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down.moved += Math.abs(dx) + Math.abs(dy);
    down.x = e.clientX; down.y = e.clientY;
    if (state.selected) {
      // free look while a piece is focused still orbits a little
    }
    rig.rotate(dx * 1.0, dy * 1.0);
  });
  el.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const tap = down.moved < 9 && performance.now() - down.t < 600;
    down = null;
    if (tap) pick(e.clientX, e.clientY);
  });
  el.addEventListener('pointercancel', () => { down = null; });

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    rig.zoom(e.deltaY * 0.0016);
  }, { passive: false });

  // pinch zoom
  let pinch = null;
  el.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    }
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinch) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      rig.zoom((pinch - d) * 0.006);
      pinch = d;
    }
  }, { passive: true });

  // joystick
  const stick = document.querySelector('#joystick .stick');
  const base = document.getElementById('joystick');
  const setStick = (dx, dy) => {
    const max = 34;
    const d = Math.hypot(dx, dy);
    const k = d > max ? max / d : 1;
    stick.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    joy.x = (dx * k) / max;
    joy.y = (dy * k) / max;
  };
  base.addEventListener('pointerdown', (e) => {
    joy.active = true; joy.id = e.pointerId;
    base.setPointerCapture?.(e.pointerId);
    const r = base.getBoundingClientRect();
    setStick(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
  });
  base.addEventListener('pointermove', (e) => {
    if (!joy.active || joy.id !== e.pointerId) return;
    const r = base.getBoundingClientRect();
    setStick(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
  });
  const endJoy = () => {
    joy.active = false; joy.x = 0; joy.y = 0;
    stick.style.transform = 'translate(0px, 0px)';
  };
  base.addEventListener('pointerup', endJoy);
  base.addEventListener('pointercancel', endJoy);

  // keyboard
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    keys.add(e.key.toLowerCase());
    if (e.key === 'Escape') {
      if (!ui.gallery.hidden) ui.closeGallery();
      else if (state.selected) deselect();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  document.addEventListener('visibilitychange', () => {
    state.paused = document.hidden;
  });
}

function pick(cx, cy) {
  const ndc = new THREE.Vector2(
    (cx / window.innerWidth) * 2 - 1,
    -(cy / window.innerHeight) * 2 + 1
  );
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(furniture.raycastTargets, false);
  if (hits.length) {
    const id = hits[0].object.userData.furnitureId;
    if (id) selectFurniture(id);
  }
}

/* ───────────────────────────── furniture state ───────────────────────────── */

function selectFurniture(id, { fromUI = false } = {}) {
  const item = furniture.byId(id);
  if (!item) return;
  if (state.selected && state.selected.id !== id) state.selected.reset?.();
  state.selected = item;
  state.near = null;
  ui.hideNear();
  const portrait = window.innerWidth / window.innerHeight < 0.85;
  rig.setFocus(...portraitView(item.focus, 1.5), 1.15,
    portrait ? { x: 0, y: 0.17 } : { x: 0.13, y: 0.02 });
  ui.openPanel(item);
  if (fromUI) item.group.rotation.y = item.group.rotation.y; // no-op, keeps focus
}

function deselect() {
  if (state.selected?.id === 'chair' && state.selected.state.sat) toggleSit(state.selected, false);
  state.selected = null;
  ui.closePanel();
  rig.clearFocus(0.9);
}

function runAction(id, actionId) {
  const item = furniture.byId(id);
  if (!item) return;
  const action = item.actions.find((a) => a.id === actionId);
  if (!action) return;

  if (action.view === 'detail') {
    const v = item[action.view] || item.focus;
    const portrait = window.innerWidth / window.innerHeight < 0.85;
    rig.setFocus(...(portrait ? portraitView(v, 1.3) : [v.pos, v.target]), 1.0,
      portrait ? { x: 0, y: 0.17 } : { x: 0.13, y: 0.02 });
    return;
  }
  action.run({ toggleSit });
  if (ui.currentItem?.id === id) ui.renderActions(item);
  renderer.render(scene, camera);
}

function toggleSit(item, force) {
  const want = force === undefined ? !item.state.sat : force;
  if (want) {
    item.group.updateMatrixWorld(true);
    const seat = item.group.localToWorld(new THREE.Vector3(0, 0, 0.02));
    const yaw = item.group.rotation.y;
    avatar.sitAt(seat, yaw, 0.40);
    item.state.sat = true;
    const portrait = window.innerWidth / window.innerHeight < 0.85;
    const view = item.sitView || { pos: [item.anchor.x + 1.5, 1.02, item.anchor.z + 1.7], target: [item.anchor.x, 0.74, item.anchor.z] };
    const sitView = portraitView(view, portrait ? 1.75 : 1);
    rig.setFocus(...sitView, 1.1, portrait ? { x: 0, y: 0.24 } : { x: 0.14, y: 0.02 });
    ui.toast('낮은 시선에서 방을 바라봅니다.');
  } else {
    const dir = new THREE.Vector3(0, 0, 0.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), item.group.rotation.y);
    avatar.standUp();
    avatar.group.position.x += dir.x;
    avatar.group.position.z += dir.z;
    item.state.sat = false;
  }
  ui.renderActions(item);
}

/** Portrait screens show less width, so step the camera back along the same axis.
    Returns [pos, target] arrays for rig.setFocus. */
function portraitView(view, factor) {
  const p = new THREE.Vector3().fromArray(view.pos);
  const t = new THREE.Vector3().fromArray(view.target);
  const dir = p.clone().sub(t).multiplyScalar(factor);
  p.copy(t).add(dir);
  return [p.toArray(), t.toArray()];
}

/* ───────────────────────────── frame ───────────────────────────── */

function inputVector(out) {
  let f = 0, s = 0;
  if (keys.has('w') || keys.has('arrowup')) f += 1;
  if (keys.has('s') || keys.has('arrowdown')) f -= 1;
  if (keys.has('a') || keys.has('arrowleft')) s -= 1;
  if (keys.has('d') || keys.has('arrowright')) s += 1;
  f += -joy.y * (joy.active ? 1 : 0);
  s += joy.x * (joy.active ? 1 : 0);
  const yaw = rig.yaw;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  out.set(fx * f + rx * s, 0, fz * f + rz * s);
  if (out.lengthSq() > 1) out.normalize();
  return out;
}

const dirTmp = new THREE.Vector3();

function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  state.frames += 1;

  if (state.entered && !state.paused) {
    tweens.update(dt);
    furniture.update(dt);

    const moving = inputVector(dirTmp);
    if (avatar.sitting && moving.lengthSq() > 0.01) {
      avatar.standUp();
      if (state.selected?.id === 'chair') { state.selected.state.sat = false; ui.renderActions(state.selected); }
    }
    avatar.update(dt, moving, rig.yaw, furniture.items.map((i) => ({ x: i.anchor.x, z: i.anchor.z, r: i.radius * 0.52 })), ROOM, keys.has('shift'));

    if (!state.selected && rig.mode === 'follow') updateNear();
    rig.update(dt, avatar.position);
  }

  renderer.render(scene, camera);
}

let nearTimer = 0;
function updateNear() {
  if (performance.now() - nearTimer < 140) return;
  nearTimer = performance.now();
  let best = null, bestD = Infinity;
  for (const item of furniture.items) {
    const d = Math.hypot(avatar.position.x - item.anchor.x, avatar.position.z - item.anchor.z);
    if (d < item.radius && d < bestD) { best = item; bestD = d; }
  }
  if (best?.id !== state.near?.id) {
    state.near = best;
    ui.showNear(best);
  }
}

/** Portrait phones need a wider lens and a longer follow distance, or the guest
    fills the frame and the room disappears. */
function applyFraming() {
  if (!camera || !rig) return;
  const aspect = window.innerWidth / window.innerHeight;
  const portrait = aspect < 0.85;
  camera.aspect = aspect;
  camera.fov = portrait ? 58 : 48;
  camera.updateProjectionMatrix();
  rig.setBaseDist(portrait ? 3.7 : 3.2);
}

function onResize() {
  if (!renderer) return;
  applyFraming();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}

/* ───────────────────────────── debug hook for screenshots ─────────────────────────── */

window.__CHANCHARA = {
  ready: () => !!renderer,
  lost: () => state.contextLost,
  debug() {
    return {
      entered: state.entered, selected: state.selected?.id || null, mode: rig?.mode,
      blend: rig?.blend, cam: camera?.position.toArray(), target: rig?.target.toArray(),
      frames: state.frames, tweens: tweens?.items.length,
    };
  },
  stats() {
    const info = renderer.info;
    return {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? null,
      pixelRatio: renderer.getPixelRatio(),
      size: [renderer.domElement.width, renderer.domElement.height],
    };
  },
  enter(name = '하림') {
    ui.enter(name);
  },
  view(pos, target) {
    rig.mode = 'static';
    rig.place(pos, target);
  },
  focus(id) { selectFurniture(id); },
  action(id, actionId) { runAction(id, actionId); },
  detail(id) { const it = furniture.byId(id); rig.mode = 'static'; rig.place(it.detail.pos, it.detail.target); },
  gallery(id) { ui.openGallery(furniture.byId(id)); },
  closeGallery() { ui.closeGallery(); },
  avatarAt(x, z, yaw = Math.PI) {
    avatar.group.position.set(x, 0, z);
    avatar.yaw = yaw;
    avatar.group.rotation.y = yaw;
    rig.yaw = yaw + Math.PI;
  },
  pegView() {
    rig.mode = 'static';
    rig.place([-0.55, 1.66, -3.05], [-1.5, 1.52, -4.34]);
  },
  settle(steps = 150) {
    for (let i = 0; i < steps; i++) tweens.update(1 / 60);
    for (let i = 0; i < steps; i++) rig.update(1 / 60, avatar.position);
    renderer.render(scene, camera);
    return this.debug();
  },
  fpsProbe(seconds = 2) {
    return new Promise((resolve) => {
      let n = 0; const t0 = performance.now();
      const tick = () => {
        n += 1;
        if (performance.now() - t0 > seconds * 1000) resolve(n / ((performance.now() - t0) / 1000));
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  },
  move(dx, dz, dt = 1) {
    const start = performance.now();
    const step = () => {
      avatar.group.position.x += dx * 0.016;
      avatar.group.position.z += dz * 0.016;
      if (performance.now() - start < dt * 1000) requestAnimationFrame(step);
    };
    step();
  },
};

boot();
