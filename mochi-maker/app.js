/* 软糯脸蛋捏捏乐 —— 纯前端复刻版
 * 玩法流程参考公开工具：导入图片 → 涂抹软糯区域 → 拉扯玩耍 → 录制导出。
 * 物理与形变按同类捏捏乐的质量-弹簧-阻尼模型自行实现；代码、样式、示例图均为原创，未复制原站打包代码或素材。
 */
"use strict";

/* ---------------- 工具 ---------------- */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* 原版参数映射：wobble(晃动次数) → 阻尼 zeta */
const mapQ = (w) => clamp((0.35 - w) / 0.25, 0, 1);
const mapZeta = (q) => lerp(0.35, 0.10, q);

/* 物理常量（对齐同类捏捏乐手感） */
const CFG = {
  maxGrabs: 8,
  dragOmega: 80,        // 抓取中跟随刚度
  dragZeta: 0.85,      // 抓取中阻尼
  grabEaseMs: 60,      // 抓取强度渐入
  radiusGrow: 0.35,    // 拉伸时影响半径增大比例
  substep: 1 / 240,    // 物理子步进
  maxDt: 1 / 30,
  settlePos: 0.001,
  settleVel: 0.01,
  meshShort: 64,       // 网格短边段数
};

const DEFAULTS = {
  softness: 0.5, radius: 0.22, stretch: 0.55,
  freq: 9, wobble: 0.55, bulge: 0.10, volume: 0.7,
};

/* ---------------- DOM ---------------- */
const stage = $("stage"), canvas = $("gl"), ctx = canvas.getContext("2d");
const fileInput = $("fileInput");
const els = {
  empty: $("emptyState"), paintUi: $("paintUi"), toolbar: $("toolbar"),
  dropOverlay: $("dropOverlay"), toastArea: $("toastArea"),
  brushCursor: $("brushCursor"), resetView: $("btnResetView"),
  stepLoad: $("stepLoad"), stepPaint: $("stepPaint"), stepPlay: $("stepPlay"),
  panel: $("panel"), panelBackdrop: $("panelBackdrop"),
  preview: $("preview"), previewMedia: $("previewMedia"), previewNote: $("previewNote"),
  fatal: $("fatalCard"),
};

/* ---------------- 状态 ---------------- */
const state = {
  mode: "load",            // load | paint | play
  img: null,
  imgW: 0, imgH: 0, aspect: 1,
  mask: null, maskCtx: null, maskW: 0, maskH: 0, maskData: null,
  imgData: null, imgCacheW: 0, imgCacheH: 0,
  warp: null, wctx: null, wimg: null,
  painted: false,
  view: { scale: 1, ox: 0, oy: 0 },
  base: { x: 0, y: 0, w: 0, h: 0 },
  cols: 0, rows: 0, verts: [],
  tool: "brush", brushType: "hard", brushSize: 0.07,
  params: { ...DEFAULTS },
  soundOn: true, volume: 0.7, recFmt: "video",
  pointers: new Map(),
  pinch: null,
  dirty: true,
};

/* ---------------- 提示 ---------------- */
function toast(msg, ms = 2200) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  els.toastArea.append(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; }, ms - 300);
  setTimeout(() => el.remove(), ms);
}

/* ---------------- 画布尺寸 / 视图 ---------------- */
function resizeCanvas() {
  const r = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fitImage();
  state.dirty = true;
}

function fitImage() {
  if (!state.img) return;
  const sw = stage.clientWidth, sh = stage.clientHeight;
  const s = Math.min(sw / state.imgW, sh / state.imgH);
  const w = state.imgW * s, h = state.imgH * s;
  state.base = { x: (sw - w) / 2, y: (sh - h) / 2, w, h };
}

/* 归一化 (u,v) -> 屏幕坐标（含视图缩放平移） */
function uvToScreen(u, v) {
  const b = state.base, vw = state.view;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const x = cx + (b.x + u * b.w - cx) * vw.scale + vw.ox;
  const y = cy + (b.y + v * b.h - cy) * vw.scale + vw.oy;
  return [x, y];
}
/* 屏幕坐标 -> 归一化 (u,v)（未考虑形变位移） */
function screenToUV(px, py) {
  const b = state.base, vw = state.view;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const u = ((px - vw.ox - cx) / vw.scale + cx - b.x) / b.w;
  const v = ((py - vw.oy - cy) / vw.scale + cy - b.y) / b.h;
  return [u, v];
}

