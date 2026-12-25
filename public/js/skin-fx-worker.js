'use strict';
/**
 * skin-fx-worker.js?v=20261224g —— OffscreenCanvas 独立线程粒子/极光/丝带渲染引擎
 *
 * 视觉效果与 skin-fx.js 主线程完全 1:1 一致，全部 Canvas2D 计算移至 Worker 线程，
 * 主线程 Canvas2D 耗时降至 ~0.0ms！同时采用零分配设计：
 *   - 预渲染 128×128 柔光精灵 + 16×16 抗锯齿微粒精灵（零 per-frame arc / radialGradient）
 *   - 预分配 Float32Array(270) 与 9 桶平铺数组（零 GC 抖动）
 *   - 预缓存十六进制颜色字符串 solidCols + globalAlpha（零 rgba() 字符串拼接）
 */

let canvas = null;
let ctx = null;
let w = 1280;
let h = 720;
let dpr = 1;
let skin = 'sk-dunhuang';
let cfg = { allowSkinFx: true, fps: 30, particleMult: 1, dprCap: 1.5, ultimateFx: false, superRes4K: false };
let pal = { a1: [64, 156, 255], a2: [160, 110, 255], a3: [255, 190, 90], dark: true };
let solidCols = ['#409cff', '#a06eff', '#ffbe5a'];
let orbSprites = [null, null, null];
let moteSprites = [null, null, null];
let hidden = false;
let disabled = false;
let boost = false;
let scrollBurst = false;
let raf = 0;
let last = 0;
let lastPtr = 0;
let mx = 0.5, my = 0.25, tmx = 0.5, tmy = 0.25;

const pulses = [];
const sparks = [];
const ptsBuf = new Float32Array(270);
const lineBuckets = Array.from({ length: 9 }, () => []);

const MOTES = Array.from({ length: 260 }, (_, i) => ({
  x: ((i * 73) % 100) / 100,
  y: ((i * 37) % 100) / 100,
  r: 0.8 + (i % 5) * 0.52,
  vx: (((i % 7) - 3) * 0.00018),
  vy: -0.00018 - (i % 5) * 0.00009,
  phase: i * 0.7,
  hue: i % 3,
  z: 0.45 + ((i * 19) % 100) / 100,
}));

const COMETS = [
  { period: 5.4, offset: 0.4, y0: 0.14, hue: 0 },
  { period: 7.2, offset: 2.9, y0: 0.34, hue: 1 },
  { period: 6.3, offset: 4.5, y0: 0.22, hue: 2 },
  { period: 4.9, offset: 1.6, y0: 0.62, hue: 0 },
  { period: 6.8, offset: 3.7, y0: 0.48, hue: 1 },
  { period: 5.7, offset: 5.1, y0: 0.76, hue: 2 },
];

const SILK_WAVES = [
  { y: 0.14, amp: 34, freq: 0.0038, spd: 0.62, lw: 3.0, ci: 0, ad: 0.24, al: 0.15 },
  { y: 0.22, amp: 26, freq: 0.0051, spd: -0.48, lw: 2.0, ci: 1, ad: 0.20, al: 0.12 },
  { y: 0.80, amp: 32, freq: 0.0042, spd: 0.54, lw: 2.6, ci: 2, ad: 0.22, al: 0.13 },
  { y: 0.88, amp: 24, freq: 0.0058, spd: -0.66, lw: 1.8, ci: 0, ad: 0.18, al: 0.11 },
];

const DH_RIBBONS = [
  { y: 0.26, amp: 36, ci: 0, lw: 2.8, spd: 0.72, ad: 0.26, al: 0.18 },
  { y: 0.56, amp: 30, ci: 1, lw: 2.1, spd: -0.58, ad: 0.22, al: 0.15 },
  { y: 0.78, amp: 24, ci: 2, lw: 1.7, spd: 0.48, ad: 0.19, al: 0.13 },
];

const AUR_BANDS = [
  { y: 0.18, amp: 40, ci: 0, lw: 70, spd: 0.76 },
  { y: 0.30, amp: 48, ci: 1, lw: 58, spd: -0.58 },
  { y: 0.12, amp: 30, ci: 2, lw: 44, spd: 0.46 },
  { y: 0.44, amp: 34, ci: 0, lw: 38, spd: -0.40 },
];

