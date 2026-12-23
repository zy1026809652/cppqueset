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

  function load(i) {
    if (i >= FILES.length) {
      sync();
      return;
    }
    var s = document.createElement('script');
    s.src = base + '/' + FILES[i];
    s.async = false;
    s.setAttribute('data-fx-trail-wave2', '1');
    s.onload = function () {
      // 注册完立刻补一次挂载判断
      sync();
      load(i + 1);
    };
    s.onerror = function () {
      // 坏一个也别卡住：继续下一个
      load(i + 1);
    };
    (document.head || document.documentElement).appendChild(s);
  }

  /**
   * fx-bridge 是同步脚本，正常情况下此时 window.FX 已经在了；
   * 但 core.js 是 trail/index.js 动态注入的，可能比本文件晚一点。
   * 等两样都就绪再开始：最多等 6 秒，期间只要看到任何特效注册就立刻开跑。
   */
  var started = false;
  function start(tries) {
    if (started) return;
    if (window.FX && window.FXTrailCore) {
      started = true;
      load(0);
      return;
    }
    if (tries <= 0) {
      // 实在等不到也照样注入：特效自己会判断，注册失败也不会污染页面
      started = true;
      load(0);
      return;
    }
    window.setTimeout(function () { start(tries - 1); }, 60);
  }

  window.addEventListener('fxregistered', function () { start(0); });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { start(100); }, { once: true });
  } else {
    start(100);
  }
})();
