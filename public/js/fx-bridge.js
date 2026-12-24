/**
 * fx-bridge.js —— 特效注册与挂载桥
 *
 * 背景：鼠标样式 / 遗留渐消 / 零号外表 三类特效越做越野，
 * 有的要全屏 canvas、有的要逐帧采样、有的要接管整个页面。
 * 把它们塞进 customize.js 会和商城的选品、购买、持久化逻辑缠死。
 *
 * 约定：
 *   1. 每个特效是一个独立文件，用 window.FX.register(channel, id, meta, impl) 注册；
 *   2. 商城只管选哪个 id，挂载/卸载由本文件监听 <html data-cursor/data-trail/data-tutor> 完成；
 *   3. 一个 channel 同时只有一个特效在跑，切换时先 unmount 旧的；
 *   4. 任何特效抛错都不能影响页面——全部 try/catch 包住，坏的那个直接跳过。
 *
 * 这样三个方向可以并行开发，互不冲突：各自只写自己的目录。
 */
(function () {
  if (window.FX) return;

  const FX = {
    impl: { cursor: {}, trail: {}, tutor: {} },  // channel -> id -> { mount, unmount }
    meta: { cursor: [], trail: [], tutor: [] },  // 商城列表用的元数据
    mounted: { cursor: null, trail: null, tutor: null },
    instances: {},
    loaders: { cursor: [], trail: [], tutor: [] },
    loaded: { cursor: false, trail: false, tutor: false },
    targeted: { cursor: 0, trail: 0, tutor: 0 },
  };

  const CHANNELS = ['cursor', 'trail', 'tutor'];

  // 内置纯 CSS / SVG 预设集合（与 customize.js 完全对齐），命中时绝不加载 130+ JS 插件
  const BUILTIN = {
    cursor: new Set(['default', 'crosshair', 'cell', 'text', 'grab', 'zoom', 'ring', 'thin', 'notallowed', 'pcross', 'pcaret', 'alias', 'colresize', 'rowresize', 'nwse', 'verticaltext', 'nodrop', 'zoomout', 'ewresize', 'parrow', 'pboxgreen', 'ptriyellow', 'pstar2', 'gargantua', 'wisadel']),
    trail: new Set(['off', 'pixel', 'neon', 'star', 'ripple', 'digital', 'line', 'snow', 'comet', 'bubble', 'spark', 'note', 'hex', 'ring2', 'smoke', 'orb', 'rain', 'firefly', 'rune', 'plus', 'whitedot', 'magsquare', 'spiral', 'bolt', 'heart', 'moon', 'aura', 'pixelbit', 'wave', 'prismdot']),
    tutor: new Set(['cat', 'shiba', 'fox', 'panda', 'rabbit', 'penguin', 'frog', 'shark', 'magical', 'detective', 'alien', 'ghost', 'idol', 'wolf', 'bear', 'lion', 'monkey', 'koala', 'pig', 'sheep', 'hamster', 'pirate', 'princess', 'angel', 'demon', 'archer', 'traveler']),
  };

  const PLUGIN_ALIASES = { ripplewave: 'ripple.js' };

  FX.matchPluginFile = function matchPluginFile(id, fileList) {
    if (!id || !Array.isArray(fileList)) return '';
    const alias = PLUGIN_ALIASES[id];
    if (alias && fileList.indexOf(alias) >= 0) return alias;
    const stem = String(id).replace(/^ux-/, '') + '.js';
    return fileList.indexOf(stem) >= 0 ? stem : '';
  };

  FX.isBuiltin = function isBuiltin(channel, id) {
    if (!id || id === 'none' || id === 'off' || id === 'default') return true;
    return Boolean(BUILTIN[channel] && BUILTIN[channel].has(id));
  };

  FX.getSelectedPlugin = function getSelectedPlugin(channel) {
    try {
      const ds = (document.documentElement.dataset && document.documentElement.dataset[channel]) || '';
      if (ds && !FX.isBuiltin(channel, ds)) return ds;
      const raw = JSON.parse(localStorage.getItem('cq:custom') || '{}') || {};
      const v = raw[channel] || '';
      return v && !FX.isBuiltin(channel, v) ? v : '';
    } catch { return ''; }
  };

  /* 单插件精确加载：加载期间 sync() 不触发整库加载；结束后若仍未注册再回退整库 */
  FX.beginTargeted = function beginTargeted(channel) { FX.targeted[channel] += 1; };
  FX.endTargeted = function endTargeted(channel) {
    FX.targeted[channel] = Math.max(0, FX.targeted[channel] - 1);
    if (FX.targeted[channel] > 0) return;
    const sel = FX.getSelectedPlugin(channel);
    if (sel && !FX.impl[channel][sel] && !FX.loaded[channel]) FX.loadChannel(channel);
    else if (window.FX && typeof FX.sync === 'function') FX.sync();
  };

  FX.registerLoader = function registerLoader(channel, fn) {
    if (!CHANNELS.includes(channel) || typeof fn !== 'function') return;
    FX.loaders[channel].push(fn);
    if (FX.loaded[channel]) {
      try { fn(); } catch { /* 忽略 */ }
    }
  };

  FX.loadChannel = function loadChannel(channel) {
    if (!CHANNELS.includes(channel)) return Promise.resolve();
    FX.loaded[channel] = true;
    const fns = FX.loaders[channel];
    const tasks = [];
    for (let i = 0; i < fns.length; i += 1) {
      try {
        const res = fns[i]();
        if (res && typeof res.then === 'function') tasks.push(res);
      } catch { /* 忽略 */ }
    }
    return Promise.all(tasks);
  };

  FX.loadAll = function loadAll() {
    return Promise.all(CHANNELS.map((ch) => FX.loadChannel(ch)));
  };

  FX.hasCustomSelection = function hasCustomSelection(channel) {
    return Boolean(FX.getSelectedPlugin(channel));
  };

  /**
   * @param {'cursor'|'trail'|'tutor'} channel
   * @param {string} id
   * @param {{name:string, note?:string, free?:boolean, icon?:string}} meta
   * @param {{mount?:Function, unmount?:Function}} impl
   */
  FX.register = function register(channel, id, meta, impl) {
    if (!CHANNELS.includes(channel) || !id) return;
    FX.impl[channel][id] = impl || {};
    const list = FX.meta[channel];
    if (!list.some((x) => x.id === id)) {
      list.push({
        id,
        name: (meta && meta.name) || id,
        note: (meta && meta.note) || '',
        free: Boolean(meta && meta.free),
        icon: (meta && meta.icon) || '',
        fx: true,
      });
    }
    try {
      window.dispatchEvent(new CustomEvent('fxregistered', { detail: { channel, id } }));
    } catch { /* 忽略 */ }
  };

  function unmount(channel) {
    const id = FX.mounted[channel];
    if (!id) return;
    const impl = FX.impl[channel][id];
    try {
      if (impl && typeof impl.unmount === 'function') impl.unmount();
    } catch (err) {
      console.warn('[fx] unmount failed', channel, id, err);
    }
    FX.mounted[channel] = null;
    FX.instances[channel] = null;
  }

  function mount(channel, id) {
    if (!id) return;
    const impl = FX.impl[channel][id];
    if (!impl || typeof impl.mount !== 'function') return;
    try {
      FX.instances[channel] = impl.mount() || null;
    } catch (err) {
      console.warn('[fx] mount failed', channel, id, err);
      return;
    }
    FX.mounted[channel] = id;
  }

  function allowedByTier(channel) {
    if (!window.CQFxTier || typeof window.CQFxTier.getConfig !== 'function') return true;
    const cfg = window.CQFxTier.getConfig();
    if (channel === 'cursor') return Boolean(cfg.allowCursorFx);
    if (channel === 'trail') return Boolean(cfg.allowTrailFx);
    if (channel === 'tutor') return Boolean(cfg.allowTutorFx);
    return true;
  }

  function activeCount() {
    var n = 0;
    if (FX.mounted.cursor) n += 1;
    if (FX.mounted.trail) n += 1;
    if (FX.mounted.tutor) n += 1;
    return n;
  }
  FX.activeCount = activeCount;

  function emitActiveChange() {
    var cnt = activeCount();
    try {
      if (cnt > 0) document.documentElement.dataset.fxActive = String(cnt);
      else delete document.documentElement.dataset.fxActive;
      window.dispatchEvent(new CustomEvent('fx-active-change', { detail: { count: cnt, mounted: { ...FX.mounted } } }));
    } catch { /* 忽略 */ }
  }

  function sync() {
    const root = document.documentElement;
    const map = {
      cursor: allowedByTier('cursor') ? root.dataset.cursor : '',
      trail: allowedByTier('trail') ? root.dataset.trail : '',
      tutor: allowedByTier('tutor') ? root.dataset.tutor : '',
    };
    let changed = false;
    CHANNELS.forEach((channel) => {
      const want = map[channel] || '';
      if (want === FX.mounted[channel]) return;
      unmount(channel);
      changed = true;
      if (want && FX.impl[channel][want]) {
        mount(channel, want);
      } else if (want && !FX.isBuiltin(channel, want) && !FX.loaded[channel] && !FX.targeted[channel]) {
        FX.loadChannel(channel);
      }
    });
    if (changed) emitActiveChange();
  }

  FX.sync = sync;

  // 任何一处 apply() 都会改 data-*，这里统一收口挂载
  const mo = new MutationObserver(sync);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-cursor', 'data-trail', 'data-tutor', 'data-fx-tier'],
  });
  window.addEventListener('fx-tier-change', sync);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync, { once: true });
  } else {
    sync();
  }

  window.FX = FX;
})();
