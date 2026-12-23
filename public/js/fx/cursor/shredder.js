/**
 * shredder.js —— 碎纸机
 *
 * 指针扫过一段文字，文字被水平切成纸条往下掉：
 *   每个元素只克隆一次，按行切成 6–14 条，逐条 clip 显影后错峰下落，
 *   同时甩出几个「字块」——带真实文字的小纸片，翻转着掉出屏幕。
 * 同一元素 900ms 内不重复触发。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CSS = [
    '.fxc-shred-strip{position:fixed;overflow:hidden;pointer-events:none;z-index:61;',
    'will-change:transform,opacity;filter:saturate(1.05);}',
    '.fxc-shred-strip > *{position:absolute!important;left:0!important;margin:0!important;',
    'pointer-events:none!important;max-width:none!important;}',
    '.fxc-shred-chip{position:fixed;pointer-events:none;z-index:61;white-space:nowrap;',
    'color:#eaf6ff;background:rgba(8,16,26,.55);padding:1px 3px;border-left:2px solid #ff2e97;',
    'will-change:transform,opacity;}',
    '.fxc-shred-cut{position:fixed;height:2px;pointer-events:none;z-index:62;',
    'background:repeating-linear-gradient(90deg,#ff2e97 0 6px,transparent 6px 12px);',
    'box-shadow:0 0 10px rgba(255,46,151,.8);}',
  ].join('');

  var layer = null;
  var alive = false;
  var strips = [];
  var chips = [];
  var lastEl = null;
  var lastAt = 0;
  var lastMove = 0;
  var MAX_STRIPS = 90;

  function trim() {
    while (strips.length > MAX_STRIPS) {
      U.kill(strips.shift());
    }
    while (chips.length > 40) {
      U.kill(chips.shift());
    }
  }

  function accept(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 14) return false;
    if (r.width > 720 || r.height > 420) return false;
    if (r.width * r.height > 160000) return false;
    var txt = (el.textContent || '').trim();
    if (txt.length < 2) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'inline') return false;
    return true;
  }

  function words(el) {
    var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt) return [];
    var out = [];
    var chunks = txt.split(/[，。！？、,.!?;；:：\s]+/).filter(Boolean);
    for (var i = 0; i < chunks.length && out.length < 5; i += 1) {
      var c = chunks[i];
      if (c.length > 10) c = c.slice(0, 10);
      if (c.length >= 2) out.push(c);
    }
    return out;
  }

  function cutLine(r) {
    var line = document.createElement('i');
    line.className = 'fxc-shred-cut';
    line.style.left = r.left + 'px';
    line.style.top = (r.top + r.height / 2) + 'px';
    line.style.width = r.width + 'px';
    layer.appendChild(line);
    var a = line.animate([
      { opacity: 0, transform: 'scaleX(.2)' },
      { opacity: 1, transform: 'scaleX(1)', offset: 0.35 },
      { opacity: 0, transform: 'scaleX(1)' },
    ], { duration: 460, easing: 'ease-out' });
    a.onfinish = function () { U.kill(line); };
  }

  function shred(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 8) return;
    var rows = U.clamp(Math.round(r.height / 15), 4, 14);
    var sh = r.height / rows;

    cutLine(r);

    for (var i = 0; i < rows; i += 1) {
      var strip = document.createElement('div');
      strip.className = 'fxc-shred-strip';
      strip.style.left = r.left + 'px';
      strip.style.top = (r.top + i * sh) + 'px';
      strip.style.width = r.width + 'px';
      strip.style.height = (sh + 1) + 'px';

      var clone;
      try {
        clone = el.cloneNode(true);
      } catch (err) {
        clone = null;
      }
      if (clone) {
        clone.removeAttribute('id');
        var ids = clone.querySelectorAll('[id]');
        for (var k = 0; k < ids.length; k += 1) ids[k].removeAttribute('id');
        clone.style.top = (-i * sh) + 'px';
        clone.style.left = '0px';
        clone.style.width = r.width + 'px';
        clone.style.height = r.height + 'px';
        clone.style.margin = '0';
        strip.appendChild(clone);
      } else {
        strip.style.background = 'rgba(155,231,255,.10)';
      }
      layer.appendChild(strip);
      strips.push(strip);

      var fall = U.rand(90, 210) + i * 2;
      var drift = U.rand(-26, 26);
      var rot = U.rand(-9, 9);
      var anim = strip.animate([
        { transform: 'translate3d(0,0,0) rotate(0deg)', opacity: 1, filter: 'blur(0px)' },
        {
          transform: 'translate3d(' + (drift * 0.4) + 'px,' + (fall * 0.45) + 'px,0) rotate(' + (rot * 0.4) + 'deg)',
          opacity: 0.9,
          offset: 0.55,
        },
        {
          transform: 'translate3d(' + drift + 'px,' + fall + 'px,0) rotate(' + rot + 'deg)',
          opacity: 0,
          filter: 'blur(1.1px)',
        },
      ], {
        duration: U.rand(900, 1400),
        delay: i * 16,
        easing: 'cubic-bezier(.3,.05,.6,1)',
        fill: 'forwards',
      });
      (function (node) {
        anim.onfinish = function () {
          U.kill(node);
          var idx = strips.indexOf(node);
          if (idx >= 0) strips.splice(idx, 1);
        };
      }(strip));
    }

    /* 字块：带真实词汇的小纸片 */
    var ws = words(el);
    var cs = getComputedStyle(el);
    for (var w = 0; w < ws.length; w += 1) {
      var chip = document.createElement('i');
      chip.className = 'fxc-shred-chip';
      chip.textContent = ws[w];
      chip.style.left = (r.left + U.rand(0, Math.max(1, r.width - 60))) + 'px';
      chip.style.top = (r.top + U.rand(0, Math.max(1, r.height - 12))) + 'px';
      chip.style.font = '600 ' + U.clamp(parseFloat(cs.fontSize) || 13, 10, 22) + 'px/1.2 '
        + (cs.fontFamily || 'sans-serif');
      layer.appendChild(chip);
      chips.push(chip);
      var a = chip.animate([
        { transform: 'translate3d(0,0,0) rotate(0deg)', opacity: 1 },
        {
          transform: 'translate3d(' + U.rand(-40, 40) + 'px,' + U.rand(120, 260) + 'px,0) rotate('
            + U.rand(-70, 70) + 'deg)',
          opacity: 0,
        },
      ], {
        duration: U.rand(1000, 1600),
        delay: U.rand(0, 160),
        easing: 'cubic-bezier(.36,.07,.6,1)',
        fill: 'forwards',
      });
      (function (node) {
        a.onfinish = function () {
          U.kill(node);
          var idx2 = chips.indexOf(node);
          if (idx2 >= 0) chips.splice(idx2, 1);
        };
      }(chip));
    }

    trim();
  }

  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    if (now - lastMove < 55) return;
    lastMove = now;
    var el = U.pick(e.clientX, e.clientY, accept);
    if (!el) return;
    if (el === lastEl && now - lastAt < 900) return;
    lastEl = el;
    lastAt = now;
    shred(el);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-shredder-css', CSS);
    layer = U.layer('shredder');
    alive = true;
    lastEl = null;
    lastAt = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    for (var i = 0; i < strips.length; i += 1) U.kill(strips[i]);
    for (var j = 0; j < chips.length; j += 1) U.kill(chips[j]);
    strips = [];
    chips = [];
    lastEl = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'shredder', {
    name: '碎纸机',
    note: '扫过文字，切成纸条往下掉',
    free: false,
    icon: '≣',
  }, { mount: mount, unmount: unmount });
})();
