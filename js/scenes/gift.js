/* ===== 第一页：礼物标签，下滑撕开 ===== */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const { $, clamp, stageH } = G.lib;
  const CFG = GIFT_CONFIG.gift;

  G.scenes = G.scenes || {};
  G.scenes.gift = {
    id: 'gift',
    el: null,
    tear: null,

    // 离开这一页的方式：滚动驱动的“撕开”，滑 1.1 屏撕完
    transition: { type: 'tear', length: () => Math.round(stageH() * CFG.scrollLength) },

    init() {
      this.el = $('#scene-gift');
      this.hint = $('.hint', this.el);
      const n = GIFT_CONFIG.names;
      G.lib.fillText(this.el, {
        '[data-to]': n.to,
        '[data-from]': n.from,
        '[data-hbd]': 'HBD*' + n.from,
        '[data-hbdsub]': CFG.hbdSub,
        '[data-date]': CFG.birthday,
        '[data-stampyear]': CFG.stampYear,
        '[data-maker]': CFG.makerLine,
        '[data-note]': CFG.noteLine,
        '[data-lbl1]': CFG.dateLabels[0],
        '[data-lbl2]': CFG.dateLabels[1],
      });
      this.hint.textContent = CFG.hint;
      document.documentElement.style.setProperty('--tilt', CFG.tearAngle + 'deg');
      this.tear = new G.Tear({
        sheet: $('#gift-static .sheet', this.el),
        line: $('.perf-tear', this.el),
        staticSheet: $('#gift-static', this.el),
        boxTop: $('.strips-top', this.el),
        boxBottom: $('.strips-bottom', this.el),
        angle: CFG.tearAngle,
      });
    },

    onEnter() {
      this.tear.build();
      this.tear.set(0);
      this.hint.style.opacity = 1;
    },
    onLeave() {
      this.tear.reset();
    },
    onResize() {
      this.tear.build();
      this.tear.set(0);
      G.app.onScroll();
    },

    // t: 0~1 撕开的进度
    update(t) {
      this.tear.set(t);
      this.hint.style.opacity = clamp(1 - t / 0.08, 0, 1);
    },
  };
})();
