/* The guest: a chibi primitives character (SD, ~2.5 heads tall),
   with a name tag, walking or sitting.

   비율 메모 — 2026-12-14 피드백 반영:
   · 몸통은 하나의 덩어리. 허리·엉덩이를 따로 얹지 않고, 목에서 밑단까지
     이어지는 한 벌(셔츠/원피스형)을 라테(회전체)로 만들어 이음새가 없습니다.
   · 몸통 길이를 줄였습니다(머리 지름 0.50 : 몸통 0.38 : 다리 0.39).
     머리가 확실히 커 보이는 뭉툭한 3등신입니다.
   · 팔은 손끝이 밑단 높이에 닿도록 조금 길게 내리고, 몸통 밖으로 벌렸습니다. */
import * as THREE from '../vendor/three.module.min.js';

/* ── proportions ───────────────────────────────────────────────────────── */
const H = 1.26;                  // total height (top of the head)
const HEAD_R = H / 5.04;         // 0.250 → head diameter 0.50 (≈ 2.5 heads tall)
const HEAD_Y = H - HEAD_R;       // 1.010 → head centre
const NECK_Y = 0.772;            // top of the tunic, tucked under the chin
const HIP_Y = 0.395;             // hip joint = tunic hem, legs emerge from it
const THIGH_R = 0.072;
const SEAT_CONTACT = HIP_Y - THIGH_R + 0.008;  // thighs define the seat contact

/* 기본 옷색은 피부색과 겹치지 않는 세이지 그린. 나머지도 살구·테라코타 계열을
   피해 원목 작업실 배경에서 캐릭터가 또렷하게 읽히도록 골랐습니다. */
const SHIRTS = ['#75846A', '#3E5065', '#2E2B28', '#E4D9C4'];
const HAIRS = ['#241E1A', '#6B4A33', '#9A8F84', '#7A3E2C'];

/* 몸통 한 벌의 옆모양: [반지름, 높이] 를 밑단 → 목 순서로. 밑단은 살짝 말려
   들린 테두리, 위로 갈수록 좁아져 어깨가 둥글게 떨어집니다. */
const BODY_PROFILE = [
  [0.000, 0.388],
  [0.078, 0.394],
  [0.132, 0.408],
  [0.152, 0.424],
  [0.170, 0.458],
  [0.176, 0.498],
  [0.173, 0.540],
  [0.166, 0.582],
  [0.153, 0.628],
  [0.133, 0.672],
  [0.108, 0.712],
  [0.082, 0.740],
  [0.060, 0.757],
  [0.035, 0.767],
  [0.000, NECK_Y],
];

/* 어깨는 몸통 속에 박아 두고 팔을 바깥으로 벗겨 냅니다. 팔이 몸통 옆에
   따로 떠 보이지 않고, 소매가 어깨에서 나온 것처럼 읽힙니다. */
const ARM_PIVOT_X = 0.112;
const ARM_PIVOT_Y = 0.712;
const ARM_SPLAY = 0.50;

function nameTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  const label = text.slice(0, 10) || '게스트';
  g.font = '600 40px -apple-system, "Apple SD Gothic Neo", Pretendard, sans-serif';
  const w = Math.min(430, g.measureText(label).width + 56);
  const x = (512 - w) / 2, y = 30, h = 68, r = 34;
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
  g.fillStyle = 'rgba(251,248,242,0.94)';
  g.fill();
  g.strokeStyle = 'rgba(27,24,21,0.18)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#1B1815';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 256, y + h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Soft ellipse used for cheeks and hair tufts. */
function blob(rx, ry, rz, material, seg = 20) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(10, seg - 6)), material);
  m.scale.set(rx, ry, rz);
  return m;
}

