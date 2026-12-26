/**
 * liquid-glass-adapter.js — Connects reusable LiquidGlassKit globally to cpp-quest
 *
 * Respects ALL cpp-quest invariants:
 *   - Syncs strictly with window.CQFxTier (tiers 1-5 off, 6-7 standard, 8-11 high+Cauchy dispersion)
 *   - Zero audio / zero layout shift / zero scroll-time JS overhead
 *   - Hard exclusions: NEVER touches .pane-work, .CodeMirror, .kb-read, #cqFocusPanel
 *   - Cleanly upgrades #topbar, #glassDock (via .gdk-refract-lens), floating pills/FABs, & modals
 */
(function () {
  'use strict';

  if (typeof window === 'undefined' || !window.LiquidGlassKit) return;
  var LGK = window.LiquidGlassKit;
  var root = document.documentElement;
  var wired = new WeakSet();
  var scanTimer = 0;

  var EXCLUDE = '.pane-work, .CodeMirror, .cm-editor, #cqFocusPanel, .kb-read, [data-lg-ignore]';

  function getTierQuality() {
    var cfg = (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function')
      ? window.CQFxTier.getConfig()
      : null;
    if (!cfg) {
      var perf = root.dataset.perf || '';
      if (perf === 'lite' || perf === 'static') return 'off';
      return perf === 'full' ? 'high' : 'standard';
    }
    if (!cfg.allowGlassRefract) return 'off';
    var tierId = (window.CQFxTier && typeof window.CQFxTier.getTier === 'function')
      ? window.CQFxTier.getTier()
      : '';
    if (tierId === 'enhanced' || tierId === 'full' || tierId === 'ultimate' || tierId === 'uhd4k' || cfg.ultimateFx) {
      return 'high';
    }
    return 'standard';
  }

  function syncQuality() {
    var q = getTierQuality();
    LGK.setQuality(q);
    var stats = LGK.getStats();
    var on = stats.supported && q !== 'off';
    root.classList.toggle('lgk-active', on);
  }

  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return true;
    try {
      return el.matches(EXCLUDE) || Boolean(el.closest(EXCLUDE));
    } catch (e) {
      return true;
    }
  }

  function mountOnce(el, opts) {
    if (!el || wired.has(el) || isExcluded(el)) return;
    wired.add(el);
    LGK.mount(el, opts);
  }

  function wireDock() {
    var dock = document.getElementById('glassDock');
    if (!dock) return;
    var lens = dock.querySelector(':scope > .gdk-refract-lens');
    if (!lens) {
      lens = document.createElement('div');
      lens.className = 'gdk-refract-lens';
      lens.setAttribute('aria-hidden', 'true');
      dock.insertBefore(lens, dock.firstChild);
    }
    dock.classList.add('lgk-dock-wired');
    mountOnce(lens, {
      preset: 'dock',
      blur: 5.5,
      bezel: 18,
      ior: 1.53,
      strength: 0.98,
      dispersion: 0.036,
      rimShineDark: 0.36,
      rimShineLight: 0.48
    });
  }

  function wireAll() {
    // 1. Topbar (both student & teacher admin)
    var topbar = document.getElementById('topbar') || document.querySelector('.admin .topbar');
    if (topbar && !isExcluded(topbar)) {
      mountOnce(topbar, {
        preset: 'bar',
        bezel: 12,
        blur: 8,
        ior: 1.48,
        strength: 0.85,
        dispersion: 0.028,
        rimShineDark: 0.24,
        rimShineLight: 0.34
      });
    }

    // 2. Bottom floating glass Dock (dedicated lens layer so SVG filter never collides with corner-shape)
    wireDock();

    // 3. Floating crystal-clear Liquid Glass pills & FABs
    var pillSels = ['.shop-cta', '.tutor-fab', '.fb-fab', '.cq-inbox-fab'];
    for (var i = 0; i < pillSels.length; i++) {
      var list = document.querySelectorAll(pillSels[i]);
      for (var j = 0; j < list.length; j++) {
        mountOnce(list[j], {
          preset: 'pill',
          bezel: 11,
          blur: 1.8,
          ior: 1.52,
          strength: 0.88,
          dispersion: 0.034,
          rimShineDark: 0.34,
          rimShineLight: 0.46
        });
      }
    }

    // 4. Floating sheet/modal chrome (never #cqFocusPanel!)
    var cardSels = ['.wn-card', '.modal-card', '.cz-panel', '.cq-fxt-pop'];
    for (var a = 0; a < cardSels.length; a++) {
      var cards = document.querySelectorAll(cardSels[a]);
      for (var b = 0; b < cards.length; b++) {
        mountOnce(cards[b], {
          preset: 'card',
          bezel: 14,
          blur: 10,
          ior: 1.48,
          strength: 0.85,
          dispersion: 0.03,
          rimShineDark: 0.28,
          rimShineLight: 0.38
        });
      }
    }
  }

  function scheduleWire(delay) {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(wireAll, delay == null ? 160 : delay);
  }

  function init() {
    syncQuality();
    wireAll();

    window.addEventListener('fx-tier-change', function () {
      syncQuality();
      scheduleWire(80);
    });
    window.addEventListener('themechange', function () {
      LGK.setTheme(root.dataset.theme === 'light' ? 'light' : 'dark');
    });
    window.addEventListener('skinchanged', function () {
      LGK.refreshAll(true);
    });
    window.addEventListener('hashchange', function () {
      scheduleWire(220);
    });

    if (typeof MutationObserver !== 'undefined' && document.body) {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].addedNodes && muts[i].addedNodes.length) {
            scheduleWire(240);
            break;
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
