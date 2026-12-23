/**
 * index.js —— 零号外表特效入口（普通脚本，不是 module）
 *
 * 页面只需要引这一个文件：
 *   <script src="/js/fx/tutor/index.js"></script>
 *
 * 它按顺序把同目录下的特效脚本插进来（_core 必须最先，提供 window.FXU），
 * 每个 onload 之后补一次 window.FX.sync()：即使 <html data-tutor> 在脚本到达
 * 之前就已经设好，也能立刻挂上，不会出现「选了没反应」。
 *
 * 不依赖 document.write，被 defer / 二次引入都不会洗掉页面。
 */
(function () {
  'use strict';

  /* 已经加载过就别重复插（热重载 / 误引两次） */
  if (window.__fxcTutorLoaded) return;
  window.__fxcTutorLoaded = true;

  var FILES = [
    '_core.js',
    'codebuddy.js',
    'shadow.js',
    'constellation.js',
    'fish.js',
    'paper.js',
    'ghostpet.js',
    'terminal.js',
    'bubble.js',
    'lantern.js',
    'clock.js',
    'track.js',
      'telegraph.js',
      'pulse.js',
      'windvane.js',
      'kite.js',
      'newton.js',
      'static.js',
      'kintsugi.js',
      'luban.js',
      'seismograph.js',
      'abacus.js',
      'postmark.js',
      'copyscribe.js',
      'prism.js',
      'signalbox.js',
      'waggle.js',
      'dunhuang.js',
      'indexcard.js',
      'curtain.js',
      'echoscan.js',
      'migrate.js',
  ];

  function basePath() {
    var self = document.currentScript;
    if (!self) {
      var all = document.getElementsByTagName('script');
      for (var i = all.length - 1; i >= 0; i -= 1) {
        if (all[i].src && /\/fx\/tutor\/index\.js(\?|#|$)/.test(all[i].src)) {
          self = all[i];
          break;
        }
      }
    }
    var src = self && self.src ? self.src : '/js/fx/tutor/index.js';
    return src.replace(/(\?|#).*$/, '').replace(/index\.js$/, '');
  }

  var base = basePath();
  var i = 0;

  function sync() {
    try {
      if (window.FX && typeof window.FX.sync === 'function') window.FX.sync();
    } catch (e) {
      console.warn('[fx/tutor] sync failed', e);
    }
  }

  var startedLoad = false;
  var loadPromise = null;
  function startLoad() {
    if (startedLoad) return loadPromise || Promise.resolve();
    startedLoad = true;
    loadPromise = new Promise(function (resolve) {
      function next() {
        if (i >= FILES.length) { sync(); resolve(); return; }
        var s = document.createElement('script');
        s.src = base + FILES[i];
        s.async = false;
        s.onload = function () {
          i += 1;
          sync();
          next();
        };
        s.onerror = function () {
          console.warn('[fx/tutor] 脚本加载失败：' + s.src);
          i += 1;
          next();
        };
        document.head.appendChild(s);
      }
      next();
    });
    return loadPromise;
  }

  function registerLazy() {
    if (window.FX && typeof window.FX.registerLoader === 'function') {
      window.FX.registerLoader('tutor', startLoad);
      if (window.FX.hasCustomSelection && window.FX.hasCustomSelection('tutor')) startLoad();
      return;
    }
    startLoad();
  }

  if (document.body) registerLazy();
  else document.addEventListener('DOMContentLoaded', registerLazy, { once: true });
})();