/* ---------------- 示例图（自绘圆脸） ---------------- */
function makeSampleImage() {
  const c = document.createElement("canvas");
  c.width = 480; c.height = 480;
  const g = c.getContext("2d");
  g.fillStyle = "#fff6f0"; g.fillRect(0, 0, 480, 480);
  g.fillStyle = "#ffd9c4";
  g.beginPath(); g.arc(240, 255, 165, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(105, 195, 39, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(375, 195, 39, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ff9fb2";
  g.beginPath(); g.arc(168, 292, 33, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(312, 292, 33, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3a2f2a";
  g.beginPath(); g.arc(192, 237, 13.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(288, 237, 13.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#3a2f2a"; g.lineWidth = 6; g.lineCap = "round";
  g.beginPath(); g.arc(240, 285, 27, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  const img = new Image();
  img.onload = () => loadImage(img);
  img.src = c.toDataURL("image/png");
}

/* ---------------- 图片导入 ---------------- */
function loadImage(img) {
  state.img = img;
  state.imgW = img.naturalWidth || img.width;
  state.imgH = img.naturalHeight || img.height;
  state.aspect = state.imgW / state.imgH;
  buildImgCache();
  setupMask();
  fitImage();
  buildMesh();
  resetView();
  enterPaint();
  state.dirty = true;
}

/* 把原图缓存成像素，供软件光栅化双线性采样 */
function buildImgCache() {
  const c = document.createElement("canvas");
  c.width = state.imgW; c.height = state.imgH;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(state.img, 0, 0);
  state.imgData = g.getImageData(0, 0, state.imgW, state.imgH).data;
  state.imgCacheW = state.imgW; state.imgCacheH = state.imgH;
}

/* 原图双线性采样，返回 [r,g,b,a] */
function sampleImage(x, y) {
  const d = state.imgData, W = state.imgCacheW, H = state.imgCacheH;
  x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001);
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
  const out = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const a = d[i00 + k], b = d[i10 + k], c = d[i01 + k], e = d[i11 + k];
    out[k] = (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
  }
  return out;
}

function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) { toast("无法读取图片…请换一个文件"); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); loadImage(img); };
  img.onerror = () => { URL.revokeObjectURL(url); toast("无法读取图片…请换一个文件"); };
  img.src = url;
}

/* ---------------- 遮罩 ---------------- */
function setupMask() {
  const maxW = 256;
  const s = Math.min(1, maxW / state.imgW);
  state.maskW = Math.max(2, Math.round(state.imgW * s));
  state.maskH = Math.max(2, Math.round(state.imgH * s));
  state.mask = document.createElement("canvas");
  state.mask.width = state.maskW; state.mask.height = state.maskH;
  state.maskCtx = state.mask.getContext("2d", { willReadFrequently: true });
  clearMask();
}

function clearMask() {
  const m = state.maskCtx;
  m.globalCompositeOperation = "source-over";
  m.clearRect(0, 0, state.maskW, state.maskH);
  state.painted = false;
  state.maskData = null;
}

function bakeMaskData() {
  if (!state.mask) return;
  state.maskData = state.maskCtx.getImageData(0, 0, state.maskW, state.maskH).data;
}

function allMochi() {
  const m = state.maskCtx;
  m.globalCompositeOperation = "source-over";
  m.fillStyle = "#fff";
  m.fillRect(0, 0, state.maskW, state.maskH);
  state.painted = true;
  bakeMaskData();
  refreshMeshMask();
}

function paintAt(u, v, isErase) {
  const m = state.maskCtx;
  const x = u * state.maskW, y = v * state.maskH;
  const r = state.brushSize * Math.min(state.maskW, state.maskH);
  const hard = state.brushType === "hard";
  m.globalCompositeOperation = isErase ? "destination-out" : "source-over";
  const g = m.createRadialGradient(x, y, 0, x, y, r);
  const val = isErase ? 1 : 255;
  if (hard) {
    g.addColorStop(0, `rgba(${val},${val},${val},1)`);
    g.addColorStop(0.7, `rgba(${val},${val},${val},1)`);
    g.addColorStop(1, `rgba(${val},${val},${val},0)`);
  } else {
    g.addColorStop(0, `rgba(${val},${val},${val},1)`);
    g.addColorStop(1, `rgba(${val},${val},${val},0)`);
  }
  m.fillStyle = g;
  m.beginPath(); m.arc(x, y, r, 0, Math.PI * 2); m.fill();
  if (!isErase) state.painted = true;
  state.maskData = null;
}

/* 采样遮罩 alpha（0..1） */
function sampleMask(u, v) {
  if (!state.mask) return 0;
  if (!state.maskData) bakeMaskData();
  const x = clamp(Math.round(u * (state.maskW - 1)), 0, state.maskW - 1);
  const y = clamp(Math.round(v * (state.maskH - 1)), 0, state.maskH - 1);
  return state.maskData[(y * state.maskW + x) * 4 + 3] / 255;
}

/* ---------------- 网格 ---------------- */
function buildMesh() {
  const short = Math.min(state.imgW, state.imgH);
  const segs = clamp(Math.round(CFG.meshShort * short / Math.max(state.imgW, state.imgH)), 24, CFG.meshShort);
  state.cols = segs;
  state.rows = Math.max(2, Math.round(segs * state.imgH / state.imgW));
  state.verts = [];
  for (let j = 0; j <= state.rows; j++) {
    for (let i = 0; i <= state.cols; i++) {
      state.verts.push({ u: i / state.cols, v: j / state.rows, m: 0, ox: 0, oy: 0 });
    }
  }
  refreshMeshMask();
}

function refreshMeshMask() {
  for (const p of state.verts) p.m = sampleMask(p.u, p.v);
}

/* ================= 抓取与物理内核 ================= */
/* 坐标系：iso = (u*aspect, v)，位移在 iso 空间计算。 */

/* smootherstep：中心平坦、边界 C2 连续衰减 */
function falloff(t) {
  const s = 1 - t;
  return s * s * s * (6 * t * t + 3 * t + 1);
}
/* 钟形环：t=1/3 处峰值 1，用于外向鼓起（体积感） */
function ring(t) {
  return 6.75 * t * (1 - t) * (1 - t);
}

const grabs = [];

function params() { return state.params; }
function S() { return Math.min(1, state.aspect); }
function lmax() { const P = params(); return P.stretch * P.radius * S(); }

function radiusEff(g) {
  const P = params();
  const pull = Math.hypot(g.pull.x, g.pull.y);
  return P.radius * S() * (1 + CFG.radiusGrow * Math.min(1, pull / lmax()));
}

function grabStrength(g) {
  return Math.min(1, (g.ease * 1000) / CFG.grabEaseMs) * g.weight;
}

/* 位移场：给定 iso 坐标，返回叠加所有抓取后的位移 {x,y}（iso 空间） */
function displacementAt(ix, iy) {
  let dx = 0, dy = 0, wsum = 0;
  const P = params();
  for (const g of grabs) {
    const strength = grabStrength(g);
    if (strength <= 0) continue;
    const rx = ix - g.anchor.x, ry = iy - g.anchor.y;
    const d = Math.hypot(rx, ry);
    const t = clamp(d / radiusEff(g), 0, 1);
    const w = falloff(t) * strength;
    const dirx = d > 1e-5 ? rx / d : 0, diry = d > 1e-5 ? ry / d : 0;
    const pl = Math.hypot(g.pull.x, g.pull.y);
    dx += w * g.pull.x + P.bulge * pl * ring(t) * dirx * strength;
    dy += w * g.pull.y + P.bulge * pl * ring(t) * diry * strength;
    wsum += w;
  }
  return { x: dx, y: dy, wsum };
}

/* 反解：屏幕 iso 坐标 → rest uv（迭代扣除位移） */
function invert(ix, iy) {
  let u = ix / state.aspect, v = iy;
  for (let k = 0; k < 3; k++) {
    const d = displacementAt(u * state.aspect, v);
    u = (ix - d.x) / state.aspect;
    v = iy - d.y;
  }
  return { u, v };
}

function tryGrab(pointerId, ix, iy) {
  if (grabs.filter(g => !g.released).length >= CFG.maxGrabs) {
    const old = grabs.findIndex(g => g.released);
    if (old < 0) return null;
    grabs.splice(old, 1);
  }
  const rest = invert(ix, iy);
  if (rest.u < 0 || rest.u > 1 || rest.v < 0 || rest.v > 1) return null;
  const weight = sampleMask(rest.u, rest.v);
  if (weight < 0.05) return null;
  const g = {
    pointerId,
    anchor: { x: rest.u * state.aspect, y: rest.v },
    pointer: { x: ix, y: iy },
    pull: { x: 0, y: 0 },
    vel: { x: 0, y: 0 },
    ease: 0,
    weight,
    released: false,
  };
  grabs.push(g);
  return g;
}

function moveGrab(pointerId, ix, iy) {
  const g = grabs.find(a => a.pointerId === pointerId && !a.released);
  if (g) { g.pointer.x = ix; g.pointer.y = iy; }
}

function releaseGrab(pointerId) {
  const g = grabs.find(a => a.pointerId === pointerId && !a.released);
  if (g) g.released = true;
  return g || null;
}

function releaseAll() { grabs.length = 0; }

/* 二阶质量-弹簧-阻尼单步 */
function springStep(pos, vel, target, omega, zeta, dt) {
  const ax = omega * omega * (target.x - pos.x) - 2 * zeta * omega * vel.x;
  const ay = omega * omega * (target.y - pos.y) - 2 * zeta * omega * vel.y;
  vel.x += ax * dt; vel.y += ay * dt;
  pos.x += vel.x * dt; pos.y += vel.y * dt;
}

function updateGrabs(dt) {
  if (!grabs.length) return;
  const P = params();
  const t = Math.min(dt, CFG.maxDt);
  const lmaxV = lmax();
  const omegaRel = 2 * Math.PI * P.freq;
  const zetaRel = mapZeta(mapQ(P.wobble)); // 晃动次数 → 阻尼（原版 Q/Z 映射）
  const sub = Math.max(1, Math.ceil(t / CFG.substep));
  const h = t / sub;

  for (let i = grabs.length - 1; i >= 0; i--) {
    const g = grabs[i];
    g.ease += t;
    let tx = 0, ty = 0, omega, zeta;
    if (!g.released) {
      const dx = g.pointer.x - g.anchor.x, dy = g.pointer.y - g.anchor.y;
      const b = Math.hypot(dx, dy);
      if (b > 1e-9) {
        const E = lmaxV * Math.tanh(b / lmaxV); // 拉伸饱和
        tx = dx / b * E; ty = dy / b * E;
      }
      omega = CFG.dragOmega; zeta = CFG.dragZeta;
    } else {
      omega = omegaRel; zeta = zetaRel;
    }
    for (let k = 0; k < sub; k++) springStep(g.pull, g.vel, { x: tx, y: ty }, omega, zeta, h);
    if (g.released &&
        Math.hypot(g.pull.x, g.pull.y) < CFG.settlePos * S() &&
        Math.hypot(g.vel.x, g.vel.y) < CFG.settleVel * S()) {
      grabs.splice(i, 1);
    }
  }
}

/* 把位移场采样到网格顶点 */
function sampleMeshDisplacement() {
  for (const p of state.verts) {
    if (p.m < 0.05) { p.ox = 0; p.oy = 0; continue; }
    const d = displacementAt(p.u * state.aspect, p.v);
    const m = p.m / Math.max(1, d.wsum);
    p.ox = d.x * m / state.aspect;
    p.oy = d.y * m;
  }
}

/* ---------------- 渲染 ---------------- */
function render() {
  const sw = stage.clientWidth, sh = stage.clientHeight;
  ctx.clearRect(0, 0, sw, sh);
  if (!state.img) return;
  ctx.fillStyle = "#efe6dd";
  ctx.fillRect(0, 0, sw, sh);

  if (state.mode === "paint") {
    drawImageRest();
    drawMaskOverlay();
  } else if (grabs.length > 0) {
    renderWarp();
  } else {
    drawImageRest();
  }
}

function drawImageRest() {
  ctx.drawImage(state.img, state.base.x, state.base.y, state.base.w, state.base.h);
}

function drawMaskOverlay() {
  const b = state.base;
  // 离屏预览分辨率（涂抹静态重绘，省性能）
  const PW = Math.max(2, Math.round(Math.min(420, state.imgW)));
  const PH = Math.max(2, Math.round(PW * state.imgH / state.imgW));
  if (!state.tint) { state.tint = document.createElement("canvas"); state.tintCtx = state.tint.getContext("2d", { willReadFrequently: true }); }
  const tc = state.tint, tg = state.tintCtx;
  if (tc.width !== PW || tc.height !== PH) { tc.width = PW; tc.height = PH; }
  const out = tg.createImageData(PW, PH);
  const od = out.data;
  const iw = state.imgCacheW, ih = state.imgCacheH;
  // 原版着色器：mq = floor(m*4+.5)/4；bright = .45+.4*mq；粉叠加 .35*mq*(1,.55,.68)
  for (let Y = 0; Y < PH; Y++) {
    const v = Y / (PH - 1);
    for (let X = 0; X < PW; X++) {
      const u = X / (PW - 1);
      const m = sampleMask(u, v);
      const mq = Math.floor(m * 4 + 0.5) / 4;
      const bright = 0.45 + 0.4 * mq;
      const tint = 0.35 * mq;
      const col = sampleImage(u * iw, v * ih);
      const o = (Y * PW + X) * 4;
      od[o]     = Math.min(255, col[0] * bright + 255 * tint);
      od[o + 1] = Math.min(255, col[1] * bright + 255 * 0.55 * tint);
      od[o + 2] = Math.min(255, col[2] * bright + 255 * 0.68 * tint);
      od[o + 3] = col[3];
    }
  }
  tg.putImageData(out, 0, 0);
  ctx.drawImage(tc, b.x, b.y, b.w, b.h);
}

/* 软件网格光栅化：逐像素反向映射到原图采样，三角形/四边形间连续无缝 */
function ensureWarp(W, H) {
  if (!state.warp || state.warp.width !== W || state.warp.height !== H) {
    state.warp = document.createElement("canvas");
    state.warp.width = W; state.warp.height = H;
    state.wctx = state.warp.getContext("2d", { willReadFrequently: true });
    state.wimg = state.wctx.createImageData(W, H);
  }
}

function renderWarp() {
  const b = state.base, cols = state.cols, rows = state.rows, v = state.verts;
  const W = Math.max(2, Math.round(Math.min(420, state.imgW)));
  const H = Math.max(2, Math.round(W * state.imgH / state.imgW));
  ensureWarp(W, H);
  const idx = (i, j) => j * (cols + 1) + i;
  const n = v.length;
  const px = new Float32Array(n), py = new Float32Array(n);
  const ru = new Float32Array(n), rv = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const p = v[k];
    px[k] = (p.u + p.ox) * W;
    py[k] = (p.v + p.oy) * H;
    ru[k] = p.u; rv[k] = p.v;
  }
  const data = state.wimg.data, iw = state.imgCacheW, ih = state.imgCacheH;
  // 清空为背景
  data.fill(0);

  const rasterTri = (A, B, C) => {
    const x0 = px[A], y0 = py[A], x1 = px[B], y1 = py[B], x2 = px[C], y2 = py[C];
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(den) < 1e-6) return;
    const inv = 1 / den;
    for (let Y = minY; Y <= maxY; Y++) {
      for (let X = minX; X <= maxX; X++) {
        const wA = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) * inv;
        const wB = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) * inv;
        const wC = 1 - wA - wB;
        if (wA < 0 || wB < 0 || wC < 0) continue;
        const u = wA * ru[A] + wB * ru[B] + wC * ru[C];
        const vv = wA * rv[A] + wB * rv[B] + wC * rv[C];
        const col = sampleImage(u * iw, vv * ih);
        const o = (Y * W + X) * 4;
        data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2]; data[o + 3] = col[3];
      }
    }
  };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const A = idx(i, j), B = idx(i + 1, j), C = idx(i, j + 1), D = idx(i + 1, j + 1);
      rasterTri(A, B, C);
      rasterTri(B, D, C);
    }
  }
  state.wctx.putImageData(state.wimg, 0, 0);
  ctx.drawImage(state.warp, b.x, b.y, b.w, b.h);
}

