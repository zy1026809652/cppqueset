/**
 * index.js —— 鼠标拖尾入口（普通 script，唯一需要挂到页面上的文件）
 *
 * 用法：<script src="/js/fx/trail/index.js"></script>
 *
 * 按顺序就近加载同目录的 core.js 与 10 个特效文件（每个文件自己调
 * window.FX.register），全部就绪后补一次 FX.sync()——因为 fx-bridge 的首次
 * sync 可能在 data-trail 已经写好之后才执行，注册晚到的特效需要手动补挂一次。
 *
 * 全部用动态 script 注入，所以不用给每个特效单独加 <script> 标签。
 */
(function () {
  if (window.__fxTrailBooted) return;
  window.__fxTrailBooted = true;

  var me = document.currentScript;
  var base = '/js/fx/trail';
  if (me && me.src) {
    base = me.src.replace(/\/[^/]*$/, '');
  } else {
    // currentScript 拿不到（例如被异步插入）：从已有 script 标签里找
    var all = document.getElementsByTagName('script');
    for (var i = 0; i < all.length; i++) {
      if (all[i].src && all[i].src.indexOf('/fx/trail/') >= 0) {
        base = all[i].src.replace(/\/[^/]*$/, '');
        break;
      }
    }
  }

  // core 必须最先，其余互不依赖
  var FILES = [
    'core.js',
    'ink.js',
    'chalk.js',
    'arc.js',
    'fire.js',
    'ripple.js',
    'ghost.js',
    'ascii.js',
    'filings.js',
    'ribbon.js',
    'crack.js',
    'picktext.js',
    'radical.js',
    'rubbing.js',
    'cipher.js',
      'rift.js',
      'proofmark.js',
      'variant.js',
      'slide.js',
      'echoing.js',
      'triangulate.js',
      'ecgtrace.js',
      'hydro.js',
      'loom.js',
      'gnomon.js',
      'topology.js',
      'seal.js',
      'score.js',
      'anatomy.js',
      'contour.js',
      'cmyk.js',
      'feibai.js',
  ];

  function sync() {
    if (window.FX && typeof window.FX.sync === 'function') {
      try { window.FX.sync(); } catch (e) { /* 忽略 */ }
    }
  }

  function boot() {
    sync();
    // 首屏之后可能还会改 data-trail；MutationObserver 已覆盖，这里再补一次兜底
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', sync, { once: true });
    }
  }

  var loadedFiles = {};
  function loadSeq(list, cb) {
    var todo = list.filter(function (n) { return !loadedFiles[n]; });
    var idx = 0;
    function step() {
      if (idx >= todo.length) { boot(); if (cb) cb(); return; }
      var name = todo[idx++];
      loadedFiles[name] = true;
      var s = document.createElement('script');
      s.src = base + '/' + name + '?v=20261224d';
      s.async = false;
      s.setAttribute('data-fx-trail', '1');
      s.onload = step;
      s.onerror = step;
      (document.head || document.documentElement).appendChild(s);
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
      window.FX.registerLoader('trail', startLoad);
      var sel = window.FX.getSelectedPlugin ? window.FX.getSelectedPlugin('trail') : '';
      var match = sel && window.FX.matchPluginFile ? window.FX.matchPluginFile(sel, FILES) : '';
      if (match) { window.FX.beginTargeted('trail'); loadSeq(['core.js', match], function () { window.FX.endTargeted('trail'); }); }
      return;
    }
    startLoad();
  }

  if (document.body) registerLazy();
  else document.addEventListener('DOMContentLoaded', registerLazy, { once: true });
})();
