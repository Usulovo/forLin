/* ===== 拍立得页 =====
   状态: idle(点快门) → ejected(照片吐出来) → placing(挪到左边显影) → decorate(拖贴纸) → ready(点空白) → cut(剪下来) */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const { $, $$, stageH } = G.lib;
  const CFG = GIFT_CONFIG.photo;

  const rel = (r, s) => ({ left: r.left - s.left, top: r.top - s.top, width: r.width, height: r.height, right: r.right - s.left, bottom: r.top - s.top + r.height });
  const centerInside = (inner, outer) => {
    const cx = inner.left + inner.width / 2, cy = inner.top + inner.height / 2;
    return cx > outer.left && cx < outer.right && cy > outer.top && cy < outer.bottom;
  };

  G.scenes = G.scenes || {};
  G.scenes.photo = {
    id: 'photo',
    el: null,
    state: 'idle',
    finaleReady: false,
    polaroid: null,

    transition: { type: 'push', length: () => Math.round(stageH()) },
    canLeave() { return this.finaleReady; },

    init() {
      const el = (this.el = $('#scene-photo'));
      const d = (this.dom = {
        title: $('.ph-title', el), sub: $('.ph-sub', el), camera: $('.ph-camera', el), flash: $('.ph-flash', el),
        slot: $('.ph-slot', el), zone: $('.eject-zone', el), tray: $('.ph-tray', el), more: $('.ph-more', el),
      });
      this.stickers = $$('.sticker', el);
      d.title.textContent = CFG.title;
      d.sub.textContent = CFG.sub.replace('{to}', GIFT_CONFIG.names.to);
      d.more.textContent = '往下翻 ↓';

      d.camera.addEventListener('click', () => this.shoot());
      el.addEventListener('click', (e) => {
        if (this.state === 'ejected' && e.target.closest('.polaroid')) this.takeOut();
      });
      // 贴纸拖拽
      this.stickers.forEach((s) => {
        s.addEventListener('pointerdown', (e) => this.dragStart(e, s));
        s.addEventListener('click', (e) => e.stopPropagation());
      });
      // 点空白处 → 剪下来
      el.addEventListener('pointerdown', (e) => {
        if (this.state !== 'ready') return;
        if (e.target.closest('.polaroid, .sticker, .ph-camera')) return;
        this.cut();
      });
    },

    onEnter() {
      this.state = 'idle';
      this.finaleReady = false;
      this.el.classList.remove('can-leave');
      this.dom.more.hidden = true;
      this.dom.zone.style.display = 'none';
      this.dom.zone.innerHTML = '';
      if (this.polaroid) this.polaroid.remove();
      this.polaroid = null;
      this.dom.tray.classList.remove('show');
      this.dom.camera.classList.add('pulse');
      this.dom.camera.classList.remove('is-done');
      this.stickers.forEach((s) => s.classList.remove('placed', 'dragging'));
      this.setSub(CFG.sub.replace('{to}', GIFT_CONFIG.names.to), true);
      this.layout();
    },
    onLeave() {},
    onResize() { this.layout(); },

    setSub(text, instant) {
      const d = this.dom;
      if (instant) { d.sub.textContent = text; d.sub.classList.remove('is-swap'); return; }
      d.sub.classList.add('is-swap');
      setTimeout(() => { d.sub.textContent = text; d.sub.classList.remove('is-swap'); }, 200);
    },

    // 贴纸“回家”的位置（托盘 2×2）+ 照片位置
    layout() {
      const el = this.el, s = el.getBoundingClientRect(), tr = this.dom.tray.getBoundingClientRect();
      const cw = tr.width / 2, ch = tr.height / 2;
      this.home = this.stickers.map((st, i) => ({
        left: tr.left - s.left + (i % 2) * cw + (cw - st.offsetWidth) / 2,
        top: tr.top - s.top + ((i / 2) | 0) * ch + (ch - st.offsetHeight) / 2,
      }));
      this.stickers.forEach((st, i) => { if (!st.classList.contains('placed')) { st.style.left = this.home[i].left + 'px'; st.style.top = this.home[i].top + 'px'; } });
      this.trayRect = rel(tr, s);
      this.slotRect = rel(this.dom.slot.getBoundingClientRect(), s);
      if (this.polaroid && this.state !== 'ejected') {
        Object.assign(this.polaroid.style, { left: this.slotRect.left + 'px', top: this.slotRect.top + 'px', width: this.slotRect.width + 'px', fontSize: this.slotRect.width * 0.01 + 'px' });
      }
    },

    /* ---------- 点快门 ---------- */
    shoot() {
      if (this.state !== 'idle') return;
      this.state = 'ejected';
      G.audio.unlock();
      G.audio.puff();
      setTimeout(() => G.audio.puff(), 110);
      const d = this.dom;
      d.camera.classList.remove('pulse');
      d.camera.classList.add('is-done');
      d.flash.classList.remove('on');
      void d.flash.offsetWidth;
      d.flash.classList.add('on');

      setTimeout(() => {
        const s = this.el.getBoundingClientRect(), cam = rel(d.camera.getBoundingClientRect(), s);
        const w = cam.width * 0.62, h = w * 1.11;
        Object.assign(d.zone.style, { display: 'block', left: (cam.left + cam.width * 0.16) + 'px', top: (cam.bottom - 12) + 'px', width: w + 'px', height: h + 'px' });
        const p = document.createElement('div');
        p.className = 'polaroid';
        p.style.fontSize = w * 0.01 + 'px';
        p.innerHTML = `<div class="shot"><img src="${CFG.photo}" alt=""><div class="develop"></div></div>`;
        d.zone.appendChild(p);
        this.polaroid = p;
        p.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: 1500, easing: 'cubic-bezier(.25, .8, .3, 1)', fill: 'forwards' });
        setTimeout(() => this.setSub(CFG.subEjected), 700);
      }, 350);
    },

    /* ---------- 点照片：拿出来、挪到左边显影 ---------- */
    takeOut() {
      const p = this.polaroid, d = this.dom;
      this.state = 'placing';
      p.getAnimations().forEach((a) => a.cancel());
      const s = this.el.getBoundingClientRect(), r = rel(p.getBoundingClientRect(), s);
      this.el.appendChild(p);
      d.zone.style.display = 'none';
      Object.assign(p.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', fontSize: r.width * 0.01 + 'px' });
      p.classList.add('is-developing');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        Object.assign(p.style, { left: this.slotRect.left + 'px', top: this.slotRect.top + 'px', width: this.slotRect.width + 'px', fontSize: this.slotRect.width * 0.01 + 'px' });
      }));
      setTimeout(() => {
        this.state = 'decorate';
        d.tray.classList.add('show');
        this.layout();
        this.setSub(CFG.subDecorate.replace('{to}', GIFT_CONFIG.names.to));
      }, 1800);
    },

    /* ---------- 拖贴纸 ---------- */
    dragStart(e, s) {
      if (this.state !== 'decorate' && this.state !== 'ready') return;
      e.preventDefault();
      e.stopPropagation();
      try { s.setPointerCapture(e.pointerId); } catch (_) {}
      const sr = this.el.getBoundingClientRect(), r = s.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      s.classList.add('dragging');
      const move = (ev) => { s.style.left = (ev.clientX - sr.left - dx) + 'px'; s.style.top = (ev.clientY - sr.top - dy) + 'px'; };
      const up = (ev) => {
        s.removeEventListener('pointermove', move);
        s.classList.remove('dragging');
        const c = { left: ev.clientX - sr.left, top: ev.clientY - sr.top };
        const inTray = c.left > this.trayRect.left && c.left < this.trayRect.right && c.top > this.trayRect.top && c.top < this.trayRect.bottom;
        const i = this.stickers.indexOf(s);
        if (inTray) { s.classList.remove('placed'); s.style.left = this.home[i].left + 'px'; s.style.top = this.home[i].top + 'px'; }
        else {
          const pr = rel(this.polaroid.getBoundingClientRect(), sr), rc = rel(s.getBoundingClientRect(), sr);
          s.classList.toggle('placed', centerInside(rc, pr));
        }
        const onPhoto = this.stickers.filter((st) => st.classList.contains('placed')).length;
        if (this.state === 'decorate' && onPhoto > 0) { this.state = 'ready'; this.setSub(CFG.subReady); }
        else if (this.state === 'ready' && onPhoto === 0) { this.state = 'decorate'; this.setSub(CFG.subDecorate.replace('{to}', GIFT_CONFIG.names.to)); }
      };
      s.addEventListener('pointermove', move);
      s.addEventListener('pointerup', up, { once: true });
      s.addEventListener('pointercancel', up, { once: true });
    },

    /* ---------- 点空白：剪下来 ---------- */
    cut() {
      this.state = 'cut';
      this.polaroid.classList.add('is-cut');
      this.setSub(CFG.subCut);
      G.audio.tone(880, 0, 0.08, 0.2, 'square');
      G.audio.tone(660, 0.09, 0.08, 0.2, 'square');
      setTimeout(() => {
        this.finaleReady = true;
        this.dom.more.hidden = false;
        this.el.classList.add('can-leave');
        G.app.refresh();
      }, 900);
    },
  };
})();
