/* All DOM chrome: entry, loading, HUD, furniture panel, gallery, toast. */
import { GALLERY } from './gallery.js';
import { SHIRTS, HAIRS } from './avatar.js';

const $ = (id) => document.getElementById(id);

/** Each saved preference gets its own key: one tap or one letter replaces one value. */
const PREF_KEYS = { name: 'chanchara.name', shirt: 'chanchara.shirt', hair: 'chanchara.hair' };

/** A saved colour that is no longer offered falls back to the first swatch. */
const pick = (list, value) => (list.includes(value) ? value : list[0]);

export class UI {
  constructor(handlers = {}) {
    this.h = handlers;
    this.ready = false;
    this.selectedId = null;
    this.currentItem = null;
    this.galleryState = { id: null, index: 0, list: [] };
    this.toastTimer = 0;

    this.entry = $('entry');
    this.hud = $('hud');
    this.panel = $('panel');
    this.loading = $('loading');
    this.fatal = $('fatal');
    this.gallery = $('gallery');
    this.toastEl = $('toast');

    this.buildSwatches();
    this.bindEntry();
    this.bindHud();
    this.bindPanel();
    this.bindGallery();
    this.restorePrefs();
    this.setLoading(0, '작업실 문을 여는 중');
  }

  /* ── entry ─────────────────────────────────────────────────────────── */

