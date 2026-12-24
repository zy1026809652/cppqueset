/**
 * wave2/index.js —— 零号外表 · 第二批
 *
 * 页面只需要多引一行：
 *   <script src="/js/fx/tutor/wave2/index.js"></script>
 *
 * 它按顺序把同目录的 10 个特效脚本插进来（先补 _core，如果上一批没加载），
 * 每个 onload 之后都调一次 window.FX.sync()：即使 <html data-tutor> 已经设好，
 * 也能在脚本刚到的瞬间挂上。
 *
 * 与第一批互不影响：文件名、id、样式类前缀都不重叠，加载顺序也不依赖对方。
 */
(function () {
  'use strict';

  if (window.__fxcTutorWave2Loaded) return;
  window.__fxcTutorWave2Loaded = true;

  var FILES = [
    '../_core.js',
    'dragon.js',
    'slime.js',
    'puppet.js',
    'gacha.js',
    'planet.js',
    'campfire.js',
    'snowman.js',
    'radio.js',
    'plant.js',
    'ufo.js'
  ];

  function basePath() {
    var self = document.currentScript;
    if (!self) {
      var all = document.getElementsByTagName('script');
      for (var i = all.length - 1; i >= 0; i -= 1) {
        if (all[i].src && /\/tutor\/wave2\/index\.js(\?|#|$)/.test(all[i].src)) {
          self = all[i];
          break;
        }
      }
    }
    var src = self && self.src ? self.src : '/js/fx/tutor/wave2/index.js';
    return src.replace(/(\?|#).*$/, '').replace(/index\.js$/, '');
  }

  var base = basePath();
  var i = 0;

  function sync() {
    try {
      if (window.FX && typeof window.FX.sync === 'function') window.FX.sync();
    } catch (e) {
      console.warn('[fx/tutor/wave2] sync failed', e);
    }
  }

  var loadedFiles = {};
  function loadSeq(list, cb) {
    var todo = list.filter(function (n) { return !loadedFiles[n]; });
    var idx = 0;
    function step() {
      if (idx >= todo.length) { sync(); if (cb) cb(); return; }
      var name = todo[idx++];
      loadedFiles[name] = true;
      var s = document.createElement('script');
      s.src = base + name + '?v=20261224k';
      s.async = false;
      s.onload = function () { sync(); step(); };
      s.onerror = step;
      document.head.appendChild(s);
    }
    step();
  }

  var startedLoad = false;
  var loadPromise = null;
  function startLoad() {
    if (startedLoad) return loadPromise || Promise.resolve();
    startedLoad = true;
    loadPromise = new Promise(function (resolve) { loadSeq(FILES, resolve); });
    return loadPromise;
  }

  function registerLazy() {
    if (window.FX && typeof window.FX.registerLoader === 'function') {
      window.FX.registerLoader('tutor', startLoad);
      var sel = window.FX.getSelectedPlugin ? window.FX.getSelectedPlugin('tutor') : '';
      var match = sel && window.FX.matchPluginFile ? window.FX.matchPluginFile(sel, FILES) : '';
      if (match) { window.FX.beginTargeted('tutor'); loadSeq(['../_core.js', match], function () { window.FX.endTargeted('tutor'); }); }
      return;
    }
    startLoad();
  }

  if (document.body) registerLazy();
  else document.addEventListener('DOMContentLoaded', registerLazy, { once: true });
})();
