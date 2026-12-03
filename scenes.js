/* The landscape behind the page, drawn live on one full-screen <canvas> in dot-matrix pixels.
 *
 * A lake under a big tree, with a pier and a moored boat. It can be summer, autumn,
 * winter or a moonlit snowy night, or anywhere between two of them.
 * script.js tells it the season (setSeason) and which part of the screen the content
 * panel covers (setMask), so the dots under the panel are never worked out.
 *
 * How a frame is drawn: the scene paints a small grid of colours (one value per dot), the
 * renderer snaps them to a few levels with a 4x4 ordered dither, scales the grid up with hard
 * edges, cuts thin dark gaps between the dots, and lays a blurred copy on top as a soft glow.
 * Original code; no images are loaded.
 *
 * The ending has its own picture (Aurora, below): northern lights over snowy mountains.
 *
 * Motion: up to 30 frames a second, only while a picture is on screen and the tab is visible.
 * With motion off (reduced motion, or the Pause button) each draws one still frame when needed.
 */
(function () {
  "use strict";

  /* ---------- small maths ---------- */
  var TAU = Math.PI * 2;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sat(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { var t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function hash(x, y) {
    var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function hash3(x, y, z) { return hash(x + Math.imul(z | 0, 912367), y - Math.imul(z | 0, 3571)); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return mix(mix(hash(xi, yi), hash(xi + 1, yi), u), mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
  }
  function fbm(x, y) {
    return (vnoise(x, y) * 0.5 + vnoise(x * 2.03, y * 2.03) * 0.25 + vnoise(x * 4.01, y * 4.01) * 0.125 + vnoise(x * 8.1, y * 8.1) * 0.0625) / 0.9375;
  }
  function hex(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function mixc(a, b, t, out) {
    out = out || [0, 0, 0];
    out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t;
    return out;
  }
  function rand(seed) { // seeded, so every visit draws the same land
    var s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16 - 0.5; });

  /* ---------- the renderer ---------- */
  function DotCanvas(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.levels = opts.levels || 6;
    this.glow = opts.glow == null ? 0.3 : opts.glow;
    this.gap = opts.gap == null ? 0.26 : opts.gap;
    this.dprMax = opts.dprMax || 2;
  }
  DotCanvas.prototype.setSize = function (cols, rows, pitch) {
    var dpr = Math.min(window.devicePixelRatio || 1, this.dprMax);
    var P = Math.max(2, Math.round(pitch * dpr));
    this.cols = cols; this.rows = rows; this.P = P;
    this.canvas.width = cols * P; this.canvas.height = rows * P;
    this.lo = document.createElement("canvas"); this.lo.width = cols; this.lo.height = rows;
    this.loCtx = this.lo.getContext("2d");
    this.img = this.loCtx.createImageData(cols, rows);
    var n = cols * rows;
    this.R = new Float32Array(n); this.G = new Float32Array(n); this.B = new Float32Array(n);
    var tile = document.createElement("canvas"); tile.width = P; tile.height = P;
    var tc = tile.getContext("2d"), g = Math.max(1, Math.round(P * this.gap));
    tc.fillStyle = "#000"; tc.fillRect(0, 0, P, P); tc.clearRect(0, 0, P - g, P - g);
    this.pattern = this.ctx.createPattern(tile, "repeat");
    this.b1 = document.createElement("canvas"); this.b1.width = Math.max(1, Math.ceil(cols / 2)); this.b1.height = Math.max(1, Math.ceil(rows / 2));
    this.b2 = document.createElement("canvas"); this.b2.width = Math.max(1, Math.ceil(cols / 5)); this.b2.height = Math.max(1, Math.ceil(rows / 5));
  };
  DotCanvas.prototype.present = function () {
    var cols = this.cols, rows = this.rows, L = this.levels, d = this.img.data;
    var R = this.R, G = this.G, B = this.B, i = 0, j = 0;
    for (var y = 0; y < rows; y++) {
      var by = (y & 3) * 4;
      for (var x = 0; x < cols; x++, i++, j += 4) {
        var th = BAYER[by + (x & 3)] + 0.5;
        var r = Math.floor(R[i] * L + th) / L, g = Math.floor(G[i] * L + th) / L, b = Math.floor(B[i] * L + th) / L;
        d[j] = r <= 0 ? 0 : r >= 1 ? 255 : r * 255;
        d[j + 1] = g <= 0 ? 0 : g >= 1 ? 255 : g * 255;
        d[j + 2] = b <= 0 ? 0 : b >= 1 ? 255 : b * 255;
        d[j + 3] = 255;
      }
    }
    this.loCtx.putImageData(this.img, 0, 0);
    var ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.lo, 0, 0, W, H);
    ctx.fillStyle = this.pattern; ctx.fillRect(0, 0, W, H);
    if (this.glow > 0) {
      var c1 = this.b1.getContext("2d"), c2 = this.b2.getContext("2d");
      c1.imageSmoothingEnabled = true; c2.imageSmoothingEnabled = true;
      c1.drawImage(this.lo, 0, 0, this.b1.width, this.b1.height);
      c2.drawImage(this.b1, 0, 0, this.b2.width, this.b2.height);
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = this.glow;
      ctx.drawImage(this.b2, 0, 0, W, H);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
  };

  /* ---------- the four seasons ---------- */
  var STAGES = [
    { name: "Summer", accent: "#A2D46C", panel: "#0B1310",
      skyTop: "#5B9FBF", skyHz: "#CFE4D2", sun: "#FFF5D6", ridgeFar: "#7FA9B5", ridgeNear: "#4A7466", shoreTrees: "#1D4426", shoreSpeck: "#3E7A32",
      water: "#1E93A8", waterDeep: "#0A5266", ground: "#4A8A2E", groundLit: "#B8DA66", groundDark: "#163A12", speck: "#E3EFA0",
      leafLit: "#D2EA80", leafMid: "#6FA638", leafDark: "#1A4214", leaves: 1, snow: 0, rays: 1, glitter: 1, wind: 0.45, night: 0 },
    { name: "Autumn", accent: "#E9A05A", panel: "#14100B",
      skyTop: "#8DA0A6", skyHz: "#EDCB93", sun: "#FFE6BA", ridgeFar: "#B39A80", ridgeNear: "#725C46", shoreTrees: "#5E2F16", shoreSpeck: "#D27A2A",
      water: "#2A8390", waterDeep: "#0F4852", ground: "#B78A2A", groundLit: "#EFCF68", groundDark: "#4F3510", speck: "#E2662A",
      leafLit: "#FFC35E", leafMid: "#E2661F", leafDark: "#74270D", leaves: 0.72, snow: 0, rays: 0.8, glitter: 0.8, wind: 0.9, night: 0 },
    { name: "Winter", accent: "#A9C7E6", panel: "#0C1017",
      skyTop: "#5C6E88", skyHz: "#BAC6D3", sun: "#EEF2F8", ridgeFar: "#98A6B8", ridgeNear: "#6C7D94", shoreTrees: "#36404F", shoreSpeck: "#E7ECF2",
      water: "#4F6680", waterDeep: "#283B50", ground: "#CFD9E4", groundLit: "#F2F6FA", groundDark: "#8597AE", speck: "#FFFFFF",
      leafLit: "#FFFFFF", leafMid: "#DDE6F0", leafDark: "#A9B6C6", leaves: 0, snow: 1, rays: 0.12, glitter: 0.3, wind: 0.7, night: 0 },
    { name: "Night", accent: "#E8C98A", panel: "#080A12",
      skyTop: "#03060E", skyHz: "#16233F", sun: "#DCE6FF", ridgeFar: "#121C32", ridgeNear: "#0B1324", shoreTrees: "#070B14", shoreSpeck: "#0F1728",
      water: "#0B182C", waterDeep: "#050B17", ground: "#48566F", groundLit: "#8290AD", groundDark: "#1E2639", speck: "#AEBBD3",
      leafLit: "#FFFFFF", leafMid: "#DDE6F0", leafDark: "#A9B6C6", leaves: 0, snow: 1, rays: 0, glitter: 0.6, wind: 0.4, night: 1 }
  ];
  STAGES.forEach(function (s) {
    Object.keys(s).forEach(function (k) { if (typeof s[k] === "string" && s[k][0] === "#") s[k] = hex(s[k]); });
  });
  var BARK = hex("#24180F"), BARK_LIT = hex("#6E5038"), DECK = hex("#7A5634"), DECK_LIT = hex("#C79A62"), DECK_DARK = hex("#2E1F14");
  var HULL = hex("#EDE6D8"), HULL_BAND = hex("#9E3B2A"), HULL_LOW = hex("#3A2A22"), WHITE = [1, 1, 1];
  var MOON = hex("#F2ECDA"), WINDOW_LIGHT = hex("#FFC872");

  var motionOn = true;

  function World(canvas) {
    this.canvas = canvas;
    this.dc = new DotCanvas(canvas, { levels: 6, glow: 0.3, dprMax: 1.5 });
    this.mixing = { a: 0, b: 0, t: 0 }; this.p = {}; this.mask = null; this.lastName = "";
    this.particles = []; this.events = { fish: 5, birds: 2.5 }; this.fish = null; this.rings = []; this.birds = [];
    this.t = 0; this.last = 0; this.raf = 0; this.visible = true; this.paused = false;
    this.resize();
    var self = this, to = 0;
    window.addEventListener("resize", function () { clearTimeout(to); to = setTimeout(function () { if (self.resize()) self.draw(); }, 150); });
    document.addEventListener("visibilitychange", function () { self.kick(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { self.visible = en[0].isIntersecting; self.kick(); }).observe(canvas);
    this.loop = function (now) {
      self.raf = 0;
      if (!motionOn || document.hidden || !self.visible || self.paused) return;
      self.raf = requestAnimationFrame(self.loop);
      if (now - self.last < 32) return; // about 30 frames a second
      var dt = self.last ? Math.min(0.1, (now - self.last) / 1000) : 1 / 30;
      self.last = now; self.t += dt;
      self.frame(self.t, dt);
    };
    this.draw();
    this.kick();
  }
  World.prototype.kick = function () {
    if (!motionOn) { this.draw(); return; }
    if (!this.raf && !document.hidden && this.visible && !this.paused) { this.last = 0; this.raf = requestAnimationFrame(this.loop); }
  };
  World.prototype.pause = function (on) {
    if (on === this.paused) return;
    if (on) this.draw(); // leave it showing the current stage
    this.paused = on;
    if (!on) { this.draw(); this.kick(); }
  };
  World.prototype.draw = function () { this.frame(this.t, 0); };
  World.prototype.resize = function () {
    var w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    var pitch = w < 640 ? 5 : 6;
    var C = Math.ceil(w / pitch), R = Math.ceil(h / pitch);
    if (C === this.cols && R === this.rows) return false;
    this.pitch = pitch; this.cols = C; this.rows = R;
    // Portrait screens see a slice of a wider landscape, centred near the tree.
    this.vcols = Math.max(C, Math.round(R * 1.35));
    this.ox = clamp(Math.round(this.vcols * 0.7 - C / 2), 0, this.vcols - C);
    this.dc.setSize(C, R, pitch);
    this.build();
    return true;
  };
  /* Everything that does not move is worked out once per size (in landscape coordinates). */
  World.prototype.build = function () {
    var VC = this.vcols, R = this.rows, N = VC * R, x, y, i, u, v;
    var sc = this.sc = VC / 164;
    var hz = this.hz = Math.round(R * 0.52);
    var ridgeFar = this.ridgeFar = new Float32Array(VC), ridgeNear = this.ridgeNear = new Float32Array(VC);
    var shoreTop = this.shoreTop = new Float32Array(VC), shore = this.shore = new Float32Array(VC);
    for (x = 0; x < VC; x++) {
      u = x / VC;
      ridgeFar[x] = R * (0.39 - 0.13 * fbm(u * 2.1 + 3.1, 0.5));
      ridgeNear[x] = R * (0.475 - 0.07 * fbm(u * 4.3 + 11, 1.5));
      shoreTop[x] = R * (0.495 - 0.035 * fbm(u * 20, 4.2));
      shore[x] = R * (0.83 + 0.05 * (fbm(u * 3 + 5, 2.2) - 0.5) - 0.15 * smooth(0.6, 0.96, u) - 0.09 * smooth(0.1, 0, u));
    }
    var lobes = [[0.90, 0.12, 0.19, 0.42], [0.71, 0.06, 0.21, 0.32], [0.51, 0.04, 0.17, 0.25], [0.34, 0.0, 0.13, 0.17],
      [0.79, 0.30, 0.12, 0.15], [0.99, 0.36, 0.08, 0.22], [0.60, 0.22, 0.10, 0.11], [0.44, 0.15, 0.07, 0.08]];
    var dens = this.dens = new Float32Array(N), light = this.leafLight = new Float32Array(N);
    var grain = this.grain = new Float32Array(N), dapple = this.dapple = new Float32Array(N), clump = new Float32Array(N);
    for (y = 0; y < R; y++) for (x = 0; x < VC; x++) {
      i = y * VC + x; u = x / VC; v = y / R;
      var f = -1;
      for (var l = 0; l < lobes.length; l++) {
        var L = lobes[l], du = (u - L[0]) / L[2], dv = (v - L[1]) / L[3];
        var e = 1 - Math.sqrt(du * du + dv * dv);
        if (e > f) f = e;
      }
      clump[i] = fbm(x / (5.5 * sc), y / (4.2 * sc));
      dens[i] = f > -0.4 ? f * 2.1 + (clump[i] - 0.5) * 1.6 + (hash(x, y) - 0.5) * 0.22 : -2;
      grain[i] = hash(x * 3 + 1, y * 7 + 2);
      dapple[i] = fbm(x / (6 * sc) + 40, y / (2.4 * sc));
    }
    for (y = 0; y < R; y++) for (x = 0; x < VC; x++) {
      i = y * VC + x;
      var a2 = clump[i], b2 = (x + 2 < VC && y + 2 < R) ? clump[i + 2 * VC + 2] : a2;
      var edge = (y > 1 && x > 1) ? dens[i - 2 * VC - 2] : -2;
      light[i] = sat(0.42 + (a2 - b2) * 3.2 + (edge < 0.4 ? 0.25 : 0) - (y / R) * 0.55 - (x / VC) * 0.15);
    }
    var branch = this.branch = new Uint8Array(N);
    function stamp(cx, cy, r) {
      for (var yy = Math.max(0, Math.floor(cy - r - 1)); yy <= Math.min(R - 1, Math.ceil(cy + r + 1)); yy++)
        for (var xx = Math.max(0, Math.floor(cx - r - 1)); xx <= Math.min(VC - 1, Math.ceil(cx + r + 1)); xx++) {
          var dx = xx - cx, dy = yy - cy;
          if (dx * dx + dy * dy <= r * r + 0.3) { var k = yy * VC + xx; if (dx < -r * 0.3) branch[k] = 2; else if (!branch[k]) branch[k] = 1; }
        }
    }
    for (y = Math.round(R * 0.22); y < R; y++) {
      v = y / R;
      stamp(VC * (0.875 + 0.01 * Math.sin(v * 5)), y, sc * (2.7 + 1.2 * v + 4.5 * smooth(0.82, 1.02, v)));
    }
    var limbs = [
      [0.875, 0.46, 0.80, 0.20, 0.66, 0.05, 2.6, 1.0], [0.80, 0.25, 0.62, 0.14, 0.46, 0.07, 1.6, 0.7],
      [0.62, 0.135, 0.45, 0.10, 0.30, 0.03, 1.0, 0.5], [0.875, 0.32, 0.93, 0.15, 1.03, 0.10, 2.0, 1.2],
      [0.88, 0.22, 0.86, 0.08, 0.90, -0.03, 1.6, 0.8], [0.70, 0.10, 0.70, 0.03, 0.74, -0.03, 0.9, 0.5],
      [0.50, 0.08, 0.48, 0.02, 0.44, -0.03, 0.7, 0.4], [0.40, 0.075, 0.36, 0.13, 0.31, 0.17, 0.6, 0.35],
      [0.74, 0.20, 0.70, 0.27, 0.65, 0.31, 0.7, 0.35], [0.95, 0.21, 0.99, 0.30, 1.02, 0.38, 0.9, 0.5],
      [0.56, 0.11, 0.55, 0.18, 0.51, 0.23, 0.55, 0.3]
    ];
    var rr = rand(5);
    limbs.forEach(function (L) {
      var steps = Math.ceil(Math.hypot((L[4] - L[0]) * VC, (L[5] - L[1]) * R) * 2) + 2;
      for (var s = 0; s <= steps; s++) {
        var t = s / steps, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
        var px = (a * L[0] + b * L[2] + c * L[4]) * VC, py = (a * L[1] + b * L[3] + c * L[5]) * R;
        stamp(px, py, Math.max(0.45, mix(L[6], L[7], t) * sc));
        if (s % 9 === 4 && t > 0.3 && rr() < 0.7) {
          var ang = (rr() - 0.5) * 2.2 - 1.57, len = (3 + rr() * 5) * sc;
          for (var q = 0; q < len; q++) stamp(px + Math.cos(ang) * q, py + Math.sin(ang) * q * 0.8, 0.45);
        }
      }
    });
    var shade = this.shade = new Float32Array(N);
    for (y = hz; y < R; y++) for (x = 0; x < VC; x++) {
      var sx = Math.round(x - (y - hz) * 0.55 - VC * 0.04), sy = Math.round(R * 0.12 + (y - hz) * 0.3);
      var s2 = (sx >= 0 && sx < VC && sy >= 0 && sy < R) ? dens[sy * VC + sx] : -2;
      shade[y * VC + x] = sat((s2 + 0.3) * 0.9);
    }
    var cw = this.cloudW = VC * 2, ch = this.cloudH = Math.round(R * 0.3);
    var cloud = this.cloud = new Float32Array(cw * ch);
    for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) {
      var ang2 = x / cw * TAU, cn = fbm(Math.cos(ang2) * 4 + 10, Math.sin(ang2) * 4 + y / (3.2 * sc));
      cloud[y * cw + x] = sat((cn - 0.56) * 4.2) * Math.sin(Math.PI * y / ch);
    }
    this.sunX = VC * 0.17; this.sunY = -R * 0.4;
    var rayA = this.rayA = new Float32Array(N);
    for (y = 0; y < R; y++) for (x = 0; x < VC; x++) rayA[y * VC + x] = Math.atan2(y - this.sunY, x - this.sunX);
    var star = this.star = new Float32Array(N);
    for (i = 0; i < N; i++) { var hv = hash(i * 5 + 3, (i / VC | 0) * 11 + 7); star[i] = hv > 0.985 ? (hv - 0.985) / 0.015 : 0; }
    // the moon, always in the upper left of what the screen shows
    this.moon = { x: this.ox + this.cols * 0.2, y: R * 0.15, r: Math.max(3, R * 0.04) };
    // lit windows along the far shore, for the night
    this.windows = [];
    for (i = 0; i < 9; i++) { var wx = Math.round(rr() * VC); this.windows.push({ x: wx, y: Math.round(shoreTop[wx] + 1 + rr() * 2), ph: rr() * TAU }); }
    this.pierY = Math.round(R * 0.69); this.pierEnd = Math.round(VC * 0.41);
    this.particles = [];
    for (i = 0; i < Math.round(this.cols * 0.3); i++) this.particles.push(this.spawn({}, true));
  };
  World.prototype.cloudAt = function (x, y, t) {
    var yy = y - Math.round(this.rows * 0.04);
    if (yy < 0 || yy >= this.cloudH) return 0;
    var fx = x + t * 0.7, x0 = Math.floor(fx), fr = fx - x0, w = this.cloudW;
    var a = this.cloud[yy * w + (x0 % w)], b = this.cloud[yy * w + ((x0 + 1) % w)];
    return (a + (b - a) * fr) * 0.8;
  };
  World.prototype.blend = function () { return this.mixing; };
  World.prototype.params = function () {
    var st = this.blend(), A = STAGES[st.a], B = STAGES[st.b], p = this.p;
    Object.keys(A).forEach(function (k) {
      if (k === "name") return;
      if (Array.isArray(A[k])) p[k] = mixc(A[k], B[k], st.t, p[k]);
      else if (typeof A[k] === "number") p[k] = mix(A[k], B[k], st.t);
    });
    p.name = st.t < 0.5 ? A.name : B.name;
    return p;
  };
  /* What falls or floats depends on the stage at the moment a particle is born. */
  World.prototype.spawn = function (q, anywhere) {
    var VC = this.vcols, R = this.rows, st = this.blend();
    var s = Math.random() < st.t ? st.b : st.a;
    q.kind = s === 3 ? 2 : s; q.age = 0; q.ph = Math.random() * TAU; // night snows too
    var xLo = this.ox - 4, xHi = this.ox + this.cols + 4; // only where it can be seen
    if (q.kind === 2) { q.x = mix(xLo, xHi, Math.random()); q.y = anywhere ? Math.random() * R : -2; q.vy = (2.5 + Math.random() * 3) * (s === 3 ? 0.7 : 1); }
    else if (q.kind === 0) { q.x = mix(xLo, xHi, Math.random()); q.y = R * (0.3 + Math.random() * 0.5); q.vx = (Math.random() - 0.5) * 1.5; q.vy = (Math.random() - 0.5) * 0.6; q.life = 3 + Math.random() * 5; }
    else {
      q.x = mix(Math.max(xLo, VC * 0.3), xHi, Math.random()); q.y = anywhere ? Math.random() * R * 0.9 : R * (0.05 + Math.random() * 0.3);
      q.vx = -1 - Math.random() * 2; q.vy = 2 + Math.random() * 2.5;
    }
    return q;
  };

  /* ---------- life: one small, quiet thing per season ---------- */
  // Summer: a duck. Autumn: a few geese, far off. Winter: a red cardinal on the pier. Night: a
  // shooting star now and then. Each fades in and out with its season.
  var INK = { k: hex("#17130F"), w: hex("#F4F1EA"), o: hex("#EE8A2E"), r: hex("#E8483E"), g: hex("#1F6B45"), n: hex("#7A6A58") };
  var ART = { duck: ["...gg.", "...ggo", "nwwwn.", ".nnnn."], cardinal: ["..r.", ".rro", "rrk.", "rr.."] };
  // how much of season k is showing right now, 0 to 1
  World.prototype.has = function (k) { var m = this.mixing; return (m.a === k ? 1 - m.t : 0) + (m.b === k ? m.t : 0); };
  World.prototype.dot = function (vx, y, c, a) {
    var x = Math.round(vx) - this.ox; y = Math.round(y);
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows || a <= 0) return;
    var i = y * this.cols + x, dc = this.dc;
    dc.R[i] += (c[0] - dc.R[i]) * a; dc.G[i] += (c[1] - dc.G[i]) * a; dc.B[i] += (c[2] - dc.B[i]) * a;
  };
  // a drawing with its feet at (vx, y); flip turns it to face the other way
  World.prototype.art = function (name, vx, y, a, flip) {
    var A = ART[name], h = A.length, n = A[0].length;
    vx = Math.round(vx); y = Math.round(y);
    for (var r = 0; r < h; r++) for (var q = 0; q < n; q++) if (A[r][q] !== ".") this.dot(vx + (flip ? n - 1 - q : q), y - h + 1 + r, INK[A[r][q]], a);
  };
  World.prototype.life = function (t) {
    var R = this.rows, C = this.cols, ox = this.ox, a, k, v;
    // the landscape left of the content (all of it on phones), in dots
    var side = Math.floor((C - 656 / this.pitch) / 2); if (side < 16) side = C;
    if ((a = this.has(0)) > 0.01) {
      var len = side * 0.45, d = (t * 1.2) % (2 * len), back = d >= len;
      this.art("duck", ox + side * 0.36 + (back ? 2 * len - d : d), Math.round(R * 0.6) + (Math.sin(t * 2) > 0.4 ? 1 : 0), a, back);
    }
    if ((a = this.has(1)) > 0.01) {
      var gx = ox - 20 + (t * 6 + 40) % (C * 1.8), gy = R * 0.17;
      for (k = -2; k <= 2; k++) {
        var up = Math.sin(t * 6 + k * 1.3) > 0 ? -1 : 0;
        for (v = -1; v <= 1; v++) this.dot(gx - Math.abs(k) * 5 + v, gy + k * 2.4 + (v ? up : 0), INK.k, a * 0.6);
      }
    }
    if ((a = this.has(2)) > 0.01) this.art("cardinal", ox + side * 0.4, this.pierY - 1 - ((t % 6) > 5.7 ? 1 : 0), a, Math.floor(t / 12) % 2 === 1);
    if ((a = this.has(3)) > 0.01) {
      var n = Math.floor(t / 11), st = t % 11;
      if (st > 2 && st < 2.8) {
        var sx = ox + C * (hash(n, 5) < 0.5 ? 0.04 + hash(n, 1) * 0.16 : 0.72 + hash(n, 1) * 0.14), sy = R * (0.05 + hash(n, 2) * 0.1);
        for (k = 0; k < 10; k++) { var hd = (st - 2) * 34 - k; if (hd > 0) this.dot(sx + hd, sy + hd * 0.42, INK.w, a * (1 - k / 10) * (2.8 - st)); }
      }
    }
  };

  World.prototype.frame = function (t, dt) {
    var C = this.cols, R = this.rows, VC = this.vcols, ox = this.ox, hz = this.hz, dc = this.dc;
    var Rb = dc.R, Gb = dc.G, Bb = dc.B;
    var m = this.mask, mx0 = C, mx1 = -1, my0 = R, my1 = -1;
    if (m) { mx0 = m.x0; mx1 = m.x1; my0 = m.y0; my1 = m.y1; }
    // the panel hides everything: nothing to draw
    if (mx0 <= 0 && mx1 >= C - 1 && my0 <= 0 && my1 >= R - 1) return;
    var p = this.params();
    if (p.name !== this.lastName) { this.lastName = p.name; window.dispatchEvent(new CustomEvent("scene:stage", { detail: { name: p.name } })); }
    var x, y, i, si, col = [0, 0, 0], sky = [0, 0, 0], seg, xa, xb, cut, pad;
    var night = p.night, day = 1 - night, moon = this.moon;
    var bark = mixc(BARK, [0.03, 0.03, 0.05], night * 0.7), barkLit = mixc(BARK_LIT, [0.14, 0.15, 0.2], night * 0.8);
    var deckC = mixc(DECK, [0.12, 0.11, 0.13], night * 0.75), deckLit = mixc(DECK_LIT, [0.2, 0.2, 0.25], night * 0.75);

    /* 1. sky, hills, far shore (what the water reflects). Drawn a little under the panel's
          edges too, so ripples near them never pick up an undrawn dot. */
    for (y = 0; y < hz; y++) {
      mixc(p.skyTop, p.skyHz, Math.pow(y / hz, 0.9), sky);
      cut = y >= my0 && y <= my1; pad = 3;
      for (seg = 0; seg < (cut ? 2 : 1); seg++) {
        xa = cut ? (seg ? Math.max(0, mx1 + 1 - pad) : 0) : 0; xb = cut ? (seg ? C : Math.min(C, mx0 + pad)) : C;
        for (x = xa; x < xb; x++) {
          i = y * C + x; si = y * VC + x + ox;
          var vx = x + ox;
          var dx = (vx - this.sunX) / VC, dy = (y + R * 0.05) / R, glow = Math.exp(-(dx * dx * 6 + dy * dy * 3)) * 0.35 * day;
          mixc(sky, p.sun, glow, col);
          if (y < this.ridgeFar[vx]) {
            var cv = this.cloudAt(vx, y, t) * (1 - night * 0.85);
            if (cv > 0) mixc(col, night ? [0.2, 0.25, 0.35] : p.sun, cv, col);
            if (night > 0.02) {
              var stv = this.star[si];
              if (stv > 0) { var tw = (0.45 + 0.55 * Math.sin(t * (0.8 + stv * 2) + si)) * stv * night; col[0] += tw; col[1] += tw; col[2] += tw * 1.05; }
              var mdx = vx - moon.x, mdy = y - moon.y, md = Math.sqrt(mdx * mdx + mdy * mdy);
              if (md <= moon.r) {
                var crater = vnoise(vx / 1.6 + 3, y / 1.6) > 0.62 ? 0.84 : 1;
                mixc(col, [MOON[0] * crater, MOON[1] * crater, MOON[2] * crater], night, col);
              } else {
                var halo = Math.exp(-(md / moon.r - 1) * 0.7) * 0.12 * night;
                col[0] += halo * 0.9; col[1] += halo * 0.95; col[2] += halo;
              }
            }
          } else {
            mixc(p.ridgeFar, p.skyHz, 0.12 * day, col);
            if (p.snow > 0 && y - this.ridgeFar[vx] < 2) mixc(col, night ? [0.55, 0.62, 0.75] : WHITE, p.snow * 0.7, col);
          }
          if (y >= this.ridgeNear[vx]) mixc(p.ridgeNear, p.ridgeFar, (this.grain[si] > 0.8 ? 0.25 : 0), col);
          if (y >= this.shoreTop[vx]) {
            var sp = this.grain[si] > 0.78 ? p.shoreSpeck : p.shoreTrees;
            col[0] = sp[0]; col[1] = sp[1]; col[2] = sp[2];
            if (p.snow > 0 && y - this.shoreTop[vx] < 1.3) mixc(col, night ? [0.5, 0.56, 0.68] : WHITE, p.snow * 0.8, col);
          }
          Rb[i] = col[0]; Gb[i] = col[1]; Bb[i] = col[2];
        }
      }
    }
    // lit windows on the far shore at night
    if (night > 0.05) {
      for (var wi = 0; wi < this.windows.length; wi++) {
        var wn = this.windows[wi], wxv = wn.x - ox;
        if (wxv < 0 || wxv >= C || wn.y >= hz) continue;
        var on = night * (0.75 + 0.25 * Math.sin(t * 0.7 + wn.ph));
        i = wn.y * C + wxv; mixc([Rb[i], Gb[i], Bb[i]], WINDOW_LIGHT, on, col); Rb[i] = col[0]; Gb[i] = col[1]; Bb[i] = col[2];
      }
    }
    /* 2. the lake and the near bank */
    for (y = hz; y < R; y++) {
      var depth = (y - hz) / (R - hz);
      cut = y >= my0 && y <= my1;
      for (seg = 0; seg < (cut ? 2 : 1); seg++) {
        xa = cut ? (seg ? mx1 + 1 : 0) : 0; xb = cut ? (seg ? C : mx0) : C;
        for (x = xa; x < xb; x++) {
          i = y * C + x; si = y * VC + x + ox;
          var vx2 = x + ox;
          if (y < this.shore[vx2]) {
            var wob = Math.sin(y * 0.9 + t * 1.6 + vx2 * 0.05) * (0.5 + depth * 2);
            var k = clamp(Math.round(hz - 1 - (y - hz) * 1.8), 0, hz - 1) * C + clamp(Math.round(x + wob), 0, C - 1);
            mixc(p.water, p.waterDeep, smooth(0, 0.9, depth), col);
            var refl = 0.42 - depth * 0.3;
            col[0] += (Rb[k] - col[0]) * refl; col[1] += (Gb[k] - col[1]) * refl; col[2] += (Bb[k] - col[2]) * refl;
            var streak = Math.sin(vx2 * 0.19 + y * 2.9 + t * 1.2 + this.dapple[si] * 8);
            if (streak > 0.8) { var sb = (streak - 0.8) * 1.3 * (1 - night * 0.7); col[0] += sb; col[1] += sb; col[2] += sb; }
            // sun glitter by day, the moon's path by night
            var cx = night > 0.5 ? moon.x : this.sunX + VC * 0.08 + (y - hz) * 0.4;
            var gl = Math.exp(-Math.pow((vx2 - cx) / (VC * (night > 0.5 ? 0.025 : 0.08) + depth * VC * 0.06), 2)) * p.glitter;
            if (hash3(vx2, y, Math.floor(t * 6 + this.grain[si] * 3)) > 1 - gl * 0.2) { mixc(col, night > 0.5 ? [0.9, 0.92, 1] : [1, 0.99, 0.9], 0.9, col); }
            if (p.snow > 0 && night < 0.5) mixc(col, WHITE, smooth(0.62, 0.9, this.dapple[si]) * p.snow * 0.4, col);
            if (y - hz < 1) { col[0] *= 0.8; col[1] *= 0.85; col[2] *= 0.85; }
          } else {
            var sh = this.shade[si], lit = this.dapple[si] + Math.sin(t * 0.5 + vx2 * 0.07) * 0.02;
            if (lit > 0.5 + sh * 0.3) mixc(p.ground, p.groundLit, smooth(0.5, 0.66, lit - sh * 0.3), col);
            else mixc(p.ground, p.groundDark, sat(0.25 + sh * 0.85 + (0.5 - lit) * 0.6), col);
            if (y - this.shore[vx2] < 1) mixc(col, p.groundDark, 0.6, col);
            if (this.grain[si] > 0.94) mixc(col, p.speck, 0.9, col);
          }
          Rb[i] = col[0]; Gb[i] = col[1]; Bb[i] = col[2];
        }
      }
    }
    // the windows' reflections
    if (night > 0.05) {
      for (var wj = 0; wj < this.windows.length; wj++) {
        var wr = this.windows[wj], wx2 = wr.x - ox;
        if (wx2 < 0 || wx2 >= C) continue;
        for (var ry = hz + 1; ry < hz + 1 + Math.round(R * 0.05) && ry < R; ry += 2) {
          var rx = clamp(wx2 + Math.round(Math.sin(ry + t * 2)), 0, C - 1); i = ry * C + rx;
          var a3 = night * 0.35; Rb[i] += WINDOW_LIGHT[0] * a3; Gb[i] += WINDOW_LIGHT[1] * a3; Bb[i] += WINDOW_LIGHT[2] * a3;
        }
      }
    }
    /* 3. the pier and the boat tied at its end */
    var py = this.pierY, pe = this.pierEnd;
    for (var vxp = ox; vxp <= Math.min(pe, ox + C - 1); vxp++) {
      x = vxp - ox;
      if (py + 4 >= R) break;
      i = py * C + x; si = py * VC + vxp;
      mixc(deckC, deckLit, 0.35 + this.grain[si] * 0.5, col);
      if (p.snow) mixc(col, night ? [0.55, 0.6, 0.72] : WHITE, p.snow * 0.9, col);
      Rb[i] = col[0]; Gb[i] = col[1]; Bb[i] = col[2];
      i += C; Rb[i] = DECK_DARK[0]; Gb[i] = DECK_DARK[1]; Bb[i] = DECK_DARK[2];
      for (y = py + 2; y < py + 5; y++) { i = y * C + x; Rb[i] *= 0.62; Gb[i] *= 0.66; Bb[i] *= 0.7; }
      if (vxp % 7 === 3 || vxp === pe) {
        for (y = py + 2; y < py + 5; y++) { i = y * C + x; Rb[i] = DECK_DARK[0]; Gb[i] = DECK_DARK[1]; Bb[i] = DECK_DARK[2]; }
        for (y = py + 5; y < py + 8 && y < R; y++) { var wx3 = clamp(x + Math.round(Math.sin(y + t * 2)), 0, C - 1); i = y * C + wx3; Rb[i] *= 0.55; Gb[i] *= 0.6; Bb[i] *= 0.65; }
      }
    }
    var bob = Math.round(Math.sin(t * 1.25) * 0.55), bx0 = pe + 2, bx1 = pe + Math.max(7, Math.round(VC * 0.055)), by = py + 2 + bob;
    var hull = mixc(HULL, [0.25, 0.27, 0.33], night * 0.7), band = mixc(HULL_BAND, [0.12, 0.08, 0.1], night * 0.7);
    for (var vb = bx0; vb <= bx1; vb++) {
      x = vb - ox; if (x < 0 || x >= C) continue;
      var end = (vb === bx0 || vb === bx1);
      for (var r3 = 0; r3 < 3; r3++) {
        y = by + r3; if (y >= R || (end && r3 === 2)) continue;
        var hc = r3 === 0 ? hull : r3 === 1 ? band : HULL_LOW;
        if (r3 === 0 && p.snow) hc = mixc(hull, night ? [0.6, 0.65, 0.78] : WHITE, p.snow, [0, 0, 0]);
        i = y * C + x; Rb[i] = hc[0]; Gb[i] = hc[1]; Bb[i] = hc[2];
      }
      y = by + 3; if (y < R) { i = y * C + x; Rb[i] *= 0.55; Gb[i] *= 0.6; Bb[i] *= 0.62; }
    }
    /* 4. a fish now and then, by day */
    if (dt > 0) {
      this.events.fish -= dt;
      if (this.events.fish <= 0) {
        this.events.fish = 8 + Math.random() * 7;
        if (p.snow < 0.5 && night < 0.5) this.fish = { x: ox + C * (0.2 + Math.random() * 0.6), y: R * (0.58 + Math.random() * 0.1), age: 0, dir: Math.random() < 0.5 ? -1 : 1 };
      }
      for (var ri = this.rings.length - 1; ri >= 0; ri--) { this.rings[ri].r += dt * 4.5; if (this.rings[ri].r > 9) this.rings.splice(ri, 1); }
    }
    var f = this.fish;
    if (f) {
      if (dt > 0) f.age += dt;
      var fa = f.age / 1.1;
      if (fa >= 1) { this.rings.push({ x: f.x + f.dir * 7, y: f.y, r: 0.5 }); this.fish = null; }
      else {
        if (!f.splashed) { f.splashed = true; this.rings.push({ x: f.x, y: f.y, r: 0.5 }); }
        var fx2 = Math.round(f.x + f.dir * 7 * fa) - ox, fy2 = Math.round(f.y - Math.sin(fa * Math.PI) * 5);
        for (var fs = 0; fs < 2; fs++) {
          var xx = fx2 - f.dir * fs; if (xx < 0 || xx >= C || fy2 < 0) continue;
          i = fy2 * C + xx; Rb[i] = 0.9; Gb[i] = 0.92; Bb[i] = 0.95;
        }
      }
    }
    for (var rj = 0; rj < this.rings.length; rj++) {
      var ring = this.rings[rj], fade = 1 - ring.r / 9, rcx = ring.x - ox;
      for (y = Math.max(hz, Math.floor(ring.y - ring.r * 0.4 - 1)); y <= Math.min(R - 1, ring.y + ring.r * 0.4 + 1); y++)
        for (x = Math.max(0, Math.floor(rcx - ring.r - 1)); x <= Math.min(C - 1, rcx + ring.r + 1); x++) {
          var ex = (x - rcx) / ring.r, ey = (y - ring.y) / (ring.r * 0.4), e2 = Math.sqrt(ex * ex + ey * ey);
          if (Math.abs(e2 - 1) < 0.22 && y < this.shore[x + ox]) { i = y * C + x; Rb[i] += 0.4 * fade; Gb[i] += 0.4 * fade; Bb[i] += 0.4 * fade; }
        }
    }
    /* 5. birds crossing far off, by day */
    if (dt > 0) {
      this.events.birds -= dt;
      if (this.events.birds <= 0) {
        this.events.birds = 10 + Math.random() * 9;
        if (night < 0.5) {
          var n = 2 + Math.floor(Math.random() * 3), y0 = R * (0.3 + Math.random() * 0.1), dir = Math.random() < 0.5 ? 1 : -1;
          for (var bI = 0; bI < n; bI++) this.birds.push({ x: dir > 0 ? ox - 4 - bI * 5 : ox + C + 4 + bI * 5, y: y0 + (bI % 2) * 2 + bI * 0.8, v: dir * (5 + Math.random()), ph: Math.random() * TAU });
        }
      }
      for (var bj = this.birds.length - 1; bj >= 0; bj--) { var bd = this.birds[bj]; bd.x += bd.v * dt; bd.y += Math.sin(t + bd.ph) * dt * 0.5; if (bd.x < ox - 12 || bd.x > ox + C + 12) this.birds.splice(bj, 1); }
    }
    for (var bk = 0; bk < this.birds.length; bk++) {
      var bdd = this.birds[bk], cx2 = Math.round(bdd.x) - ox, cy2 = Math.round(bdd.y), up = Math.sin(t * 9 + bdd.ph) > 0;
      var pts = [[0, 0], [-1, up ? -1 : 0], [1, up ? -1 : 0]];
      for (var q = 0; q < 3; q++) {
        var px3 = cx2 + pts[q][0], py3 = cy2 + pts[q][1];
        if (px3 >= 0 && px3 < C && py3 >= 0 && py3 < hz) { i = py3 * C + px3; Rb[i] *= 0.45; Gb[i] *= 0.47; Bb[i] *= 0.55; }
      }
    }
    this.life(t);
    /* 6. light shafts through the crown, by day */
    var branch = this.branch, dens = this.dens, light = this.leafLight;
    var thr = mix(2.1, 0.12, p.leaves);
    if (p.rays > 0.02) {
      var drift = Math.sin(t * 0.23) * 0.05;
      for (y = 0; y < R; y++) {
        var fall = smooth(0.0, 0.35, y / R) * (1 - 0.5 * smooth(0.7, 1, y / R)) * p.rays * (y < hz ? 0.16 : 0.3);
        cut = y >= my0 && y <= my1;
        for (seg = 0; seg < (cut ? 2 : 1); seg++) {
          xa = cut ? (seg ? mx1 + 1 : 0) : 0; xb = cut ? (seg ? C : mx0) : C;
          for (x = xa; x < xb; x++) {
            si = y * VC + x + ox;
            var s1 = Math.sin(this.rayA[si] * 30 + drift * 9 + 1.3), s2 = Math.sin(this.rayA[si] * 11 - drift * 6 + 0.4);
            var ray = Math.pow(Math.max(0, s1 * 0.65 + s2 * 0.35), 4) * fall;
            if (ray > 0.004) { i = y * C + x; Rb[i] += p.sun[0] * ray; Gb[i] += p.sun[1] * ray; Bb[i] += p.sun[2] * ray * 0.85; }
          }
        }
      }
    }
    /* 7. the tree: bark, then leaves over it */
    var leaf = [0, 0, 0], snowC = night > 0.5 ? [0.62, 0.68, 0.8] : WHITE;
    for (y = 0; y < R; y++) {
      cut = y >= my0 && y <= my1;
      for (seg = 0; seg < (cut ? 2 : 1); seg++) {
        xa = cut ? (seg ? mx1 + 1 : 0) : 0; xb = cut ? (seg ? C : mx0) : C;
        for (x = xa; x < xb; x++) {
          i = y * C + x; si = y * VC + x + ox;
          var b0 = branch[si];
          if (b0) {
            mixc(bark, barkLit, b0 === 2 ? 0.55 + this.grain[si] * 0.2 : this.grain[si] * 0.18, col);
            if (p.snow > 0 && y > 0 && !branch[si - VC]) mixc(col, snowC, p.snow * 0.95, col);
            Rb[i] = col[0]; Gb[i] = col[1]; Bb[i] = col[2];
          }
          var dv = dens[si];
          if (dv > -2 && thr < 2) {
            var rustle = Math.sin(t * 1.6 * p.wind + x * 0.37 + y * 0.23) * 0.09 + Math.sin(t * 2.7 + x * 0.13 - y * 0.2) * 0.05;
            if (dv + rustle > thr) {
              var L2 = light[si];
              if (L2 > 0.5) mixc(p.leafMid, p.leafLit, smooth(0.5, 0.9, L2), leaf);
              else mixc(p.leafDark, p.leafMid, smooth(0.08, 0.5, L2), leaf);
              if (this.grain[si] > 0.93) mixc(leaf, p.leafLit, 0.6, leaf);
              Rb[i] = leaf[0]; Gb[i] = leaf[1]; Bb[i] = leaf[2];
            }
          }
        }
      }
    }
    /* 8. motes, leaves, snow */
    var parts = this.particles;
    for (var pi = 0; pi < parts.length; pi++) {
      var pp = parts[pi];
      if (dt > 0) {
        pp.age += dt;
        if (pp.kind === 2) { pp.x += (Math.sin(t * 1.3 + pp.ph) * 1.2 + p.wind * 0.8) * dt; pp.y += pp.vy * dt; }
        else if (pp.kind === 0) { pp.x += (pp.vx + Math.sin(t * 2 + pp.ph) * 1.2) * dt; pp.y += (pp.vy + Math.cos(t * 1.6 + pp.ph) * 0.8) * dt; if (pp.age > pp.life) this.spawn(pp); }
        else { pp.x += (pp.vx * 0.6 + Math.sin(t * 2.2 + pp.ph) * 2.2) * dt; pp.y += pp.vy * (0.7 + 0.3 * Math.sin(t * 3 + pp.ph)) * dt; }
        if (pp.y > R + 1 || pp.x < ox - 6 || pp.x > ox + C + 6) this.spawn(pp);
        else if (pp.kind === 1 && pp.y > this.shore[clamp(Math.round(pp.x), 0, VC - 1)] + 3) this.spawn(pp);
      }
      var px4 = Math.round(pp.x) - ox, py4 = Math.round(pp.y);
      if (px4 < 0 || px4 >= C || py4 < 0 || py4 >= R) continue;
      i = py4 * C + px4;
      if (pp.kind === 0) {
        var tw2 = Math.max(0, Math.sin(t * 4 + pp.ph)) * 0.75;
        Rb[i] = mix(Rb[i], 1, tw2); Gb[i] = mix(Gb[i], 0.98, tw2); Bb[i] = mix(Bb[i], 0.78, tw2);
      } else {
        var pc = pp.kind === 1 ? (Math.sin(pp.ph * 3) > 0 ? STAGES[1].leafMid : STAGES[1].leafLit) : (night > 0.5 ? [0.75, 0.8, 0.92] : WHITE);
        Rb[i] = pc[0]; Gb[i] = pc[1]; Bb[i] = pc[2];
      }
    }
    dc.present();
  };
  /* Part of the way (t, 0 to 1) from season a to season b; any two of them. */
  World.prototype.setSeason = function (a, b, t) {
    var was = this.mixing;
    this.mixing = { a: a, b: b, t: t };
    var name = function (m) { return m.t < 0.5 ? m.a : m.b; };
    if (name(was) !== name(this.mixing)) this.particles.forEach(function (q) { if (Math.random() < 0.7) this.spawn(q, true); }, this);
    if (!motionOn || this.paused) this.draw();
  };
  World.prototype.setMask = function (box) {
    // box in CSS pixels of the viewport; turned into whole dots, shrunk so the edges stay drawn
    if (!box) { this.mask = null; return; }
    var pc = (this.canvas.clientWidth || window.innerWidth) / this.cols;
    var m = { x0: Math.ceil(box.left / pc) + 1, x1: Math.floor(box.right / pc) - 2, y0: Math.ceil(box.top / pc) + 1, y1: Math.floor(box.bottom / pc) - 2 };
    this.mask = (m.x1 < m.x0 || m.y1 < m.y0) ? null : m;
  };

  /* ======================================================================
   * AURORA: the ending. Northern lights over snowy mountains. script.js sets how far the reader has
   * come into the ending (setProgress, 0 to 1) and the picture builds up with it: stars and
   * mountains, then three curtains of light, one after the other. They keep moving after that.
   * ====================================================================== */
  function put(o, i, r, g, b) { o.bR[i] = r; o.bG[i] = g; o.bB[i] = b; }
  function starsIn(o, test) {
    o.stars = []; var C = o.cols, R = o.rows;
    for (var y = 0; y < R; y++) for (var x = 0; x < C; x++) { var h = hash(x * 5 + 11, y * 3 + 7); if (h > 0.988 && test(x, y)) o.stars.push({ i: y * C + x, b: (h - 0.988) / 0.012 * 0.7 + 0.12, sp: 0.6 + hash(x, y) * 2, ph: hash(y, x) * TAU }); }
  }
  function base(o, p, t) {
    var dc = o.dc, N = o.cols * o.rows, i, f;
    for (i = 0; i < N; i++) { f = (p - o.rv[i]) * 8; f = f < 0 ? 0 : f > 1 ? 1 : f; dc.R[i] = o.bR[i] * f; dc.G[i] = o.bG[i] * f; dc.B[i] = o.bB[i] * f; }
    var sf = sat(p * 5);
    for (i = 0; i < o.stars.length; i++) { var s = o.stars[i], w = (0.55 + 0.45 * Math.sin(t * s.sp + s.ph)) * s.b * sf; dc.R[s.i] += w; dc.G[s.i] += w; dc.B[s.i] += w * 1.08; }
  }

  // the words sit in the middle above the name: light stays off them
  function calm(o, x, y) { var dx = (x / o.cols - 0.5) / (o.cols < 160 ? 0.7 : 0.24), dy = (y / o.rows - 0.34) / 0.28; return 1 - 0.82 * Math.exp(-Math.pow(dx * dx + dy * dy, 1.5)); }

  function Aurora(canvas) {
    this.canvas = canvas;
    this.dc = new DotCanvas(canvas, { levels: 7, glow: 0.45, dprMax: 1.5 });
    this.target = 0; this.shown = 0; this.t = 0; this.last = 0; this.raf = 0; this.visible = false;
    var self = this, to = 0;
    this.loop = function (now) {
      self.raf = 0;
      if (!motionOn || document.hidden || !self.visible || self.paused) return;
      self.raf = requestAnimationFrame(self.loop);
      if (now - self.last < 32) return;
      var dt = self.last ? Math.min(0.1, (now - self.last) / 1000) : 1 / 30;
      self.last = now; self.t += dt;
      self.frame(self.t, dt);
    };
    document.addEventListener("visibilitychange", function () { self.kick(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { self.visible = en[0].isIntersecting; self.kick(); }, { rootMargin: "200px 0px" }).observe(canvas);
    else this.visible = true;
    if ("ResizeObserver" in window) new ResizeObserver(function () { clearTimeout(to); to = setTimeout(function () { if (self.resize()) self.draw(); }, 150); }).observe(canvas);
    this.resize(); this.draw();
  }
  Aurora.prototype.kick = function () {
    if (!motionOn) { this.draw(); return; }
    if (!this.raf && !document.hidden && this.visible && !this.paused) { this.last = 0; this.raf = requestAnimationFrame(this.loop); }
  };
  Aurora.prototype.pause = function (on) {
    if (on === this.paused) return;
    this.paused = on;
    if (!on) { this.draw(); this.kick(); }
  };
  Aurora.prototype.draw = function () { this.frame(this.t, 0); };
  Aurora.prototype.setProgress = function (p) { this.target = clamp(p, 0, 1); if (!motionOn) { this.shown = this.target; this.draw(); } };
  Aurora.prototype.resize = function () {
    var w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    var pitch = w < 640 ? 4 : 6;
    var C = Math.max(40, Math.ceil(w / pitch)), R = Math.max(40, Math.ceil(h / pitch));
    if (C === this.cols && R === this.rows) return false;
    this.cols = C; this.rows = R;
    this.dc.setSize(C, R, pitch);
    this.build();
    return true;
  };
  Aurora.prototype.build = function () {
    var C = this.cols, R = this.rows, self = this, x, y, i; var N = C * R;
    this.bR = new Float32Array(N); this.bG = new Float32Array(N); this.bB = new Float32Array(N); this.rv = new Float32Array(N);
    this.far = []; this.near = []; this.calm = new Float32Array(C * R);
    for (x = 0; x < C; x++) {
      this.far[x] = R * (0.80 - (fbm(x / 26 + 3, 1.5) - 0.4) * 0.42 - 0.04 * Math.abs(Math.sin(x / 41)));
      this.near[x] = R * (0.93 - (fbm(x / 20 + 40, 7.2) - 0.4) * 0.3);
    }
    for (y = 0; y < R; y++) for (x = 0; x < C; x++) {
      i = y * C + x; this.calm[i] = calm(this, x, y);
      if (y >= this.near[x]) { var d = y - this.near[x], e = d < 1.2 ? 0.16 : 0.03; put(this, i, e * 0.35, e * 0.9, e * 0.85); this.rv[i] = 0.05; }
      else if (y >= this.far[x]) {
        var dd = y - this.far[x], sl = this.far[Math.min(C - 1, x + 2)] - this.far[Math.max(0, x - 2)], snow = fbm(x / 4, y / 5) > 0.5 + dd / R * 2.2 ? 1 : 0;
        var l = 0.05 + snow * (sl < 0 ? 0.2 : 0.09) + (dd < 1 ? 0.12 : 0); put(this, i, l * 0.55, l * 0.95, l * 1.1); this.rv[i] = 0.12 + dd / R * 0.4;
      } else { var g = y / R; put(this, i, 0.012 + g * 0.012, 0.018 + g * 0.05, 0.045 + g * 0.06); }
    }
    starsIn(this, function (x, y) { return y < self.far[x] - 2; });
  };
  Aurora.prototype.frame = function (t, dt) {
    if (dt > 0) this.shown += (this.target - this.shown) * Math.min(1, dt * 5); else this.shown = this.target;
    var p = this.shown;
    base(this, p, t);
    var C = this.cols, R = this.rows, dc = this.dc, x, y, k;
    for (k = 0; k < 3; k++) {
      var on = smooth(0.2 + k * 0.14, 0.75 + k * 0.1, p); if (on <= 0) continue;
      for (x = 0; x < C; x++) {
        var u = x / C, yb = R * (0.70 - k * 0.13 + 0.055 * Math.sin(u * 7 + t * 0.16 + k * 2) + 0.03 * Math.sin(u * 17 - t * 0.23 + k));
        var ray = 0.3 + 0.95 * vnoise(x / 3.2 + t * 0.5 + k * 31, t * 0.22 + k * 9), env = smooth(0.3, 0.6, vnoise(u * 5 + k * 13 + t * 0.03, k * 5 + 2)) * 0.8 + 0.2;
        var h = R * (0.10 + 0.15 * vnoise(x / 7 + k * 17, t * 0.1));
        for (y = Math.max(0, Math.floor(yb - h * 3)); y < Math.min(R, yb + 2); y++) {
          if (y >= this.far[x]) break;
          var up = (yb - y) / h, a = (up < 0 ? 0.4 + up * h * 0.2 : Math.exp(-up * 1.15)) * ray * env * on * 0.62 * (1 - k * 0.2);
          if (a < 0.012) continue;
          var i = y * C + x, m = sat(up / 1.9); a *= this.calm[i];
          dc.R[i] += a * mix(0.22, 0.62, m); dc.G[i] += a * mix(1, 0.3, m); dc.B[i] += a * mix(0.58, 0.95, m);
        }
      }
    }
    dc.present();
  };

  /* ---------- public face ---------- */
  var world = null, aurora = null;
  window.Scenes = {
    stages: STAGES.map(function (s) { return { name: s.name, accent: s.accent, panel: s.panel }; }),
    world: function (canvas) { world = new World(canvas); return world; },
    aurora: function (canvas) { aurora = new Aurora(canvas); return aurora; },
    setMotion: function (on) { motionOn = !!on; if (world) world.kick(); if (aurora) aurora.kick(); }
  };
})();
