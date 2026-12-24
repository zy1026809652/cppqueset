/**
 * piano.js —— 琴键
 *
 * 光标划过列表项 / 卡片时，它们像琴键一样被按下去再弹起来：
 * 下沉 4px、内阴影收紧、按音阶亮起对应的颜色，同时真的发出一个音（Web Audio）。
 * 音高按元素在文档里的顺序排在五声音阶上，横着划过去就是一小段旋律。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = 'li,.card,.lv-card,.lv-node,.tile,.shop-item,.kb-card,.badge,.row,tr,.btn,button,a,h2,h3,p';
  var STEPS = [0, 2, 4, 7, 9];          // 宫商角徵羽（大调五声）
  var NAMES = ['C', 'D', 'E', 'G', 'A'];
  var BASE_HZ = 261.63;                 // C4
  var HUE = [188, 42, 96, 268, 330];

  var CSS = [
    '.fxc-pn-chip{position:absolute;left:14px;bottom:12px;display:flex;align-items:center;gap:6px;',
    'font:600 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.22em;color:rgba(170,225,255,.55);',
    'text-shadow:0 0 8px rgba(90,200,255,.4);}',
    '.fxc-pn-dot{width:5px;height:5px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor;}',
    '.fxc-pn-key{position:absolute;left:0;top:0;border-radius:8px;border:1px solid currentColor;',
    'opacity:0;will-change:transform,opacity;}',
    '.fxc-pn-note{position:absolute;left:0;top:0;font:700 10px/1 ui-monospace,Menlo,monospace;',
    'letter-spacing:.1em;transform:translate(-50%,-50%);white-space:nowrap;opacity:0;}',
  ].join('');

  var layer = null;
  var chip = null;
  var alive = false;
  var current = null;
  var px = -9999;
  var py = -9999;
  var lastHit = 0;
  var ac = null;
  var master = null;
  var noteSeq = 0;
  var t0 = 0;
  var activeRipples = 0;
  var BLOCK_TAGS = { DIV: 1, LI: 1, ARTICLE: 1, SECTION: 1, BUTTON: 1, H2: 1, H3: 1, P: 1, TR: 1 };

  function noteFor(el) {
    // 用「元素在兄弟里的序号 + 深度」定音，稳定且不用缓存
    var idx = 0;
    var node = el;
    for (var i = 0; i < 3 && node.parentElement; i += 1) {
      var kids = node.parentElement.children;
      for (var k = 0; k < kids.length; k += 1) if (kids[k] === node) { idx += k * (i + 1); break; }
      node = node.parentElement;
    }
    var n = (idx + noteSeq) % 15;
    var oct = Math.floor(n / 5);
    var step = STEPS[n % 5];
    return {
      n: n,
      name: NAMES[n % 5] + (4 + oct),
      hz: BASE_HZ * Math.pow(2, (step + oct * 12) / 12),
      hue: HUE[n % 5],
    };
  }

  /* ------------------------------------------------------------ 声音 */

  function ensureAudio() {
    return null; // 2026-12-23 全站永久静音
    if (ac) {
      if (ac.state === 'suspended') ac.resume().catch(function () {});
      return ac;
    }
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ac = new Ctor();
      master = ac.createGain();
      master.gain.value = 0.16;
      master.connect(ac.destination);
    } catch (err) {
      ac = null;
    }
    return ac;
  }

  function tone(note) {
    if (!ac || ac.state !== 'running') return;
    var now = ac.currentTime;
    var g = ac.createGain();
    var o1 = ac.createOscillator();
    var o2 = ac.createOscillator();
    var lp = ac.createBiquadFilter();
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.value = note.hz;
    o2.frequency.value = note.hz * 2.002;
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    lp.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.9, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.22, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    o1.connect(lp);
    o2.connect(lp);
    lp.connect(g);
    g.connect(master);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.66);
    o2.stop(now + 0.66);
  }

  /* ------------------------------------------------------------ 按下 */

  function ripple(el, rect, note) {
    if (activeRipples >= 8) return;
    activeRipples += 1;
    var ring = document.createElement('div');
    ring.className = 'fxc-pn-key';
    ring.style.transform = 'translate3d(' + rect.left + 'px,' + rect.top + 'px,0)';
    ring.style.width = rect.width + 'px';
    ring.style.height = rect.height + 'px';
    ring.style.color = 'hsl(' + note.hue + ',92%,68%)';
    ring.style.background = 'hsla(' + note.hue + ',92%,60%,.14)';
    layer.appendChild(ring);
    var tx = 'translate3d(' + rect.left + 'px,' + rect.top + 'px,0)';
    var anim = ring.animate([
      { transform: tx + ' scale(1)', opacity: 0.9 },
      { transform: tx + ' scale(1.05)', opacity: 0.35, offset: 0.5 },
      { transform: tx + ' scale(1.10)', opacity: 0 },
    ], { duration: 380, easing: 'cubic-bezier(.2,.7,.3,1)' });
    anim.onfinish = function () { activeRipples = Math.max(0, activeRipples - 1); U.kill(ring); };

    var tag = document.createElement('div');
    tag.className = 'fxc-pn-note';
    tag.textContent = note.name;
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    tag.style.color = 'hsl(' + note.hue + ',95%,72%)';
    layer.appendChild(tag);
    var a2 = tag.animate([
      { transform: 'translate3d(' + cx + 'px,' + (cy + 6) + 'px,0) translate(-50%,-50%)', opacity: 0 },
      { transform: 'translate3d(' + cx + 'px,' + (cy - 2) + 'px,0) translate(-50%,-50%)', opacity: 1, offset: 0.25 },
      { transform: 'translate3d(' + cx + 'px,' + (cy - 22) + 'px,0) translate(-50%,-50%)', opacity: 0 },
    ], { duration: 540, easing: 'cubic-bezier(.2,.6,.3,1)' });
    a2.onfinish = function () { U.kill(tag); };
  }

  function press(el) {
    var rect = el.getBoundingClientRect();
    if (rect.width < 24 || rect.height < 14) return;
    noteSeq += 1;
    var note = noteFor(el);

    // 仅 GPU 合成 transform（去掉动画化 boxShadow/filter 引发的主线程逐帧重绘与样式风暴）
    try {
      el.animate([
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(0,4px,0) scale(.982)', offset: 0.26 },
        { transform: 'translate3d(0,-2px,0) scale(1.008)', offset: 0.62 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 340, easing: 'cubic-bezier(.3,1.5,.45,1)' });
    } catch (err) { /* 忽略 */ }

    ripple(el, rect, note);
    tone(note);
  }

  function climb(el) {
    var guard = 0;
    var node = el;
    while (node && node.nodeType === 1 && guard < 6) {
      if (node.matches && node.matches(SEL)) {
        if (U.skip(node)) return null;
        var r = node.getBoundingClientRect();
        if (r.width < 30 || r.height < 16) return null;
        if (r.width > window.innerWidth * 0.96) return null;
        if (!BLOCK_TAGS[node.tagName] && getComputedStyle(node).display === 'inline') return null;
        return node;
      }
      node = node.parentElement;
      guard += 1;
    }
    return null;
  }

  function hit() {
    var list = U.elementsAt ? U.elementsAt(px, py) : (document.elementsFromPoint ? document.elementsFromPoint(px, py) : []);
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      if (U.skip(el)) continue;
      if (el.closest && el.closest('.cz, .cz-panel')) return null;
      var key = climb(el);
      if (key) return key;
    }
    return null;
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!alive) return;
    var now = performance.now();
    if (now - lastHit < 58) return;
    lastHit = now;
    var el = hit();
    if (!el) {
      current = null;
      return;
    }
    if (el === current) return;
    current = el;
    press(el);
  }

  function onDown() {
    ensureAudio();
  }

  function onLeave() {
    current = null;
  }

  /* ------------------------------------------------------------ 生命周期 */

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-pn-css', CSS);
    layer = U.layer('piano');

    chip = document.createElement('div');
    chip.className = 'fxc-pn-chip';
    for (var i = 0; i < 5; i += 1) {
      var d = document.createElement('i');
      d.className = 'fxc-pn-dot';
      d.style.color = 'hsl(' + HUE[i] + ',92%,66%)';
      chip.appendChild(d);
    }
    var text = document.createElement('span');
    text.textContent = 'PIANO · 宫商角徵羽';
    chip.appendChild(text);
    layer.appendChild(chip);

    alive = true;
    current = null;
    px = -9999;
    py = -9999;
    lastHit = 0;
    t0 = performance.now();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    current = null;
    if (ac) {
      try { ac.close(); } catch (err) { /* 忽略 */ }
    }
    ac = null;
    master = null;
    U.dropStyle('fxc-pn-css');
    chip = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'piano', {
    name: '琴键',
    note: '划过列表就像弹琴：琴键下沉回弹、亮起音阶并真的发声',
    free: false,
    icon: '♬',
  }, { mount: mount, unmount: unmount });
})();