  buildSwatches() {
    const stored = this.prefs();
    const make = (host, colors, key, current) => {
      host.innerHTML = '';
      colors.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch';
        b.style.setProperty('--c', c);
        b.dataset.value = c;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(c === current));
        b.setAttribute('aria-label', `${key === 'shirt' ? '옷' : '머리'} 색 ${c}`);
        b.addEventListener('click', () => {
          [...host.children].forEach((el) => el.setAttribute('aria-checked', String(el === b)));
          this.savePrefs({ [key]: c });
        });
        host.appendChild(b);
      });
    };
    make($('shirtSwatches'), SHIRTS, 'shirt', pick(SHIRTS, stored.shirt));
    make($('hairSwatches'), HAIRS, 'hair', pick(HAIRS, stored.hair));
  }

  prefs() {
    const out = {};
    for (const [key, storageKey] of Object.entries(PREF_KEYS)) {
      try {
        const v = localStorage.getItem(storageKey);
        if (v !== null && v !== '') out[key] = v;
      } catch { /* private mode */ }
    }
    if (!Object.keys(out).length) {
      // 이전 빌드는 이름·색을 한 키에 모아 두었습니다 — 한 번만 옮겨 읽습니다
      try {
        const legacy = JSON.parse(localStorage.getItem('chanchara.prefs') || '{}');
        for (const key of Object.keys(PREF_KEYS)) if (legacy[key]) out[key] = legacy[key];
      } catch { /* nothing saved */ }
    }
    return out;
  }

  savePrefs(patch) {
    for (const [key, value] of Object.entries(patch)) {
      try { localStorage.setItem(PREF_KEYS[key] || `chanchara.${key}`, value); } catch { /* private mode */ }
    }
  }

  restorePrefs() {
    const p = this.prefs();
    if (p.name) $('guestName').value = p.name;
  }

  bindEntry() {
    const form = $('entryForm');
    $('guestName').addEventListener('input', () => {
      this.savePrefs({ name: $('guestName').value.trim() });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('guestName').value.trim() || '게스트';
      this.savePrefs({ name });
      if (!this.ready) {
        this.pendingEnter = true;
        this.pendingName = name;
        this.showLoading(true);
        return;
      }
      this.enter(name);
    });
    $('guestName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); form.requestSubmit(); }
    });
  }

  enter(name) {
    this.pendingEnter = false;
    this.showLoading(false);
    const p = this.prefs();
    this.entry.hidden = true;
    this.hud.hidden = false;
    requestAnimationFrame(() => this.hud.classList.add('ready'));
    this.h.onEnter?.({ name, shirt: pick(SHIRTS, p.shirt), hair: pick(HAIRS, p.hair) });
  }

  setReady() {
    this.ready = true;
    const btn = $('enterBtn');
    btn.disabled = false;
    btn.querySelector('.btn-label').textContent = '들어가기';
    btn.querySelector('.btn-progress i').style.width = '100%';
    btn.querySelector('.btn-progress').style.opacity = '0';
    if (this.pendingEnter) this.enter(this.pendingName || '게스트');
  }

  /** Real, byte-based progress from the texture loader. */
  setLoading(pct, stage) {
    const p = Math.round(pct * 100);
    $('progressBar').style.width = `${p}%`;
    $('progressPct').textContent = String(p);
    if (stage) $('loadingStage').textContent = stage;
    const inline = $('enterBtn')?.querySelector('.btn-progress i');
    if (inline) inline.style.width = `${p}%`;
    if (p >= 100) this.setReady();
  }

  showLoading(show) {
    this.loading.hidden = !show;
  }

  showFatal() {
    this.loading.hidden = true;
    this.entry.hidden = true;
    this.fatal.hidden = false;
  }

  /* ── HUD ───────────────────────────────────────────────────────────── */

  bindHud() {
    $('btnFurnitureList').addEventListener('click', () => {
      const list = $('furnitureList');
      const open = list.hidden;
      list.hidden = !open;
      $('btnFurnitureList').setAttribute('aria-expanded', String(open));
    });
    $('nearOpen').addEventListener('click', () => {
      if (this.nearId) this.h.onSelect?.(this.nearId);
    });
    $('btnSand').addEventListener('click', () => {
      this.toast('샌딩 체험은 준비 중입니다. 곧 이 자리에서 열립니다.');
    });
    $('btnAvatar').addEventListener('click', () => this.h.onAvatarEdit?.());
    document.addEventListener('pointerdown', (e) => {
      const list = $('furnitureList');
      if (list.hidden) return;
      if (!list.contains(e.target) && !e.target.closest('#btnFurnitureList')) {
        list.hidden = true;
        $('btnFurnitureList').setAttribute('aria-expanded', 'false');
      }
    });
  }

  setFurnitureList(items) {
    const ol = $('furnitureListItems');
    ol.innerHTML = '';
    items.forEach((it) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<span class="idx">${String(it.index).padStart(2, '0')}</span><span class="nm">${it.name}</span>`;
      b.addEventListener('click', () => {
        $('furnitureList').hidden = true;
        $('btnFurnitureList').setAttribute('aria-expanded', 'false');
        this.h.onSelect?.(it.id);
      });
      li.appendChild(b);
      ol.appendChild(li);
    });
  }

  showNear(item) {
    const card = $('nearCard');
    if (!item) { this.hideNear(); return; }
    if (this.nearId === item.id && !card.hidden) return;
    this.nearId = item.id;
    $('nearName').textContent = item.name;
    $('nearHint').textContent = '가까이 있습니다';
    card.hidden = false;
    requestAnimationFrame(() => card.classList.add('show'));
  }

  hideNear() {
    const card = $('nearCard');
    this.nearId = null;
    card.classList.remove('show');
    clearTimeout(this.nearTimer);
    this.nearTimer = setTimeout(() => { if (!card.classList.contains('show')) card.hidden = true; }, 320);
  }

  /* ── panel ─────────────────────────────────────────────────────────── */

  bindPanel() {
    $('panelClose').addEventListener('click', () => this.h.onClose?.());
    $('panelGallery').addEventListener('click', () => {
      if (this.currentItem) this.openGallery(this.currentItem);
    });
  }

  openPanel(item) {
    this.currentItem = item;
    $('panelIndex').textContent = `${String(item.index).padStart(2, '0')} / 05`;
    $('panelTitle').textContent = item.name;
    $('panelDesc').textContent = item.desc;
    $('specWood').textContent = item.wood;
    $('specSize').textContent = item.size;
    $('panelGalleryCount').textContent = `(${GALLERY[item.id]?.length || 0})`;
    this.renderActions(item);
    this.panel.hidden = false;
    requestAnimationFrame(() => this.panel.classList.add('open'));
    this.hideNear();
  }

  renderActions(item) {
    const host = $('panelActions');
    host.innerHTML = '';
    item.actions.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'action-btn';
      const label = typeof a.label === 'function' ? a.label() : a.label;
      b.innerHTML = `<span>${label}</span><em>${a.hint || ''}</em>`;
      b.dataset.action = a.id;
      if (a.id === 'doors' && item.state.doorsOpen) b.setAttribute('aria-pressed', 'true');
      if (a.id === 'lid' && item.state.open) b.setAttribute('aria-pressed', 'true');
      if (a.id === 'fold' && item.state.folded) b.setAttribute('aria-pressed', 'true');
      if (a.id === 'sit' && item.state.sat) b.setAttribute('aria-pressed', 'true');
      b.addEventListener('click', () => this.h.onAction?.(item.id, a.id));
      host.appendChild(b);
    });
  }

  closePanel() {
    this.panel.classList.remove('open');
    this.currentItem = null;
    setTimeout(() => {
      if (!this.panel.classList.contains('open')) this.panel.hidden = true;
    }, 420);
  }

  /* ── gallery ───────────────────────────────────────────────────────── */

  bindGallery() {
    $('galleryClose').addEventListener('click', () => this.closeGallery());
    $('galleryPrev').addEventListener('click', () => this.stepGallery(-1));
    $('galleryNext').addEventListener('click', () => this.stepGallery(1));
    $('galleryImage').addEventListener('load', () => {
      $('galleryImage').style.opacity = '1';
    });
    document.addEventListener('keydown', (e) => {
      if (this.gallery.hidden) return;
      if (e.key === 'Escape') this.closeGallery();
      if (e.key === 'ArrowLeft') this.stepGallery(-1);
      if (e.key === 'ArrowRight') this.stepGallery(1);
    });
  }

  openGallery(item) {
    const list = GALLERY[item.id] || [];
    if (!list.length) return;
    this.galleryState = { id: item.id, index: 0, list, item };
    $('galleryName').textContent = item.name;
    this.renderGallery();
    this.gallery.hidden = false;
    document.body.classList.add('gallery-open');
  }

  renderGallery() {
    const { list, index } = this.galleryState;
    const photo = list[index];
    const img = $('galleryImage');
    img.style.opacity = '0';
    img.onload = () => { img.style.opacity = '1'; };
    img.src = photo.src;
    img.alt = photo.caption;
    $('galleryCaption').textContent = photo.caption;
    $('galleryCountLabel').textContent = `${index + 1} / ${list.length}`;
    $('galleryPrev').disabled = index === 0;
    $('galleryNext').disabled = index === list.length - 1;
    const dots = $('galleryDots');
    dots.innerHTML = '';
    list.forEach((_, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.setAttribute('aria-label', `${i + 1}번째 사진`);
      d.setAttribute('aria-current', String(i === index));
      d.addEventListener('click', () => { this.galleryState.index = i; this.renderGallery(); });
      dots.appendChild(d);
    });
  }

  stepGallery(delta) {
    const s = this.galleryState;
    const next = Math.min(s.list.length - 1, Math.max(0, s.index + delta));
    if (next === s.index) return;
    s.index = next;
    this.renderGallery();
  }

  closeGallery() {
    this.gallery.hidden = true;
    document.body.classList.remove('gallery-open');
    $('galleryImage').removeAttribute('src');
    this.h.onGalleryClose?.();
  }

  /* ── toast ─────────────────────────────────────────────────────────── */

  toast(text, ms = 2200) {
    const el = this.toastEl;
    el.textContent = text;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.hidden = true; }, 300);
    }, ms);
  }
}
