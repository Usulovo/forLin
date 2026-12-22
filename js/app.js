/* ===== 场景管理器 =====
   所有场景叠在一个固定舞台 (#stage) 上；文档里只有一个滚动轨道 (#track)。
   每个场景可以定义：
     transition: { type: 'tear' | 'push', length: () => 像素 }  离开本页的过渡方式（最后一页可以不写）
     canLeave(): bool   是否允许进入下一页（false 时锁住滚动）
     onEnter / onLeave / update(t) / onResize
   加新页面：在 index.html 加一个 <section class="scene">，写一个场景对象，加进下面的 scenes 数组。 */
(function () {
  const G = window.GIFT;
  const { clamp } = G.lib;

  const app = (G.app = {
    scenes: [],
    cur: 0,
    nextShown: false,
    raf: 0,
    rt: 0,

    init() {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      document.documentElement.style.setProperty('--noise', 'url(' + G.lib.makeNoise() + ')');
      this.track = document.getElementById('track');
      this.stage = document.getElementById('stage');

      // 顺序 = 故事顺序
      this.scenes = [G.scenes.gift, G.scenes.wish, G.scenes.photo, G.scenes.finale];
      this.scenes.forEach((s) => s.init());

      addEventListener('scroll', () => this.queue(), { passive: true });
      addEventListener('resize', () => {
        clearTimeout(this.rt);
        this.rt = setTimeout(() => this.onResize(), 180);
      });
      addEventListener('hashchange', () => {
        const i = this.scenes.findIndex((s) => s.id === location.hash.slice(1));
        if (i >= 0) this.goTo(i);
      });

      // 网址带 #wish / #finale 可以直接打开某一页（调试用）
      const start = this.scenes.findIndex((s) => s.id === location.hash.slice(1));
      this.goTo(start > 0 ? start : 0);
    },

    // 不靠滚动、由按钮触发的“推上来”过渡（例如 吹完蜡烛 → 拍立得页）
    advance() {
      const n = this.next();
      if (!n || this.busy) return;
      this.busy = true;
      const t0 = performance.now(), dur = 700;
      const step = (now) => {
        const t = clamp((now - t0) / dur, 0, 1);
        this.apply(t, n);
        if (t < 1) requestAnimationFrame(step);
        else { this.busy = false; this.commit(n); }
      };
      requestAnimationFrame(step);
    },

    queue() {
      if (this.raf) return;
      this.raf = requestAnimationFrame(() => { this.raf = 0; this.onScroll(); });
    },
    current() { return this.scenes[this.cur]; },
    next() { return this.scenes[this.cur + 1] || null; },

    // 当前页是否允许离开、过渡需要滑多远
    unlocked() {
      const c = this.current();
      return !!this.next() && (!c.canLeave || c.canLeave());
    },
    transitionLength() {
      const c = this.current();
      return this.unlocked() && c.transition ? c.transition.length() : 0;
    },

    // 轨道高度决定能不能滑：没解锁时正好一屏，滑不动
    refresh() {
      this.track.style.height = this.stage.clientHeight + this.transitionLength() + 'px';
    },

    onScroll() {
      const L = this.transitionLength(), n = this.next();
      if (!L || !n) return;
      const t = clamp(window.scrollY / L, 0, 1);
      this.apply(t, n);
      if (t >= 1) this.commit(n);
    },

    apply(t, n) {
      const c = this.current();
      if (t <= 0) {
        if (this.nextShown) { n.el.hidden = true; n.el.style.transform = ''; n.el.style.zIndex = ''; this.nextShown = false; }
        c.el.style.transform = '';
        c.update && c.update(0);
        return;
      }
      if (!this.nextShown) { n.el.hidden = false; this.nextShown = true; }
      if (c.transition.type === 'push') {
        // 下一页从底下推上来，当前页轻轻往上让一点
        n.el.style.zIndex = 60;
        n.el.style.transform = `translate3d(0,${(1 - t) * 100}%,0)`;
        c.el.style.transform = `translate3d(0,${-t * 22}%,0)`;
      } else {
        c.update && c.update(t);
      }
    },

    commit(n) {
      const c = this.current();
      c.onLeave && c.onLeave();
      c.el.hidden = true;
      c.el.style.transform = '';
      n.el.style.transform = '';
      n.el.style.zIndex = '';
      this.cur++;
      this.nextShown = false;
      n.onEnter && n.onEnter();
      window.scrollTo(0, 0);
      try { history.replaceState(null, '', '#' + n.id); } catch (_) {}
      this.refresh();
    },

    goTo(i) {
      i = clamp(i, 0, this.scenes.length - 1);
      this.scenes.forEach((s, k) => {
        if (k !== i) { s.onLeave && s.onLeave(); }
        s.el.hidden = k !== i;
        s.el.style.transform = '';
        s.el.style.zIndex = '';
      });
      this.cur = i;
      this.nextShown = false;
      const s = this.current();
      s.onEnter && s.onEnter();
      window.scrollTo(0, 0);
      this.refresh();
    },

    onResize() {
      const s = this.current();
      s.onResize && s.onResize();
      this.refresh();
      this.onScroll();
    },
  });

  document.addEventListener('DOMContentLoaded', () => app.init());
})();
