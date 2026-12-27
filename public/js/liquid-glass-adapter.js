/**
 * liquid-glass-adapter.js v7.1.0 — Apple HIG Total Commander for cpp-quest
 *
 * Connects liquid-glass-kit v7.1.0 (Proposition 1 finite-stencil tensor-compact engine)
 * to BOTH Student Portal (public/index.html) and Teacher Admin Portal (public/admin.html
 * & embedded #/admin) under strict Apple HIG two-layer hierarchy:
 *
 *   - Layer 1 (Live Optical Refraction): floating chrome, docks, bars, popovers, menus,
 *     modals, sheets, drawers, FABs/pills, notifications, and standalone segmented/search
 *     controls — all planar bezels strictly enforce depthEffect: 0.
 *   - Layer 2 (Non-Nested HIG Specular Surfaces): controls inside a refracting ancestor
 *     receive .lgk-nested-glass (zero nested SVG backdrop-filter!).
 *   - Sacred Zero-Blur Exclusion Zones: .pane-work, .CodeMirror, .cm-editor, #cqFocusPanel,
 *     .kb-read, .sample-io, .code-block, [data-lg-ignore], .lgk-no-glass.
 *   - Budget & Lifecycle Manager: unmounts hidden/removed elements cleanly, enforces
 *     active live-filter budget caps for 50-60 FPS on Intel i5-6300U / HD 520.
 */
