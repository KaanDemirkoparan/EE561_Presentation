/* sim-line.js — Part A/B: diode-bridge rectifier, power factor, IEC 61000-3-2, ideal rectifier,
   boost PFC duty cycle and the 2ω DC-link ripple. Everything is computed live in the browser. */
(function () {
  'use strict';
  const { h } = K;
  const F = 50, W = K.TAU * F, T = 1 / F;
  const P = (window.PFC = window.PFC || {});

  // ---------- shared formatting ----------
  P.pct = (x, d) => (100 * x).toFixed(d == null ? 1 : d) + ' %';
  P.f2 = (x, d) => x.toFixed(d == null ? 2 : d);
  P.uF = (c) => Math.round(c * 1e6) + ' µF';

  // ---------- Fourier helpers for one period of N samples ----------
  P.fund = function (sig) { // fundamental amplitude and phase relative to sin(ωt)
    const n = sig.length;
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const th = (K.TAU * i) / n; a += sig[i] * Math.cos(th); b += sig[i] * Math.sin(th); }
    a *= 2 / n; b *= 2 / n;
    return { amp: Math.hypot(a, b), phi: Math.atan2(a, b) };
  };
  P.stats = function (vg, ig) { // power-quality numbers of one period
    const n = ig.length;
    let p = 0, i2 = 0, v2 = 0;
    for (let k = 0; k < n; k++) { p += vg[k] * ig[k]; i2 += ig[k] * ig[k]; v2 += vg[k] * vg[k]; }
    p /= n; const Irms = Math.sqrt(i2 / n), Vrms = Math.sqrt(v2 / n);
    const amp = K.harmonics(ig), fu = P.fund(ig);
    const I1 = fu.amp / Math.SQRT2;
    const df = I1 / Math.max(1e-9, Irms);
    let ipk = 0; for (let k = 0; k < n; k++) ipk = Math.max(ipk, Math.abs(ig[k]));
    return { P: p, Irms, Vrms, I1, amp, thd: K.thd(amp, 50), df, cos: Math.cos(fu.phi), pf: p / Math.max(1e-9, Vrms * Irms), ipk, crest: ipk / Math.max(1e-9, Irms) };
  };

  // ---------- diode bridge + capacitor, with a small line impedance ----------
  // L_s di/dt = |v_g| − v_C − 2V_F − R_s i (only while the bridge conducts), C dv_C/dt = i − v_C/R.
  P.rect = function (o) {
    const Vpk = Math.SQRT2 * (o.Vrms || 230), Ls = o.Ls || 1.5e-3, Rs = o.Rs || 0.5, Vf = 1.8;
    const R = Math.pow(0.93 * Vpk, 2) / o.P;
    const N = 2048, dt = T / N, cyc = 40;
    let i = 0, v = 0.92 * Vpk, pol = 1;
    const vg = new Float64Array(N), vc = new Float64Array(N), ig = new Float64Array(N);
    for (let c = 0; c < cyc; c++) for (let n = 0; n < N; n++) {
      const e = Vpk * Math.sin((K.TAU * n) / N), ae = Math.abs(e);
      if (i <= 0 && ae > v + Vf) pol = e >= 0 ? 1 : -1;
      if (i > 0 || ae > v + Vf) { i += ((ae - v - Vf - Rs * i) / Ls) * dt; if (i < 0) i = 0; }
      v += ((i - v / R) / o.C) * dt;
      if (c === cyc - 1) { vg[n] = e; vc[n] = v; ig[n] = pol * i; }
    }
    let on = 0; for (let n = 0; n < N; n++) if (ig[n] !== 0) on++;
    return Object.assign({ vg, vc, ig, N, Vpk, cond: (on / N) * 360 / 2 }, P.stats(vg, ig)); // conduction angle per half cycle
  };

  const tAxis = (n) => Array.from({ length: n }, (_, k) => (k / n) * 20);

  // ================= slide: the diode-bridge rectifier (wave) and its spectrum =================
  SIMS.rect = function (host, cfg) {
    const mode = cfg.mode || 'wave';
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr ' + (cfg.col || 330) + 'px';
    const cv = K.canvas(cfg.w || 1060, cfg.h || 640);
    const S = { P: cfg.P || 300, C: (cfg.C || 330) * 1e-6, k: 0 };
    const sP = K.slider({ label: 'Load power', min: 50, max: 1000, step: 10, value: S.P, fmt: (v) => v + ' W', onInput: (v) => { S.P = v; run(); } });
    const sC = K.slider({ label: 'Capacitor', min: 47, max: 1500, step: 1, value: S.C * 1e6, fmt: (v) => v + ' µF', onInput: (v) => { S.C = v * 1e-6; run(); } });
    const ro = {};
    const rows = mode === 'wave'
      ? [['pf', 'Power factor'], ['thd', 'Current THD'], ['ipk', 'Peak / RMS current'], ['cond', 'Conduction per half cycle']]
      : [['df', 'Distortion factor I<sub>1</sub>/I<sub>rms</sub>'], ['cos', 'Displacement factor cos φ<sub>1</sub>'], ['pf', 'Power factor = product'], ['thd', 'THD']];
    rows.forEach(([k, l]) => { ro[k] = K.readout(l, k === 'pf' ? 'big' : ''); });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } },
      h('div', { class: 'stack', style: { gap: '10px' } }, sP.el, sC.el),
      h('div', { class: 'ro-grid' }, rows.map(([k]) => ro[k].el)),
      h('div', { class: 'tiny' }, '230 V, 50 Hz; line + filter impedance 1.5 mH, 0.5 Ω; resistive load')));
    let R;
    function run() { R = P.rect({ P: S.P, C: S.C }); draw(); }
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const ink = K.css('--ink2'), acc = K.css('--accent'), blu = K.css('--s1'), mut = K.css('--muted');
      const x = tAxis(R.N);
      ro.pf.set(P.f2(R.pf, 2));
      ro.thd.set(P.pct(R.thd, 0));
      if (ro.ipk) ro.ipk.set(P.f2(R.ipk, 1) + ' A / ' + P.f2(R.Irms, 2) + ' A');
      if (ro.cond) ro.cond.set(Math.round(R.cond) + '° of 180°');
      if (ro.df) ro.df.set(P.f2(R.df, 3));
      if (ro.cos) ro.cos.set(P.f2(R.cos, 3));
      if (mode === 'wave') {
        const ib = Math.max(2, K.niceMax(R.ipk * 1.1));
        K.plot(ctx, { x: 70, y: 34, w: cv.w - 90, h: 250 }, {
          xlim: [0, 20], ylim: [-360, 360], yticks: [[-325, '−325'], [0, '0'], [325, '325 V']],
          xticks: [0, 5, 10, 15, 20].map((v) => [v, '']),
          series: [{ x, y: R.vg, color: mut, width: 2, dash: [6, 5] }, { x, y: Array.from(R.vg, Math.abs), color: ink, width: 1.4, alpha: 0.5 }, { x, y: R.vc, color: blu, width: 3 }],
          title: 'Voltages', legend: [['v_g', mut, [6, 5]], ['|v_g|', ink], ['capacitor v_C', blu]],
        });
        if (S.k >= 1) {
          K.plot(ctx, { x: 70, y: 340, w: cv.w - 90, h: cv.h - 390 }, {
            xlim: [0, 20], ylim: [-ib, ib], yticks: [[-ib, '−' + ib], [0, '0'], [ib, ib + ' A']],
            xticks: [0, 5, 10, 15, 20].map((v) => [v, v + (v === 20 ? ' ms' : '')]),
            series: [{ x, y: R.ig, color: acc, width: 3 }, { x, y: Array.from(R.vg, (v) => (v / R.Vpk) * R.I1 * Math.SQRT2), color: mut, width: 1.6, dash: [5, 5] }],
            title: 'Line current i_g', legend: [['i_g', acc], ['same power as a resistor', mut, [5, 5]]],
          });
        }
      } else {
        const n = 21, vals = [], labs = [];
        for (let k = 1; k <= n; k += 2) { vals.push((R.amp[k] / R.amp[1]) * 100); labs.push(String(k)); }
        K.bars(ctx, { x: 70, y: 40, w: cv.w - 90, h: cv.h - 110 }, {
          n: vals.length, ylim: [0, 100], yticks: [0, 25, 50, 75, 100].map((v) => [v, v + ' %']),
          stack: [{ values: vals, color: (i) => (i === 0 ? ink : acc) }], labels: labs, maxBar: 54,
          top: vals.map((v, i) => (i ? Math.round(v) + '' : '')),
          title: 'Line-current harmonics, % of the fundamental', xlabel: 'harmonic order',
        });
      }
    }
    K.onTheme(draw);
    run();
    return { step(k) { S.k = k; draw(); } };
  };

  // ================= slide: IEC 61000-3-2 =================
  // Class A: absolute limits (A rms). Class D: mA/W for 75–600 W, never above the Class A values.
  const CLA = { 3: 2.3, 5: 1.14, 7: 0.77, 9: 0.4, 11: 0.33, 13: 0.21 };
  const CLD = { 3: 3.4, 5: 1.9, 7: 1.0, 9: 0.5, 11: 0.35 };
  const limA = (n) => CLA[n] || 0.15 * 15 / n;
  const limD = (n, Pw) => Math.min(limA(n), ((CLD[n] || 3.85 / n) * Pw) / 1000);
  P.limA = limA; P.limD = limD;
  SIMS.iec = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 340px';
    const cv = K.canvas(cfg.w || 1040, cfg.h || 600);
    const S = { P: 300, src: 'rect', cls: 'D' };
    const ro = { worst: K.readout('Worst harmonic / limit', 'big'), res: K.readout('Verdict'), i3: K.readout('3rd harmonic'), lim3: K.readout('Limit for the 3rd') };
    const sP = K.slider({ label: 'Input power', min: 75, max: 600, step: 5, value: S.P, fmt: (v) => v + ' W', onInput: (v) => { S.P = v; run(); } });
    const sg = K.seg({ label: 'Front end', value: S.src, options: [['rect', 'Diode bridge + C'], ['pfc', 'Boost PFC']], onChange: (v) => { S.src = v; run(); } });
    const sc = K.seg({ label: 'Limit class', value: S.cls, options: [['D', 'Class D (PC, TV)'], ['A', 'Class A']], onChange: (v) => { S.cls = v; draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sg.el, sc.el, sP.el,
      h('div', { class: 'ro-grid' }, ro.worst.el, ro.res.el, ro.i3.el, ro.lim3.el),
      h('div', { class: 'tiny' }, 'Harmonics as rms amperes at 230 V. Diode bridge: 330 µF/300 W scaled with power. Boost PFC: the average model of slide 11, f_c = 10 Hz.')));
    let amp = null;
    function run() {
      if (S.src === 'rect') {
        const r = P.rect({ P: S.P, C: (330e-6 * S.P) / 300 });
        amp = Array.from(r.amp, (a) => a / Math.SQRT2);
      } else {
        const r = window.PFC.avg ? window.PFC.avg({ P0: S.P, Vrms0: 230, fc: 10, C: (560e-6 * S.P) / 1000 + 100e-6, tEnd: 0.3 }) : null;
        amp = r ? Array.from(r.ss.amp, (a) => a / Math.SQRT2) : new Array(64).fill(0);
      }
      draw();
    }
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const ns = []; for (let n = 3; n <= 39; n += 2) ns.push(n);
      const lim = ns.map((n) => (S.cls === 'D' ? limD(n, S.P) : limA(n)));
      const val = ns.map((n) => amp[n] || 0);
      const ymax = K.niceMax(Math.max(...val, ...lim) * 1.1);
      const ratio = val.map((v, i) => v / lim[i]);
      let wi = 0; ratio.forEach((r, i) => { if (r > ratio[wi]) wi = i; });
      K.bars(ctx, { x: 76, y: 40, w: cv.w - 96, h: cv.h - 110 }, {
        n: ns.length, ylim: [0, ymax], yticks: [0, ymax / 2, ymax].map((v) => [v, v.toFixed(v < 1 ? 2 : 1) + ' A']),
        stack: [{ values: val, color: (i) => (ratio[i] > 1 ? K.css('--bad') : K.css('--good')) }],
        labels: ns.map((n) => (n <= 15 || n % 6 === 3 ? String(n) : '')), maxBar: 34, fill: 0.6,
        title: 'Odd current harmonics (bars) and the IEC 61000-3-2 limit (black ticks)', xlabel: 'harmonic order',
      });
      // limit ticks
      const slot = (cv.w - 96) / ns.length, Y = (v) => 40 + (cv.h - 110) - (v / ymax) * (cv.h - 110);
      ctx.strokeStyle = K.css('--ink'); ctx.lineWidth = 3;
      lim.forEach((l, i) => { const cx = 76 + slot * (i + 0.5); ctx.beginPath(); ctx.moveTo(cx - slot * 0.42, Y(Math.min(l, ymax))); ctx.lineTo(cx + slot * 0.42, Y(Math.min(l, ymax))); ctx.stroke(); });
      ro.worst.set('h' + ns[wi] + ': ' + Math.round(ratio[wi] * 100) + ' %');
      ro.res.set(ratio[wi] > 1 ? '<span class="pill bad">fails</span>' : '<span class="pill ok">passes</span>');
      ro.i3.set(val[0].toFixed(2) + ' A');
      ro.lim3.set(lim[0].toFixed(2) + ' A');
    }
    K.onTheme(draw);
    setTimeout(run, 0); // let sim-ctl.js load first
    return {};
  };

  // ================= slide: the ideal rectifier (resistor emulation) =================
  SIMS.ideal = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr';
    const cv = K.canvas(cfg.w || 860, cfg.h || 640);
    host.append(cv.el);
    const S = { k: 0 };
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const N = 400, x = tAxis(N), Vp = 325, Re = 52.9; // 1 kW at 230 V
      const vg = x.map((t) => Vp * Math.sin((K.TAU * t) / 20));
      const ig = vg.map((v) => v / Re);
      const p = vg.map((v, i) => v * ig[i]);
      const ink = K.css('--ink2'), acc = K.css('--accent'), mut = K.css('--muted'), blu = K.css('--s1');
      const hh = (cv.h - 120) / 3;
      K.plot(ctx, { x: 70, y: 30, w: cv.w - 90, h: hh - 20 }, { xlim: [0, 20], ylim: [-360, 360], yticks: [[-325, '−325'], [0, '0'], [325, '325 V']], xticks: [0, 5, 10, 15, 20].map((v) => [v, '']), series: [{ x, y: vg, color: ink, width: 2.6 }], title: 'v_g = V̂ sin ωt' });
      if (S.k >= 1) K.plot(ctx, { x: 70, y: 30 + hh + 20, w: cv.w - 90, h: hh - 20 }, { xlim: [0, 20], ylim: [-7, 7], yticks: [[-6.15, '−6.1'], [0, '0'], [6.15, '6.1 A']], xticks: [0, 5, 10, 15, 20].map((v) => [v, '']), series: [{ x, y: ig, color: acc, width: 3 }], title: 'i_g = v_g / R_e : same shape, same phase' });
      if (S.k >= 2) {
        const { Y } = K.plot(ctx, { x: 70, y: 30 + 2 * (hh + 20), w: cv.w - 90, h: hh - 20 }, {
          xlim: [0, 20], ylim: [0, 2200], yticks: [[0, '0'], [1000, '1 kW'], [2000, '2 kW']], xticks: [0, 5, 10, 15, 20].map((v) => [v, v + (v === 20 ? ' ms' : '')]),
          hlines: [{ v: 1000, color: blu, dash: [7, 5], width: 2, label: 'average P = V²_rms / R_e' }],
          series: [{ x, y: p, color: blu, width: 3 }], title: 'p(t) = v_g·i_g = P (1 − cos 2ωt)',
        });
        void Y;
      }
    }
    K.onTheme(draw);
    draw();
    return { step(k) { S.k = k; draw(); } };
  };

  // ================= slide: boost PFC duty cycle and inductor current =================
  SIMS.duty = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr ' + (cfg.col || 320) + 'px';
    const cv = K.canvas(cfg.w || 900, cfg.h || 620);
    const S = { Vrms: 230, L: 400e-6, Pout: 1000, V: 400, fsw: 65e3 };
    const ro = { d: K.readout('Duty cycle range'), ipk: K.readout('Peak inductor current'), rip: K.readout('Ripple Δi at the peak'), dcm: K.readout('Near the zero crossing') };
    const s1 = K.slider({ label: 'Line voltage', min: 90, max: 265, step: 1, value: S.Vrms, fmt: (v) => v + ' V', onInput: (v) => { S.Vrms = v; draw(); } });
    const s2 = K.slider({ label: 'Inductance', min: 100, max: 1500, step: 10, value: S.L * 1e6, fmt: (v) => v + ' µH', onInput: (v) => { S.L = v * 1e-6; draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, s1.el, s2.el,
      h('div', { class: 'ro-grid' }, ro.d.el, ro.ipk.el, ro.rip.el, ro.dcm.el),
      h('div', { class: 'tiny' }, '1 kW, V = 400 V, f_sw = 65 kHz. The ripple height is true; the switching is drawn 40× slower so the triangles are visible.')));
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const Vp = Math.SQRT2 * S.Vrms, Ipk = (2 * S.Pout) / Vp, V = S.V;
      const ink = K.css('--ink2'), acc = K.css('--accent'), mut = K.css('--muted'), blu = K.css('--s1');
      // ripple-drawing with a slowed carrier: 26 periods per half cycle
      const NP = 26, xs = [], ys = [], xa = [], ya = [], xd = [], yd = [];
      let dcmZone = 0;
      for (let k = 0; k < NP; k++) {
        const t0 = (k / NP) * 10, t1 = ((k + 1) / NP) * 10, tm = (t0 + t1) / 2;
        const vg = Vp * Math.abs(Math.sin((K.TAU * tm) / 20)), d = 1 - vg / V;
        const iav = Ipk * Math.abs(Math.sin((K.TAU * tm) / 20));
        const di = (vg * d) / (S.L * S.fsw);
        let lo = iav - di / 2, hi = iav + di / 2;
        if (lo < 0) { dcmZone = Math.max(dcmZone, tm < 5 ? tm : 10 - tm); lo = 0; }
        xs.push(t0, t0 + d * (t1 - t0), t1); ys.push(lo, hi, lo);
      }
      for (let i = 0; i <= 200; i++) { const t = (i / 200) * 10, s = Math.abs(Math.sin((K.TAU * t) / 20)); xa.push(t); ya.push(Ipk * s); xd.push(t); yd.push(1 - (Vp * s) / V); }
      const imax = K.niceMax(Ipk * 1.45);
      K.plot(ctx, { x: 70, y: 34, w: cv.w - 90, h: 330 }, {
        xlim: [0, 10], ylim: [0, imax], yticks: [0, imax / 2, imax].map((v) => [v, v.toFixed(0) + (v === imax ? ' A' : '')]),
        xticks: [0, 2.5, 5, 7.5, 10].map((v) => [v, '']),
        series: [{ x: xs, y: ys, color: acc, width: 1.8 }, { x: xa, y: ya, color: ink, width: 2.6, dash: [7, 5] }],
        title: 'Inductor current over one half line cycle', legend: [['i_L', acc], ['reference ∝ |v_g|', ink, [7, 5]]],
      });
      K.plot(ctx, { x: 70, y: 420, w: cv.w - 90, h: cv.h - 470 }, {
        xlim: [0, 10], ylim: [0, 1], yticks: [[0, '0'], [0.5, '0.5'], [1, '1']], xticks: [0, 2.5, 5, 7.5, 10].map((v) => [v, v + (v === 10 ? ' ms' : '')]),
        series: [{ x: xd, y: yd, color: blu, width: 3 }], title: 'd(t) = 1 − |v_g(t)| / V',
      });
      const dmin = 1 - Vp / V;
      ro.d.set(dmin > 0 ? P.f2(dmin, 2) + ' … 1' : '<span class="pill bad">V̂ > V: no boost</span>');
      const dpk = (Vp * Math.max(0, dmin)) / (S.L * S.fsw);
      ro.ipk.set(P.f2(Ipk + dpk / 2, 1) + ' A');
      ro.rip.set(P.f2(dpk, 2) + ' A (' + Math.round((100 * dpk) / Ipk) + ' %)');
      ro.dcm.set(dcmZone > 0 ? 'DCM for ' + (dcmZone).toFixed(1) + ' ms' : 'CCM all the way');
    }
    K.onTheme(draw);
    draw();
    return {};
  };

  // ================= slide: 2ω power and the DC-link capacitor =================
  SIMS.ripple = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1000, cfg.h || 620);
    const S = { P: 1000, C: 560e-6, V: 400, Vmin: 300, k: 0 };
    const ro = { dv: K.readout('Ripple ΔV<sub>pp</sub> = P / (ωCV)', 'big'), hold: K.readout('Hold-up 400 → 300 V'), w: K.readout('Energy swing per half cycle') };
    const sP = K.slider({ label: 'Power', min: 200, max: 3000, step: 50, value: S.P, fmt: (v) => v + ' W', onInput: (v) => { S.P = v; draw(); } });
    const sC = K.slider({ label: 'C', min: 100, max: 1500, step: 10, value: S.C * 1e6, fmt: (v) => v + ' µF', onInput: (v) => { S.C = v * 1e-6; draw(); } });
    const holdBox = h('div', { 'data-step': 1 }, ro.hold.el);
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sP.el, sC.el,
      h('div', { class: 'ro-grid' }, ro.dv.el, ro.w.el, holdBox),
      h('div', { class: 'tiny' }, 'Constant-power load (the DC-DC stage after the PFC); V = 400 V.')));
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const N = 400, x = [], pin = [], vo = [];
      const dv = S.P / (W * S.C * S.V);
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * 40; x.push(t);
        const th = (W * t) / 1000;
        pin.push(S.P * (1 - Math.cos(2 * th)));
        vo.push(S.V - (S.P / (2 * W * S.C * S.V)) * Math.sin(2 * th)); // ∫(p_in − P) / (C V)
      }
      const ink = K.css('--ink2'), acc = K.css('--accent'), blu = K.css('--s1'), mut = K.css('--muted');
      const pm = K.niceMax(2.2 * S.P);
      const { X, Y } = K.plot(ctx, { x: 80, y: 34, w: cv.w - 100, h: 250 }, {
        xlim: [0, 40], ylim: [0, pm], yticks: [0, pm / 2, pm].map((v) => [v, v >= 1000 ? v / 1000 + ' kW' : v + ' W']), xticks: [0, 10, 20, 30, 40].map((v) => [v, '']), ylabelOff: 60,
        hlines: [{ v: S.P, color: ink, width: 2.4, label: 'p_out = P (constant)' }],
        series: [{ x, y: pin, color: acc, width: 3 }], title: 'Input power p_in = P (1 − cos 2ωt)', legend: [['p_in', acc], ['p_out', ink]],
      });
      // shade the surplus (charging) and deficit (discharging) areas
      ctx.save(); ctx.globalAlpha = 0.16;
      for (let i = 0; i < N; i++) {
        ctx.fillStyle = pin[i] > S.P ? K.css('--good') : K.css('--bad');
        ctx.fillRect(X(x[i]), Math.min(Y(pin[i]), Y(S.P)), X(x[i + 1]) - X(x[i]) + 0.5, Math.abs(Y(pin[i]) - Y(S.P)));
      }
      ctx.restore();
      const span = Math.max(4, dv * 0.75);
      K.plot(ctx, { x: 80, y: 340, w: cv.w - 100, h: cv.h - 390 }, {
        xlim: [0, 40], ylim: [S.V - span, S.V + span], yticks: [[S.V - dv / 2, (S.V - dv / 2).toFixed(1)], [S.V, '400 V'], [S.V + dv / 2, (S.V + dv / 2).toFixed(1)]],
        xticks: [0, 10, 20, 30, 40].map((v) => [v, v + (v === 40 ? ' ms' : '')]), ylabelOff: 60,
        series: [{ x, y: vo, color: blu, width: 3 }], title: 'DC-link voltage: the capacitor absorbs the difference (100 Hz)',
      });
      ro.dv.set(P.f2(dv, 1) + ' V (' + P.f2((100 * dv) / S.V, 1) + ' %)');
      ro.w.set(P.f2(S.P / W, 2) + ' J');
      ro.hold.set(P.f2((1000 * S.C * (S.V * S.V - S.Vmin * S.Vmin)) / (2 * S.P), 1) + ' ms');
    }
    K.onTheme(draw);
    draw();
    return { step(k) { S.k = k; holdBox.classList.toggle('shown', k >= 1); } };
  };
})();