/* ---------------- 音效 ---------------- */
let actx = null;
function ensureAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) actx = new AC();
  }
  if (actx && actx.state === "suspended") actx.resume();
}
function playPop(grab) {
  if (!state.soundOn || state.volume <= 0) return;
  ensureAudio();
  if (!actx) return;
  const t = actx.currentTime;
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = "sine";
  const f0 = grab ? 240 : 185, f1 = grab ? 165 : 130;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.25 * state.volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  osc.connect(gain).connect(actx.destination);
  osc.start(t); osc.stop(t + 0.2);
}

/* ---------------- 视图 ---------------- */
function resetView() {
  state.view = { scale: 1, ox: 0, oy: 0 };
  state.dirty = true;
}

/* ---------------- 主循环 ---------------- */
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (state.mode === "play") {
    updateGrabs(dt);
    sampleMeshDisplacement();
  }
  render();
  requestAnimationFrame(loop);
}

/* ---------------- 状态切换 ---------------- */
function setMode(mode) {
  state.mode = mode;
  els.empty.hidden = mode !== "load";
  els.paintUi.hidden = mode !== "paint";
  els.toolbar.hidden = mode !== "play";
  els.resetView.hidden = mode === "load";
  els.stepLoad.classList.toggle("active", mode === "load");
  els.stepPaint.classList.toggle("active", mode === "paint");
  els.stepPlay.classList.toggle("active", mode === "play");
  els.stepPaint.disabled = mode === "load";
  els.stepPlay.disabled = mode === "load" || mode === "paint";
  state.dirty = true;
}

