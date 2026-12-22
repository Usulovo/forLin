/* ===== 声音：音效 + 麦克风吹气检测（全部合成，不需要音频文件） ===== */
(function () {
  const G = (window.GIFT = window.GIFT || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const audio = (G.audio = {
    ctx: null,
    master: null,

    // 必须在用户手势（按下/按键）里调用，否则浏览器不让出声
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },

    tone(freq, start, dur, gain, type) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime + start;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain || 0.3, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.05);
    },

    // 吹灭一支蜡烛的“噗”
    puff() {
      const ctx = this.ctx;
      if (!ctx) return;
      const dur = 0.22;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.5);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 0.8;
      const g = ctx.createGain(); g.gain.value = 0.5;
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start();
    },

    chime() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, i * 0.09, 0.9, 0.18, 'sine'));
    },

    // 生日快乐歌
    happyBirthday() {
      const N = { G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
      const seq = [['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
        ['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
        ['G4', .75], ['G4', .25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2],
        ['F5', .75], ['F5', .25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 3]];
      const beat = 0.5;
      let t = 0.3;
      seq.forEach(([n, b]) => {
        this.tone(N[n], t, b * beat * 1.1, 0.22, 'triangle');
        this.tone(N[n] * 2, t, b * beat * 0.6, 0.05, 'sine');
        t += b * beat;
      });
    },

    /* 判断一帧声音是不是“吹气”，返回 0~1 的吹气力度（0 = 不是）。
       同时满足三条才算：
         1) 够响（高于自动测出的环境噪音阈值）
         2) 没有明显周期 —— 说话、音乐是周期信号，自相关接近 1；吹气的风噪只有 0.3 左右
         3) 持续 150ms 以上 —— 键盘声这类短促声音不算
       st 是跨帧保存的状态；geo 由 mic.geometry() 给出。 */
    detectBlow(st, buf, geo, dt) {
      const { N, minLag, maxLag } = geo;
      let sum = 0;
      for (let i = 0; i < N; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / N);
      st.env = rms > st.env ? rms : st.env + (rms - st.env) * 0.35;   // 立刻起、几帧落下
      const gate = st.blowing ? st.threshold * 0.6 : st.threshold;     // 已经在吹就放宽一点，避免断断续续
      let noiseLike = false;
      if (rms > gate * 0.6) {
        let acf = 0, en = 0;
        for (let i = 0; i < N; i++) en += buf[i] * buf[i];
        for (let lag = minLag; lag <= maxLag; lag += 3) {
          let s = 0;
          for (let i = 0; i < N; i++) s += buf[i] * buf[i + lag];
          const v = s / (en + 1e-9);
          if (v > acf) acf = v;
        }
        st.acf = st.acf * 0.6 + acf * 0.4;
        noiseLike = st.acf < 0.8;
      }
      const now = st.env > gate && rms > gate * 0.6 && noiseLike;
      st.sustain = now ? st.sustain + dt : Math.max(0, st.sustain - dt);
      if (!st.blowing && st.sustain > 150) st.blowing = true;
      if (st.blowing && st.sustain === 0) st.blowing = false;
      return st.blowing ? clamp((st.env - st.threshold) / (0.6 - st.threshold), 0.35, 1) : 0;
    },

    mic: {
      stream: null,
      raf: 0,

      geometry(sr, fftSize) {
        const N = 1024;
        return {
          N,
          minLag: Math.round(sr / 300),
          maxLag: Math.min(fftSize - N - 1, Math.round(sr / 70)),
        };
      },

      // 每帧回调 onLevel(0~1, 距上一帧毫秒)；onReady 麦克风就绪；onFail 被拒绝 / 没有麦克风
      async start(hooks) {
        this.stop();
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          hooks.onFail && hooks.onFail('unsupported');
          return;
        }
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        } catch (e) {
          hooks.onFail && hooks.onFail(e);
          return;
        }
        if (!audio.ctx) { hooks.onFail && hooks.onFail('noctx'); return; }
        this.stream = stream;
        const an = audio.ctx.createAnalyser();
        an.fftSize = 2048;
        an.smoothingTimeConstant = 0.2;
        audio.ctx.createMediaStreamSource(stream).connect(an);
        const geo = this.geometry(audio.ctx.sampleRate, an.fftSize);
        const buf = new Float32Array(an.fftSize);
        const st = { threshold: 0.12, env: 0, acf: 0, sustain: 0, blowing: false };
        let ambient = 0.03, calib = 0, last = performance.now();
        hooks.onReady && hooks.onReady();
        const loop = (now) => {
          const dt = Math.min(50, now - last);
          last = now;
          an.getFloatTimeDomainData(buf);
          if (calib < 40) {           // 先听 0.65 秒环境噪音，自动定阈值
            let sum = 0;
            for (let i = 0; i < geo.N; i++) sum += buf[i] * buf[i];
            ambient = ambient * 0.9 + Math.sqrt(sum / geo.N) * 0.1;
            calib++;
            if (calib === 40) st.threshold = Math.max(0.12, ambient * 3.5);
            hooks.onLevel && hooks.onLevel(0, dt);
            this.raf = requestAnimationFrame(loop);
            return;
          }
          const level = audio.detectBlow(st, buf, geo, dt);
          this.debug = { level, env: +st.env.toFixed(3), acf: +st.acf.toFixed(2), sustain: Math.round(st.sustain), threshold: +st.threshold.toFixed(3) };   // 调试用
          hooks.onLevel && hooks.onLevel(level, dt);
          this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
      },

      stop() {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
      },
    },
  });
})();