(function () {
  'use strict';

  if (typeof window === 'undefined' || !window.LiquidGlassKit) return;
  var LGK = window.LiquidGlassKit;
  var root = document.documentElement;
  var liveMounted = new Set();
  var scanTimer = 0;
  var currentBudget = 14;
  var currentQuality = 'standard';
  var lowPowerCached = null;
  var isWiring = false;
  var mo = null;

  var EXCLUDE = '.pane-work, .CodeMirror, .cm-editor, #cqFocusPanel, .kb-read, .sample-io, .code-block, [data-lg-ignore], .lgk-no-glass';

  var DEDICATED_LENS_CLS = ['gdk-refract-lens', 'ad-dock-refract-lens'];

  function isMobileAndroid() {
    try {
      return /Android/i.test(navigator.userAgent || '') ||
        (window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 900);
    } catch (e) { return false; }
  }

  function isLowPowerGPU() {
    if (lowPowerCached !== null) return lowPowerCached;
    var low = false;
    try {
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) {
        low = true;
      } else {
        var c = document.createElement('canvas');
        var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
        if (gl) {
          var ext = gl.getExtension('WEBGL_debug_renderer_info');
          if (ext) {
            var r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
            if (/Intel\(R\) HD Graphics|Intel\(R\) UHD Graphics [56]\d\d|SwiftShader/i.test(r)) {
              low = true;
            }
          }
        }
      }
    } catch (e) { /* ignore */ }
    lowPowerCached = low;
    return low;
  }

  function getTierProfile() {
    var cfg = (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function')
      ? window.CQFxTier.getConfig()
      : null;
    if (!cfg) {
      var perf = root.dataset.perf || '';
      if (perf === 'lite' || perf === 'static') {
        return { q: 'off', plat: isMobileAndroid() ? 'android-tbdr' : 'windows-balanced', precision: 'tensor-compact', maxLive: 0 };
      }
      if (isMobileAndroid()) return { q: 'standard', plat: 'android-tbdr', precision: 'tensor-compact', maxLive: 6 };
      if (isLowPowerGPU()) return { q: 'standard', plat: 'windows-low-power', precision: 'tensor-compact', maxLive: 6 };
      return { q: perf === 'full' ? 'high' : 'standard', plat: 'windows-balanced', precision: 'tensor-compact', maxLive: perf === 'full' ? 14 : 12 };
    }
    if (!cfg.allowGlassRefract) {
      return { q: 'off', plat: isMobileAndroid() ? 'android-tbdr' : 'windows-balanced', precision: 'tensor-compact', maxLive: 0 };
    }
    if (isMobileAndroid()) return { q: 'standard', plat: 'android-tbdr', precision: 'tensor-compact', maxLive: 6 };
    if (isLowPowerGPU()) return { q: 'standard', plat: 'windows-low-power', precision: 'tensor-compact', maxLive: 6 };
    var tierId = (window.CQFxTier && typeof window.CQFxTier.get === 'function') ? window.CQFxTier.get() : '';
    if (tierId === 'ultimate' || tierId === 'uhd4k' || cfg.ultimateFx) {
      return { q: 'high', plat: 'windows-ultra', precision: 'tensor-compact', maxLive: 16 };
    }
    if (tierId === 'enhanced' || tierId === 'full') {
      return { q: 'high', plat: 'windows-balanced', precision: 'tensor-compact', maxLive: 14 };
    }
    return { q: 'standard', plat: 'windows-balanced', precision: 'tensor-compact', maxLive: 12 };
  }

  function clearAllMounted() {
    liveMounted.forEach(function (el) {
      try { LGK.unmount(el); } catch (e) { /* ignore */ }
    });
    liveMounted.clear();
  }

  function syncTheme() {
    if (typeof LGK.setTheme === 'function') {
      LGK.setTheme(root.dataset.theme === 'light' ? 'light' : 'dark');
    }
  }

  function syncQuality() {
    var p = getTierProfile();
    currentBudget = p.maxLive;
    currentQuality = p.q;
    if (typeof LGK.setPlatformProfile === 'function') LGK.setPlatformProfile(p.plat);
    if (typeof LGK.setPrecision === 'function') LGK.setPrecision(p.precision);
    if (typeof LGK.setSpectralMode === 'function') LGK.setSpectralMode('cie3');
    LGK.setQuality(p.q);
    var stats = LGK.getStats();
    var active = Boolean(stats.supported && p.q !== 'off');
    root.classList.toggle('lgk-active', active);
    if (!active) {
      clearAllMounted();
    }
    try {
      window.dispatchEvent(new CustomEvent('lgk-state-change', { detail: { active: active, quality: p.q, platform: p.plat } }));
    } catch (e) { /* ignore */ }
  }

  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return true;
    try { return el.matches(EXCLUDE) || Boolean(el.closest(EXCLUDE)); } catch (e) { return true; }
  }

  function isDedicatedLens(el) {
    if (!el || !el.classList) return false;
    for (var i = 0; i < DEDICATED_LENS_CLS.length; i++) {
      if (el.classList.contains(DEDICATED_LENS_CLS[i])) return true;
    }
    return false;
  }

  function isVisibleRect(el) {
    if (!el || !el.isConnected || el.hidden) return false;
    try {
      if (el.closest('[hidden]')) return false;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width >= 20 && r.height >= 20;
    } catch (e) { return false; }
  }

  function hasGlassAncestor(el) {
    if (!el || !el.parentElement) return false;
    if (isDedicatedLens(el)) {
      // Dedicated child lens sits directly inside its own wired dock container; check outside the dock
      var outer = el.parentElement.parentElement;
      if (!outer) return false;
      return Boolean(outer.closest('.lgk-refracting, .lgk-dock-wired, [data-liquid-glass]'));
    }
    return Boolean(el.parentElement.closest('.lgk-refracting, .lgk-dock-wired, [data-liquid-glass]'));
  }

  function tagNested(el) {
    if (el && el.nodeType === 1 && !isExcluded(el)) {
      el.classList.add('lgk-nested-glass');
    }
  }

  function ensureDockLens(dockEl, lensClass, opts, itemSel) {
    if (!dockEl || !isVisibleRect(dockEl) || isExcluded(dockEl)) return false;
    var lens = dockEl.querySelector(':scope > .' + lensClass);
    var created = false;
    if (!lens) {
      lens = document.createElement('div');
      lens.className = lensClass;
      lens.setAttribute('aria-hidden', 'true');
      dockEl.insertBefore(lens, dockEl.firstChild);
      created = true;
    }
    var ok = mountWithBudget(lens, opts);
    if (!ok) {
      dockEl.classList.remove('lgk-dock-wired');
      if (itemSel) {
        var oldItems = dockEl.querySelectorAll(itemSel);
        for (var j = 0; j < oldItems.length; j++) oldItems[j].classList.remove('lgk-nested-glass');
      }
      if (created && lens.parentNode) lens.parentNode.removeChild(lens);
      return false;
    }
    dockEl.classList.add('lgk-dock-wired');
    if (itemSel) {
      var items = dockEl.querySelectorAll(itemSel);
      for (var i = 0; i < items.length; i++) tagNested(items[i]);
    }
    return true;
  }

  function mountWithBudget(el, opts) {
    if (!el || isExcluded(el) || !isVisibleRect(el)) return false;
    if (hasGlassAncestor(el)) {
      tagNested(el);
      return false;
    }
    if (liveMounted.has(el)) return true;
    if (liveMounted.size >= currentBudget) return false;
    try {
      LGK.mount(el, opts);
      liveMounted.add(el);
      return true;
    } catch (e) { return false; }
  }

  function pruneLiveMounted() {
    liveMounted.forEach(function (el) {
      var dead = !el.isConnected || isExcluded(el) || !isVisibleRect(el) || hasGlassAncestor(el);
      if (dead) {
        try { LGK.unmount(el); } catch (e) { /* ignore */ }
        liveMounted.delete(el);
      }
    });
  }

  function markNestedChromeControls() {
    var nestedSels = [
      '#topbar .icon-btn',
      '#topbar .nav a',
      '#topbar .font-ctl',
      '#topbar .shop-cta',
      '.admin .topbar .ad-icon-pill',
      '.admin .topbar .font-ctl',
      '.modal-card .btn',
      '.ad-modal-card .btn',
      '.gdk-item',
      '.ad-dock-item'
    ];
    for (var i = 0; i < nestedSels.length; i++) {
      var nodes = document.querySelectorAll(nestedSels[i]);
      for (var j = 0; j < nodes.length; j++) {
        if (hasGlassAncestor(nodes[j])) tagNested(nodes[j]);
      }
    }
  }

  function mountSelector(selector, opts) {
    var list = document.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) {
      mountWithBudget(list[i], opts);
    }
  }

  function wireAll() {
    if (currentQuality === 'off' || !root.classList.contains('lgk-active')) {
      clearAllMounted();
      return;
    }
    if (isWiring) return;
    isWiring = true;
    try {
      // Remove hidden, disconnected, excluded, or nested elements first
      pruneLiveMounted();

      // Priority 1: Primary floating chrome & docks (planar bezels -> depthEffect: 0)
      var topbar = document.getElementById('topbar') || document.querySelector('.admin .topbar');
      if (topbar) {
        mountWithBudget(topbar, { preset: 'navbar', depthEffect: 0, interactive: false });
      }

      var studentDock = document.getElementById('glassDock');
      if (studentDock) {
        ensureDockLens(studentDock, 'gdk-refract-lens', { preset: 'dock', depthEffect: 0, interactive: true }, '.gdk-item');
      }

      var adminDock = document.querySelector('.ad-dock');
      if (adminDock) {
        ensureDockLens(adminDock, 'ad-dock-refract-lens', { preset: 'tabdock', depthEffect: 0, interactive: true }, '.ad-dock-item');
      }

      mountSelector('.dsk-dock, .m-dock, .m-bar-pill', { preset: 'dock', depthEffect: 0, interactive: true });

      // Priority 2: Visible floating overlays, modals, sheets, drawers & popovers
      mountSelector(
        '.wn-card, .modal-card, .ad-modal-card, .ad-palette-card, .ad-code-modal, .ad-drawer-body, ' +
        '.cz-panel, .cz-buy, .st-modal, .ib-dialog, .fun-drawer, .tutor-panel, .fb-panel, .kbd-panel, ' +
        '.dsk-sheet, .m-sheet, .login-card, .auth-card, .veil-box',
        { preset: 'sheet', depthEffect: 0, interactive: false }
      );

      mountSelector(
        '.cq-fxt-pop, #gdkMore, .ad-dock-panel, .adm-prefs-pop, .ad-more-menu, .dsk-menu, .dsk-popover, .st-edge-bar',
        { preset: 'popover', depthEffect: 0, interactive: false }
      );

      // Priority 3: Floating pills, FABs & notifications
      mountSelector(
        '.shop-cta, .tutor-fab, .fb-fab, .cq-inbox-fab, .ib-fab, .fun-fab, .st-edge-toggle, .st-pomo-pill',
        { preset: 'pill', depthEffect: 0, interactive: true }
      );

      mountSelector(
        '.toast, .dsk-toast, .ib-alert-banner, .status-strip, .undo-bar, .unlock-bar',
        { preset: 'notification', depthEffect: 0, interactive: false }
      );

      // Priority 4: Standalone curved toolbars, segmented controls & search fields
      mountSelector('.kb-pro-bar, .lv-pro-bar, .ad-today-bar, .dq-bar', { preset: 'bar', depthEffect: 0, interactive: false });
      mountSelector('.seg, .auth-role-seg, .pg-subnav, .rescue-tabs, .st-subtabs', { preset: 'segmented', depthEffect: 0, interactive: false });
      mountSelector('.st-rail-search, .rescue-filter', { preset: 'search', depthEffect: 0, interactive: false });

      // Tag nested controls inside wired chrome/overlays for crisp specular finish without nested backdrop-filter
      markNestedChromeControls();
    } finally {
      if (mo) { try { mo.takeRecords(); } catch (e) { /* ignore */ } }
      isWiring = false;
    }
  }

  function scheduleWire(delay) {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(wireAll, delay == null ? 140 : delay);
  }

  function isOwnOrDecoNode(node) {
    if (!node || node.nodeType !== 1) return true;
    if (node.id === 'lgk-svg-defs') return true;
    var cl = node.classList;
    if (!cl) return false;
    return cl.contains('lgk-rim') || cl.contains('lgk-fx') ||
      cl.contains('lgk-scroll-edge-top') || cl.contains('lgk-scroll-edge-bottom') ||
      cl.contains('gdk-refract-lens') || cl.contains('ad-dock-refract-lens') ||
      cl.contains('cz-tr') || cl.contains('cz-trail-canvas') ||
      cl.contains('mat-sheen') || cl.contains('mat-shard') ||
      cl.contains('cy-particle') || cl.contains('apple-seg-pill');
  }

  function init() {
    if (typeof LGK.setExcludeSelector === 'function') LGK.setExcludeSelector(EXCLUDE);
    if (typeof LGK.setClarity === 'function') LGK.setClarity(0.42);
    if (typeof LGK.enableScrollAdapt === 'function') LGK.enableScrollAdapt(true);
    if (typeof LGK.mountScrollEdge === 'function') LGK.mountScrollEdge({ top: true, bottom: false });
    syncTheme();
    syncQuality();
    wireAll();

    window.addEventListener('fx-tier-change', function () { syncQuality(); scheduleWire(80); });
    window.addEventListener('themechange', syncTheme);
    window.addEventListener('skinchanged', function () { LGK.refreshAll(true); scheduleWire(120); });
    window.addEventListener('hashchange', function () { scheduleWire(180); });
    window.addEventListener('resize', function () { scheduleWire(200); }, { passive: true });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      mo = new MutationObserver(function (muts) {
        if (isWiring) return;
        var relevant = false;
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === 'attributes') {
            if (isOwnOrDecoNode(m.target)) continue;
            if (m.target && m.target.classList && (m.attributeName === 'hidden' || m.attributeName === 'class' || m.attributeName === 'style')) {
              if (m.target.matches && m.target.matches('.modal, .modal-card, .ad-modal-card, .cq-fxt-pop, #gdkMore, .ad-dock-panel, .adm-prefs-pop, .ad-dock, #glassDock, #topbar, .toast, .wn-card, .cz-panel, .st-modal, .ib-dialog, .fun-drawer, .tutor-panel, .fb-panel, .login-card, .veil')) {
                relevant = true;
                break;
              }
            }
            continue;
          }
          if (m.type === 'childList') {
            var nodes = m.addedNodes;
            for (var j = 0; j < nodes.length; j++) {
              if (!isOwnOrDecoNode(nodes[j])) { relevant = true; break; }
            }
            if (relevant) break;
            var rem = m.removedNodes;
            for (var k = 0; k < rem.length; k++) {
              if (!isOwnOrDecoNode(rem[k])) { relevant = true; break; }
            }
            if (relevant) break;
          }
        }
        if (relevant) scheduleWire(180);
      });
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden', 'class', 'style']
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