function enterPaint() {
  releaseAll();
  setMode("paint");
}
function enterPlay() {
  if (!state.painted) { allMochi(); toast("没涂任何地方，整张图都变软糯了"); }
  refreshMeshMask();
  releaseAll();
  setMode("play");
}

/* ---------------- 输入：指针 ---------------- */
function stagePos(e) {
  const r = stage.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}
/* 屏幕坐标 → iso 坐标（rest 空间由 grab 反解） */
function toIso(px, py) {
  const [u, v] = screenToUV(px, py);
  return { x: u * state.aspect, y: v };
}

function onPointerDown(e) {
  ensureAudio();
  const [px, py] = stagePos(e);
  state.pointers.set(e.pointerId, { x: px, y: py });
  canvas.setPointerCapture?.(e.pointerId);

  if (state.mode === "paint") {
    if (state.pointers.size === 1) {
      const [u, v] = screenToUV(px, py);
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) paintAt(u, v, state.tool === "eraser");
    } else if (state.pointers.size === 2) {
      const pts = [...state.pointers.values()];
      state.pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: state.view.scale, ox: state.view.ox, oy: state.view.oy, mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
    }
  } else if (state.mode === "play") {
    if (state.pointers.size === 1) {
      const iso = toIso(px, py);
      const g = tryGrab(e.pointerId, iso.x, iso.y);
      if (g) playPop(true);
      else if (state.pointers.size >= 2) {
        grabs.forEach(x => { if (!x.released) releaseGrab(x.pointerId); });
      }
    } else if (state.pointers.size === 2) {
      // 第二指落下：进入双指手势，释放所有抓取
      grabs.forEach(x => releaseGrab(x.pointerId));
      const pts = [...state.pointers.values()];
      state.pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: state.view.scale, ox: state.view.ox, oy: state.view.oy, mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
    }
  }
}

