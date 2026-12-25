/**
 * wave2/index.js —— 光标特效第二批入口（普通脚本，不是 module）
 *
 * 与第一批的 fx/cursor/index.js 完全独立：那个文件一行不动，
 * 这里只负责把 wave2 目录下的 10 个特效按顺序插进来。
 *
 * 约定：
 *   1. 依赖 fx-bridge.js（window.FX）和第一批的 _shared.js（window.FXCursorUtil）；
 *   2. 等这两个都就绪再插脚本，避免 _shared 还没加载时特效自己 return；
 *   3. 逐个 onload 插入（async=false + 链式），每个文件加载完都补一次 FX.sync()，
 *      这样用户已经选了某个 wave2 特效时，也能在它注册的瞬间挂上去。
 */
(function () {
  'use strict';

  var FILES = [
    'portal.js',
    'timestop.js',
    'hydra.js',
    'flood.js',
    'sandstorm.js',
    'mirror.js',
    'gravityflip.js',
    'inkjet.js',
    'spotlight.js',
    'piano.js',
  ];

  if (window.__fxcCursorWave2Loaded) return;
  window.__fxcCursorWave2Loaded = true;

  function basePath() {
    var self = document.currentScript;
    if (!self) {
      var all = document.getElementsByTagName('script');
      for (var i = all.length - 1; i >= 0; i -= 1) {
        if (all[i].src && /\/fx\/cursor\/wave2\/index\.js(\?|#|$)/.test(all[i].src)) {
          self = all[i];
          break;
        }
      }
    }
    if (self && self.src) return self.src.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    return '/js/fx/cursor/wave2/';
  }

  function syncNow() {
    if (window.FX && typeof window.FX.sync === 'function') {
      try { window.FX.sync(); } catch (err) { /* bridge 自己会兜底 */ }
    }
  }

  var startedLoad = false;
  var loadPromise = null;
  function loadAll() {
    if (startedLoad) return loadPromise || Promise.resolve();
    startedLoad = true;
    var base = basePath();
    var queue = FILES.slice();
    var failed = [];
    loadPromise = new Promise(function (resolve) {
      function next() {
        if (!queue.length) {
          if (failed.length) console.warn('[fxc2] 未加载：' + failed.join(', '));
          syncNow();
          resolve();
          return;
        }
        var name = queue.shift();
        var s = document.createElement('script');
        s.src = base + name + '?v=20261224g';
        s.async = false;
        s.onload = function () {
          syncNow();          // 这个特效注册完立刻尝试挂载
          next();
        };
        s.onerror = function () {
          failed.push(name);
          next();
        };
        (document.head || document.documentElement).appendChild(s);
      }

      next();
    });
    return loadPromise;
  }

  function startWhenReady() {
    if (startedLoad) return loadPromise || Promise.resolve();
    return new Promise(function (resolve) {
      var tries = 0;
      (function wait() {
        var ok = window.FX && window.FXCursorUtil && typeof window.FX.sync === 'function';
        if (ok) { loadAll().then(resolve); return; }
        tries += 1;
        if (tries < 120) setTimeout(wait, 50);
        else loadAll().then(resolve);
      }());
    });
  }

  var loadedFiles = {};
  function loadOne(name, cb) {
    if (loadedFiles[name]) { if (cb) cb(); return; }
    loadedFiles[name] = true;
    var s = document.createElement('script');
    s.src = basePath() + name + '?v=20261224g';
    s.async = false;
    s.onload = function () { syncNow(); if (cb) cb(); };
    s.onerror = function () { if (cb) cb(); };
    (document.head || document.documentElement).appendChild(s);
  }

  function registerLazy() {
    if (window.FX && typeof window.FX.registerLoader === 'function') {
      window.FX.registerLoader('cursor', startWhenReady);
      var sel = window.FX.getSelectedPlugin ? window.FX.getSelectedPlugin('cursor') : '';
      var match = sel && window.FX.matchPluginFile ? window.FX.matchPluginFile(sel, FILES) : '';
      if (match) {
        window.FX.beginTargeted('cursor'); loadOne('../_shared.js', function () { loadOne(match, function () { window.FX.endTargeted('cursor'); }); });
      }
      return;
    }
    startWhenReady();
  }

  if (document.body) registerLazy();
  else document.addEventListener('DOMContentLoaded', registerLazy, { once: true });
})();
