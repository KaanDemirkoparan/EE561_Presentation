/* sim-ctl.js — Part C: average current-mode control of a boost PFC.
   Average model, one value per switching period is not needed: the current loop is taken as ideal
   (i_L follows i_ref), which is true below its bandwidth (a few kHz). What is modelled:
     i_ref = 2u·|v_g| / V̂_est²      (multiplier; V̂_est from the feedforward filter, or fixed at 230 V without it)
     C v dv/dt = |v_g| i_L − P_load  (energy balance, constant-power load)
     u = K_p e + K_i ∫e,  e = V_ref − v (voltage-loop PI, crossover f_c, zero at f_c/4)
   With this scaling u is the average input power in watts. */
(function () {
  'use strict';
  const { h } = K;
  const F = 50, W = K.TAU * F, T = 1 / F, NS = 512, VNOM = 230;
  const P = (window.PFC = window.PFC || {});

  P.avg = function (o) {
    const C = o.C || 560e-6, V0 = o.Vref || 400, dt = T / NS, tEnd = o.tEnd || 0.5;
    const wc = K.TAU * o.fc, Kp = wc * C * V0, Ki = (Kp * wc) / 4;
    const ff = o.ff !== false, tau = 0.03;
    let Vrms = o.Vrms0 || 230, Pl = o.P0, Vff = Vrms;
    const est0 = ff ? Vrms : VNOM;
    let v = V0, I = Pl * Math.pow(est0 / Vrms, 2), ovp = false;
    const umax = 6 * (o.Pmax || o.P0);
    const n = Math.round(tEnd / dt), dec = o.dec || 8;
    const out = { t: [], v: [], ig: [], u: [] };
    const ev = (o.events || []).slice().sort((a, b) => a.t - b.t);
    let evi = 0, tFirst = ev.length ? ev[0].t : tEnd;
    let ss = null, buf = { vg: new Float64Array(NS), ig: new Float64Array(NS) };
    for (let k = 0; k < n; k++) {
      const t = k * dt;
      while (evi < ev.length && t >= ev[evi].t) { if (ev[evi].P != null) Pl = ev[evi].P; if (ev[evi].Vrms != null) Vrms = ev[evi].Vrms; evi++; }
      const vg = Math.SQRT2 * Vrms * Math.sin(W * t);
      const e = V0 - v;
      I = K.clamp(I + Ki * e * dt, 0, umax);
      const u = K.clamp(Kp * e + I, 0, umax);
      const Vest = Math.SQRT2 * (ff ? Vff : VNOM);
      let iL = (2 * u * Math.abs(vg)) / (Vest * Vest);
      iL = Math.min(iL, o.Ilim || 40);
      if (v > 1.08 * V0) ovp = true; else if (v < 1.04 * V0) ovp = false; // over-voltage protection: stop switching
      if (ovp) iL = 0;
      v += ((Math.abs(vg) * iL - Pl) / (C * v)) * dt;
      Vff += ((Vrms - Vff) * dt) / tau;
      const ig = Math.sign(vg) * iL;
      // last full cycle before the first event (or the end) is the steady state
      const kk = k % NS;
      buf.vg[kk] = vg; buf.ig[kk] = ig;
      if (kk === NS - 1 && t + dt <= tFirst + 1e-9) ss = { vg: Float64Array.from(buf.vg), ig: Float64Array.from(buf.ig) };
      if (k % dec === 0) { out.t.push(t * 1000); out.v.push(v); out.ig.push(ig); out.u.push(u); }
    }
    if (ss) Object.assign(ss, P.stats(ss.vg, ss.ig));
    out.ss = ss;
    // ripple and step response numbers
    let vmin = Infinity, vmax = -Infinity, rmin = Infinity, rmax = -Infinity;
    for (let i = 0; i < out.t.length; i++) {
      const tt = out.t[i] / 1000;
      if (tt > tFirst) { vmin = Math.min(vmin, out.v[i]); vmax = Math.max(vmax, out.v[i]); }
      else if (tt > tFirst - 2 * T) { rmin = Math.min(rmin, out.v[i]); rmax = Math.max(rmax, out.v[i]); }
    }
    out.vmin = vmin; out.vmax = vmax; out.ripple = rmax - rmin;
    return out;
  };

  const logF = (v) => Math.pow(10, v);

  // ================= slide: the voltage-loop bandwidth trade-off =================
  SIMS.vloop = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1060, cfg.h || 640);
    const S = { fc: 10, k: 0 };
    const ro = { h3: K.readout('3rd harmonic of i_g', 'big'), thd: K.readout('THD of i_g'), pf: K.readout('Power factor'), dip: K.readout('Dip after the load step') };
    const sF = K.slider({ label: 'Voltage-loop crossover f<sub>c</sub>', min: Math.log10(2), max: Math.log10(80), step: 0.01, value: 1, fmt: (v) => logF(v).toFixed(logF(v) < 10 ? 1 : 0) + ' Hz', onInput: (v) => { S.fc = logF(v); run(); } });
    const dipBox = h('div', { 'data-step': 1 }, ro.dip.el);
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sF.el,
      h('div', { class: 'ro-grid' }, ro.h3.el, ro.thd.el, ro.pf.el, dipBox),
      h('div', { class: 'tiny' }, '230 V, 1 kW, 560 µF, V = 400 V. Ideal current loop. Click: load step 50 % → 100 % at t = 300 ms.')));
    let R;
    function run() {
      R = P.avg({ P0: S.k >= 1 ? 500 : 1000, Pmax: 1000, Vrms0: 230, fc: S.fc, tEnd: 0.6, events: S.k >= 1 ? [{ t: 0.3, P: 1000 }] : [] });
      draw();
    }
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const ink = K.css('--ink2'), acc = K.css('--accent'), blu = K.css('--s1'), mut = K.css('--muted');
      const lo = Math.min(370, Math.floor((R.vmin - 5) / 10) * 10);
      K.plot(ctx, { x: 70, y: 34, w: cv.w - 90, h: 250 }, {
        xlim: [100, 600], ylim: [lo, 420], yticks: [[lo, String(lo)], [400, '400 V'], [420, '']],
        xticks: [100, 200, 300, 400, 500, 600].map((v) => [v, v + (v === 600 ? ' ms' : '')]),
        hlines: [{ v: 400, color: mut, dash: [5, 5] }],
        series: [{ x: R.t, y: R.v, color: blu, width: 2.4 }], title: 'Output voltage v (100 Hz ripple' + (S.k >= 1 ? ', then the load step)' : ')'),
      });
      // steady-state line current over two cycles vs the ideal sine
      const ss = R.ss, n = ss.ig.length, xs = [], ys = [], yr = [];
      for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) { xs.push(((c * n + i) / n) * 20); ys.push(ss.ig[i]); yr.push((ss.vg[i] / (Math.SQRT2 * 230)) * ss.I1 * Math.SQRT2); }
      const im = K.niceMax(ss.ipk * 1.15);
      K.plot(ctx, { x: 70, y: 350, w: cv.w - 90, h: cv.h - 400 }, {
        xlim: [0, 40], ylim: [-im, im], yticks: [[-im, '−' + im], [0, '0'], [im, im + ' A']], xticks: [0, 10, 20, 30, 40].map((v) => [v, v + (v === 40 ? ' ms' : '')]),
        series: [{ x: xs, y: yr, color: mut, width: 2, dash: [6, 5] }, { x: xs, y: ys, color: acc, width: 3 }],
        title: 'Line current in steady state (' + (S.k >= 1 ? '500 W' : '1 kW') + ')', legend: [['i_g', acc], ['pure sine', mut, [6, 5]]],
      });
      const a = ss.amp;
      ro.h3.set(P.pct(a[3] / a[1], 1));
      ro.thd.set(P.pct(ss.thd, 1));
      ro.pf.set(P.f2(ss.pf, 4));
      ro.dip.set(Math.round(400 - R.vmin) + ' V (min ' + Math.round(R.vmin) + ' V)');
    }
    K.onTheme(draw);
    run();
    return { step(k) { S.k = k; run(); } };
  };

  // ================= slide: input-voltage feedforward =================
  SIMS.ff = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1060, cfg.h || 640);
    const S = { dir: 'down', show: 'off' };
    const ro = { on: K.readout('With feedforward'), off: K.readout('Without feedforward'), why: K.readout('Loop gain without FF') };
    const sd = K.seg({ label: 'Line step at t = 200 ms', value: S.dir, options: [['down', '230 → 115 V'], ['up', '115 → 230 V']], onChange: (v) => { S.dir = v; run(); } });
    const ss = K.seg({ label: 'Line current shown', value: S.show, options: [['off', 'without FF'], ['on', 'with FF']], onChange: (v) => { S.show = v; draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sd.el, ss.el,
      h('div', { class: 'ro-grid' }, ro.on.el, ro.off.el, ro.why.el),
      h('div', { class: 'tiny' }, '500 W, f_c = 10 Hz (designed at 230 V), 560 µF. Feedforward = 1/V²_rms from a 30 ms filter. Over-voltage protection stops switching above 432 V.')));
    let A, B;
    function run() {
      const v0 = S.dir === 'down' ? 230 : 115, v1 = S.dir === 'down' ? 115 : 230;
      const base = { P0: 500, Pmax: 500, Vrms0: v0, fc: 10, tEnd: 0.8, dec: 4, events: [{ t: 0.2, Vrms: v1 }] };
      A = P.avg(Object.assign({ ff: true }, base));
      B = P.avg(Object.assign({ ff: false }, base));
      draw();
    }
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const acc = K.css('--accent'), blu = K.css('--s1'), mut = K.css('--muted'), ink = K.css('--ink2');
      const lo = Math.min(330, Math.floor(Math.min(A.vmin, B.vmin) / 10) * 10 - 10), hi = Math.max(440, Math.ceil(Math.max(A.vmax, B.vmax) / 10) * 10 + 10);
      K.plot(ctx, { x: 70, y: 34, w: cv.w - 90, h: 270 }, {
        xlim: [100, 800], ylim: [lo, hi], yticks: [[lo, String(lo)], [400, '400 V'], [hi, String(hi)]],
        xticks: [100, 200, 300, 400, 500, 600, 700, 800].map((v) => [v, '']),
        hlines: [{ v: 432, color: K.css('--bad'), dash: [4, 5], label: 'OVP' }],
        series: [{ x: B.t, y: B.v, color: acc, width: 2.4 }, { x: A.t, y: A.v, color: blu, width: 2.4 }],
        title: 'Output voltage', legend: [['without FF', acc], ['with FF', blu]],
      });
      const R = S.show === 'on' ? A : B;
      const im = K.niceMax(Math.max(...R.ig.map(Math.abs)) * 1.05);
      K.plot(ctx, { x: 70, y: 370, w: cv.w - 90, h: cv.h - 420 }, {
        xlim: [100, 800], ylim: [-im, im], yticks: [[-im, '−' + im], [0, '0'], [im, im + ' A']],
        xticks: [100, 200, 300, 400, 500, 600, 700, 800].map((v) => [v, v + (v === 800 ? ' ms' : '')]),
        series: [{ x: R.t, y: R.ig, color: S.show === 'on' ? blu : acc, width: 1.2 }], title: 'Line current i_g ' + (S.show === 'on' ? 'with' : 'without') + ' feedforward',
      });
      const fmt = (r) => (S.dir === 'down' ? 'dips to ' + Math.round(r.vmin) + ' V' : 'peaks at ' + Math.round(r.vmax) + ' V');
      ro.on.set(fmt(A));
      ro.off.set(fmt(B));
      ro.why.set(S.dir === 'down' ? '÷ 4 at 115 V: f<sub>c</sub> ≈ 2.5 Hz' : '× 4 at 230 V vs 115 V design');
    }
    K.onTheme(draw);
    run();
    return {};
  };
})();
