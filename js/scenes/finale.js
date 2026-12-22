/* ===== 第三页：可滚动的一页（占位，往 index.html 的 #scene-finale 里加内容） ===== */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const { $ } = G.lib;

  G.scenes = G.scenes || {};
  G.scenes.finale = {
    id: 'finale',
    el: null,

    init() {
      this.el = $('#scene-finale');
      G.lib.fillText(this.el, {
        '[data-to]': GIFT_CONFIG.names.to,
        '.finale-text': GIFT_CONFIG.finale.text,
      });
    },
    onEnter() {
      this.el.scrollTop = 0;
    },
    onLeave() {},
    onResize() {},
  };
})();