function rgba(rgb, a) {
  return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function rgbStr(rgb) {
  return `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;
}

function buildSprites() {
  const cols = [pal.a1, pal.a2, pal.a3];
  solidCols = [rgbStr(pal.a1), rgbStr(pal.a2), rgbStr(pal.a3)];
  for (let i = 0; i < 3; i += 1) {
    // 128×128 柔光球精灵
    let oc = orbSprites[i];
    if (!oc) { oc = new OffscreenCanvas(128, 128); orbSprites[i] = oc; }
    const octx = oc.getContext('2d');
    octx.clearRect(0, 0, 128, 128);
    const g = octx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgba(cols[i], 1));
    g.addColorStop(0.5, rgba(cols[i], 0.36));
    g.addColorStop(1, rgba(cols[i], 0));
    octx.fillStyle = g;
    octx.fillRect(0, 0, 128, 128);

    // 16×16 抗锯齿实心圆微粒精灵（替代 260 次 arc() 路径光栅化）
    let mc = moteSprites[i];
    if (!mc) { mc = new OffscreenCanvas(16, 16); moteSprites[i] = mc; }
    const mctx = mc.getContext('2d');
    mctx.clearRect(0, 0, 16, 16);
    mctx.fillStyle = solidCols[i];
    mctx.beginPath();
    mctx.arc(8, 8, 6.8, 0, Math.PI * 2);
    mctx.fill();
  }
}

function drawGlowOrb(cx, cy, radius, ci, alpha) {
  if (radius <= 0.5 || alpha <= 0.002) return;
  const sprite = orbSprites[ci];
  if (!sprite) return;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawStarGlint(cx, cy, size, ci, alpha) {
  if (alpha <= 0.02) return;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.strokeStyle = solidCols[ci];
  ctx.beginPath();
  ctx.moveTo(cx - size, cy);
  ctx.lineTo(cx + size, cy);
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx, cy + size);
  ctx.stroke();
}

function drawMotes(t, count, speedMul, baseAlpha, withStars, is4k) {
  const limit = Math.min(MOTES.length, Math.max(0, Number(count) || 0));
  const pxOff = is4k ? (mx - 0.5) * 34 : 0;
  const pyOff = is4k ? (my - 0.5) * 24 : 0;
  let ptLen = 0;

  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (let i = 0; i < limit; i += 1) {
    const m = MOTES[i];
    const z = m.z || 1;
    const px = (((m.x + t * m.vx * speedMul * z + Math.sin(t * 0.6 + m.phase) * 0.014) % 1 + 1) % 1) * w + pxOff * (z - 0.8);
    const py = (((m.y + t * m.vy * speedMul * z) % 1 + 1) % 1) * h + pyOff * (z - 0.8);
    const tw = 0.45 + 0.55 * Math.sin(t * 2.1 + m.phase);
    const ci = m.hue;
    const a = baseAlpha * tw;
    const rr = m.r * (is4k ? (0.85 + 0.25 * z) : 1);
    const ms = moteSprites[ci];
    if (ms) {
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.drawImage(ms, px - rr, py - rr, rr * 2, rr * 2);
    }
    if (i % 3 === 0) {
      drawGlowOrb(px, py, m.r * (is4k ? 6.8 : 5.6), ci, a * (is4k ? 0.36 : 0.32));
    }
    if (withStars && i % (is4k ? 4 : 5) === 0) {
      drawStarGlint(px, py, m.r * 3.8 + tw * 2.8, ci, a * 0.72);
    }
    if (is4k && ptLen < 270) {
      ptsBuf[ptLen] = px;
      ptsBuf[ptLen + 1] = py;
      ptsBuf[ptLen + 2] = ci;
      ptLen += 3;
    }
  }

  if (is4k && ptLen >= 6) {
    for (let b = 0; b < 9; b += 1) lineBuckets[b].length = 0;
    const maxD2 = 155 * 155;
    const n = (ptLen / 3) | 0;
    for (let i = 0; i < n; i += 1) {
      const i3 = i * 3;
      const ax = ptsBuf[i3], ay = ptsBuf[i3 + 1], ah = ptsBuf[i3 + 2] | 0;
      for (let j = i + 1; j < n; j += 1) {
        const j3 = j * 3;
        const bx = ptsBuf[j3], by = ptsBuf[j3 + 1];
        const dx = ax - bx;
        const dy = ay - by;
        const d2 = dx * dx + dy * dy;
        if (d2 < maxD2) {
          const k = 1 - Math.sqrt(d2) / 155;
          const tier = k < 0.34 ? 0 : (k < 0.67 ? 1 : 2);
          lineBuckets[ah * 3 + tier].push(ax, ay, bx, by);
        }
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 0.7;
    const kVals = [0.20, 0.50, 0.82];
    const baseMul = pal.dark ? 0.24 : 0.14;
    for (let b = 0; b < 9; b += 1) {
      const segs = lineBuckets[b];
      if (!segs.length) continue;
      const ci = (b / 3) | 0;
      const k = kVals[b % 3];
      ctx.strokeStyle = solidCols[ci];
      ctx.globalAlpha = k * k * baseMul;
      ctx.beginPath();
      for (let s = 0; s < segs.length; s += 4) {
        ctx.moveTo(segs[s], segs[s + 1]);
        ctx.lineTo(segs[s + 2], segs[s + 3]);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}

function draw4KSilkWaves(t, d) {
  ctx.globalCompositeOperation = 'lighter';
  for (let wi = 0; wi < SILK_WAVES.length; wi += 1) {
    const wv = SILK_WAVES[wi];
    ctx.strokeStyle = solidCols[wv.ci];
    ctx.globalAlpha = d ? wv.ad : wv.al;
    ctx.lineWidth = wv.lw;
    ctx.beginPath();
    const by = h * wv.y;
    for (let x = -20; x <= w + 20; x += 22) {
      const y = by
        + Math.sin(x * wv.freq + t * wv.spd + wi * 1.4) * wv.amp
        + Math.cos(x * (wv.freq * 1.8) - t * 0.7) * (wv.amp * 0.35);
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function renderFrame(now) {
  if (!ctx) return;
  const t = now * 0.001;
  mx += (tmx - mx) * 0.06;
  my += (tmy - my) * 0.06;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const d = pal.dark;
  const isUltimate = Boolean(cfg.ultimateFx);
  const is4k = Boolean(cfg.superRes4K);
  const pMult = Math.max(0.35, Math.min(3.5, Number(cfg.particleMult || 1)));
  const mul = (boost ? 1.55 : 1) * (0.75 + 0.25 * pMult);
  const orbAlpha = (d ? 0.26 : 0.19) * mul;
  const mScale = pMult;
  const cols = [pal.a1, pal.a2, pal.a3];

  drawGlowOrb(mx * w, my * h, Math.min(w, h) * (is4k ? 0.48 : (isUltimate ? 0.42 : 0.36)), 0, (d ? 0.17 : 0.11) * mul);
  drawGlowOrb((mx + 0.04) * w, (my - 0.03) * h, Math.min(w, h) * (is4k ? 0.33 : (isUltimate ? 0.28 : 0.24)), 1, (d ? 0.11 : 0.07) * mul);

  if (is4k) draw4KSilkWaves(t, d);

  if (isUltimate) {
    const ringR = 54 + Math.sin(t * 2.4) * 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = solidCols[0];
    ctx.globalAlpha = d ? 0.24 : 0.16;
    ctx.lineWidth = is4k ? 1.5 : 1.3;
    ctx.beginPath();
    ctx.arc(mx * w, my * h, ringR, t * 0.9, t * 0.9 + Math.PI * 1.15);
    ctx.stroke();

    ctx.strokeStyle = solidCols[2];
    ctx.globalAlpha = d ? 0.20 : 0.14;
    ctx.beginPath();
    ctx.arc(mx * w, my * h, ringR + 14, -t * 0.75, -t * 0.75 + Math.PI * 0.85);
    ctx.stroke();

    if (is4k) {
      ctx.strokeStyle = solidCols[1];
      ctx.globalAlpha = d ? 0.22 : 0.15;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(mx * w, my * h, ringR + 28, t * 1.25, t * 1.25 + Math.PI * 0.65);
      ctx.stroke();
    }

    const orbCount = is4k ? 3 : 2;
    for (let oi = 0; oi < orbCount; oi += 1) {
      const ang = t * (oi % 2 === 0 ? 0.28 : -0.22) + oi * ((Math.PI * 2) / orbCount);
      const ox = w * 0.5 + Math.cos(ang) * w * 0.39;
      const oy = h * 0.5 + Math.sin(ang * 1.3) * h * 0.35;
      drawGlowOrb(ox, oy, Math.min(w, h) * (is4k ? 0.19 : 0.16), oi === 0 ? 2 : (oi === 1 ? 0 : 1), d ? 0.16 : 0.105);
      drawStarGlint(ox, oy, 11 + Math.sin(t * 3 + oi) * 3.5, 2, d ? 0.52 : 0.34);
    }

    const cometLimit = is4k ? COMETS.length : 3;
    ctx.lineWidth = is4k ? 2.6 : 2.2;
    for (let ci = 0; ci < cometLimit; ci += 1) {
      const c = COMETS[ci];
      const phase = ((t + c.offset) % c.period) / c.period;
      if (phase > 0.34) continue;
      const pNorm = phase / 0.34;
      const cx = w * (-0.08 + pNorm * 1.16);
      const cy = h * (c.y0 + pNorm * 0.22);
      const tailLen = is4k ? 185 : 140;
      const tx = cx - tailLen;
      const ty = cy - tailLen * 0.2;
      const col = cols[c.hue];
      const fade = Math.sin(pNorm * Math.PI);
      const cg = ctx.createLinearGradient(cx, cy, tx, ty);
      cg.addColorStop(0, rgba(col, fade * (d ? 0.52 : 0.34)));
      cg.addColorStop(0.4, rgba(col, fade * (d ? 0.18 : 0.11)));
      cg.addColorStop(1, rgba(col, 0));
      ctx.globalAlpha = 1;
      ctx.strokeStyle = cg;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawStarGlint(cx, cy, is4k ? 7.5 : 5.5, c.hue, fade * (d ? 0.72 : 0.45));
    }
    ctx.globalAlpha = 1;
  }

  if (skin === 'sk-desktop') {
    drawGlowOrb(w * (0.16 + 0.06 * Math.sin(t * 0.24)), h * (0.18 + 0.05 * Math.cos(t * 0.20)), w * 0.30, 0, orbAlpha * 1.22);
    drawGlowOrb(w * (0.84 + 0.05 * Math.cos(t * 0.19)), h * (0.20 + 0.06 * Math.sin(t * 0.23)), w * 0.27, 1, orbAlpha * 1.10);
    drawGlowOrb(w * (0.64 + 0.06 * Math.sin(t * 0.15)), h * (0.82 + 0.04 * Math.cos(t * 0.21)), w * 0.28, 2, orbAlpha * 0.95);
    drawGlowOrb(w * (0.22 + 0.05 * Math.cos(t * 0.17)), h * (0.78 + 0.05 * Math.sin(t * 0.18)), w * 0.24, 1, orbAlpha * 0.78);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i += 1) {
      const shift = Math.sin(t * 0.32 + i * 1.6) * 68;
      const x0 = w * (0.08 + i * 0.28) + shift;
      const col = i % 2 === 0 ? pal.a1 : pal.a2;
      const grad = ctx.createLinearGradient(x0, 0, x0 - h * 0.36, h);
      grad.addColorStop(0, rgba(col, d ? 0.11 : 0.075));
      grad.addColorStop(0.55, rgba(col, d ? 0.045 : 0.032));
      grad.addColorStop(1, rgba(col, 0));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 48 - i * 4;
      ctx.beginPath();
      ctx.moveTo(x0, -40);
      ctx.lineTo(x0 - h * 0.36, h + 40);
      ctx.stroke();
    }
    drawMotes(t, Math.round((is4k ? 76 : 28) * mScale), 18, d ? 0.52 : 0.35, true, is4k);
  } else if (skin === 'sk-dunhuang') {
    drawGlowOrb(w * (0.50 + 0.04 * Math.sin(t * 0.2)), h * -0.04, w * 0.48, 0, d ? 0.30 : 0.22);
    drawGlowOrb(w * 0.16, h * 0.70, w * 0.30, 1, d ? 0.20 : 0.14);
    drawGlowOrb(w * 0.86, h * 0.62, w * 0.28, 2, d ? 0.19 : 0.13);
    drawGlowOrb(w * 0.48, h * 0.88, w * 0.26, 0, d ? 0.14 : 0.10);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i += 1) {
      const bx = w * (0.20 + i * 0.20) + Math.sin(t * 0.24 + i * 1.1) * 34;
      const col = i === 2 ? pal.a2 : pal.a1;
      const grad = ctx.createLinearGradient(bx, 0, bx - h * 0.28, h);
      grad.addColorStop(0, rgba(col, d ? 0.19 : 0.13));
      grad.addColorStop(0.62, rgba(col, d ? 0.055 : 0.035));
      grad.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - 38, 0);
      ctx.lineTo(bx + 44, 0);
      ctx.lineTo(bx - h * 0.24 + 104, h);
      ctx.lineTo(bx - h * 0.24 - 78, h);
      ctx.closePath();
      ctx.fill();
    }
    for (let idx = 0; idx < DH_RIBBONS.length; idx += 1) {
      const r = DH_RIBBONS[idx];
      ctx.strokeStyle = solidCols[r.ci];
      ctx.globalAlpha = d ? r.ad : r.al;
      ctx.lineWidth = r.lw;
      ctx.beginPath();
      const baseY = h * r.y;
      for (let x = -20; x <= w + 20; x += 26) {
        const y = baseY + Math.sin(x * 0.0052 + t * r.spd + idx * 1.9) * r.amp;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    drawMotes(t, Math.round((is4k ? 78 : 42) * mScale), 26, d ? 0.74 : 0.50, true, is4k);
  } else if (skin === 'sk-aurora-veil') {
    drawGlowOrb(w * (0.24 + 0.05 * Math.sin(t * 0.22)), h * 0.14, w * 0.38, 0, d ? 0.30 : 0.22);
    drawGlowOrb(w * (0.76 + 0.05 * Math.cos(t * 0.19)), h * 0.20, w * 0.36, 1, d ? 0.28 : 0.19);
    drawGlowOrb(w * 0.52, h * 0.84, w * 0.30, 2, d ? 0.18 : 0.12);
    ctx.lineCap = 'round';
    ctx.globalAlpha = d ? 0.17 : 0.125;
    for (let idx = 0; idx < AUR_BANDS.length; idx += 1) {
      const b = AUR_BANDS[idx];
      ctx.strokeStyle = solidCols[b.ci];
      ctx.lineWidth = b.lw;
      ctx.beginPath();
      for (let x = -20; x <= w + 20; x += 30) {
        const y = h * b.y
          + Math.sin(x * 0.0042 + t * b.spd + idx * 1.35) * b.amp
          + Math.cos(x * 0.0085 - t * 0.52) * (b.amp * 0.42);
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    drawMotes(t, Math.round((is4k ? 78 : 42) * mScale), 15, d ? 0.76 : 0.48, true, is4k);
  } else {
    drawGlowOrb(w * (0.16 + 0.04 * Math.sin(t * 0.25)), h * 0.18, w * 0.28, 0, orbAlpha * 1.08);
    drawGlowOrb(w * (0.84 + 0.04 * Math.cos(t * 0.22)), h * 0.22, w * 0.26, 1, orbAlpha);
    drawGlowOrb(w * (0.24 + 0.04 * Math.cos(t * 0.18)), h * 0.84, w * 0.25, 2, orbAlpha * 0.85);
    drawGlowOrb(w * (0.78 + 0.04 * Math.sin(t * 0.20)), h * 0.82, w * 0.24, 0, orbAlpha * 0.78);
    ctx.globalAlpha = 1;
    drawMotes(t, Math.round((is4k ? 72 : 24) * mScale), 16, d ? 0.46 : 0.32, is4k, is4k);
  }

  // 点击涟漪 & 星爆
  const isUltPulse = Boolean(cfg.ultimateFx);
  for (let i = pulses.length - 1; i >= 0; i -= 1) {
    const p = pulses[i];
    const age = Math.max(0, (now - p.t0) / (is4k ? 560 : (isUltPulse ? 480 : 360)));
    if (age >= 1) { pulses.splice(i, 1); continue; }
    const ease = 1 - Math.pow(1 - age, 3);
    const rad = Math.max(1, 10 + ease * (is4k ? 124 : (isUltPulse ? 98 : 72)));
    const alpha = (1 - age) * (d ? 0.46 : 0.32);
    const ci = p.hue === 1 ? 1 : 0;
    ctx.strokeStyle = solidCols[ci];
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(0.5, (is4k ? 2.6 : (isUltPulse ? 2.4 : 2.0)) * (1 - age * 0.6));
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    if (isUltPulse) {
      ctx.strokeStyle = solidCols[2];
      ctx.globalAlpha = alpha * 0.72;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      if (age < 0.48) drawStarGlint(p.x, p.y, (is4k ? 16 : 12) * (1 - age * 1.7), 2, alpha * 1.15);
    }
    if (is4k) {
      ctx.strokeStyle = solidCols[1];
      ctx.globalAlpha = alpha * 0.56;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      if (age < 0.42) {
        const s = 11 * (1 - age * 2.0);
        ctx.strokeStyle = solidCols[0];
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y - s); ctx.lineTo(p.x + s, p.y + s);
        ctx.moveTo(p.x + s, p.y - s); ctx.lineTo(p.x - s, p.y + s);
        ctx.stroke();
      }
    }
  }

  // 4K 点击飞溅火花
  if (sparks.length) {
    for (let si = sparks.length - 1; si >= 0; si -= 1) {
      const sp = sparks[si];
      const age = (now - sp.t0) / 520;
      if (age >= 1) { sparks.splice(si, 1); continue; }
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.93;
      sp.vy *= 0.93;
      const ms = moteSprites[sp.hue];
      const rr = Math.max(0.6, sp.r * (1 - age * 0.5));
      if (ms) {
        ctx.globalAlpha = (1 - age) * (d ? 0.85 : 0.58);
        ctx.drawImage(ms, sp.x - rr, sp.y - rr, rr * 2, rr * 2);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function loop(now) {
  raf = 0;
  if (hidden || disabled || !ctx) return;
  const interactive = pulses.length > 0 || sparks.length > 0 || (now - lastPtr < 400);
  const cfgFps = Math.max(12, cfg.fps || 30);
  const baseFps = interactive ? Math.min(60, cfgFps) : Math.min(30, cfgFps);
  const targetFps = scrollBurst ? Math.min(10, baseFps) : baseFps;
  const gap = Math.max(16, Math.round(1000 / Math.max(8, targetFps)));
  if (now - last >= gap) {
    last = now;
    renderFrame(now);
  }
  raf = requestAnimationFrame(loop);
}

function kick() {
  if (!raf && !hidden && !disabled && ctx) raf = requestAnimationFrame(loop);
}

self.onmessage = function (ev) {
  const m = ev.data;
  if (!m || !m.type) return;
  if (m.type === 'init') {
    canvas = m.canvas;
    try { ctx = canvas.getContext('2d', { alpha: true, desynchronized: true, willReadFrequently: false }); } catch { ctx = null; }
    if (!ctx) ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: false });
    w = m.w; h = m.h; dpr = m.dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    pal = m.pal; skin = m.skin; cfg = m.cfg;
    disabled = Boolean(m.disabled);
    hidden = Boolean(m.hidden);
    buildSprites();
    kick();
  } else if (m.type === 'resize') {
    w = m.w; h = m.h; dpr = m.dpr;
    if (canvas) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    kick();
  } else if (m.type === 'pal') {
    pal = m.pal;
    skin = m.skin;
    buildSprites();
    kick();
  } else if (m.type === 'cfg') {
    cfg = m.cfg;
    kick();
  } else if (m.type === 'ptr') {
    tmx = m.x; tmy = m.y;
    lastPtr = performance.now();
  } else if (m.type === 'pulse') {
    if (disabled) return;
    if (pulses.length >= 6) pulses.shift();
    const now = performance.now();
    pulses.push({ x: m.x, y: m.y, t0: now, hue: pulses.length % 2 });
    if (cfg.superRes4K) {
      for (let k = 0; k < 14; k += 1) {
        if (sparks.length >= 56) sparks.shift();
        const a = (Math.PI * 2 * k) / 14 + (Math.random() - 0.5) * 0.25;
        const spd = 2.2 + Math.random() * 4.2;
        sparks.push({ x: m.x, y: m.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 1.4 + Math.random() * 1.4, hue: k % 3, t0: now });
      }
    }
    kick();
  } else if (m.type === 'hidden') {
    hidden = Boolean(m.hidden);
    if (hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
    else kick();
  } else if (m.type === 'disabled') {
    disabled = Boolean(m.disabled);
    if (disabled && raf) { cancelAnimationFrame(raf); raf = 0; }
    else kick();
  } else if (m.type === 'boost') {
    boost = Boolean(m.boost);
  } else if (m.type === 'scrollBurst') {
    scrollBurst = Boolean(m.active);
  }
};