function onPointerMove(e) {
  if (!state.pointers.has(e.pointerId)) return;
  const [px, py] = stagePos(e);
  state.pointers.set(e.pointerId, { x: px, y: py });

  if (state.mode === "paint") {
    if (state.pointers.size === 1) {
      const [u, v] = screenToUV(px, py);
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) paintAt(u, v, state.tool === "eraser");
      moveBrushCursor(px, py);
    } else if (state.pointers.size === 2 && state.pinch) {
      const pts = [...state.pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      state.view.scale = clamp(state.pinch.scale * (d / state.pinch.d), 1, 3.5);
      state.view.ox = state.pinch.ox + (mx - state.pinch.mx);
      state.view.oy = state.pinch.oy + (my - state.pinch.my);
    }
  } else if (state.mode === "play") {
    if (state.pointers.size === 2 && state.pinch) {
      const pts = [...state.pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      state.view.scale = clamp(state.pinch.scale * (d / state.pinch.d), 1, 3.5);
      state.view.ox = state.pinch.ox + (mx - state.pinch.mx);
      state.view.oy = state.pinch.oy + (my - state.pinch.my);
    } else if (state.pointers.size === 1) {
      const iso = toIso(px, py);
      moveGrab(e.pointerId, iso.x, iso.y);
    }
  }
}

function onPointerUp(e) {
  state.pointers.delete(e.pointerId);
  if (state.mode === "play") {
    const g = releaseGrab(e.pointerId);
    if (g) {
      const inten = Math.min(1, Math.hypot(g.pull.x, g.pull.y) / lmax());
      playPop(false);
    }
  }
  if (state.pointers.size < 2) state.pinch = null;
  hideBrushCursor();
}

function moveBrushCursor(px, py) {
  const cur = els.brushCursor;
  const r = state.brushSize * Math.min(state.base.w, state.base.h) * state.view.scale;
  cur.hidden = false;
  cur.style.left = px + "px"; cur.style.top = py + "px";
  cur.style.width = cur.style.height = r * 2 + "px";
}
function hideBrushCursor() { els.brushCursor.hidden = true; }

/* ---------------- 拖拽 / 粘贴 ---------------- */
function bindDnD() {
  const ov = els.dropOverlay;
  ["dragenter", "dragover"].forEach(ev => stage.addEventListener(ev, (e) => {
    e.preventDefault(); ov.hidden = false;
  }));
  ["dragleave", "drop"].forEach(ev => stage.addEventListener(ev, (e) => {
    e.preventDefault();
    if (ev === "dragleave" && e.relatedTarget) return;
    ov.hidden = true;
  }));
  stage.addEventListener("drop", (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (f) loadFile(f);
  });
  document.addEventListener("paste", (e) => {
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith("image/"));
    if (item) loadFile(item.getAsFile());
  });
}

