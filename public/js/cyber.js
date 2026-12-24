/**
 * cyber.js —— 赛博朋克特效引擎
 *
 * 三件小事，全是锦上添花，任一失败都不影响功能：
 *   1. 注入 CRT 暗角层 + 粒子容器（纯装饰，pointer-events: none）
 *   2. 点击按钮/链接时从点击处炸出像素粒子（Web Animations API，不引库）
 *   3. 页面标题每隔几秒一次故障闪烁（青红错位，CRT 的「信号不稳」）
 *
 * 性能约定：
 *   - 读取 <html data-perf>：lite/static 不生成粒子、不启动故障循环；
 *     balanced 粒子减半。
 *   - 标题扫描用 MutationObserver 观察 #view + rAF 去抖，不再监听整个 body；
 *     否则 CodeMirror 每敲一个键都会触发一次全文档查询。
 *   - 粒子层有总量上限，连点不会无限堆积节点。
 */

const perf = () => document.documentElement.dataset.perf || 'full';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------ 装饰层 */
function ensureLayers() {
  if (!document.getElementById('cyberVignette')) {
    const v = document.createElement('div');
    v.id = 'cyberVignette';
    v.className = 'cyber-vignette';
    v.setAttribute('aria-hidden', 'true');
    document.body.appendChild(v);
  }
  if (!document.getElementById('cyberParticles')) {
    const layer = document.createElement('div');
    layer.id = 'cyberParticles';
    layer.className = 'cy-particle-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
}

/* ------------------------------------------------------------ 点击粒子 */
const PARTICLE_COLORS = ['#00f0ff', '#ff2a6d', '#fcee0a', '#05ffa1'];
const PARTICLE_CAP = 24;

function fxCfg() {
  if (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function') {
    return window.CQFxTier.getConfig();
  }
  const p = perf();
  const off = REDUCED || p === 'lite' || p === 'static';
  return { allowMotionFx: !off, particleMult: off ? 0 : (p === 'balanced' ? 0.5 : 1) };
}

function spawnParticles(x, y) {
  const cfg = fxCfg();
  if (REDUCED || !cfg.allowMotionFx || cfg.particleMult <= 0) return;
  const layer = document.getElementById('cyberParticles');
  if (!layer) return;
  if (layer.childElementCount >= PARTICLE_CAP) return;
  const count = perf() === 'full' ? 6 : 4;
  for (let i = 0; i < count; i += 1) {
    const p = document.createElement('i');
    p.className = 'cy-particle';
    const angle = Math.random() * Math.PI * 2;
    const dist = 22 + Math.random() * 52;
    const size = Math.round(2 + Math.random() * 3);
    const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length];
    p.style.cssText = `left:${x}px; top:${y}px; width:${size}px; height:${size}px; color:${color}; background:${color};`;
    layer.appendChild(p);
    p.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) rotate(${180 + Math.random() * 180}deg)`, opacity: 0 },
    ], {
      duration: 380 + Math.random() * 240,
      easing: 'cubic-bezier(.15, .85, .35, 1)',
    }).onfinish = () => p.remove();
  }
}

/* ------------------------------------------------------------ 标题故障 */
function armGlitchTitles() {
  document.querySelectorAll('.page-title').forEach((t) => {
    if (t.classList.contains('glitch-title')) return;
    t.classList.add('glitch-title');
    t.setAttribute('data-text', t.textContent.trim());
  });
}

function scheduleGlitch() {
  const cfg = fxCfg();
  const delay = cfg.particleMult <= 0.6 ? 9000 + Math.random() * 5000 : 5200 + Math.random() * 4200;
  setTimeout(() => {
    const c = fxCfg();
    if (!document.hidden && !REDUCED && c.allowMotionFx && c.particleMult > 0) {
      const titles = Array.from(document.querySelectorAll('.glitch-title'));
      if (titles.length) {
        const pick = titles[Math.floor(Math.random() * titles.length)];
        pick.classList.add('is-glitching');
        setTimeout(() => pick.classList.remove('is-glitching'), 400);
      }
    }
    scheduleGlitch();
  }, delay);
}

/* ------------------------------------------------------------ 挂载 */
function mount() {
  ensureLayers();
  document.addEventListener('click', (e) => {
    const c = fxCfg();
    if (REDUCED || !c.allowMotionFx || c.particleMult <= 0) return;
    const hit = e.target.closest('button, .btn, a');
    if (!hit) return;
    spawnParticles(e.clientX, e.clientY);
  }, { passive: true });

  // 只观察 #view（SPA 渲染容器），rAF 去抖；不观察 body，避免编辑器按键风暴
  const view = document.getElementById('view') || document.body;
  let queued = false;
  const observer = new MutationObserver((mutations) => {
    if (window.CQEnv && window.CQEnv.isDecorativeMutations(mutations)) return;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      armGlitchTitles();
    });
  });
  observer.observe(view, { childList: true, subtree: true });

  armGlitchTitles();
  scheduleGlitch();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount, { once: true });
} else {
  mount();
}