export class Avatar {
  constructor(scene, { name = '게스트', shirt = SHIRTS[0], hair = HAIRS[0] } = {}) {
    this.group = new THREE.Group();
    this.group.position.set(-0.3, 0, -0.6);
    this.yaw = Math.PI;         // facing into the room (-z)
    this.group.rotation.y = this.yaw;
    this.sitting = false;
    this.speed = 0;
    this.walkPhase = 0;
    this.height = H;
    this.sitOffsetY = 0;

    this.mats = {
      shirt: new THREE.MeshStandardMaterial({ color: new THREE.Color(shirt), roughness: .9 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xF0CDAC, roughness: .74 }),
      hair: new THREE.MeshStandardMaterial({ color: new THREE.Color(hair), roughness: .84 }),
      pants: new THREE.MeshStandardMaterial({ color: 0x3D3A36, roughness: .93 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0x2A2521, roughness: .88 }),
      ink: new THREE.MeshStandardMaterial({ color: 0x2B211C, roughness: .35 }),
      blush: new THREE.MeshBasicMaterial({ color: 0xE2927E, transparent: true, opacity: .42, depthWrite: false }),
      mouth: new THREE.MeshStandardMaterial({ color: 0x8A4F44, roughness: .5 }),
      white: new THREE.MeshBasicMaterial({ color: 0xFFFDF8 }),
    };

    const body = new THREE.Group();
    this.body = body;
    this.group.add(body);

    /* ── 몸통: 목에서 밑단까지 한 덩어리 ─────────────────────────────── */
    const profile = BODY_PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
    const torsoGeo = new THREE.LatheGeometry(profile, 36);
    torsoGeo.computeVertexNormals();      // 회전체 마디를 매끈하게
    const torso = new THREE.Mesh(torsoGeo, this.mats.shirt);
    torso.scale.set(1, 1, 0.92);          // 앞뒤로 살짝 납작한 알 모양
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);
    this.torso = torso;

    // 목은 따로 두지 않았습니다. 몸통 회전체의 꼭대기를 머리 밑에 잠기게
    // 닫아 두어서, 머리와 옷 사이에 틈이나 이음새가 보이지 않습니다.

