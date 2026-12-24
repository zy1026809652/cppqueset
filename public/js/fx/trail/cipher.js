/**
 * cipher.js —— ux-cipher 凯撒转轮
 *
 * 交互：划过一段文字，页面上的它**当场变成密文**——字母/数字轮转、汉字按码位偏移，
 * 每 80ms 位移 +1 格，转轮 HUD 报「偏移 +7」，约 0.7 秒后逐步解回原文。
 * 密码学：你亲眼看见自己的字被加密再还原，页面真的被改写过。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var hud = null;
  var hudB = null;
  var hudDial = null;
  var alive = false;
  var last = 0;
  var lastDraw = 0;
  var lastHudK = -1;
  var raf = 0;
  var jobs = [];
  var MAXJOBS = 4;

  var CSS = [
    '.fxc-cp-hud{position:absolute;left:0;top:0;display:none;align-items:center;gap:7px;',
    'padding:4px 9px;border-radius:20px;font:700 11px/1 var(--font-mono,monospace);',
    'color:#0a1a14;background:linear-gradient(180deg,#a9ffd8,#3ddc97);',
    'box-shadow:0 6px 18px rgba(0,0,0,.34);pointer-events:none;}',
    '.fxc-cp-hud.on{display:flex;}',
    '.fxc-cp-hud b{font-size:12px;}',
    '.fxc-cp-dial{width:13px;height:13px;border-radius:50%;border:1.5px solid #0a1a14;',
    'border-top-color:transparent;transition:transform .08s linear;}',
  ].join('');

  /* 字符轮转：字母/数字按表轮转，汉字按码位偏移，其他原样 */
  var LOWER = 'abcdefghijklmnopqrstuvwxyz';
  var UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var DIGIT = '0123456789';

  function shiftChar(ch, k) {
    var i;
    if ((i = LOWER.indexOf(ch)) >= 0) return LOWER.charAt((i + k) % 26);
    if ((i = UPPER.indexOf(ch)) >= 0) return UPPER.charAt((i + k) % 26);
    if ((i = DIGIT.indexOf(ch)) >= 0) return DIGIT.charAt((i + k) % 10);
    var code = ch.charCodeAt(0);
    if (code >= 0x4e00 && code <= 0x9fa5) {
      var base = 0x4e00;
      var span = 0x9fa5 - 0x4e00 + 1;
      return String.fromCharCode(base + (((code - base + k) % span) + span) % span);
    }
    return ch;
  }

  function encrypt(text, k) {
    var out = '';
    for (var i = 0; i < text.length; i += 1) out += shiftChar(text.charAt(i), k);
    return out;
  }

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-cp-css', CSS);
    layer = U.layer('cipher');
    hud = document.createElement('div');
    hud.className = 'fxc-cp-hud';
    hud.innerHTML = '<span class="fxc-cp-dial"></span><span>偏移 <b>+0</b></span>';
    layer.appendChild(hud);
    hudB = hud.querySelector('b');
    hudDial = hud.querySelector('.fxc-cp-dial');
  }

  function nodeAt(x, y) {
    var node = null;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode) node = p.offsetNode;
      } else if (document.caretRangeFromPoint) {
        var r = document.caretRangeFromPoint(x, y);
        if (r) node = r.startContainer;
      }
    } catch (err) { return null; }
    if (!node || node.nodeType !== 3) return null;
    var host = node.parentElement;
    if (!host || U.skip(host)) return null;
    if (host.isContentEditable) return null;
    if (host.closest && host.closest('input, textarea, select, .cz, .cz-panel, .fxc-layer')) return null;
    var data = node.data || '';
    if (data.trim().length < 2 || data.length > 60) return null;
    return { node: node, host: host, original: data };
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function run(hit, cx, cy) {
    var job = {
      node: hit.node,
      host: hit.host,
      original: hit.original,
      t0: performance.now(),
      k: 0,
      curK: 0,
      phase: 'lock',
      x: cx,
      y: cy,
    };
    jobs.push(job);
    if (jobs.length > MAXJOBS) {
      var old = jobs.shift();
      restoreJob(old);
    }
    kick();
  }

  function restoreJob(j) {
    try {
      if (j.node && j.original != null && j.node.data !== j.original) j.node.data = j.original;
    } catch (err) { /* 节点已重渲染，放弃 */ }
    j.done = true;
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(25) : 40;
    if (lastDraw && now - lastDraw < minGap) {
      if (jobs.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    var any = false;
    var hudJob = null;
    var hudK = 0;
    for (var i = 0; i < jobs.length; i += 1) {
      var j = jobs[i];
      if (j.done) continue;
      var dt = now - j.t0;
      any = true;

      if (dt < 720) {
        /* 加密阶段：每 120ms 加一格（更易读且文本重排再降 35%） */
        var k = Math.floor(dt / 120);
        if (k !== j.k) {
          j.k = k;
          j.curK = k;
          try { j.node.data = encrypt(j.original, k); } catch (err) { j.done = true; continue; }
        }
        hudJob = j;
        hudK = k;
      } else if (dt < 1480) {
        /* 解密阶段：仅在位移格变化时写 TextNode，消除 165Hz 重复触发文本布局 */
        var back = Math.floor((dt - 720) / 115);
        var kk = Math.max(0, j.k - back);
        if (kk !== j.curK) {
          j.curK = kk;
          try { j.node.data = kk === 0 ? j.original : encrypt(j.original, kk); } catch (err) { j.done = true; continue; }
        }
        if (back >= j.k) { restoreJob(j); }
      } else {
        restoreJob(j);
      }
    }
    if (hud && hudJob && hudK !== lastHudK) {
      lastHudK = hudK;
      hud.classList.add('on');
      hud.style.transform = 'translate3d(' + (hudJob.x + 14) + 'px,' + (hudJob.y - 30) + 'px,0)';
      if (hudB) hudB.textContent = '+' + Math.min(26, hudK);
      if (hudDial) hudDial.style.transform = 'rotate(' + (hudK * 13.8) + 'deg)';
    }
    /* 清掉已完成的 */
    for (var m = jobs.length - 1; m >= 0; m -= 1) if (jobs[m].done) jobs.splice(m, 1);
    if (!any || !jobs.length) {
      lastHudK = -1;
      if (hud) hud.classList.remove('on');
    } else {
      raf = requestAnimationFrame(loop);
    }
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 130) return;
    last = now;
    var hit = nodeAt(e.clientX, e.clientY);
    if (!hit) return;
    /* 同一节点不要重复起 job，否则原串会被密文覆盖 */
    for (var i = 0; i < jobs.length; i += 1) if (jobs[i].node === hit.node && !jobs[i].done) return;
    run(hit, e.clientX, e.clientY);
  }

  function flushAll() {
    for (var i = 0; i < jobs.length; i += 1) restoreJob(jobs[i]);
    jobs = [];
    if (hud) hud.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    lastHudK = -1;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flushAll, true);
    window.addEventListener('blur', flushAll);
    document.addEventListener('visibilitychange', flushAll);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flushAll, true);
    window.removeEventListener('blur', flushAll);
    document.removeEventListener('visibilitychange', flushAll);
    flushAll();
    U.dropStyle('fxc-cp-css');
    if (layer) { U.kill(layer); layer = null; }
    hud = hudB = hudDial = null;
  }

  window.FX.register('trail', 'ux-cipher', {
    name: '凯撒转轮',
    note: '划过的字当场被加密成密文，转轮一格一格再解回来',
    icon: '⟳',
  }, { mount: mount, unmount: unmount });
})();