/* ---------------- UI 绑定 ---------------- */
function bindUi() {
  $("btnPick").onclick = () => fileInput.click();
  $("btnSample").onclick = () => makeSampleImage();
  fileInput.onchange = () => { loadFile(fileInput.files[0]); fileInput.value = ""; };

  $("btnBrush").onclick = () => { state.tool = "brush"; syncToolButtons(); };
  $("btnEraser").onclick = () => { state.tool = "eraser"; syncToolButtons(); };
  $("brushType").querySelectorAll("button").forEach(b => b.onclick = () => {
    state.brushType = b.dataset.type;
    $("brushType").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
  });
  $("brushSize").oninput = (e) => state.brushSize = parseFloat(e.target.value);
  $("btnClearMask").onclick = () => { clearMask(); refreshMeshMask(); };
  $("btnAllMochi").onclick = () => allMochi();
  $("btnPlay").onclick = () => enterPlay();

  $("btnChangeImage").onclick = () => { fileInput.click(); };
  $("btnRepaint").onclick = () => enterPaint();
  $("btnSound").onclick = () => { state.soundOn = !state.soundOn; syncSoundBtn(); };
  $("btnResetView").onclick = resetView;

  els.stepLoad.onclick = () => { if (state.mode !== "load") location.reload(); };
  els.stepPaint.onclick = () => { if (state.mode === "play") enterPaint(); };

  $("btnOptions").onclick = openPanel;
  $("btnClosePanel").onclick = closePanel;
  els.panelBackdrop.onclick = closePanel;
  bindParams();
  $("btnResetParams").onclick = resetParams;

  $("btnRecord").onclick = onRecordTap;
  $("recFormat").querySelectorAll("button").forEach(b => b.onclick = () => {
    state.recFmt = b.dataset.fmt;
    $("recFormat").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
  });

  $("btnDownload").onclick = downloadPreview;
  $("btnShare").onclick = sharePreview;
  $("btnPreviewBack").onclick = closePreview;

  $("btnHome").onclick = () => { location.href = "/"; };
}

