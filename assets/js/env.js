/* Texture + material library. Every bitmap lives in assets/tex as webp. */
import * as THREE from '../vendor/three.module.min.js';

export const TEX = {
  floor: 'assets/tex/floor.webp',
  floorNormal: 'assets/tex/floor-normal.webp',
  oak: 'assets/tex/oak.webp',
  oakNormal: 'assets/tex/oak-normal.webp',
  walnut: 'assets/tex/walnut.webp',
  walnutNormal: 'assets/tex/walnut-normal.webp',
  ply: 'assets/tex/ply.webp',
  plaster: 'assets/tex/plaster.webp',
  rattan: 'assets/tex/rattan.webp',
  rattanNormal: 'assets/tex/rattan-normal.webp',
  pegboardMask: 'assets/tex/pegboard-mask.webp',
  pegboard: 'assets/tex/pegboard.webp',
};

/**
 * 미니앱·인앱 웹뷰는 페이지를 opaque origin(커스텀 스킴·file:)에서 엽니다.
 * 그런 출처에서는 상대경로 이미지가 WebGL 텍스처로 올라가지 못하고
 * "image element contains cross-origin data"로 막히므로, 같은 그림을
 * data: URL 로도 함께 실어 둡니다(assets/js/tex-data.js, tools/bundle.py 생성).
 * data: 는 언제나 같은 출처라 텍스처가 그대로 올라갑니다. 없으면 상대경로.
 */
function texURL(key) {
  const inline = window.CHANCHARA_TEX;
  return (inline && inline[key]) || TEX[key];
}

/**
 * Decode every texture up front (progress is real bytes decoded, not a guess),
 * then hand three.js the already-cached images.
 */
export async function loadTextures(onProgress) {
  const entries = Object.entries(TEX);
  let done = 0;
  const images = new Map();
  await Promise.all(entries.map(async ([key]) => {
    const img = new Image();
    img.decoding = 'async';
    // data: 가 먼저, 어떤 이유로 막혔으면 상대경로로 한 번 더
    img.src = texURL(key);
    try { await img.decode(); } catch {
      img.src = TEX[key];
      try { await img.decode(); } catch { /* still try to use it */ }
    }
    images.set(key, img);
    done += 1;
    onProgress?.(done / entries.length, key);
  }));
  return images;
}

function texFrom(img, { srgb = true, repeat = [1, 1], aniso = 4 } = {}) {
  const t = new THREE.Texture(img);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

export function makeMaterials(images, maxAniso = 4) {
  const aniso = Math.min(8, maxAniso);
  const floorMap = texFrom(images.get('floor'), { repeat: [6, 5], aniso });
  const floorN = texFrom(images.get('floorNormal'), { srgb: false, repeat: [6, 5], aniso });
  const oakMap = texFrom(images.get('oak'), { aniso });
  const oakN = texFrom(images.get('oakNormal'), { srgb: false, aniso });
  const walnutMap = texFrom(images.get('walnut'), { aniso });
  const walnutN = texFrom(images.get('walnutNormal'), { srgb: false, aniso });
  const plyMap = texFrom(images.get('ply'), { aniso });
  const plasterMap = texFrom(images.get('plaster'), { repeat: [3, 2], aniso });
  const rattanMap = texFrom(images.get('rattan'), { repeat: [3, 2], aniso });
  const rattanN = texFrom(images.get('rattanNormal'), { srgb: false, repeat: [3, 2], aniso });

  const pegMap = texFrom(images.get('pegboard'), { repeat: [3, 1], aniso });
  const pegMask = texFrom(images.get('pegboardMask'), { srgb: false, repeat: [3, 1], aniso });

  const mats = {
    floor: new THREE.MeshStandardMaterial({ map: floorMap, normalMap: floorN, normalScale: new THREE.Vector2(.6, .6), roughness: .74, metalness: 0 }),
    oak: new THREE.MeshStandardMaterial({ map: oakMap, normalMap: oakN, normalScale: new THREE.Vector2(.35, .35), roughness: .58, metalness: 0 }),
    oakDark: null, // filled below as a tinted clone
    walnut: new THREE.MeshStandardMaterial({ map: walnutMap, normalMap: walnutN, roughness: .55 }),
    ply: new THREE.MeshStandardMaterial({ map: plyMap, roughness: .7 }),
    plaster: new THREE.MeshStandardMaterial({ map: plasterMap, roughness: .96 }),
    paint: new THREE.MeshStandardMaterial({ color: 0xD9CBB2, roughness: .88 }),
    paintWarm: new THREE.MeshStandardMaterial({ color: 0xE7DCC9, roughness: .88 }),
    rattan: new THREE.MeshStandardMaterial({ map: rattanMap, normalMap: rattanN, normalScale: new THREE.Vector2(.8, .8), roughness: .78 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x6E6862, roughness: .42, metalness: .75 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xB08A4E, roughness: .35, metalness: .8 }),
    linen: new THREE.MeshStandardMaterial({ color: 0xCBBA9C, roughness: .95 }),
    canvasKhaki: new THREE.MeshStandardMaterial({ color: 0xBFA269, roughness: .92 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xEFE7D8, roughness: .9 }),
    darkVoid: new THREE.MeshStandardMaterial({ color: 0x241A12, roughness: 1 }),
    cavity: new THREE.MeshStandardMaterial({ map: walnutMap, color: 0x3A2A1E, roughness: 1 }),
    pegboard: new THREE.MeshStandardMaterial({
      map: pegMap,
      alphaMap: pegMask,
      alphaTest: .5,
      side: THREE.FrontSide,
      roughness: .72,
      metalness: 0,
      transparent: false,
    }),
  };

  mats.oakDark = mats.oak.clone();
  mats.oakDark.color = new THREE.Color(0xD8C0A2);
  mats.oakDeep = mats.oak.clone();
  mats.oakDeep.color = new THREE.Color(0xC7A87F);

  mats.pegboard.shadowSide = THREE.DoubleSide;

  for (const key of Object.keys(mats)) {
    if (mats[key]?.isMeshStandardMaterial) mats[key].envMapIntensity = 0.35;
  }
  return { mats, maps: { floorMap, oakMap, plyMap, pegMap, pegMask } };
}

/** Soft studio environment so metal and glass are not black. */
export function makeEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(0.45, '#f3e9d8');
  grd.addColorStop(0.62, '#cbb79a');
  grd.addColorStop(1, '#4a3a2a');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 64);
  // a bright window blob on the left half
  const win = g.createRadialGradient(28, 26, 2, 28, 26, 26);
  win.addColorStop(0, 'rgba(255,248,232,1)');
  win.addColorStop(1, 'rgba(255,248,232,0)');
  g.fillStyle = win;
  g.fillRect(0, 0, 128, 64);

  const t = new THREE.Texture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromEquirectangular(t).texture;
  pmrem.dispose();
  t.dispose();
  return env;
}
