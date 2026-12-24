/**
 * index.js —— 光标特效入口（普通脚本，不是 module）
 *
 * 页面只需要引这一个文件：
 *   <script src="/js/fx/cursor/index.js"></script>
 *
 * 它按顺序把同目录下的特效脚本插进来（_shared 必须最先），
 * 全部 onload 之后调一次 window.FX.sync()，把当前 <html data-cursor> 挂上去。
 * 这样无论 index.js 被放在 fx-bridge.js 之前还是之后都能工作；
 * 也不依赖 document.write（defer / async 场景下不会洗掉页面）。
 */
(function () {
  'use strict';

  var FILES = [
    '_shared.js',
    'gravity.js',
    'laser.js',
    'photocopy.js',
    'melt.js',
    'stamp.js',
    'magnifier.js',
    'xray.js',
    'shredder.js',
    'magnet.js',
    'termite.js',
    'annotate.js',
    'domino.js',
    'rtl.js',
      'faultline.js',
      'stratum.js',
      'sonar.js',
      'braille.js',
      'morse.js',
      'slips.js',
      'protan.js',
      'entropy.js',
      'magnetpoem.js',
      'truss.js',
      'sundial.js',
      'windtunnel.js',
      'slingshot.js',
      'typoanatomy.js',
      'bubblesort.js',
      'narrator.js',
      'heatmap.js',
      'isometric.js',
      'geartrain.js',
  ];

  /* 已经加载过就别重复插（热重载 / 误引两次） */
  if (window.__fxcCursorLoaded) return;
  window.__fxcCursorLoaded = true;

  function basePath() {
    var self = document.currentScript;
    if (!self) {
      var all = document.getElementsByTagName('script');
      for (var i = all.length - 1; i >= 0; i -= 1) {
        if (all[i].src && /\/fx\/cursor\/index\.js(\?|#|$)/.test(all[i].src)) {
          self = all[i];
          break;
        }
      }
    }
    if (self && self.src) return self.src.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    return '/js/fx/cursor/';
  }

  function syncLater() {
    var tries = 0;
    (function wait() {
      if (window.FX && typeof window.FX.sync === 'function') {
        try { window.FX.sync(); } catch (err) { /* 由 bridge 兜底 */ }
        return;
      }
      tries += 1;
      if (tries < 100) setTimeout(wait, 50);
    }());
  }

  var startedLoad = false;
  var loadedFiles = {};
  var loadPromise = null;
  function injectList(list, cb) {
    var base = basePath();
    var todo = list.filter(function (name) { return !loadedFiles[name]; });
    if (!todo.length) { syncLater(); if (cb) cb(); return; }
    var left = todo.length;
    var failed = [];
    todo.forEach(function (name) {
      loadedFiles[name] = true;
      var s = document.createElement('script');
      s.src = base + name + '?v=20261224d';
      s.async = false;
      s.onload = function () {
        left -= 1;
        if (left === 0) {
          if (failed.length) console.warn('[fxc] 未加载：' + failed.join(', '));
          syncLater();
          if (cb) cb();
        }
      };
      s.onerror = function () {
        failed.push(name);
        left -= 1;
        if (left === 0) { syncLater(); if (cb) cb(); }
      };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function loadAll() {
    if (startedLoad) return loadPromise || Promise.resolve();
    startedLoad = true;
    loadPromise = new Promise(function (resolve) { injectList(FILES, resolve); });
    return loadPromise;
  }

  function registerLazy() {
    if (window.FX && typeof window.FX.registerLoader === 'function') {
      window.FX.registerLoader('cursor', loadAll);
      var sel = window.FX.getSelectedPlugin ? window.FX.getSelectedPlugin('cursor') : '';
      var match = sel && window.FX.matchPluginFile ? window.FX.matchPluginFile(sel, FILES) : '';
      if (match) { window.FX.beginTargeted('cursor'); injectList(['_shared.js', match], function () { window.FX.endTargeted('cursor'); }); }
      return;
    }
    loadAll();
  }

  /* 等 body 出现再注册懒加载器，避免首屏无脑下载 130+ 特效脚本 */
  if (document.body) {
    registerLazy();
  } else {
    document.addEventListener('DOMContentLoaded', registerLazy, { once: true });
  }
})();
