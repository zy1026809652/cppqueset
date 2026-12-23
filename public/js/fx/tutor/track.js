/**
 * track.js —— ux-t-track 陪跑零号
 *
 * 交互（不是换张脸，是真的对你在干的事有反应）：
 *   · 眼珠跟着鼠标转
 *   · 你敲键盘，它张嘴「蹦」一下
 *   · 判题结果出来（通过/未通过）它跳起来或垂头
 *   · 25 秒没动，它打瞌睡冒 Z（你一动就惊醒）
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var fab = null;
  var eyeL = null;
  var eyeR = null;
  var mouth = null;
  var raf = 0;
  var alive = false;
  var px = 0;
  var py = 0;
  var lastAct = performance.now();
  var sleeping = false;
  var obs = null;
  var prevSaved = [];

  var CSS = [
    '.ux-trk .tf-eye-l,.ux-trk .tf-eye-r{transition:transform .12s ease-out;}',
    '.ux-trk.ux-trk-happy{animation:ux-trk-hop .52s cubic-bezier(.34,1.56,.64,1);}',
    '@keyframes ux-trk-hop{0%{scale:1}35%{scale:1.16;rotate:-4deg}70%{scale:.96;rotate:3deg}100%{scale:1}}',
    '.ux-trk.ux-trk-sad{animation:ux-trk-droop .62s ease-out;}',
    '@keyframes ux-trk-droop{0%{translate:0 0;rotate:0}45%{translate:0 5px;rotate:-6deg}100%{translate:0 0;rotate:0}}',
    '.ux-trk.ux-trk-zzz .tf-eye-l,.ux-trk.ux-trk-zzz .tf-eye-r{scale:1 .22 !important;}',
    '.ux-trk-zz{position:absolute;right:-4px;top:-10px;font:700 11px/1 var(--font-pixel,monospace);',
    'color:#9bd7ff;text-shadow:0 0 6px rgba(0,240,255,.8);opacity:0;pointer-events:none;}',
    '.ux-trk-zz.on{opacity:1;animation:ux-trk-z 2.2s ease-in-out infinite;}',
    '@keyframes ux-trk-z{0%{transform:translate(0,0) scale(.8);opacity:0}30%{opacity:.95}100%{transform:translate(6px,-14px) scale(1.15);opacity:0}}',
    '.ux-trk.ux-trk-talk .tf-mouth{scale:1 1.9 !important;}',
  ].join('');

  function grabFab() {
    fab = document.querySelector('.tutor-fab');
    if (!fab) return false;
    eyeL = fab.querySelector('.tf-eye-l');
    eyeR = fab.querySelector('.tf-eye-r');
    mouth = fab.querySelector('.tf-mouth');
    return !!(eyeL && eyeR);
  }

  function look(dx, dy) {
    var k = 2.2;
    var tx = Math.max(-2.4, Math.min(2.4, dx * k));
    var ty = Math.max(-2, Math.min(2, dy * k));
    if (eyeL) eyeL.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px)';
    if (eyeR) eyeR.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px)';
  }

  function wake() {
    lastAct = performance.now();
    if (!sleeping) return;
    sleeping = false;
    fab.classList.remove('ux-trk-zzz');
    var z = fab.querySelector('.ux-trk-zz');
    if (z) z.classList.remove('on');
  }

  function beat() {
    if (!alive) return;
    if (!sleeping && performance.now() - lastAct > 25000) {
      sleeping = true;
      fab.classList.add('ux-trk-zzz');
      var z = fab.querySelector('.ux-trk-zz');
      if (!z) {
        z = document.createElement('span');
        z.className = 'ux-trk-zz';
        z.textContent = 'z';
        fab.appendChild(z);
      }
      z.classList.add('on');
      look(0, 0);
    }
    raf = requestAnimationFrame(beat);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    wake();
    if (!fab) return;
    var r = fab.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height * 0.42;
    var dx = (px - cx) / Math.max(80, r.width);
    var dy = (py - cy) / Math.max(80, r.height);
    look(dx, dy);
  }

  function onKey() {
    wake();
    if (!fab) return;
    fab.classList.add('ux-trk-talk');
    clearTimeout(onKey.t);
    onKey.t = setTimeout(function () { if (fab) fab.classList.remove('ux-trk-talk'); }, 130);
  }

  function flash(cls) {
    if (!fab) return;
    fab.classList.remove(cls);
    void fab.offsetWidth;
    fab.classList.add(cls);
    clearTimeout(flash.t);
    flash.t = setTimeout(function () { if (fab) fab.classList.remove(cls); }, 700);
  }

  /** 判题结果：监听主视图文本变化，看到通过/未通过就做反应 */
  function watchVerdict() {
    var view = document.querySelector('#view') || document.body;
    obs = new MutationObserver(function () {
      var t = (view.innerText || '').slice(-1600);
      if (/通过|恭喜|全对|AC|✓/.test(t)) flash('ux-trk-happy');
      else if (/未通过|失败|错误|WA|CE|再试/.test(t)) flash('ux-trk-sad');
      wake();
    });
    try { obs.observe(view, { childList: true, subtree: true, characterData: true }); } catch (err) { /* 忽略 */ }
  }

  function mount() {
    if (!U.canRun()) return;
    if (!grabFab()) {
      /* 零号可能还没挂上：短轮询 */
      var tries = 0;
      var t = setInterval(function () {
        tries += 1;
        if (grabFab() || tries > 40) clearInterval(t);
      }, 120);
    }
    if (!fab) return;
    alive = true;
    U.styleOnce('fxc-trk-css', CSS);
    fab.classList.add('ux-trk');
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('scroll', wake, { passive: true });
    watchVerdict();
    raf = requestAnimationFrame(beat);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (obs) { obs.disconnect(); obs = null; }
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', wake);
    window.removeEventListener('scroll', wake);
    if (fab) {
      fab.classList.remove('ux-trk', 'ux-trk-happy', 'ux-trk-sad', 'ux-trk-zzz', 'ux-trk-talk');
      var z = fab.querySelector('.ux-trk-zz');
      if (z && z.parentNode) z.parentNode.removeChild(z);
      if (eyeL) eyeL.style.transform = '';
      if (eyeR) eyeR.style.transform = '';
      if (mouth) mouth.style.transform = '';
    }
    U.dropStyle('fxc-trk-css');
    fab = eyeL = eyeR = mouth = null;
  }

  window.FX.register('tutor', 'ux-track', {
    name: '陪跑',
    note: '眼睛跟你走，你敲键盘它张嘴，判题通过会跳',
    icon: '◉',
  }, { mount: mount, unmount: unmount });
})();
