/* sim-topo.js — schematics (boost PFC, totem pole), operating modes, design calculator,
   conduction-loss comparison, reverse-recovery loss and the totem-pole zero crossing. */
(function () {
  'use strict';
  const { h, s } = K;
  const P = (window.PFC = window.PFC || {});

  // ---------- schematic primitives (SVG) ----------
  const G = {
    wire: (pts, cls) => s('polyline', { class: cls || 'wire', points: K.pts(pts) }),
    dot: (x, y) => s('circle', { class: 'dot', cx: x, cy: y, r: 5 }),
    text: (x, y, t, cls, anchor) => s('text', { x, y, class: cls || 'lbl', 'text-anchor': anchor || 'middle', 'dominant-baseline': 'middle', text: t }),
    indH(x1, x2, y) { // inductor, four humps
      const n = 4, r = (x2 - x1) / (2 * n);
      let d = 'M' + x1 + ' ' + y;
      for (let i = 0; i < n; i++) d += ' a' + r + ' ' + r + ' 0 0 1 ' + 2 * r + ' 0';
      return s('path', { class: 'wire', d });
    },
    capV(x, y1, y2) {
      const m = (y1 + y2) / 2;
      return s('g', { class: 'cap' }, G.wire([[x, y1], [x, m - 8]]), G.wire([[x, m + 8], [x, y2]]),
        s('line', { class: 'plate', x1: x - 22, y1: m - 8, x2: x + 22, y2: m - 8 }), s('line', { class: 'plate', x1: x - 22, y1: m + 8, x2: x + 22, y2: m + 8 }));
    },
    resV(x, y1, y2) {
      const m = (y1 + y2) / 2, pts = [[x, y1], [x, m - 36]];
      for (let i = 0; i < 6; i++) pts.push([x + (i % 2 ? -12 : 12), m - 30 + i * 12]);
      pts.push([x, m + 36], [x, y2]);
      return G.wire(pts);
    },
    diodeH(x1, x2, y) { // pointing right (anode left)
      const m = (x1 + x2) / 2;
      return s('g', { class: 'dev' }, G.wire([[x1, y], [m - 14, y]]), G.wire([[m + 14, y], [x2, y]]),
        s('polygon', { class: 'dtri', points: K.pts([[m - 14, y - 15], [m - 14, y + 15], [m + 14, y]]) }), s('line', { class: 'dio', x1: m + 14, y1: y - 15, x2: m + 14, y2: y + 15 }));
    },
    mosV(x, y1, y2, o) { // n-channel, drain on top; o.body draws the body diode
      const m = (y1 + y2) / 2, g = s('g', { class: 'dev' });
      g.append(G.wire([[x, y1], [x, m - 18], [x - 16, m - 18]]), G.wire([[x - 16, m + 18], [x, m + 18], [x, y2]]));
      g.append(s('line', { class: 'body chan', x1: x - 16, y1: m - 26, x2: x - 16, y2: m + 26 }));
      g.append(s('line', { class: 'body', x1: x - 28, y1: m - 20, x2: x - 28, y2: m + 20 }), s('line', { class: 'body', x1: x - 28, y1: m, x2: x - 48, y2: m }));
      g.append(s('circle', { class: 'gate', cx: x - 52, cy: m, r: 7 }));
      if (o && o.body) {
        g.append(G.wire([[x, m - 32], [x + 26, m - 32], [x + 26, m - 10]]), G.wire([[x + 26, m + 10], [x + 26, m + 32], [x, m + 32]]));
        g.append(s('polygon', { class: 'dtri', points: K.pts([[x + 16, m + 10], [x + 36, m + 10], [x + 26, m - 8]]) }), s('line', { class: 'dio', x1: x + 16, y1: m - 9, x2: x + 36, y2: m - 9 }));
      }
      if (o && o.label) g.append(G.text(x + (o.body ? 46 : 18), m, o.label, 'lbl', 'start'));
      return g;
    },
    src(x, y, r) {
      return s('g', null, s('circle', { cx: x, cy: y, r, class: 'term', style: 'fill:var(--paper)' }),
        s('path', { class: 'wire', d: 'M' + (x - r * 0.55) + ' ' + y + ' q' + r * 0.27 + ' ' + -r * 0.6 + ' ' + r * 0.55 + ' 0 t' + r * 0.55 + ' 0' }));
    },
    arrowDefs() {
      return s('defs', null, s('marker', { id: 'arrh', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--flow)' })));
    },
  };
  P.G = G;

  // ================= boost PFC schematic =================
  SIMS.boostsch = function (host) {
    const svg = s('svg', { class: 'sch', viewBox: '0 0 800 360' });
    svg.append(G.arrowDefs());
    // source loop to the bridge
    svg.append(G.wire([[70, 166], [70, 110], [200, 110], [200, 144]]), G.wire([[70, 234], [70, 290], [200, 290], [200, 256]]));
    svg.append(G.src(70, 200, 34), G.text(22, 200, 'v_g', 'lbl'));
    // bridge symbol: rotated square with a diode inside
    svg.append(s('rect', { x: 160, y: 160, width: 80, height: 80, transform: 'rotate(45 200 200)', class: 'wire', style: 'fill:var(--paper)' }));
    svg.append(s('polygon', { class: 'dtri', points: K.pts([[188, 188], [188, 212], [212, 200]]), style: 'stroke:var(--ink2)' }), s('line', { class: 'dio', x1: 212, y1: 187, x2: 212, y2: 213, style: 'stroke:var(--ink2)' }));
    // DC side
    svg.append(G.wire([[144, 200], [120, 200], [120, 320], [700, 320]]));
    svg.append(G.wire([[256, 200], [290, 200]]), G.indH(290, 390, 200), G.wire([[390, 200], [450, 200]]));
    svg.append(G.text(340, 172, 'L', 'lbl'), G.text(272, 228, '|v_g|', 'lbl sm'));
    svg.append(s('path', { d: 'M300 236 L380 236', stroke: 'var(--flow)', 'stroke-width': 3, 'marker-end': 'url(#arrh)' }), G.text(340, 256, 'i_L', 'lbl'));
    svg.append(G.mosV(450, 200, 320, { label: 'S' }), G.dot(450, 200));
    svg.append(G.diodeH(450, 560, 200), G.text(505, 170, 'D', 'lbl'));
    svg.append(G.wire([[560, 200], [700, 200]]), G.dot(600, 200), G.dot(600, 320), G.capV(600, 200, 320), G.text(642, 260, 'C', 'lbl'));
    svg.append(G.resV(700, 200, 320), G.text(740, 260, 'load', 'lbl sm'));
    svg.append(G.text(760, 200, '+ V', 'lbl', 'start'));
    host.append(svg);
    return {};
  };

  // ================= operating modes: CCM / CrCM / DCM =================
  SIMS.modes = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1020, cfg.h || 460);
    const S = { m: 'ccm', Vrms: 230 };
    const ro = { pk: K.readout('Peak current / peak of the average'), f: K.readout('Switching frequency'), thd: K.readout('Average-current THD') };
    const sg = K.seg({ label: 'Mode', value: S.m, options: [['ccm', 'CCM'], ['crcm', 'CrCM'], ['dcm', 'DCM']], onChange: (v) => { S.m = v; draw(); } });
    const sv = K.slider({ label: 'Line voltage', min: 90, max: 265, step: 1, value: S.Vrms, fmt: (v) => v + ' V', onInput: (v) => { S.Vrms = v; draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sg.el, sv.el, h('div', { class: 'ro-grid' }, ro.pk.el, ro.f.el, ro.thd.el),
      h('div', { class: 'tiny' }, 'Same average power in all three; V = 400 V. Switching drawn slowed down.')));
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const V = 400, Vp = Math.SQRT2 * S.Vrms, Ip = 1; // per-unit line current
      const xs = [], ys = [], xa = [], ya = [], xr = [], yr = [];
      const sinAt = (t) => Math.abs(Math.sin((Math.PI * t) / 10));
      let thd = 0, kpk = 0, ftxt = '';
      if (S.m === 'ccm') {
        const NP = 24;
        for (let k = 0; k < NP; k++) {
          const t0 = (k / NP) * 10, t1 = ((k + 1) / NP) * 10, tm = (t0 + t1) / 2, vg = Vp * sinAt(tm), d = 1 - vg / V;
          const ia = Ip * sinAt(tm), di = 0.25 * Ip * (vg * d) / (Vp * Math.max(0.05, 1 - Vp / V));
          xs.push(t0, t0 + d * (t1 - t0), t1); ys.push(Math.max(0, ia - di / 2), ia + di / 2, Math.max(0, ia - di / 2));
        }
        kpk = 1.125; ftxt = 'fixed, 50–150 kHz'; thd = 0;
      } else if (S.m === 'crcm') {
        // constant on-time: i_pk = v_g t_on / L = 2 i_avg; t_off = i_pk L / (V − v_g)
        const Tpk = 10 / 18, ton = Tpk * (V - Vp) / V; // period at the line peak
        let t = 0;
        while (t < 10) {
          const vg = Vp * sinAt(t + ton / 2), ipk = 2 * Ip * sinAt(t + ton / 2), toff = (ton * vg) / (V - vg);
          xs.push(t, t + ton, t + ton + toff); ys.push(0, ipk, 0);
          t += ton + toff;
        }
        kpk = 2; ftxt = '× ' + (V / (V - Vp)).toFixed(1) + ' from peak to zero crossing'; thd = 0;
      } else {
        // fixed f and d: i_avg = i_pk·d·V / (2(V − v_g)) with i_pk ∝ v_g, so i_avg ∝ s / (V − V̂ s): not a sine
        const NP = 24, Tsw = 10 / NP, d = 0.95 * (V - Vp) / V;
        let num = 0, den = 0;
        for (let i = 1; i < 400; i++) { const x = sinAt((i / 400) * 10); num += x * x; den += (x * x) / (V - Vp * x); }
        const c = (Ip * num) / den; // same average power as the ideal sine
        for (let k = 0; k < NP; k++) {
          const t0 = k * Tsw, tm = t0 + Tsw / 2, sm = sinAt(tm), vg = Vp * sm;
          const ipk = (2 * c * sm) / (d * V), toff = (d * Tsw * vg) / (V - vg);
          xs.push(t0, t0 + d * Tsw, t0 + d * Tsw + toff, t0 + Tsw); ys.push(0, ipk, 0, 0);
        }
        ftxt = 'fixed f and fixed d';
        P._dcmC = c;
      }
      const avgAt = (t) => (S.m === 'dcm' ? (P._dcmC * sinAt(t)) / (V - Vp * sinAt(t)) : Ip * sinAt(t));
      let ymax = 0; for (const y of ys) ymax = Math.max(ymax, y);
      if (S.m === 'dcm') {
        let mx = 0; for (let i = 0; i <= 200; i++) mx = Math.max(mx, avgAt((i / 200) * 10));
        kpk = ymax / mx;
        const n = 512, sig = new Float64Array(n);
        for (let i = 0; i < n; i++) { const th = (i / n) * K.TAU, x = Math.abs(Math.sin(th)); sig[i] = Math.sign(Math.sin(th)) * (x / (V - Vp * x)); }
        thd = K.thd(K.harmonics(sig), 50);
      }
      for (let i = 0; i <= 200; i++) { const t = (i / 200) * 10; xa.push(t); ya.push(avgAt(t)); xr.push(t); yr.push(Ip * sinAt(t)); }
      const top = Math.max(2.2, ymax * 1.1);
      const acc = K.css('--accent'), ink = K.css('--ink2'), mut = K.css('--muted');
      K.plot(ctx, { x: 60, y: 34, w: cv.w - 80, h: cv.h - 84 }, {
        xlim: [0, 10], ylim: [0, top], yticks: [[0, '0'], [1, '1'], [2, '2']], xticks: [0, 2.5, 5, 7.5, 10].map((v) => [v, v + (v === 10 ? ' ms' : '')]),
        series: [{ x: xs, y: ys, color: acc, width: 1.6 }, { x: xr, y: yr, color: mut, width: 2, dash: [6, 5] }, { x: xa, y: ya, color: ink, width: 3 }],
        title: 'Inductor current over one half line cycle (per unit of the ideal peak)', legend: [['i_L', acc], ['average over a period', ink], ['ideal sine', mut, [6, 5]]],
      });
      ro.pk.set(S.m === 'dcm' ? '≈ ' + kpk.toFixed(1) + ' ×' : kpk.toFixed(S.m === 'ccm' ? 2 : 0) + ' ×' + (S.m === 'ccm' ? ' (25 % ripple)' : ''));
      ro.f.set(ftxt);
      ro.thd.set(S.m === 'dcm' ? P.pct(thd, 1) + ' (needs shaping)' : '≈ 0 (ideal)');
    }
    K.onTheme(draw);
    draw();
    return {};
  };

  // ================= design calculator =================
  SIMS.design = function (host) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '420px 1fr';
    const S = { P: 1000, Vmin: 90, fsw: 65, r: 25, th: 10, Vh: 300 };
    const V = 400, eta = 0.95;
    const sl = [
      ['P', 'Output power', 300, 3000, 50, (v) => v + ' W'],
      ['Vmin', 'Minimum line', 85, 200, 1, (v) => v + ' V<sub>rms</sub>'],
      ['fsw', 'Switching freq.', 30, 150, 1, (v) => v + ' kHz'],
      ['r', 'Ripple Δi / Î', 10, 50, 1, (v) => v + ' %'],
      ['th', 'Hold-up time', 0, 20, 0.5, (v) => v + ' ms'],
      ['Vh', 'Lowest V in hold-up', 250, 360, 5, (v) => v + ' V'],
    ].map(([k, lab, mn, mx, st, fmt]) => K.slider({ label: lab, min: mn, max: mx, step: st, value: S[k], fmt, onInput: (v) => { S[k] = v; calc(); } }));
    const out = h('div', { class: 'dcalc' });
    host.append(h('div', { class: 'sim-col', style: { justifyContent: 'center', gap: '12px' } }, sl.map((x) => x.el),
      h('div', { class: 'tiny' }, 'V = 400 V, η = 95 %. Worst case for the inductor: low line, at the line peak.')), out);
    function row(lbl, eq, val, step) { return h('div', { class: 'drow', 'data-step': step || null }, h('div', { class: 'dl', html: lbl }), h('div', { class: 'de', html: eq }), h('div', { class: 'dv', html: val })); }
    function calc() {
      const Pin = S.P / eta, Irms = Pin / S.Vmin, Ipk = Math.SQRT2 * Irms, Vp = Math.SQRT2 * S.Vmin;
      const di = (S.r / 100) * Ipk, L = (Vp * (1 - Vp / V)) / (di * S.fsw * 1e3);
      const Ch = (2 * S.P * S.th * 1e-3) / (V * V - S.Vh * S.Vh), dV = 0.05 * V, Cr = S.P / (K.TAU * 50 * V * dV);
      const Pbr = 2 * 0.9 * (2 * Math.SQRT2 / Math.PI) * Irms;
      out.replaceChildren(
        row('Line current', 'I<sub>rms</sub> = P / (η V<sub>min</sub>),  Î = √2 I<sub>rms</sub>', Irms.toFixed(1) + ' A, ' + Ipk.toFixed(1) + ' A'),
        row('Inductor', 'L = V̂ (1 − V̂/V) / (Δi · f<sub>sw</sub>)', Math.round(L * 1e6) + ' µH', 0),
        row('Inductor peak', 'Î + Δi/2  (saturation rating)', (Ipk + di / 2).toFixed(1) + ' A'),
        row('Hold-up', 'C ≥ 2 P t<sub>h</sub> / (V² − V<sub>h</sub>²)', Math.round(Ch * 1e6) + ' µF'),
        row('Ripple (±2.5 %)', 'C ≥ P / (ω V ΔV<sub>pp</sub>)', Math.round(Cr * 1e6) + ' µF'),
        row('Choose', 'the larger of the two', '<b>' + Math.round(Math.max(Ch, Cr) * 1e6) + ' µF</b>'),
        row('Bridge loss', '2 · 0.9 V · I<sub>avg</sub> at low line', Pbr.toFixed(1) + ' W (' + ((100 * Pbr) / S.P).toFixed(1) + ' %)'),
      );
    }
    calc();
    return {};
  };

  // ================= conduction loss: conventional vs bridgeless =================
  SIMS.bridge = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1000, cfg.h || 560);
    const S = { Vac: 115 };
    const ro = { c: K.readout('Conventional'), b: K.readout('Dual-boost bridgeless'), t: K.readout('Totem pole (GaN)') };
    const sv = K.slider({ label: 'Line voltage', min: 90, max: 265, step: 1, value: S.Vac, fmt: (v) => v + ' V', onInput: (v) => { S.Vac = v; draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sv.el, h('div', { class: 'ro-grid' }, ro.c.el, ro.b.el, ro.t.el),
      h('div', { class: 'tiny' }, '1 kW, V = 400 V. Conduction loss only, illustrative hot values: bridge diode 0.8 V + 10 mΩ, Si boost MOSFET 90 mΩ, SiC boost diode 1.2 V, slow-leg Si MOSFET 40 mΩ, GaN 70 mΩ.')));
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const Pw = 1000, V = 400, Irms = Pw / (0.97 * S.Vac), Iavg = (2 * Math.SQRT2 / Math.PI) * Irms, Vp = Math.SQRT2 * S.Vac;
      const I2sw = Irms * Irms * (1 - (8 * Vp) / (3 * Math.PI * V)), Io = Pw / V;
      const drop = (Vf, rd) => Vf * Iavg + rd * Irms * Irms;
      const L = {
        c: [2 * drop(0.8, 0.01), 0.09 * I2sw, 1.2 * Io],
        b: [drop(0.8, 0.01), 0.09 * I2sw, 1.2 * Io],
        t: [0.04 * Irms * Irms, 0.07 * Irms * Irms, 0],
      };
      const tot = (a) => a[0] + a[1] + a[2];
      const ym = K.niceMax(tot(L.c) * 1.15);
      const cols = [K.css('--s2'), K.css('--s1'), K.css('--s4')];
      K.bars(ctx, { x: 80, y: 50, w: cv.w - 100, h: cv.h - 120 }, {
        n: 3, ylim: [0, ym], yticks: [0, ym / 2, ym].map((v) => [v, v.toFixed(0) + ' W']), maxBar: 180, fill: 0.5,
        stack: [{ values: [L.c[0], L.b[0], L.t[0]], color: cols[0] }, { values: [L.c[1], L.b[1], L.t[1]], color: cols[1] }, { values: [L.c[2], L.b[2], 0], color: cols[2] }],
        labels: ['Conventional (bridge + boost)', 'Dual-boost bridgeless', 'Totem pole'],
        top: [L.c, L.b, L.t].map((a) => tot(a).toFixed(1) + ' W'),
        title: 'Conduction loss at ' + S.Vac + ' V (stacked)',
      });
      // legend
      ctx.font = '600 14px ' + K.font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      [['line-frequency path (bridge / return diode / slow leg)', cols[0]], ['boost switch (or fast leg)', cols[1]], ['boost diode', cols[2]]].forEach(([t, c], i) => {
        ctx.fillStyle = c; ctx.fillRect(100, 70 + i * 24, 16, 14); ctx.fillStyle = K.css('--muted'); ctx.fillText(t, 124, 77 + i * 24);
      });
      const f = (a) => tot(a).toFixed(1) + ' W = ' + ((100 * tot(a)) / Pw).toFixed(1) + ' %';
      ro.c.set(f(L.c)); ro.b.set(f(L.b)); ro.t.set(f(L.t));
    }
    K.onTheme(draw);
    draw();
    return {};
  };

  // ================= totem-pole: interactive current paths =================
  SIMS.totem = function (host) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 380px';
    const svg = s('svg', { class: 'sch', viewBox: '0 0 900 540' });
    const PATHS = {
      a: [[476, 270], [300, 270], [300, 460], [600, 460], [600, 270], [544, 270]],
      b: [[476, 270], [300, 270], [300, 80], [760, 80], [760, 460], [600, 460], [600, 270], [544, 270]],
      c: [[544, 270], [600, 270], [600, 80], [300, 80], [300, 270], [476, 270]],
      d: [[544, 270], [600, 270], [600, 80], [760, 80], [760, 460], [300, 460], [300, 270], [476, 270]],
    };
    const ON = { a: ['Q2', 'S4'], b: ['Q1', 'S4'], c: ['Q1', 'S3'], d: ['Q2', 'S3'] };
    const TXT = {
      a: ['Positive half · Q2 on', '<b>Q2 is the boost switch.</b> v_g charges L through Q2; S4 ties the line return to the − rail.'],
      b: ['Positive half · Q1 on', '<b>Q1 is the synchronous rectifier.</b> L discharges into C through Q1. Q2 and Q1 swap roles each half cycle.'],
      c: ['Negative half · Q1 on', '<b>Now Q1 is the boost switch.</b> S3 ties the return to the + rail; L charges through Q1.'],
      d: ['Negative half · Q2 on', '<b>Q2 is the synchronous rectifier.</b> L discharges into C. Every switch sees only 400 V: no diode in the line path.'],
    };
    svg.append(G.arrowDefs());
    const flowG = s('g');
    svg.append(flowG);
    svg.append(G.wire([[300, 80], [860, 80]]), G.wire([[300, 460], [860, 460]]));
    const dev = {
      Q1: G.mosV(300, 80, 270, { label: 'Q1' }), Q2: G.mosV(300, 270, 460, { label: 'Q2' }),
      S3: G.mosV(600, 80, 270, { label: 'S3', body: true }), S4: G.mosV(600, 270, 460, { label: 'S4', body: true }),
    };
    Object.values(dev).forEach((d) => svg.append(d));
    svg.append(G.wire([[300, 270], [330, 270]]), G.indH(330, 430, 270), G.wire([[430, 270], [476, 270]]), G.text(380, 240, 'L', 'lbl'));
    svg.append(G.src(510, 270, 34), G.wire([[544, 270], [600, 270]]), G.text(510, 222, 'v_g', 'lbl'));
    svg.append(G.dot(300, 270), G.dot(600, 270), G.dot(300, 80), G.dot(600, 80), G.dot(300, 460), G.dot(600, 460), G.dot(760, 80), G.dot(760, 460));
    svg.append(G.capV(760, 80, 460), G.text(800, 270, 'C', 'lbl'), G.resV(860, 80, 460));
    svg.append(G.text(300, 40, 'fast leg (GaN, f_sw)', 'lbl'), G.text(600, 40, 'slow leg (Si, 50 Hz)', 'lbl'), G.text(880, 60, '+400 V', 'lbl sm', 'end'), G.text(880, 484, '0 V', 'lbl sm', 'end'));
    // small line-cycle indicator
    const cvm = K.canvas(360, 150);
    const title = h('h3', { style: { margin: 0 } }), body = h('p', { class: 'small' });
    const S = { st: 'a', auto: false, t: 0 };
    const sg = K.seg({ label: 'State', value: 'a', options: [['a', '+ · Q2'], ['b', '+ · Q1'], ['c', '− · Q1'], ['d', '− · Q2']], onChange: (v) => { S.auto = false; set(v); } });
    const play = K.btn('▶ Play a line cycle', () => { S.auto = !S.auto; S.t = S.st === 'a' || S.st === 'b' ? 0.05 : 0.55; });
    host.append(h('div', { class: 'sim-col' }, svg),
      h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sg.el, play, cvm.el, title, body));
    function set(st) {
      S.st = st; sg.set(st);
      flowG.replaceChildren(G.wire(PATHS[st], 'flow-glow'), G.wire(PATHS[st], 'flow'));
      Object.entries(dev).forEach(([k, d]) => { const on = ON[st].includes(k); d.classList.toggle('on', on); d.classList.toggle('csw', on); });
      title.innerHTML = TXT[st][0]; body.innerHTML = TXT[st][1];
      drawM();
    }
    function drawM() {
      const ctx = cvm.ctx; cvm.clear();
      const x = [], y = [];
      for (let i = 0; i <= 200; i++) { x.push(i / 200); y.push(Math.sin(K.TAU * (i / 200))); }
      const pos = S.auto ? S.t : (S.st === 'a' || S.st === 'b' ? 0.25 : 0.75);
      K.plot(ctx, { x: 10, y: 22, w: cvm.w - 20, h: cvm.h - 34 }, {
        xlim: [0, 1], ylim: [-1.2, 1.2], series: [{ x, y, color: K.css('--ink2'), width: 2.2 }], cursor: pos,
        bands: [{ y0: 0, y1: 1.2, color: 'transparent' }], title: pos < 0.5 ? 'v_g > 0 : S4 on' : 'v_g < 0 : S3 on',
      });
    }
    const loop = K.loop((dt) => {
      if (!S.auto) return;
      S.t = (S.t + dt * 0.12) % 1;
      const pos = S.t < 0.5, fast = Math.floor(S.t * 40) % 2 === 0;
      const st = pos ? (fast ? 'a' : 'b') : (fast ? 'c' : 'd');
      if (st !== S.st) set(st); else drawM();
    });
    K.onTheme(drawM);
    set('a');
    return { start() { loop.start(); }, stop() { loop.stop(); }, toggle() { S.auto = !S.auto; } };
  };

  // ================= reverse recovery: why the fast leg needs GaN or SiC =================
  SIMS.qrr = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1000, cfg.h || 560);
    const S = { f: 65 };
    // illustrative 600/650 V class data at 400 V: Q_rr of the body diode and E_oss per hard turn-on
    const DEV = [
      { n: 'Si superjunction', qrr: 6e-6, eoss: 8e-6, c: '--s2' },
      { n: 'Si, fast body diode', qrr: 0.8e-6, eoss: 8e-6, c: '--s4' },
      { n: 'SiC MOSFET', qrr: 0.1e-6, eoss: 12e-6, c: '--s1' },
      { n: 'GaN HEMT (no Q_rr)', qrr: 0, eoss: 7e-6, c: '--s3' },
    ];
    const ro = DEV.map((d) => K.readout(d.n));
    const sf = K.slider({ label: 'f<sub>sw</sub>', min: Math.log10(20), max: Math.log10(300), step: 0.01, value: Math.log10(65), fmt: (v) => Math.round(Math.pow(10, v)) + ' kHz', onInput: (v) => { S.f = Math.pow(10, v); draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sf.el, h('div', { class: 'ro-grid' }, ro.map((r) => r.el)),
      h('div', { class: 'tiny' }, 'Loss per hard-switched fast leg at 400 V: f · (Q_rr V + E_oss). Illustrative device values; check data sheets (Q_rr grows with di/dt and temperature).')));
    const loss = (d, fk) => fk * 1e3 * (d.qrr * 400 + d.eoss);
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const lx = [], N = 120, l0 = Math.log10(20), l1 = Math.log10(300);
      for (let i = 0; i <= N; i++) lx.push(l0 + ((l1 - l0) * i) / N);
      const { X, Y } = K.plot(ctx, { x: 80, y: 40, w: cv.w - 100, h: cv.h - 100 }, {
        xlim: [l0, l1], ylim: [0, 100], ylabelOff: 60,
        xticks: [20, 50, 100, 200, 300].map((v) => [Math.log10(v), v + (v === 300 ? ' kHz' : '')]), yticks: [0, 25, 50, 75, 100].map((v) => [v, v + ' W']),
        hlines: [{ v: 10, color: K.css('--muted'), dash: [6, 5], label: '1 % of 1 kW' }],
        series: DEV.map((d) => ({ x: lx, y: lx.map((l) => loss(d, Math.pow(10, l))), color: K.css(d.c), width: 3 })),
        title: 'Fast-leg loss, CCM', xlabel: 'switching frequency (log)', legend: DEV.map((d) => [d.n, K.css(d.c)]),
      });
      ctx.strokeStyle = K.css('--accent'); ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(X(Math.log10(S.f)), Y(0)); ctx.lineTo(X(Math.log10(S.f)), Y(100)); ctx.stroke(); ctx.setLineDash([]);
      DEV.forEach((d, i) => { const L = loss(d, S.f); ro[i].set((L > 999 ? '> 999' : L.toFixed(L < 10 ? 1 : 0)) + ' W'); });
    }
    K.onTheme(draw);
    draw();
    return {};
  };

  // ================= totem-pole zero crossing (illustrative) =================
  SIMS.zc = function (host, cfg) {
    host.classList.add('sim');
    host.style.gridTemplateColumns = '1fr 330px';
    const cv = K.canvas(cfg.w || 1000, cfg.h || 560);
    const S = { ss: 0, k: 0 };
    const ro = { sp: K.readout('Current spike', 'big'), dz: K.readout('Dead band around the crossing') };
    const sl = K.slider({ label: 'Soft-start length', min: 0, max: 600, step: 10, value: 0, fmt: (v) => v + ' µs', onInput: (v) => { S.ss = v; draw(); } });
    host.append(cv.el, h('div', { class: 'sim-col', style: { justifyContent: 'center' } }, sl.el, h('div', { class: 'ro-grid' }, ro.sp.el, ro.dz.el),
      h('div', { class: 'tiny' }, 'Illustrative waveform (1 kW, 230 V): spike from charging the slow-leg and parasitic capacitances by 400 V through the line impedance, decaying as a damped LC ring.')));
    function draw() {
      const ctx = cv.ctx; cv.clear();
      const Ip = 6.15, w = (K.TAU * 50) / 1000, A0 = 9, fr = 9, tau = 0.12; // ms units
      const x = [], y = [], yr = [];
      const sp = A0 * Math.exp(-S.ss / 90);
      let pk = 0;
      for (let i = 0; i <= 1200; i++) {
        const t = -2 + (4 * i) / 1200; x.push(t);
        const ideal = Ip * Math.sin(w * t); yr.push(ideal);
        let v = ideal;
        if (t >= 0) {
          const ramp = S.ss > 0 ? Math.min(1, (t * 1000) / S.ss) : 1;
          v = ideal * ramp * ramp;
          v += -sp * Math.exp(-t / tau) * Math.sin(K.TAU * fr * t);
          if (t < 0.6) pk = Math.max(pk, Math.abs(v - ideal * ramp * ramp));
        }
        y.push(v);
      }
      const ym = 12;
      K.plot(ctx, { x: 70, y: 40, w: cv.w - 90, h: cv.h - 100 }, {
        xlim: [-2, 2], ylim: [-ym, ym], yticks: [[-ym, '−12'], [-6, '−6'], [0, '0'], [6, '6'], [ym, '12 A']],
        xticks: [-2, -1, 0, 1, 2].map((v) => [v, (v > 0 ? '+' : '') + v + (v === 2 ? ' ms' : '')]),
        series: [{ x, y: yr, color: K.css('--muted'), width: 2, dash: [6, 5] }, { x, y, color: K.css('--accent'), width: 2.6 }],
        title: 'Line current around the zero crossing (slow leg swaps S4 → S3 at t = 0)', legend: [['i_g', K.css('--accent')], ['ideal', K.css('--muted'), [6, 5]]],
      });
      ro.sp.set(pk.toFixed(1) + ' A');
      ro.dz.set(S.ss ? '≈ ' + Math.round(S.ss * 0.6) + ' µs of low current' : 'none');
    }
    K.onTheme(draw);
    draw();
    return {};
  };
})();
