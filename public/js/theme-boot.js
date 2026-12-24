/* 主题、默认皮肤与特效分级首帧引导：防止闪白与低配卡顿首帧拉起高耗画布 */
(function () {
  var MIG_KEY = 'cq:mig-dunhuang-dark-20261210';
  var THEME_KEY = 'cq:theme';
  var CUSTOM_KEY = 'cq:custom';
  var TIER_KEY = 'cq:fx:tier';
  var LEGACY_PERF_KEY = 'cq:perf';
  var AUTO_KEY = 'cq:fx:auto-drop';
  var UNLOCK_MIG_KEY = 'cq:fx:mig-unlock-20261213b';
  // 临时策略开关：全员默认 4K 画质、关闭手动调档、关闭自动降级（保留原代码方便一键恢复）
  var LOCK_DEFAULT_4K = false;
  var LEGACY_TO_TIER = { static: 'off', lite: 'smooth', balanced: 'medium', full: 'full' };
  var TIER_TO_PERF = {
    off: 'static',
    minimal: 'static',
    smooth: 'lite',
    comfortable: 'lite',
    medium: 'balanced',
    vivid: 'balanced',
    cool: 'balanced',
    enhanced: 'full',
    full: 'full',
    ultimate: 'full',
    uhd4k: 'full',
  };

  function resolveInitialTier() {
    if (LOCK_DEFAULT_4K) {
      try {
        localStorage.setItem(TIER_KEY, 'uhd4k');
        localStorage.setItem(LEGACY_PERF_KEY, 'full');
        localStorage.setItem(AUTO_KEY, '0');
      } catch (e) { /* 隐私模式忽略 */ }
      return 'uhd4k';
    }
    try {
      var sp = new URLSearchParams(location.search);
      var qf = sp.get('fx') || sp.get('perf');
      if (qf === 'auto') {
        localStorage.removeItem(TIER_KEY);
      } else if (qf && TIER_TO_PERF[qf]) {
        localStorage.setItem(TIER_KEY, qf);
        return qf;
      } else if (qf && LEGACY_TO_TIER[qf]) {
        localStorage.setItem(TIER_KEY, LEGACY_TO_TIER[qf]);
        return LEGACY_TO_TIER[qf];
      }
      var saved = localStorage.getItem(TIER_KEY);
      if (saved && TIER_TO_PERF[saved]) return saved;
      var legacy = localStorage.getItem(LEGACY_PERF_KEY);
      if (legacy && LEGACY_TO_TIER[legacy]) {
        var mapped = legacy === 'full' ? 'cool' : LEGACY_TO_TIER[legacy];
        localStorage.setItem(TIER_KEY, mapped);
        return mapped;
      }
    } catch (e) { /* 隐私模式忽略 */ }

    var rm = false;
    try { rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { rm = false; }
    var saveData = navigator.connection && navigator.connection.saveData;
    if (rm || saveData) return 'smooth';
    // 低配轻薄本/机房核显（如 i5-6300U / <=4 线程 / <=8GB 内存）首帧默认落在 7 档「炫酷」（完整 iOS 26 液态玻璃 + 全商城特效），稳住 50-60 帧而不误拉 4K 超分
    var cores = Number(navigator.hardwareConcurrency) || 4;
    var mem = Number(navigator.deviceMemory) || 0;
    if (cores <= 4 || (mem > 0 && mem <= 8)) return 'cool';
    return 'uhd4k';
  }

  try {
    if (!localStorage.getItem(MIG_KEY)) {
      localStorage.setItem(THEME_KEY, 'dark');
      var raw = {};
      try { raw = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}') || {}; } catch (e) { raw = {}; }
      raw.skin = 'sk-dunhuang';
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(raw));
      localStorage.setItem(MIG_KEY, '1');
    }
    if (!LOCK_DEFAULT_4K && !localStorage.getItem(UNLOCK_MIG_KEY)) {
      // 恢复自动降级：把此前锁定期间写入的 auto-drop='0' 一次性重设为开启 ('1')
      localStorage.setItem(AUTO_KEY, '1');
      localStorage.setItem(UNLOCK_MIG_KEY, '1');
    }
    var t = localStorage.getItem(THEME_KEY);
    document.documentElement.dataset.theme = (t === 'dark' || t === 'light') ? t : 'dark';
    var custom = {};
    try { custom = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}') || {}; } catch (e) { custom = {}; }
    document.documentElement.dataset.skin = custom.skin || 'sk-dunhuang';
    var autoDrop = localStorage.getItem(AUTO_KEY);
    document.documentElement.dataset.fxAutoDrop = LOCK_DEFAULT_4K ? '0' : (autoDrop === '0' ? '0' : '1');
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.dataset.skin = 'sk-dunhuang';
    document.documentElement.dataset.fxAutoDrop = LOCK_DEFAULT_4K ? '0' : '1';
  }

  var tier = resolveInitialTier();
  document.documentElement.dataset.fxTier = tier;
  document.documentElement.dataset.perf = TIER_TO_PERF[tier] || 'balanced';
  document.documentElement.dataset.fxLocked = LOCK_DEFAULT_4K ? '1' : '0';
})();
