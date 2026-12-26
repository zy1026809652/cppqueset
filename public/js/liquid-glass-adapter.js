/**
 * liquid-glass-adapter.js v2.0.0 — Connects LiquidGlassKit v2.0 globally to cpp-quest
 *
 * Syncs strictly with window.CQFxTier:
 *   - Tiers 1-5: off (0 SVG filters, 0 overhead)
 *   - Tiers 6-7: standard (Two-Zone Sharp-Bevel + Apple Quadratic Tone Curve + 4-Layer iOS 27 Rim)
 *   - Tiers 8-11: high (+ 5-Band Energy-Conserving Spectral Dispersion + Pointer Light-Pool + ScrollEdgeEffect)
 * Hard exclusions: NEVER touches .pane-work, .CodeMirror, .kb-read, #cqFocusPanel.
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
    try { return el.matches(EXCLUDE) || Boolean(el.closest(EXCLUDE)); } catch (e) { return true; }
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
      profile: 'ios26',
      blur: 6.0,
      bezel: 18,
      ior: 1.53,
      strength: 0.98,
      depthEffect: 0.10,
      dispersion: 0.036,
      toneStrength: 0.56,
      rimShineDark: 0.36,
      rimShineLight: 0.48,
      interactive: true
    });
  }

  function wireAll() {
    var topbar = document.getElementById('topbar') || document.querySelector('.admin .topbar');
    if (topbar && !isExcluded(topbar)) {
      mountOnce(topbar, {
        preset: 'bar',
        profile: 'ios26',
        bezel: 13,
        blur: 8.0,
        ior: 1.48,
        strength: 0.86,
        dispersion: 0.026,
        toneStrength: 0.62,
        rimShineDark: 0.24,
        rimShineLight: 0.34,
        interactive: false
      });
    }

    wireDock();

    var pillSels = ['.shop-cta', '.tutor-fab', '.fb-fab', '.cq-inbox-fab'];
    for (var i = 0; i < pillSels.length; i++) {
      var list = document.querySelectorAll(pillSels[i]);
      for (var j = 0; j < list.length; j++) {
        mountOnce(list[j], {
          preset: 'pill',
          profile: 'ios26',
          bezel: 12,
          blur: 1.8,
          ior: 1.54,
          strength: 0.92,
          depthEffect: 0.12,
          dispersion: 0.036,
          toneStrength: 0.30,
          rimShineDark: 0.34,
          rimShineLight: 0.46,
          interactive: true
        });
      }
    }

    var cardSels = ['.wn-card', '.modal-card', '.cz-panel', '.cq-fxt-pop'];
    for (var a = 0; a < cardSels.length; a++) {
      var cards = document.querySelectorAll(cardSels[a]);
      for (var b = 0; b < cards.length; b++) {
        mountOnce(cards[b], {
          preset: 'card',
          profile: 'ios26',
          bezel: 15,
          blur: 9.5,
          ior: 1.49,
          strength: 0.86,
          dispersion: 0.028,
          toneStrength: 0.68,
          rimShineDark: 0.28,
          rimShineLight: 0.38,
          interactive: false
        });
      }
    }
  }

  function scheduleWire(delay) {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(wireAll, delay == null ? 160 : delay);
  }

  function init() {
    if (typeof LGK.setClarity === 'function') LGK.setClarity(0.42);
    if (typeof LGK.enableScrollAdapt === 'function') LGK.enableScrollAdapt(true);
    if (typeof LGK.mountScrollEdge === 'function') LGK.mountScrollEdge({ top: true, bottom: false });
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
