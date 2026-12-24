/**
 * wave2/index.js —— 第二批鼠标拖尾特效入口（普通 script）
 *
 * 用法：在 /js/fx/trail/index.js 之后加载
 *   <script src="/js/fx/trail/wave2/index.js"></script>
 *
 * 本层的 10 个特效都依赖 fx/trail/core.js（公共底座）与 fx-bridge.js
 * （注册桥），这两个由上一层 index.js 与页面先行加载。本入口只负责：
 *   1. 按顺序一个一个注入同目录的 10 个特效文件（async=false，保证顺序）；
 *   2. 每个文件 onload 之后补一次 window.FX.sync()——如果当前 data-trail
 *      正好指向这个特效，就能立刻挂上，不用等下一次属性变化；
 *   3. 全部加载完再补一次 sync，兜底。
 *
 * 任何一个文件 404 / 语法错都不会卡住后面的文件。
 */
(function () {
  if (window.__fxTrailWave2Booted) return;
  window.__fxTrailWave2Booted = true;

  // 解析本文件所在目录，支持被挂到子路径下的情况
  var me = document.currentScript;
  var base = '/js/fx/trail/wave2';
  if (me && me.src) {
    base = me.src.replace(/\/[^/]*$/, '');
  } else {
    var all = document.getElementsByTagName('script');
    for (var i = 0; i < all.length; i++) {
      if (all[i].src && all[i].src.indexOf('/fx/trail/wave2/') >= 0) {
        base = all[i].src.replace(/\/[^/]*$/, '');
        break;
      }
    }
  }

  var FILES = [
    'aurora.js',      // 极光
    'lava.js',        // 熔岩
    'neonpulse.js',   // 霓虹脉冲
    'pixelate.js',    // 像素化
    'snake.js',       // 贪吃蛇
    'bubblewrap.js',  // 气泡膜
    'static.js',      // 电视雪花
    'vine.js',        // 藤蔓
    'soundwave.js',   // 声波
    'meteor.js',      // 流星雨
  ];

  function sync() {
    if (window.FX && typeof window.FX.sync === 'function') {
      try { window.FX.sync(); } catch (err) { /* 忽略 */ }
    }
  }

  var started = false;
  var loadPromise = null;
  function load(i, resolve) {
    if (i >= FILES.length) {
      sync();
      if (resolve) resolve();
      return;
    }
    var s = document.createElement('script');
    s.src = base + '/' + FILES[i] + '?v=20261224k';
    s.async = false;
    s.setAttribute('data-fx-trail-wave2', '1');
    s.onload = function () {
      sync();
      load(i + 1, resolve);
    };
    s.onerror = function () {
      load(i + 1, resolve);
    };
    (document.head || document.documentElement).appendChild(s);
  }

  function start(tries) {
    if (started) return loadPromise || Promise.resolve();
    loadPromise = new Promise(function (resolve) {
      (function wait(n) {
        if (started) { resolve(); return; }
        if (window.FX && window.FXTrailCore) {
          started = true;
          load(0, resolve);
          return;
        }
        if (n <= 0) {
          started = true;
          load(0, resolve);
          return;
        }
        window.setTimeout(function () { wait(n - 1); }, 60);
      })(tries == null ? 100 : tries);
    });
    return loadPromise;
  }

  var loadedSingle = {};
  function loadOne(name, cb) {
    if (loadedSingle[name]) { if (cb) cb(); return; }
    loadedSingle[name] = true;
    var s = document.createElement('script');
    s.src = base + '/' + name + '?v=20261224k';
    s.async = false;
    s.setAttribute('data-fx-trail-wave2', '1');
    s.onload = function () { sync(); if (cb) cb(); };
    s.onerror = function () { if (cb) cb(); };
    (document.head || document.documentElement).appendChild(s);
  }

  function registerLazy() {
    if (window.FX && typeof window.FX.registerLoader === 'function') {
      window.FX.registerLoader('trail', function () { return start(100); });
      var sel = window.FX.getSelectedPlugin ? window.FX.getSelectedPlugin('trail') : '';
      var match = sel && window.FX.matchPluginFile ? window.FX.matchPluginFile(sel, FILES) : '';
      if (match) { window.FX.beginTargeted('trail'); loadOne('../core.js', function () { loadOne(match, function () { window.FX.endTargeted('trail'); }); }); }
      return;
    }
    start(100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', registerLazy, { once: true });
  } else {
    registerLazy();
  }
})();