    /* ── 머리 ──────────────────────────────────────────────────────── */
    const R = HEAD_R;
    const head = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), this.mats.skin);
    head.position.y = HEAD_Y;
    head.scale.set(1, 0.99, 0.97);
    head.castShadow = true;
    body.add(head);
    this.head = head;

    // 머리카락: 정수리·뒤통수를 덮는 짧은 보울 컷
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(R + 0.013, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.47),
      this.mats.hair
    );
    hairCap.position.y = HEAD_Y;
    hairCap.rotation.x = -0.08;
    hairCap.scale.set(1.015, 1.0, 1.035);
    hairCap.castShadow = true;
    body.add(hairCap);

    // 눈 — 앞머리 아래, 얼굴 중앙보다 살짝 아래
    const eyeY = HEAD_Y - R * 0.145;
    for (const sx of [-1, 1]) {
      const eye = blob(R * 0.132, R * 0.159, R * 0.064, this.mats.ink, 18);
      eye.position.set(sx * R * 0.355, eyeY, R * 0.873);
      body.add(eye);
      const glint = blob(R * 0.041, R * 0.041, R * 0.023, this.mats.white, 12);
      glint.position.set(sx * R * 0.355 + R * 0.036, eyeY + R * 0.045, R * 0.914);
      body.add(glint);
    }

    // 볼 — 투명한 분홍 타원
    for (const sx of [-1, 1]) {
      const cheek = blob(R * 0.173, R * 0.109, R * 0.023, this.mats.blush, 16);
      cheek.position.set(sx * R * 0.582, HEAD_Y - R * 0.364, R * 0.691);
      body.add(cheek);
    }

    // 입 — 아주 작은 미소
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(R * 0.086, R * 0.023, 6, 16, Math.PI), this.mats.mouth);
    mouth.position.set(0, HEAD_Y - R * 0.455, R * 0.845);
    mouth.rotation.set(-0.12, 0, Math.PI);
    mouth.scale.set(1, 1, 0.45);
    body.add(mouth);

    /* ── 팔: 어깨에서 손끝이 밑단에 닿을 만큼, 몸통 밖으로 ─────────────── */
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * ARM_PIVOT_X, ARM_PIVOT_Y, 0.004);
      pivot.rotation.z = side * ARM_SPLAY;
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.130, 6, 16), this.mats.shirt);
      sleeve.position.y = -0.100;
      sleeve.castShadow = true;
      pivot.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), this.mats.skin);
      hand.position.y = -0.222;
      hand.castShadow = true;
      pivot.add(hand);
      body.add(pivot);
      return pivot;
    };
    this.armL = makeArm(-1);
    this.armR = makeArm(1);

    /* ── 다리: 짧고 몽글몽글, 무릎에서 굽힘 ────────────────────────── */
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.084, HIP_Y, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(THIGH_R, 0.075, 6, 16), this.mats.pants);
      thigh.position.y = -0.100;
      thigh.castShadow = true;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.185;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.062, 6, 16), this.mats.pants);
      shin.position.y = -0.070;
      shin.castShadow = true;
      knee.add(shin);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), this.mats.shoe);
      shoe.scale.set(0.048, 0.033, 0.082);
      shoe.position.set(0, -0.150, 0.020);
      shoe.castShadow = true;
      knee.add(shoe);
      hip.add(knee);
      body.add(hip);
      return { hip, knee };
    };
    const legL = makeLeg(-1);
    const legR = makeLeg(1);
    this.legL = legL.hip;
    this.legR = legR.hip;
    this.kneeL = legL.knee;
    this.kneeR = legR.knee;

    // 이름표 — 커진 머리 위로
    this.labelTex = nameTexture(name);
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelTex, transparent: true, depthWrite: false }));
    this.label.scale.set(0.62, 0.155, 1);
    this.label.position.y = H + 0.155;
    this.group.add(this.label);

    // soft contact shadow that follows
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g2 = c.getContext('2d');
    const rad = g2.createRadialGradient(32, 32, 2, 32, 32, 31);
    rad.addColorStop(0, 'rgba(24,17,10,.55)');
    rad.addColorStop(1, 'rgba(24,17,10,0)');
    g2.fillStyle = rad;
    g2.fillRect(0, 0, 64, 64);
    const st = new THREE.CanvasTexture(c);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.56),
      new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.012;
    this.shadow.renderOrder = 2;
    this.group.add(this.shadow);

    scene.add(this.group);
    this.moveDir = new THREE.Vector3();
  }

  setName(text) {
    this.labelTex.dispose();
    this.labelTex = nameTexture(text);
    this.label.material.map = this.labelTex;
    this.label.material.needsUpdate = true;
  }

  setLook({ shirt, hair }) {
    if (shirt) this.mats.shirt.color.set(shirt);
    if (hair) this.mats.hair.color.set(hair);
  }

  /** dir: normalised camera-relative input; speedScale 1 = walk. */
  update(dt, dir, lookYaw, colliders, bounds, run = false) {
    if (this.sitting) {
      this.animateSit(dt);
      return;
    }
    const len = Math.hypot(dir.x, dir.z);
    // 짧은 다리 비율에 맞춘 보폭 — 성인 비율보다 조금 느리게
    const targetSpeed = len > 0.02 ? (run ? 2.9 : 1.75) * Math.min(1, len) : 0;
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 10);

    if (len > 0.02) {
      const wish = Math.atan2(dir.x, dir.z);
      this.yaw = angleLerp(this.yaw, wish, Math.min(1, dt * 11));
      this.group.rotation.y = this.yaw;
    }

    const step = this.speed * dt;
    if (step > 0.0001) {
      const nx = this.group.position.x + Math.sin(this.yaw) * step;
      const nz = this.group.position.z + Math.cos(this.yaw) * step;
      this.group.position.x = THREE.MathUtils.clamp(nx, bounds.x0 + 0.4, bounds.x1 - 0.4);
      this.group.position.z = THREE.MathUtils.clamp(nz, bounds.z0 + 0.4, bounds.z1 - 0.4);
      // push out of furniture footprints
      for (const c of colliders) {
        const dx = this.group.position.x - c.x;
        const dz = this.group.position.z - c.z;
        const d = Math.hypot(dx, dz);
        const min = c.r + 0.26;
        if (d < min && d > 0.0001) {
          this.group.position.x = c.x + (dx / d) * min;
          this.group.position.z = c.z + (dz / d) * min;
        }
      }
    }

    // walk cycle
    const moving = this.speed > 0.12;
    this.walkPhase += dt * (2.2 + this.speed * 2.6);
    const swing = moving ? Math.sin(this.walkPhase) * Math.min(1, this.speed / 1.8) : 0;
    const idle = Math.sin(performance.now() * 0.0016) * 0.02;

    this.legL.rotation.x = swing * 0.55;
    this.legR.rotation.x = -swing * 0.55;
    // 뒤로 간 다리는 무릎이 살짝 접혀 발이 바닥을 끌지 않게
    this.kneeL.rotation.x = Math.max(0, -swing) * 0.45;
    this.kneeR.rotation.x = Math.max(0, swing) * 0.45;
    this.armL.rotation.x = -swing * 0.45 - 0.04;
    this.armR.rotation.x = swing * 0.45 - 0.04;
    this.armL.rotation.z = -ARM_SPLAY;
    this.armR.rotation.z = ARM_SPLAY;
    this.body.position.y = moving ? Math.abs(Math.sin(this.walkPhase * 2)) * 0.016 : idle * 0.3;
    this.body.rotation.z = moving ? Math.sin(this.walkPhase) * 0.022 : 0;
    this.body.rotation.x = 0;
    this.head.rotation.y = moving ? 0 : Math.sin(performance.now() * 0.0007) * 0.14;
    this.head.rotation.z = moving ? -Math.sin(this.walkPhase) * 0.02 : 0;
    this.shadow.scale.setScalar(1);
  }

  animateSit(dt) {
    // gentle settle; limbs were posed once on sitting
    this.body.position.y += (this.sitOffsetY - this.body.position.y) * Math.min(1, dt * 6);
  }

  /**
   * Sit on a seat whose surface is at `seatHeight` above the floor.
   * The hips rest on the seat (no sinking), the thighs come forward over the
   * seat edge and the shins hang free — a small figure on a full-size chair.
   */
  sitAt(pos, yaw, seatHeight = 0.40) {
    this.sitting = true;
    // scoot forward so the knees clear the seat's front edge
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    this.group.position.set(pos.x + fx * 0.07, 0, pos.z + fz * 0.07);
    this.yaw = yaw;
    this.group.rotation.y = yaw;
    this.sitOffsetY = seatHeight + 0.015 - SEAT_CONTACT;
    this.body.position.y = this.sitOffsetY;
    this.body.rotation.set(0, 0, 0);
    this.legL.rotation.set(-1.16, 0, 0.05);
    this.legR.rotation.set(-1.12, 0, -0.05);
    this.kneeL.rotation.x = 1.26;
    this.kneeR.rotation.x = 1.22;
    this.armL.rotation.set(-0.62, 0, -0.22);
    this.armR.rotation.set(-0.58, 0, 0.22);
    this.head.rotation.set(0, 0, 0);
    this.shadow.scale.set(0.82, 0.82, 1);
  }

  standUp() {
    this.sitting = false;
    this.sitOffsetY = 0;
    this.body.position.y = 0;
    this.body.rotation.set(0, 0, 0);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
    this.kneeL.rotation.set(0, 0, 0);
    this.kneeR.rotation.set(0, 0, 0);
    this.armL.rotation.set(0, 0, 0);
    this.armR.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.shadow.scale.set(1, 1, 1);
  }

  get position() { return this.group.position; }
}

function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export { SHIRTS, HAIRS, H as AVATAR_HEIGHT };
