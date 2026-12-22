/* ===== 通用工具 ===== */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const stage = () => document.getElementById('stage');
  const lib = (G.lib = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    smooth: (t) => t * t * (3 - 2 * t),
    $: (sel, root) => (root || document).querySelector(sel),
    $$: (sel, root) => Array.from((root || document).querySelectorAll(sel)),
    stageW: () => stage().clientWidth,
    stageH: () => stage().clientHeight,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,

    // 批量填文字：{ '[data-to]': '诗语', ... }
    fillText(root, map) {
      for (const sel of Object.keys(map)) lib.$$(sel, root).forEach((el) => (el.textContent = map[sel]));
    },

    // 生成一张颗粒贴图，给纸张用
    makeNoise(size) {
      size = size || 160;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) return '';
      const img = ctx.createImageData(size, size), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() < 0.5 ? 0 : 255;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = (Math.random() * 90) | 0;
      }
      ctx.putImageData(img, 0, 0);
      return c.toDataURL();
    },

    // 彩带
    confetti(canvas) {
      if (lib.reducedMotion || !canvas) return;
      const W = lib.stageW(), H = lib.stageH(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const colors = ['#d9484f', '#3f6fb5', '#e9b949', '#6aa06a', '#e58aa0', '#8e6bd6'];
      const ps = [];
      for (let i = 0; i < 150; i++) {
        ps.push({ x: W / 2 + (Math.random() - .5) * W * .4, y: H * .38, vx: (Math.random() - .5) * 950, vy: -650 - Math.random() * 750,
          w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6.28, vr: (Math.random() - .5) * 12,
          c: colors[(Math.random() * colors.length) | 0], life: 2.6 + Math.random() * 1.4 });
      }
      let last = performance.now();
      const t0 = last;
      const loop = (now) => {
        const dt = Math.min(.033, (now - last) / 1000);
        last = now;
        ctx.clearRect(0, 0, W, H);
        let alive = false;
        for (const p of ps) {
          p.life -= dt;
          if (p.life <= 0) continue;
          alive = true;
          p.vy += 1400 * dt; p.vx *= .99;
          p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          ctx.save();
          ctx.translate(p.x, p.y); ctx.rotate(p.r);
          ctx.globalAlpha = Math.min(1, p.life);
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        if (alive && now - t0 < 5000) requestAnimationFrame(loop);
        else ctx.clearRect(0, 0, W, H);
      };
      requestAnimationFrame(loop);
    },
  });
})();
