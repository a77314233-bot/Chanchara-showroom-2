/* Primitive helpers shared by the room and the furniture. */
import * as THREE from '../vendor/three.module.min.js';

export function box(w, h, d, material, { x = 0, y = 0, z = 0, cast = true, receive = true, rotY = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function cyl(rTop, rBottom, h, material, { x = 0, y = 0, z = 0, seg = 20, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Soft cushion: a low-resolution ellipsoid reads as fabric when the light grazes it. */
export function pillow(w, h, d, material) {
  const g = new THREE.SphereGeometry(1, 22, 14);
  g.scale(w / 2, h / 2, d / 2);
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Rounded slab (table tops, doors) built from an extruded rounded rectangle. */
export function slab(w, h, d, r, material) {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  const shape = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  shape.moveTo(x + rr, y);
  shape.lineTo(x + w - rr, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + rr);
  shape.lineTo(x + w, y + h - rr);
  shape.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  shape.lineTo(x + rr, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - rr);
  shape.lineTo(x, y + rr);
  shape.quadraticCurveTo(x, y, x + rr, y);
  const depth = Math.max(0.002, d - 2 * r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: rr,
    bevelSize: rr * 0.9,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A framed panel: wooden border around a soft face — used for cabinet doors. */
export function framedPanel(w, h, d, faceMat, frameMat, frame = 0.035) {
  const g = new THREE.Group();
  g.add(box(w, frame, d, frameMat, { y: h / 2 - frame / 2 }));
  g.add(box(w, frame, d, frameMat, { y: -h / 2 + frame / 2 }));
  g.add(box(frame, h - 2 * frame, d, frameMat, { x: -w / 2 + frame / 2 }));
  g.add(box(frame, h - 2 * frame, d, frameMat, { x: w / 2 - frame / 2 }));
  g.add(box(w - 2 * frame, h - 2 * frame, d * 0.6, faceMat, { z: -d * 0.18 }));
  return g;
}

export function group(x = 0, y = 0, z = 0, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  return g;
}

/** Add a soft radial contact shadow under a piece (cheap, keeps 60fps). */
export function contactShadow(w, d, opacity = 0.34) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(30,22,14,0.9)');
  grd.addColorStop(0.55, 'rgba(30,22,14,0.34)');
  grd.addColorStop(1, 'rgba(30,22,14,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = 1;
  return m;
}