function syncToolButtons() {
  $("btnBrush").classList.toggle("active", state.tool === "brush");
  $("btnEraser").classList.toggle("active", state.tool === "eraser");
}
function syncSoundBtn() {
  const on = els.toolbar.querySelector("#btnSound");
  on.querySelector(".ico-on").hidden = !state.soundOn;
  on.querySelector(".ico-off").hidden = state.soundOn;
}

/* ---------------- 参数面板 ---------------- */
const PARAM_IDS = [["pSoftness", "softness"], ["pRadius", "radius"], ["pStretch", "stretch"], ["pFreq", "freq"], ["pWobble", "wobble"], ["pBulge", "bulge"], ["pVolume", "volume"]];
function bindParams() {
  for (const [id, key] of PARAM_IDS) {
    $(id).oninput = (e) => {
      const v = parseFloat(e.target.value);
      state.params[key] = v;
      if (key === "volume") state.volume = v;
    };
  }
}
function openPanel() { els.panel.hidden = false; els.panelBackdrop.hidden = false; }
function closePanel() { els.panel.hidden = true; els.panelBackdrop.hidden = true; }
function resetParams() {
  state.params = { ...DEFAULTS };
  state.volume = DEFAULTS.volume;
  for (const [id, key] of PARAM_IDS) $(id).value = state.params[key];
  $("pVolume").value = DEFAULTS.volume;
  toast("已恢复默认");
}

/* ---------------- 录制（视频 / GIF） ---------------- */
let recorder = null, recChunks = [], recBlob = null, recUrl = null, recKind = "";
let gifFrames = [], gifTimer = null;

function supportedMime() {
  const list = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  if (!window.MediaRecorder) return null;
  return list.find(m => MediaRecorder.isTypeSupported(m)) || null;
}

