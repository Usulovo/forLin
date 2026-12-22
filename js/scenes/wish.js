/* ===== 第二页：许愿 → 闭眼 → 睁眼 → 吹蜡烛 =====
   状态: idle(按住提示) → closing → closed → opening → blow(吹/点) → done */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const { $, $$, stageH, reducedMotion } = G.lib;
  const CFG = GIFT_CONFIG.wish;
  const CLOSE_MS = reducedMotion ? 250 : 900;   // 眼皮合拢/睁开时长
  const OPEN_MS = CLOSE_MS;
  const MIN_CLOSED_MS = 1800;                   // 至少闭眼这么久，避免一点就过
  const BLOW_PER_CANDLE = 200;                  // 每支蜡烛需要的“吹气量”（毫秒 × 力度）

  G.scenes = G.scenes || {};
  G.scenes.wish = {
    id: 'wish',
    el: null,
    state: 'idle',
    candles: [],
    timers: [],
    finaleReady: false,
    holding: false,
    wantOpen: false,
    blowMs: 0,
    micOk: false,
    tapShown: false,

    // 吹完蜡烛后出现“给寿星拍一张”按钮，点它进入拍立得页（不用滚动，所以长度是 0）
    transition: { type: 'push', length: () => 0 },

    init() {
      const el = (this.el = $('#scene-wish'));
      const d = (this.dom = {
        txt: $('.wish-txt', el), title: $('.wish-title', el), sub: $('.wish-sub', el), hint: $('.wish-hint', el),
        lids: $('.lids', el), lidText: $('.lids-text span', el), btn: $('.wish-btn', el),
        cake: $('.wish-cake', el), canvas: $('.confetti', el),
      });
      this.candles = $$('.candle', el);
      G.lib.fillText(el, { '[data-age]': CFG.age });
      d.title.textContent = CFG.title;
      d.sub.textContent = CFG.sub;
      d.lidText.textContent = CFG.closedText;
      this.dom.btn.textContent = CFG.btn;
      this.dom.btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.state === 'done') G.app.advance();
      });

      // 按住 / 松开（鼠标、触摸、键盘空格都行）
      el.addEventListener('pointerdown', (e) => this.pressStart(e));
      el.addEventListener('pointerup', () => this.pressEnd());
      el.addEventListener('pointercancel', () => this.pressEnd());
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      el.addEventListener('click', (e) => {
        if (this.state === 'blow' && e.target.closest('.wish-cake')) this.extinguishNext();
      });
      addEventListener('keydown', (e) => {
        if (el.hidden || (e.code !== 'Space' && e.code !== 'Enter') || e.repeat) return;
        e.preventDefault();
        this.pressStart(e);
      });
      addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'Enter') this.pressEnd();
      });
      // 切到后台时关掉麦克风，回来再开
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) G.audio.mic.stop();
        else if (this.state === 'blow' && this.micOk) this.startMic();
      });
    },

    onEnter() {
      this.clearTimers();
      G.audio.mic.stop();
      this.state = 'idle';
      this.finaleReady = false;
      this.holding = false;
      this.wantOpen = false;
      this.micOk = false;
      this.el.classList.remove('can-leave');
      this.dom.btn.hidden = true;
      this.dom.lids.className = 'lids';
      this.candles.forEach((c) => c.classList.remove('lit', 'out'));
      if (this.dom.title.textContent !== CFG.title) this.setText(CFG.title, CFG.sub, '');
      // 纸撕开后，蜡烛一支支点亮
      this.candles.forEach((c, i) => this.after(350 + i * 170, () => c.classList.add('lit')));
    },
    onLeave() {
      G.audio.mic.stop();
      this.clearTimers();
    },
    onResize() {},

    after(ms, fn) {
      const id = setTimeout(fn, ms);
      this.timers.push(id);
      return id;
    },
    clearTimers() {
      this.timers.forEach(clearTimeout);
      this.timers = [];
    },

    // 换字：先淡出再换内容再淡入
    setText(title, sub, hint) {
      const d = this.dom;
      d.txt.classList.add('is-swap');
      setTimeout(() => {
        d.title.textContent = title;
        d.sub.textContent = sub;
        d.hint.textContent = hint || '';
        d.txt.classList.remove('is-swap');
      }, 220);
    },
    setHint(text) {
      this.dom.hint.textContent = text;
    },

    /* ---------- 按住 → 闭眼 ---------- */
    pressStart(e) {
      if (this.state !== 'idle' || this.holding) return;
      if (e && e.pointerId !== undefined) {
        try { this.el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      this.holding = true;
      this.wantOpen = false;
      G.audio.unlock();
      this.state = 'closing';
      this.closedAt = 0;
      this.dom.lids.classList.add('is-closing');
      this.after(CLOSE_MS, () => {
        this.state = 'closed';
        this.closedAt = performance.now();
        this.dom.lids.classList.add('is-closed');
        if (this.wantOpen) this.pressEnd();
      });
    },
    pressEnd() {
      if (!this.holding) return;
      this.holding = false;
      if (this.state === 'closing') { this.wantOpen = true; return; }   // 还没完全闭上，等闭完再睁
      if (this.state !== 'closed') return;
      const remain = this.closedAt + MIN_CLOSED_MS - performance.now();
      this.after(Math.max(0, remain), () => this.openEyes());
    },
    openEyes() {
      this.state = 'opening';
      this.dom.lids.classList.remove('is-closing', 'is-closed');
      this.after(OPEN_MS, () => this.enterBlow());
    },

    /* ---------- 睁眼 → 吹蜡烛 ---------- */
    enterBlow() {
      this.state = 'blow';
      this.blowMs = 0;
      this.tapShown = false;
      this.setText(CFG.blowTitle, CFG.blowSub, CFG.micWait);
      this.startMic();
    },
    startMic() {
      this.micOk = false;
      // 迟迟没反应（没弹授权、没麦克风）就提示可以点
      this.after(7000, () => { if (this.state === 'blow' && !this.micOk) this.showTap(); });
      G.audio.mic.start({
        onReady: () => {
          if (this.state !== 'blow') { G.audio.mic.stop(); return; }
          this.micOk = true;
          this.setHint(CFG.blowHint);
        },
        onFail: () => { if (this.state === 'blow') this.showTap(); },
        onLevel: (lvl, dt) => {
          if (this.state !== 'blow') return;
          this.dom.cake.classList.toggle('blowing', lvl > 0);   // 吹气时火苗歪向一边
          if (lvl > 0) {
            this.blowMs += dt * Math.min(1, lvl);
            if (this.blowMs >= BLOW_PER_CANDLE) { this.blowMs = 0; this.extinguishNext(); }
          } else {
            this.blowMs = Math.max(0, this.blowMs - dt * 0.5);
          }
        },
      });
    },
    showTap() {
      this.tapShown = true;
      this.setHint(CFG.tapHint);
    },
    extinguishNext() {
      if (this.state !== 'blow') return;
      const c = this.candles.find((c) => c.classList.contains('lit') && !c.classList.contains('out'));
      if (!c) return;
      c.classList.add('out');
      G.audio.puff();
      if (this.candles.every((c) => c.classList.contains('out'))) this.finale();
    },

    /* ---------- 全部吹灭 ---------- */
    finale() {
      this.state = 'done';
      G.audio.mic.stop();
      const n = GIFT_CONFIG.names;
      this.setText(CFG.finaleTitle.replace('{to}', n.to), CFG.finaleSub.replace('{age}', CFG.age), '');
      G.lib.confetti(this.dom.canvas);
      G.audio.chime();
      if (CFG.tune) this.after(700, () => G.audio.happyBirthday());
      this.after(2600, () => {
        this.finaleReady = true;
        this.dom.btn.hidden = false;
      });
    },
  };
})();
