/* Third-person camera: follows the guest, or leans in when a piece is chosen. */
import * as THREE from '../vendor/three.module.min.js';
import { ease } from './tween.js';

export class CameraRig {
  constructor(camera, bounds) {
    this.camera = camera;
    this.bounds = bounds;
    this.yaw = -0.15;      // horizontal orbit
    this.pitch = 0.13;     // look-down angle
    this.dist = 3.6;
    this.baseDist = 3.6;
    this.avatarHeight = 1.32;   // eye/look heights follow the figure's height
    this.userZoomed = false;
    this.target = new THREE.Vector3();
    this.mode = 'follow';
    this.focus = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
    this.blend = 0;         // 0 follow → 1 focus
    this.blendDir = 0;
    this.tmp = new THREE.Vector3();
    this.lookTmp = new THREE.Vector3();
    this.shake = 0;
  }

  setFocus(pos, target, duration = 1.1, shift = null) {
    this.focus.pos.fromArray(pos);
    this.focus.target.fromArray(target);
    this.shift = shift;
    this.mode = 'focus';
    this.blendDir = 1;
    this.blendDur = duration;
  }

  clearFocus(duration = 0.9) {
    this.mode = 'follow';
    this.blendDir = -1;
    this.blendDur = duration;
  }

  rotate(dx, dy) {
    if (this.mode === 'focus') return;
    this.yaw -= dx * 0.0052;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0042, -0.32, 0.85);
  }

  zoom(delta) {
    this.userZoomed = true;
    this.dist = THREE.MathUtils.clamp(this.dist + delta, this.baseDist * 0.6, this.baseDist * 1.7);
  }

  setBaseDist(d) {
    this.baseDist = d;
    if (!this.userZoomed) this.dist = d;
  }

  /** Chibi proportions sit lower: the camera eye and the look-at point come
      down with the figure instead of framing it at adult chest height. */
  setAvatarHeight(h) {
    this.avatarHeight = h;
  }

  /** Where the follow camera wants to be for a given character position. */
  followPosition(out, avatarPos) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const horizontal = Math.cos(this.pitch) * this.dist;
    out.set(
      avatarPos.x + sy * horizontal,
      this.avatarHeight * 0.73 + Math.sin(this.pitch) * this.dist,
      avatarPos.z + cy * horizontal
    );
    const b = this.bounds;
    out.x = THREE.MathUtils.clamp(out.x, b.x0 + 0.35, b.x1 - 0.35);
    out.z = THREE.MathUtils.clamp(out.z, b.z0 + 0.35, b.z1 + 2.1);
    out.y = THREE.MathUtils.clamp(out.y, 0.55, b.h - 0.25);
    return out;
  }

  update(dt, avatarPos, instant = false) {
    if (this.mode === 'static') return;
    // blend weight between follow and focus
    if (this.blendDir !== 0) {
      this.blend = THREE.MathUtils.clamp(this.blend + this.blendDir * (dt / (this.blendDur || 1)), 0, 1);
      if ((this.blendDir > 0 && this.blend === 1) || (this.blendDir < 0 && this.blend === 0)) this.blendDir = 0;
    }
    const k = instant ? 1 : 1 - Math.pow(0.0016, dt);
    const follow = this.followPosition(this.tmp, avatarPos);
    const lookFollow = this.lookTmp.set(avatarPos.x, avatarPos.y + this.avatarHeight * 0.62, avatarPos.z);

    const e = ease.inOutCubic(this.blend);
    const focusPos = this.focus.pos.clone();
    const focusLook = this.focus.target.clone();
    if (this.shift) {
      // push the frame sideways/vertically so the piece is not hidden under the
      // panel on desktop or the bottom sheet on phones
      const fwd = focusLook.clone().sub(focusPos);
      const d = fwd.length() || 1;
      fwd.normalize();
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
      const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const w = h * this.camera.aspect;
      const off = right.multiplyScalar((this.shift.x || 0) * w);
      off.y = -(this.shift.y || 0) * h;   // +y lifts the piece in frame
      focusPos.add(off);
      focusLook.add(off);
    }
    const desiredPos = new THREE.Vector3().lerpVectors(follow, focusPos, e);
    const desiredLook = new THREE.Vector3().lerpVectors(lookFollow, focusLook, e);

    this.camera.position.lerp(desiredPos, k);
    this.target.lerp(desiredLook, k);
    this.camera.lookAt(this.target);
  }

  /** Head-on view used by the loading/entry background. */
  place(pos, target) {
    this.camera.position.fromArray(pos);
    this.target.fromArray(target);
    this.camera.lookAt(this.target);
  }
}