function onRecordTap() {
  if (state.mode !== "play") { toast('请在"开玩"页面录制'); return; }
  if (recorder || gifTimer) { stopRecording(); return; }
  if (state.recFmt === "gif") startGif(); else startVideo();
}

function startVideo() {
  const mime = supportedMime();
  if (!mime) { toast("当前环境不支持录制"); return; }
  const stream = canvas.captureStream(30);
  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
  recChunks = [];
  state.recMime = mime;
  recorder.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
  recorder.onstop = () => {
    recBlob = new Blob(recChunks, { type: state.recMime || mime });
    recKind = "video";
    stream.getTracks().forEach((t) => t.stop());
    showPreview();
  };
  recorder.start();
  toast("录制中！再点一次结束");
  syncRecordBtn(true);
}

function startGif() {
  gifFrames = [];
  const fps = 12, maxFrames = 6 * fps;
  const W = 480;
  const scale = Math.min(1, W / canvas.width);
  const gw = Math.round(canvas.width * scale), gh = Math.round(canvas.height * scale);
  state.gifW = gw; state.gifH = gh;
  const gcan = document.createElement("canvas"); gcan.width = gw; gcan.height = gh;
  const gctx = gcan.getContext("2d", { willReadFrequently: true });
  gifTimer = setInterval(() => {
    gctx.drawImage(canvas, 0, 0, gw, gh);
    gifFrames.push(gctx.getImageData(0, 0, gw, gh).data.buffer.slice(0));
    if (gifFrames.length >= maxFrames) stopRecording();
  }, 1000 / fps);
  toast(`正在录制 GIF！（最长 6 秒）`);
  syncRecordBtn(true);
}

function stopRecording() {
  if (recorder) { try { recorder.stop(); } catch {} recorder = null; }
  if (gifTimer) { clearInterval(gifTimer); gifTimer = null; encodeGif(); }
  syncRecordBtn(false);
}

function syncRecordBtn(on) {
  const btn = $("btnRecord");
  btn.querySelector(".ico-on").hidden = on;
  btn.querySelector(".ico-off").hidden = !on;
}

/* ---- GIF 编码（见 gifEncoder 注入） ---- */
function encodeGif() {
  toast("正在生成 GIF…");
  const fps = 12;
  encodeGifFrames(gifFrames, state.gifW, state.gifH, 1000 / fps).then((buf) => {
    recBlob = new Blob([buf], { type: "image/gif" });
    recKind = "gif";
    gifFrames = [];
    showPreview();
  }).catch(() => { toast("GIF 生成失败，可改用视频"); gifFrames = []; });
}

function showPreview() {
  if (recUrl) URL.revokeObjectURL(recUrl);
  recUrl = URL.createObjectURL(recBlob);
  els.previewMedia.innerHTML = "";
  let media;
  if (recKind === "gif") {
    media = document.createElement("img"); media.src = recUrl;
  } else {
    media = document.createElement("video"); media.src = recUrl; media.controls = true; media.loop = true;
  }
  els.previewMedia.append(media);
  els.previewNote.textContent = recKind === "gif" ? "GIF 已压缩，画质略有损失" : "";
  els.preview.hidden = false;
}

function closePreview() {
  els.preview.hidden = true;
  if (recUrl) { URL.revokeObjectURL(recUrl); recUrl = null; }
  recBlob = null;
}

function downloadPreview() {
  if (!recBlob) return;
  const ext = recKind === "gif" ? "gif" : (recBlob.type.includes("mp4") ? "mp4" : "webm");
  const a = document.createElement("a");
  a.href = recUrl;
  a.download = `mochi.${ext}`;
  document.body.append(a); a.click(); a.remove();
}

async function sharePreview() {
  if (!recBlob) return;
  const file = new File([recBlob], recKind === "gif" ? "mochi.gif" : "mochi.webm", { type: recBlob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "软糯脸蛋捏捏乐", text: "我把这张脸捏成了 Q 弹麻糬，你也试试！" }); }
    catch { toast("分享没打开，可点下载保存"); }
  } else {
    toast("当前浏览器不支持分享，可点下载保存");
  }
}

/* ---------------- 启动 ---------------- */
function init() {
  if (!canvas.getContext("2d")) { els.fatal.hidden = false; return; }

  bindUi();
  bindDnD();

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  setMode("load");
  requestAnimationFrame(loop);
}

document.addEventListener("DOMContentLoaded", init);
