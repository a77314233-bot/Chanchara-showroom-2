/* Tiny tween runner — no dependencies, frame-rate independent. */

export const ease = {
  linear: (t) => t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOutQuint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  outBack: (t) => {
    const c1 = 1.2, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export class Tweens {
  constructor() {
    this.items = [];
    this.time = 0;
  }

  /**
   * Add a tween. `tag` cancels any running tween with the same tag first, so a
   * repeated button press restarts cleanly instead of stacking.
   */
  to({ duration = 0.6, delay = 0, ease: easeFn = ease.inOutCubic, onUpdate, onComplete, tag = null } = {}) {
    if (tag) this.cancel(tag);
    const item = { t: -delay, duration: Math.max(0.0001, duration), easeFn, onUpdate, onComplete, tag, dead: false };
    this.items.push(item);
    return item;
  }

  cancel(tag) {
    for (const it of this.items) {
      if (it.tag === tag) {
        it.dead = true;
        if (it.onComplete) it.onComplete(1, true);
      }
    }
    this.items = this.items.filter((it) => !it.dead);
  }

  update(dt) {
    if (!this.items.length) return;
    this.time += dt;
    const keep = [];
    for (const it of this.items) {
      if (it.dead) continue;
      it.t += dt;
      if (it.t < 0) { keep.push(it); continue; }
      const p = Math.min(1, it.t / it.duration);
      const v = it.easeFn(p);
      if (it.onUpdate) it.onUpdate(v, p);
      if (p >= 1) {
        it.dead = true;
        if (it.onComplete) it.onComplete(v, false);
      } else {
        keep.push(it);
      }
    }
    this.items = keep;
  }
}
