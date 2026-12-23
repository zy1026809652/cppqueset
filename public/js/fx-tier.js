'use strict';
/**
 * fx-tier.js —— 全局十档特效分级控制器 & 超低开销 30 帧自动降档 & 主动调档提示
 *
 * 档位（10 档）：
 *   off(全关) -> minimal(极简) -> smooth(流畅) -> comfortable(舒适) -> medium(中等)
 *   -> vivid(灵动) -> cool(炫酷) -> enhanced(加强) -> full(全开) -> ultimate(顶级)
 * - 统一同步 <html data-fx-tier="..."> 与兼容属性 <html data-perf="...">
 * - 统一协调老师端 (#/admin & /admin.html) 与学生端 (标准顶栏 & sk-desktop 菜单栏) 选单
 * - 内置间歇窗口 FPS 监控：仅在需要时短暂采样 1s（平时休眠），零堆分配，全关档 0% CPU；
 *   连续两个有效采样窗口 < 30 FPS 时自动逐档平滑降至 off，绝不误伤切页、切后台或打字；
 *   同时按实时帧率主动向用户提示调优档位（如高刷推荐开启「全开 / 顶级」）。
 */
(function () {
  if (window.CQFxTier) return;

  var TIER_KEY = 'cq:fx:tier';
  var LEGACY_PERF_KEY = 'cq:perf';
  var AUTO_KEY = 'cq:fx:auto-drop';
  var PROMPT_KEY = 'cq:fx:prompt:v1';

  // 临时策略开关：全员默认 4K 画质、关闭手动调特效、关闭低帧自动降级（保留代码方便一键恢复）
  var LOCK_4K_MODE = false;
  var LOCKED_TIER = 'uhd4k';

  var ORDER = [
    'off',
    'minimal',
    'smooth',
    'comfortable',
    'medium',
    'vivid',
    'cool',
    'enhanced',
    'full',
    'ultimate',
    'uhd4k',
  ];

  var TIERS = {
    off: {
      id: 'off',
      name: '全关',
      shortLabel: '全关',
      tag: '0 模糊 · 纯净省电',
      desc: '关闭所有模糊、动画、粒子与拖尾，实底高对比阅读零开销。',
      perf: 'static',
      blurScale: 0,
      fps: 0,
      dprCap: 1,
      particleMult: 0,
      trailInterval: 9999,
      trailCount: 0,
      trailMax: 0,
      glassScale: 0,
      allowWebGL: false,
      allowSkinFx: false,
      allowGlassRefract: false,
      allowDockMag: false,
      allowMotionFx: false,
      allowCursorFx: false,
      allowTrailFx: false,
      allowTutorFx: false,
      allowCssTrail: false,
      ultimateFx: false,
      shopBoost: 0,
    },
    minimal: {
      id: 'minimal',
      name: '极简',
      shortLabel: '极简',
      tag: '无动画 · 微质感边界',
      desc: '保留简洁边框悬浮反馈与轻色彩高对比，停用动态背景与粒子。',
      perf: 'static',
      blurScale: 0,
      fps: 0,
      dprCap: 1,
      particleMult: 0,
      trailInterval: 9999,
      trailCount: 0,
      trailMax: 0,
      glassScale: 0.1,
      allowWebGL: false,
      allowSkinFx: false,
      allowGlassRefract: false,
      allowDockMag: false,
      allowMotionFx: false,
      allowCursorFx: false,
      allowTrailFx: false,
      allowTutorFx: false,
      allowCssTrail: false,
      ultimateFx: false,
      shopBoost: 0.1,
    },
    smooth: {
      id: 'smooth',
      name: '流畅',
      shortLabel: '流畅',
      tag: '核显 / 机房高帧推荐',
      desc: '轻度磨砂与静态光场，停用 WebGL 折射与重脚本，保障极速响应。',
      perf: 'lite',
      blurScale: 0.35,
      fps: 15,
      dprCap: 1,
      particleMult: 0.2,
      trailInterval: 90,
      trailCount: 1,
      trailMax: 16,
      glassScale: 0.25,
      allowWebGL: false,
      allowSkinFx: false,
      allowGlassRefract: false,
      allowDockMag: false,
      allowMotionFx: false,
      allowCursorFx: false,
      allowTrailFx: false,
      allowTutorFx: false,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 0.3,
    },
    comfortable: {
      id: 'comfortable',
      name: '舒适',
      shortLabel: '舒适',
      tag: '轻量微光 · 温和护眼',
      desc: '柔和呼吸光斑与细腻半透磨砂，低耗保持画面温柔层次感。',
      perf: 'lite',
      blurScale: 0.55,
      fps: 18,
      dprCap: 1.05,
      particleMult: 0.4,
      trailInterval: 65,
      trailCount: 1,
      trailMax: 28,
      glassScale: 0.45,
      allowWebGL: false,
      allowSkinFx: false,
      allowGlassRefract: false,
      allowDockMag: false,
      allowMotionFx: false,
      allowCursorFx: false,
      allowTrailFx: false,
      allowTutorFx: false,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 0.48,
    },
    medium: {
      id: 'medium',
      name: '中等',
      shortLabel: '中等',
      tag: '均衡日常 · 商城全开',
      desc: '开启 WebGL 极光、皮肤光场及商城四大类轻量特效（20fps）。',
      perf: 'balanced',
      blurScale: 0.72,
      fps: 20,
      dprCap: 1.15,
      particleMult: 0.58,
      trailInterval: 38,
      trailCount: 1,
      trailMax: 55,
      glassScale: 0.65,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: false,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 0.7,
    },
    vivid: {
      id: 'vivid',
      name: '灵动',
      shortLabel: '灵动',
      tag: '液态折射初启 · 细腻',
      desc: '启用 iOS 液态玻璃折射轮廓、磁吸 Dock 与高帧丝滑交互（低配核显深度优化）。',
      perf: 'balanced',
      blurScale: 0.86,
      fps: 24,
      dprCap: 1.32,
      particleMult: 0.8,
      trailInterval: 30,
      trailCount: 1,
      trailMax: 85,
      glassScale: 0.84,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: true,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 0.86,
    },
    cool: {
      id: 'cool',
      name: '炫酷',
      shortLabel: '炫酷',
      tag: 'iOS 26 标准液态玻璃',
      desc: '完整双向高光折射、28fps 极光画布、全皮肤微尘与标准商城特效。',
      perf: 'balanced',
      blurScale: 1.0,
      fps: 28,
      dprCap: 1.5,
      particleMult: 1.0,
      trailInterval: 24,
      trailCount: 2,
      trailMax: 120,
      glassScale: 1.0,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: true,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 1.0,
    },
    enhanced: {
      id: 'enhanced',
      name: '加强',
      shortLabel: '加强',
      tag: '高刷 / 独显高饱和',
      desc: '高精度玻璃色散与镜面饱和，40fps 光场、1.35× 粒子与 3 倍流光。',
      perf: 'full',
      blurScale: 1.18,
      fps: 40,
      dprCap: 1.75,
      particleMult: 1.35,
      trailInterval: 17,
      trailCount: 3,
      trailMax: 180,
      glassScale: 1.22,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: true,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 1.32,
    },
    full: {
      id: 'full',
      name: '全开',
      shortLabel: '全开',
      tag: '满血旗舰 · 60fps 全效',
      desc: '60fps 极光折射、1.75× 粒子密度、4 颗高频流光拖尾与 1.65× 商城。',
      perf: 'full',
      blurScale: 1.32,
      fps: 60,
      dprCap: 2.0,
      particleMult: 1.75,
      trailInterval: 12,
      trailCount: 4,
      trailMax: 240,
      glassScale: 1.42,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: true,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: false,
      shopBoost: 1.65,
    },
    ultimate: {
      id: 'ultimate',
      name: '顶级',
      shortLabel: '顶级',
      tag: '✦ 全息幻彩 · 高刷极致动效',
      desc: '原生不限帧高刷渲染、流星彗影、双环点击星爆、全息流动高光与满溢级弹性动效！',
      perf: 'full',
      blurScale: 1.5,
      fps: 120,
      dprCap: 2.2,
      particleMult: 2.2,
      trailInterval: 8,
      trailCount: 4,
      trailMax: 280,
      glassScale: 1.65,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: true,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: true,
      superRes4K: false,
      shopBoost: 2.0,
    },
    uhd4k: {
      id: 'uhd4k',
      name: '4K画面',
      shortLabel: '4K超分',
      tag: '⚠️ 不计成本 · 3840p 超分全息堆料',
      desc: '3840p 8阶极光超分 + 1:1 4K液态玻璃折射 + 260粒子星座丝幕 + VisionOS 3D镜面光追卡 + 6路流星与点击星爆（极高GPU/CPU负载，低帧自动降档）。',
      perf: 'full',
      blurScale: 1.68,
      fps: 120,
      dprCap: 3.0,
      particleMult: 3.4,
      trailInterval: 4,
      trailCount: 6,
      trailMax: 420,
      glassScale: 2.0,
      allowWebGL: true,
      allowSkinFx: true,
      allowGlassRefract: true,
      allowDockMag: true,
      allowMotionFx: true,
      allowCursorFx: true,
      allowTrailFx: true,
      allowTutorFx: true,
      allowCssTrail: true,
      ultimateFx: true,
      superRes4K: true,
      shopBoost: 2.6,
    },
  };

  var root = document.documentElement;
  var listeners = new Set();
  var manualTouched = false;
  try { manualTouched = Boolean(localStorage.getItem(TIER_KEY)); } catch (e) { manualTouched = false; }

  function validTier(id) {
    return Object.prototype.hasOwnProperty.call(TIERS, id) ? id : 'cool';
  }

  function currentTier() {
    if (LOCK_4K_MODE) return LOCKED_TIER;
    return validTier(root.dataset.fxTier || 'cool');
  }

  function getConfig(tierId) {
    if (LOCK_4K_MODE) return TIERS[LOCKED_TIER];
    return TIERS[validTier(tierId || currentTier())];
  }

  function readAutoDrop() {
    if (LOCK_4K_MODE) return false;
    try { return localStorage.getItem(AUTO_KEY) !== '0'; }
    catch (e) { return root.dataset.fxAutoDrop !== '0'; }
  }

  var autoDropEnabled = readAutoDrop();

  function showToastNotice(msg) {
    try {
      var adToast = document.getElementById('adToast');
      if (adToast) {
        adToast.textContent = msg;
        adToast.classList.add('is-on');
        clearTimeout(adToast._fxTimer);
        adToast._fxTimer = setTimeout(function () { adToast.classList.remove('is-on'); }, 3400);
        return;
      }
      var host = document.getElementById('toasts');
      if (host) {
        var el = document.createElement('div');
        el.className = 'toast toast-info';
        el.textContent = msg;
        host.appendChild(el);
        setTimeout(function () { el.remove(); }, 3400);
      }
    } catch (e) { /* 静默 */ }
  }

  function syncTriggerNodes() {
    var cfg = getConfig();
    var nodes = document.querySelectorAll('[data-fx-tier-btn]');
    for (var i = 0; i < nodes.length; i += 1) {
      var btn = nodes[i];
      var lbl = btn.querySelector('[data-fx-tier-label]');
      if (lbl) lbl.textContent = '特效·' + cfg.shortLabel;
      else btn.textContent = '✦ 特效·' + cfg.shortLabel;
      btn.setAttribute('aria-label', '全局特效分级，当前：' + cfg.name + '（点击切换）');
      btn.dataset.tier = cfg.id;
    }
    var pop = document.getElementById('cqFxTierPopover');
    if (pop && !pop.hidden) renderPopoverContent(pop);
  }

  function applyDom(tierId) {
    var effectiveId = LOCK_4K_MODE ? LOCKED_TIER : tierId;
    if (LOCK_4K_MODE) autoDropEnabled = false;
    var cfg = getConfig(effectiveId);
    root.dataset.fxTier = cfg.id;
    root.dataset.perf = cfg.perf;
    root.dataset.fxAutoDrop = autoDropEnabled ? '1' : '0';
    root.dataset.fxLocked = LOCK_4K_MODE ? '1' : '0';
    root.style.setProperty('--fx-blur-scale', String(cfg.blurScale));
    root.style.setProperty('--fx-glass-scale', String(cfg.glassScale));
    root.style.setProperty('--fx-shop-boost', String(cfg.shopBoost));
    syncTriggerNodes();
  }

  function set(tierId, opts) {
    opts = opts || {};
    if (LOCK_4K_MODE) {
      applyDom(LOCKED_TIER);
      return TIERS[LOCKED_TIER];
    }
    var nextId = validTier(tierId);
    var prevId = currentTier();
    var cfg = getConfig(nextId);

    if (opts.source !== 'auto-fps' && opts.source !== 'storage') {
      manualTouched = true;
    }

    if (!opts.skipStorage) {
      try {
        localStorage.setItem(TIER_KEY, nextId);
        localStorage.setItem(LEGACY_PERF_KEY, cfg.perf);
      } catch (e) { /* 忽略 */ }
    }

    applyDom(nextId);
    resetMonitorCooldown(3500);
    if (nextId === 'off' || nextId === 'minimal' || !autoDropEnabled) {
      // minimal 也保持轻量高帧探针？极简无动画无粒子也 0 负担，只在需要提示或监控时才唤醒
      if (nextId === 'off' || !autoDropEnabled) stopMonitor();
      else scheduleNextBurst(3500);
    } else {
      scheduleNextBurst(3500);
    }

    if (opts.source !== 'storage') hidePrompt();

    if (cfg.superRes4K) mount4KInteractive();
    else unmount4KInteractive();

    if (prevId !== nextId) {
      if (cfg.superRes4K && opts.source === 'manual') play4kIgnitionSweep();
      var detail = { tier: nextId, prev: prevId, config: cfg, source: opts.source || 'manual' };
      try {
        window.dispatchEvent(new CustomEvent('fx-tier-change', { detail: detail }));
      } catch (e) { /* 忽略 */ }
      listeners.forEach(function (fn) {
        try { fn(cfg, detail); } catch (e) { /* 单个订阅者异常不影响其他 */ }
      });
    }

    if (opts.toast !== false && prevId !== nextId) {
      if (opts.source === 'auto-fps') {
        showToastNotice('画面帧率 ' + (opts.fps || '?') + ' FPS（<30帧），已自动降至「' + cfg.name + '」保证流畅');
      } else if (!opts.quiet) {
        if (nextId === 'uhd4k') {
          showToastNotice('已点燃「4K画面」不计成本超分全息极限（显卡/CPU 负载极高，低于30帧将自动降档）✦');
        } else if (nextId === 'ultimate') {
          showToastNotice('已开启「顶级」全息动效！尽享原生高刷与流星焦散体验 ✦');
        } else {
          showToastNotice('全局特效已切换至「' + cfg.name + '」');
        }
      }
    }
    return cfg;
  }

  function setAutoDrop(enabled) {
    if (LOCK_4K_MODE) {
      autoDropEnabled = false;
      try { localStorage.setItem(AUTO_KEY, '0'); } catch (e) { /* 忽略 */ }
      root.dataset.fxAutoDrop = '0';
      stopMonitor();
      return;
    }
    autoDropEnabled = Boolean(enabled);
    try { localStorage.setItem(AUTO_KEY, autoDropEnabled ? '1' : '0'); } catch (e) { /* 忽略 */ }
    root.dataset.fxAutoDrop = autoDropEnabled ? '1' : '0';
    lowStreak = 0;
    if (!autoDropEnabled || currentTier() === 'off') {
      stopMonitor();
    } else {
      resetMonitorCooldown(2000);
      scheduleNextBurst(2000);
    }
    var pop = document.getElementById('cqFxTierPopover');
    if (pop && !pop.hidden) renderPopoverContent(pop);
  }

  function stepDown(fpsValue, source) {
    var cur = currentTier();
    var idx = ORDER.indexOf(cur);
    if (idx <= 0) return false;
    var nextId = ORDER[idx - 1];
    set(nextId, { source: source || 'auto-fps', fps: fpsValue, toast: true });
    return true;
  }

  // =========================================================================
  // 4K 画面专属：VisionOS 3D 阻尼悬浮微倾 + 镜面追光 + 点燃全息扫光
  // =========================================================================
  var CARD_4K_SEL = '.kb-card, .level-card, .gesp-node a, .cz-card, .ad-kpi, .ad-hw-card, .ad-msg-card';
  var mounted4k = false;
  var active4kCard = null;
  var active4kRect = null;
  var pending4kEvent = null;
  var raf4kId = 0;

  function clear4kRect() { active4kRect = null; }

  function clear4kCard(card) {
    if (!card) return;
    card.style.removeProperty('--cq-rx');
    card.style.removeProperty('--cq-ry');
    card.style.removeProperty('--cq-px');
    card.style.removeProperty('--cq-py');
    card.classList.remove('cq-4k-tilt');
  }

  function step4kTilt() {
    raf4kId = 0;
    var e = pending4kEvent;
    pending4kEvent = null;
    if (!e || !mounted4k) return;
    var t = e.target;
    if (!t || !t.closest || t.closest('.pane-work, .CodeMirror, .kb-story, .cq-fxt-pop')) {
      if (active4kCard) { clear4kCard(active4kCard); active4kCard = null; active4kRect = null; }
      return;
    }
    var card = t.closest(CARD_4K_SEL);
    if (!card) {
      if (active4kCard) { clear4kCard(active4kCard); active4kCard = null; active4kRect = null; }
      return;
    }
    if (active4kCard && active4kCard !== card) { clear4kCard(active4kCard); active4kRect = null; }
    if (active4kCard !== card || !active4kRect) {
      active4kCard = card;
      active4kRect = card.getBoundingClientRect();
    }
    var r = active4kRect;
    if (!r.width || !r.height) return;
    var nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    var ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    var rx = ((0.5 - ny) * 6.4).toFixed(2) + 'deg';
    var ry = ((nx - 0.5) * 6.4).toFixed(2) + 'deg';
    card.classList.add('cq-4k-tilt');
    card.style.setProperty('--cq-rx', rx);
    card.style.setProperty('--cq-ry', ry);
    card.style.setProperty('--cq-px', (nx * 100).toFixed(1) + '%');
    card.style.setProperty('--cq-py', (ny * 100).toFixed(1) + '%');
  }

  function on4kMove(e) {
    if (e.pointerType === 'touch') return;
    pending4kEvent = e;
    if (!raf4kId) raf4kId = requestAnimationFrame(step4kTilt);
  }

  function on4kLeave() {
    if (active4kCard) { clear4kCard(active4kCard); active4kCard = null; active4kRect = null; }
  }

  function mount4KInteractive() {
    if (mounted4k) return;
    mounted4k = true;
    document.addEventListener('pointermove', on4kMove, { passive: true });
    document.addEventListener('mouseleave', on4kLeave);
    window.addEventListener('scroll', clear4kRect, { passive: true, capture: true });
    window.addEventListener('resize', clear4kRect, { passive: true });
  }

  function unmount4KInteractive() {
    if (!mounted4k) return;
    mounted4k = false;
    document.removeEventListener('pointermove', on4kMove);
    document.removeEventListener('mouseleave', on4kLeave);
    window.removeEventListener('scroll', clear4kRect, true);
    window.removeEventListener('resize', clear4kRect);
    if (raf4kId) { cancelAnimationFrame(raf4kId); raf4kId = 0; }
    pending4kEvent = null;
    if (active4kCard) { clear4kCard(active4kCard); active4kCard = null; active4kRect = null; }
  }

  function play4kIgnitionSweep() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var old = document.getElementById('cq4kSweep');
      if (old) old.remove();
      var el = document.createElement('div');
      el.id = 'cq4kSweep';
      el.className = 'cq-4k-sweep';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 950);
    } catch (e) { /* 忽略 */ }
  }

  // =========================================================================
  // 主动调档提示（高帧推荐开启「全开/顶级」 / 温和掉帧提醒 / 首次发现引导）
  // =========================================================================
  var promptHideTimer = 0;
  var onboardTimer = 0;
  var softLagStreak = 0;

  function readPromptState() {
    try {
      return JSON.parse(localStorage.getItem(PROMPT_KEY) || '{}') || {};
    } catch (e) { return {}; }
  }

  function writePromptState(patch) {
    try {
      var s = readPromptState();
      for (var k in patch) {
        if (Object.prototype.hasOwnProperty.call(patch, k)) s[k] = patch[k];
      }
      localStorage.setItem(PROMPT_KEY, JSON.stringify(s));
    } catch (e) { /* 忽略 */ }
  }

  function isPromptAllowedContext() {
    if (typeof document === 'undefined' || !document.body) return false;
    if (document.hidden) return false;
    if (document.body.classList.contains('is-hw-exam')) return false;
    var h = (location && location.hash) || '';
    if (h.indexOf('#/login') === 0 || h.indexOf('#/password') === 0) return false;
    if (h.indexOf('#/level/') === 0 && !document.body.classList.contains('is-admin-route')) {
      // 专注写码界面避免弹出气泡遮挡；仅在非全屏或知识库/地图/商城/教师后台弹窗提示
      return false;
    }
    var pop = document.getElementById('cqFxTierPopover');
    if (pop && !pop.hidden) return false;
    return true;
  }

  function hidePrompt() {
    clearTimeout(promptHideTimer);
    promptHideTimer = 0;
    var bar = document.getElementById('cqFxPrompt');
    if (bar) bar.hidden = true;
  }

  function dismissPrompt(permanent, snoozeMs) {
    hidePrompt();
    if (permanent) {
      writePromptState({ perm: true, snoozeUntil: Date.now() + 365 * 86400000 });
    } else {
      writePromptState({ snoozeUntil: Date.now() + (snoozeMs || 6 * 3600000) });
    }
  }

  function showPrompt(kind, fpsVal) {
    if (LOCK_4K_MODE) return false;
    if (!isPromptAllowedContext()) return false;
    var st = readPromptState();
    if (st.perm) return false;
    if (st.snoozeUntil && Date.now() < st.snoozeUntil) return false;

    var cur = currentTier();
    var cfg = getConfig(cur);
    var title = '';
    var text = '';
    var primaryLabel = '';
    var primaryTier = '';
    var altLabel = '选 11 档';

    if (kind === 'high-fps') {
      if (cur === 'full' || cur === 'ultimate' || cur === 'uhd4k') return false;
      title = '⚡ 检测到高帧流畅画质（' + fpsVal + ' FPS）';
      text = '当前仅为「' + cfg.name + '」，开启全新「顶级」解锁流体全息、流星彗影与 120Hz+ 原生动画（选单底部另设 4K 超分极限档）。';
      primaryLabel = '一键开启顶级 ✦';
      primaryTier = 'ultimate';
    } else if (kind === 'mild-lag') {
      var idx = ORDER.indexOf(cur);
      if (idx <= 2) return false;
      var target = TIERS[ORDER[idx - 1]];
      title = '💡 当前帧率 ' + fpsVal + ' FPS（略吃力）';
      text = '建议把「' + cfg.name + '」下调至「' + target.name + '」，写码与翻页更顺滑。';
      primaryLabel = '切至「' + target.name + '」';
      primaryTier = target.id;
    } else {
      // onboarding 温和发现提示
      title = '✨ 全新 11 档全局特效已就绪';
      text = '现支持从「全关」到「顶级 / 4K超分」共 11 档调节；高配可开启顶级动效或 4K 超分，低配享 <30 帧自动降档。';
      primaryLabel = (cur === 'ultimate' || cur === 'uhd4k') ? '' : '体验顶级 ✦';
      primaryTier = (cur === 'ultimate' || cur === 'uhd4k') ? '' : 'ultimate';
    }

    var bar = document.getElementById('cqFxPrompt');
    if (!bar) {
      bar = document.createElement('aside');
      bar.id = 'cqFxPrompt';
      bar.className = 'cq-fx-prompt';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      document.body.appendChild(bar);

      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-fx-prompt-act]');
        if (!btn) return;
        var act = btn.dataset.fxPromptAct;
        if (act === 'apply') {
          var tId = btn.dataset.tier;
          if (tId && TIERS[tId]) set(tId, { source: 'prompt', toast: true });
          dismissPrompt(false, 24 * 3600000);
        } else if (act === 'open') {
          hidePrompt();
          dismissPrompt(false, 6 * 3600000);
          var anchor = document.querySelector('[data-fx-tier-btn]');
          togglePopover(anchor);
        } else if (act === 'never') {
          dismissPrompt(true);
        } else if (act === 'later') {
          dismissPrompt(false, 4 * 3600000);
        }
      });
    }

    bar.innerHTML =
      '<div class="cq-fxp-head">' +
        '<strong>' + title + '</strong>' +
        '<button type="button" class="cq-fxp-x" data-fx-prompt-act="later" aria-label="稍后再说">×</button>' +
      '</div>' +
      '<p class="cq-fxp-text">' + text + '</p>' +
      '<div class="cq-fxp-actions">' +
        (primaryTier ? '<button type="button" class="cq-fxp-pri" data-fx-prompt-act="apply" data-tier="' + primaryTier + '">' + primaryLabel + '</button>' : '') +
        '<button type="button" class="cq-fxp-sec" data-fx-prompt-act="open">' + altLabel + '</button>' +
        '<button type="button" class="cq-fxp-mute" data-fx-prompt-act="never">不再提示</button>' +
      '</div>';
    bar.hidden = false;
    writePromptState({ snoozeUntil: Date.now() + 6 * 3600000, lastKind: kind });

    clearTimeout(promptHideTimer);
    promptHideTimer = setTimeout(hidePrompt, 15000);
    return true;
  }

  function scheduleOnboardingPrompt() {
    if (LOCK_4K_MODE) return;
    clearTimeout(onboardTimer);
    var st = readPromptState();
    if (st.perm || (st.snoozeUntil && Date.now() < st.snoozeUntil)) return;
    if (manualTouched) return;
    onboardTimer = setTimeout(function () {
      onboardTimer = 0;
      if (manualTouched) return;
      if (lastFps >= 75 && ORDER.indexOf(currentTier()) < ORDER.indexOf('full')) {
        showPrompt('high-fps', lastFps);
      } else {
        showPrompt('onboard', lastFps);
      }
    }, 3600);
  }

  // =========================================================================
  // 后台极轻量 FPS 守护（零堆分配 · 间歇突发窗口 · 全关档 0% CPU）
  // =========================================================================
  var FPS_THRESHOLD = 30;
  var BURST_MS = 1000;
  var SLEEP_MS = 2500;
  var DT_SPIKE_MS = 500;
  var CONSECUTIVE_NEEDED = 2;

  var lastFps = 0;
  var lowStreak = 0;
  var burstFrames = 0;
  var burstStart = 0;
  var prevTs = 0;
  var rafId = 0;
  var sleepTimer = 0;
  var cooldownUntil = Date.now() + 2200;

  function canMonitor() {
    if (LOCK_4K_MODE) return false;
    if (!autoDropEnabled) return false;
    if (currentTier() === 'off') return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  function stopBurstRaf() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    burstFrames = 0;
    burstStart = 0;
    prevTs = 0;
  }

  function stopMonitor() {
    stopBurstRaf();
    if (sleepTimer) {
      clearTimeout(sleepTimer);
      sleepTimer = 0;
    }
    lowStreak = 0;
    softLagStreak = 0;
  }

  function resetMonitorCooldown(ms) {
    stopBurstRaf();
    lowStreak = 0;
    softLagStreak = 0;
    var until = Date.now() + (ms || 2000);
    if (until > cooldownUntil) cooldownUntil = until;
  }

  function scheduleNextBurst(delayMs) {
    if (sleepTimer) {
      clearTimeout(sleepTimer);
      sleepTimer = 0;
    }
    if (!canMonitor()) return;
    var wait = Math.max(delayMs || SLEEP_MS, cooldownUntil - Date.now());
    sleepTimer = setTimeout(function () {
      sleepTimer = 0;
      startBurst();
    }, Math.max(200, wait));
  }

  function burstTick(ts) {
    rafId = 0;
    if (!canMonitor()) {
      stopBurstRaf();
      return;
    }
    if (Date.now() < cooldownUntil) {
      stopBurstRaf();
      scheduleNextBurst(cooldownUntil - Date.now() + 120);
      return;
    }
    if (!burstStart) {
      burstStart = ts;
      prevTs = ts;
      burstFrames = 0;
      rafId = requestAnimationFrame(burstTick);
      return;
    }
    var dt = ts - prevTs;
    if (dt > DT_SPIKE_MS) {
      stopBurstRaf();
      scheduleNextBurst(SLEEP_MS);
      return;
    }
    prevTs = ts;
    burstFrames += 1;

    var elapsed = ts - burstStart;
    if (elapsed < BURST_MS) {
      rafId = requestAnimationFrame(burstTick);
      return;
    }

    var fps = Math.round((burstFrames * 1000) / Math.max(1, elapsed));
    lastFps = fps;
    stopBurstRaf();

    if (fps < FPS_THRESHOLD) {
      lowStreak += 1;
      if (lowStreak >= CONSECUTIVE_NEEDED) {
        lowStreak = 0;
        var dropped = stepDown(fps, 'auto-fps');
        if (dropped && currentTier() !== 'off') {
          scheduleNextBurst(3500);
        }
        return;
      }
      scheduleNextBurst(450);
      return;
    }

    lowStreak = 0;
    var pop = document.getElementById('cqFxTierPopover');
    if (pop && !pop.hidden) {
      var fpsNode = pop.querySelector('[data-fx-live-fps]');
      if (fpsNode) fpsNode.textContent = '实时帧率：' + lastFps + ' FPS';
    }

    // 主动智能提示（高帧推荐升级 / 中轻度掉帧温和建议）
    var curIdx = ORDER.indexOf(currentTier());
    if (fps >= 75 && curIdx <= ORDER.indexOf('cool')) {
      softLagStreak = 0;
      clearTimeout(onboardTimer);
      showPrompt('high-fps', fps);
    } else if (fps >= 30 && fps <= 46 && curIdx >= ORDER.indexOf('enhanced')) {
      softLagStreak += 1;
      if (softLagStreak >= 2) {
        softLagStreak = 0;
        showPrompt('mild-lag', fps);
      }
    } else {
      softLagStreak = 0;
    }

    scheduleNextBurst(SLEEP_MS);
  }

  function startBurst() {
    if (rafId || !canMonitor()) return;
    if (Date.now() < cooldownUntil) {
      scheduleNextBurst(cooldownUntil - Date.now() + 80);
      return;
    }
    rafId = requestAnimationFrame(burstTick);
  }

  // =========================================================================
  // 共用十档双栏紧凑弹出面板 UI（确保绝不超出视口底部）
  // =========================================================================
  var activeAnchor = null;
  var armed4k = false;
  var armed4kTimer = 0;

  function disarm4k() {
    armed4k = false;
    clearTimeout(armed4kTimer);
    armed4kTimer = 0;
  }

  function renderPopoverContent(pop) {
    var cur = currentTier();
    var fpsText = cur === 'off'
      ? '特效已全关（0% 监控开销）'
      : (lastFps > 0 ? '实时帧率：' + lastFps + ' FPS' : '正在轻采样监控帧率…');

    var itemsHtml = ORDER.map(function (id, idx) {
      var t = TIERS[id];
      var on = id === cur;
      var isUlt = id === 'ultimate';
      var is4k = id === 'uhd4k';
      var isArmed = is4k && armed4k && !on;
      var desc = isArmed
        ? '⚠️ 极高显卡/CPU 压力 — 5 秒内再次点击确认点燃 4K 超分全息！'
        : t.desc;
      return '<button type="button" class="cq-fxt-opt' + (on ? ' is-on' : '') + (isUlt ? ' is-ultimate' : '') + (is4k ? ' is-uhd4k' : '') + (isArmed ? ' is-armed' : '') + '" data-fx-pick="' + t.id + '">' +
        '<span class="cq-fxt-opt-top">' +
          '<span class="cq-fxt-idx">' + (idx + 1) + '</span>' +
          '<b>' + t.name + '</b>' +
          '<em>' + t.tag + '</em>' +
          (on ? '<i class="cq-fxt-check">✓</i>' : '') +
        '</span>' +
        '<span class="cq-fxt-opt-desc">' + desc + '</span>' +
      '</button>';
    }).join('');

    pop.innerHTML =
      '<div class="cq-fxt-head">' +
        '<div><strong>全局特效分级（11 档调节）</strong><span class="cq-fxt-fps" data-fx-live-fps>' + fpsText + '</span></div>' +
        '<button type="button" class="cq-fxt-close" data-fx-pop-close aria-label="关闭特效面板">×</button>' +
      '</div>' +
      '<div class="cq-fxt-list" role="radiogroup" aria-label="选择特效档位">' + itemsHtml + '</div>' +
      '<label class="cq-fxt-auto">' +
        '<input type="checkbox" data-fx-auto-toggle ' + (autoDropEnabled ? 'checked' : '') + '>' +
        '<span>画面低于 30 帧自动逐档降级（直至全关）</span>' +
      '</label>';
  }

  function ensurePopover() {
    var pop = document.getElementById('cqFxTierPopover');
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'cqFxTierPopover';
    pop.className = 'cq-fxt-pop';
    pop.hidden = true;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', '全局特效分级');
    document.body.appendChild(pop);

    pop.addEventListener('click', function (e) {
      if (e.target.closest('[data-fx-pop-close]')) {
        closePopover();
        return;
      }
      var pick = e.target.closest('[data-fx-pick]');
      if (pick) {
        var nextPick = pick.dataset.fxPick;
        if (nextPick === 'uhd4k' && currentTier() !== 'uhd4k' && !armed4k) {
          armed4k = true;
          clearTimeout(armed4kTimer);
          armed4kTimer = setTimeout(function () {
            armed4k = false;
            var pNow = document.getElementById('cqFxTierPopover');
            if (pNow && !pNow.hidden) renderPopoverContent(pNow);
          }, 5000);
          renderPopoverContent(pop);
          return;
        }
        disarm4k();
        set(nextPick, { source: 'manual', toast: true });
        closePopover();
      }
    });

    pop.addEventListener('change', function (e) {
      var cb = e.target.closest('[data-fx-auto-toggle]');
      if (cb) setAutoDrop(cb.checked);
    });

    document.addEventListener('pointerdown', function (e) {
      if (pop.hidden) return;
      if (pop.contains(e.target)) return;
      if (e.target.closest('[data-fx-tier-btn]')) return;
      closePopover();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !pop.hidden) closePopover();
    });

    return pop;
  }

  function placePopover(pop, anchor) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { right: vw - 16, bottom: 52, left: vw - 500, top: 12 };
    pop.style.left = '0px';
    pop.style.top = '0px';
    var pw = pop.offsetWidth || 500;
    var ph = pop.offsetHeight || 480;
    var left = Math.max(10, Math.min(rect.right - pw, vw - pw - 10));
    var top = rect.bottom + 8;
    if (top + ph > vh - 12) {
      var above = rect.top - ph - 8;
      if (above >= 10) top = above;
      else top = Math.max(10, vh - ph - 12);
    }
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function closePopover() {
    disarm4k();
    var pop = document.getElementById('cqFxTierPopover');
    if (pop) pop.hidden = true;
    if (activeAnchor) {
      activeAnchor.setAttribute('aria-expanded', 'false');
      activeAnchor = null;
    }
  }

  function togglePopover(anchor) {
    if (LOCK_4K_MODE) return;
    var pop = ensurePopover();
    hidePrompt();
    if (!pop.hidden && activeAnchor === anchor) {
      closePopover();
      return;
    }
    if (activeAnchor) activeAnchor.setAttribute('aria-expanded', 'false');
    activeAnchor = anchor || null;
    if (activeAnchor) activeAnchor.setAttribute('aria-expanded', 'true');
    renderPopoverContent(pop);
    pop.hidden = false;
    placePopover(pop, anchor);
  }

  function bindGlobalEvents() {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopBurstRaf();
        if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = 0; }
      } else if (canMonitor()) {
        resetMonitorCooldown(1500);
        scheduleNextBurst(1500);
      }
    });

    window.addEventListener('hashchange', function () {
      if (!isPromptAllowedContext()) hidePrompt();
      if (canMonitor()) {
        resetMonitorCooldown(1500);
        scheduleNextBurst(1500);
      }
    });

    // 跨标签页（老师后台独立页 与 学生端）实时联动
    window.addEventListener('storage', function (e) {
      if (LOCK_4K_MODE) return;
      if (e.key === TIER_KEY && e.newValue && TIERS[e.newValue]) {
        set(e.newValue, { skipStorage: true, quiet: true, toast: false, source: 'storage' });
      } else if (e.key === AUTO_KEY) {
        autoDropEnabled = e.newValue !== '0';
        root.dataset.fxAutoDrop = autoDropEnabled ? '1' : '0';
        if (!autoDropEnabled || currentTier() === 'off') stopMonitor();
        else scheduleNextBurst(1500);
      }
    });

    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-fx-tier-btn]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      togglePopover(btn);
    });
  }

  applyDom(currentTier());
  if (getConfig().superRes4K) mount4KInteractive();
  bindGlobalEvents();
  if (canMonitor()) scheduleNextBurst(2200);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      syncTriggerNodes();
      scheduleOnboardingPrompt();
    }, { once: true });
  } else {
    syncTriggerNodes();
    scheduleOnboardingPrompt();
  }

  window.CQFxTier = {
    ORDER: ORDER,
    TIERS: TIERS,
    get: currentTier,
    set: set,
    getConfig: getConfig,
    isAutoDrop: function () { return autoDropEnabled; },
    isLocked: function () { return LOCK_4K_MODE; },
    setAutoDrop: setAutoDrop,
    getStats: function () {
      return { tier: currentTier(), lastFps: lastFps, autoDrop: autoDropEnabled, lowStreak: lowStreak };
    },
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.add(fn);
      return function () { listeners.delete(fn); };
    },
    showPrompt: showPrompt,
    dismissPrompt: dismissPrompt,
    syncTriggers: syncTriggerNodes,
    togglePopover: togglePopover,
    closePopover: closePopover,
  };
})();
