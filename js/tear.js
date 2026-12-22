/* ===== 撕纸引擎 =====
   把整张“纸”沿虚线切成一列竖条；set(t) 时上下两半从中间向两边撕开。 */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const { clamp, smooth, stageW, stageH } = G.lib;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const STEP = 3, PAD = 12, OVERLAP = 1.5, END_Q = 0.92, MAX_SLOPE = 0.45;

  G.Tear = class Tear {
    // o = { sheet, line, staticSheet, boxTop, boxBottom, angle }
    constructor(o) {
      Object.assign(this, o);
      this.tops = [];
      this.bots = [];
      this.t = -1;
    }

    jagAt(x) {
      const t = clamp(x / STEP, 0, this.jagN - 1.001), k = t | 0, f = t - k;
      return this.jag[k] + (this.jag[k + 1] - this.jag[k]) * f;
    }
    edgeY(x) {
      return this.cy + (x - this.cx) * this.tanT + this.jagAt(x);
    }
    samples(x0, x1) {
      const arr = [x0];
      // 网格点如果正好等于 x0 就跳过，否则前两个点重合，后面算斜率会出 NaN
      for (let k = Math.ceil(x0 / STEP); k * STEP < x1 - 0.01; k++) if (k * STEP > x0 + 0.01) arr.push(k * STEP);
      arr.push(x1);
      return arr;
    }
    addLine(svg, points, stroke, width, opacity) {
      const pl = document.createElementNS(SVG_NS, 'polyline');
      pl.setAttribute('points', points);
      pl.setAttribute('fill', 'none');
      pl.setAttribute('stroke', stroke);
      pl.setAttribute('stroke-width', width);
      pl.setAttribute('stroke-opacity', opacity);
      svg.appendChild(pl);
    }
    extPts(pts, n) {
      const out = pts.slice();
      const f = pts[0], g = pts[1], l = pts[pts.length - 1], m = pts[pts.length - 2];
      const slope = (p, q) => (Math.abs(q[0] - p[0]) > 1e-6 ? (q[1] - p[1]) / (q[0] - p[0]) : 0);
      out.unshift([f[0] - n, f[1] - slope(f, g) * n]);
      out.push([l[0] + n, l[1] + slope(m, l) * n]);
      return out;
    }

    makeStrip(kind, x0, y0, H, xs) {
      const W = this.w + 1, isTop = kind === 'top';
      const el = document.createElement('div');
      el.className = 'strip strip-' + kind;
      el.style.cssText = `left:${x0}px;top:${y0}px;width:${W}px;height:${H}px;`;

      const clip = document.createElement('div');
      clip.className = 'strip-clip';
      const pts = xs.map((x) => [x - x0, this.edgeY(x) - y0 - (isTop ? 0 : OVERLAP)]);
      const line = pts.map((p) => p[0].toFixed(2) + 'px ' + p[1].toFixed(2) + 'px').join(',');
      clip.style.clipPath = isTop
        ? `polygon(0 0,${W}px 0,${line.split(',').reverse().join(',')})`
        : `polygon(${line},${W}px ${H}px,0 ${H}px)`;

      const pos = document.createElement('div');
      pos.className = 'sheet-pos';
      pos.style.cssText = `left:${-x0}px;top:${-y0}px;width:${this.vw}px;height:${this.vh}px;`;
      pos.appendChild(this.sheet.cloneNode(true));
      clip.appendChild(pos);

      // 撕口：纤维高光 + 内侧阴影，被同一条撕口裁切
      const eh = 40, vy = isTop ? H - eh : 0;
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'edge');
      svg.setAttribute('viewBox', `0 ${vy} ${W} ${eh}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.style.cssText = `left:0;top:${vy}px;width:100%;height:${eh}px;`;
      const pstr = this.extPts(pts, 3).map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ');
      this.addLine(svg, pstr, '#3a2008', 16, .05);
      this.addLine(svg, pstr, '#3a2008', 10, .07);
      this.addLine(svg, pstr, '#3a2008', 5, .09);
      this.addLine(svg, pstr, '#fff', 3, .6);
      clip.appendChild(svg);

      el.appendChild(clip);
      (isTop ? this.boxTop : this.boxBottom).appendChild(el);
      return el;
    }

    build() {
      const vw = (this.vw = stageW()), vh = (this.vh = stageH());
      if (!vw || !vh) return;
      const r = this.line.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect();
      const cx = (this.cx = r.left + r.width / 2 - s.left);
      const cy = (this.cy = r.top + r.height / 2 - s.top);
      const tanT = (this.tanT = Math.tan((this.angle * Math.PI) / 180));

      // 撕口的随机锯齿
      const jagN = (this.jagN = Math.ceil(vw / STEP) + 3);
      const jag = (this.jag = new Float32Array(jagN));
      const a = Math.random() * 6.283, b = Math.random() * 6.283, c = Math.random() * 6.283;
      let drift = 0;
      for (let k = 0; k < jagN; k++) {
        const x = k * STEP;
        drift = (drift + (Math.random() - 0.5) * 1.4) * 0.86;
        jag[k] = clamp(3.1 * Math.sin(x / 11 + a) + 2.3 * Math.sin(x / 26 + b) + 1.3 * Math.sin(x / 4.3 + c) + drift, -8, 8);
      }

      const y1 = cy - cx * tanT, y2 = cy + (vw - cx) * tanT;
      this.D_top = Math.max(y1, y2) + PAD + 10;
      this.D_bot = vh - Math.min(y1, y2) + PAD + 10;
      this.A = G.lib.reducedMotion ? 0 : clamp((0.3 * Math.min(cx, vw - cx)) / this.D_top, 0.1, 0.25);
      this.NS = clamp(Math.round(vw / 64), 12, 32);
      this.w = vw / this.NS;
      this.cI = clamp(Math.round(cx / this.w), 0, this.NS);
      this.fT = new Float64Array(this.NS + 1);
      this.fB = new Float64Array(this.NS + 1);

      this.boxTop.innerHTML = '';
      this.boxBottom.innerHTML = '';
      this.tops = [];
      this.bots = [];
      for (let i = 0; i < this.NS; i++) {
        const x0 = i * this.w, xs = this.samples(x0, x0 + this.w + 1);
        let lo = Infinity, hi = -Infinity;
        for (const x of xs) { const y = this.edgeY(x); if (y < lo) lo = y; if (y > hi) hi = y; }
        this.tops.push(this.makeStrip('top', x0, 0, hi + PAD, xs));
        this.bots.push(this.makeStrip('bot', x0, lo - PAD, vh - (lo - PAD), xs));
      }
      this.t = -1;
    }

    apply(el, a, b) {
      el.style.transform = `translate3d(0,${a.toFixed(2)}px,0) skewY(${Math.atan((b - a) / this.w).toFixed(5)}rad)`;
      el.style.setProperty('--ha', clamp(Math.abs(a) / 24, 0, 1).toFixed(3));
    }

    // t: 0 = 完整, 1 = 完全撕开
    set(t) {
      t = clamp(t, 0, 1);
      if (t === this.t || !this.NS) return;
      this.t = t;
      const q = clamp(t / END_Q, 0, 1), active = q > 0, gone = q >= 1;
      this.staticSheet.style.visibility = active ? 'hidden' : 'visible';
      const vis = active && !gone ? 'visible' : 'hidden';
      this.boxTop.style.visibility = vis;
      this.boxBottom.style.visibility = vis;
      if (!active || gone) return;

      this.boxTop.style.setProperty('--sa', (smooth(clamp(q / 0.3, 0, 1)) * 0.55).toFixed(3));
      const span = Math.max(this.cx, this.vw - this.cx, 1), maxD = MAX_SLOPE * this.w;
      const { fT, fB, NS, w, cx, A, cI, D_top, D_bot } = this;
      for (let i = 0; i <= NS; i++) {
        const d = Math.min(1, Math.abs(i * w - cx) / span);
        const e = smooth(clamp((q - A * d) / (1 - A), 0, 1));
        fT[i] = -D_top * e;
        fB[i] = D_bot * e;
      }
      for (let i = cI; i < NS; i++) {
        fT[i + 1] = clamp(fT[i + 1], fT[i] - maxD, fT[i] + maxD);
        fB[i + 1] = clamp(fB[i + 1], fB[i] - maxD, fB[i] + maxD);
      }
      for (let i = cI; i > 0; i--) {
        fT[i - 1] = clamp(fT[i - 1], fT[i] - maxD, fT[i] + maxD);
        fB[i - 1] = clamp(fB[i - 1], fB[i] - maxD, fB[i] + maxD);
      }
      for (let i = 0; i < NS; i++) {
        this.apply(this.tops[i], fT[i], fT[i + 1]);
        this.apply(this.bots[i], fB[i], fB[i + 1]);
      }
    }

    reset() {
      this.t = -1;
      this.staticSheet.style.visibility = 'visible';
      this.boxTop.style.visibility = 'hidden';
      this.boxBottom.style.visibility = 'hidden';
    }
  };
})();
