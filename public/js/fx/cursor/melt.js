/**
 * melt.js —— 融化
 *
 * 在同一个元素上停留 400ms，元素底部开始塌下来：
 *   border-radius 被拉长、整体微微下沉、加一层从下往上的暖色渐变遮罩，
 *   底边不断滴落小液滴（WAAPI 动画，落到底部摊成一枚水渍）。
 * 指针移开 1.6s 后自动复原；卸载时全部立即复原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CSS = [
    '.fxc-melt-mask{position:fixed;z-index:61;pointer-events:none;opacity:0;transition:opacity .5s ease;',
    'background:linear-gradient(180deg,rgba(255,255,255,0) 52%,rgba(255,150,60,.14) 76%,rgba(255,90,20,.30) 100%);',
    'box-shadow:inset 0 -10px 18px -8px rgba(255,120,40,.45);}',
    '.fxc-melt-drop{position:fixed;z-index:61;pointer-events:none;border-radius:50% 50% 62% 62%;',
    'box-shadow:0 0 8px rgba(255,140,50,.35);}',
    '.fxc-melt-pool{position:fixed;z-index:60;pointer-events:none;border-radius:50%;opacity:0;',
    'background:radial-gradient(ellipse at 50% 40%,rgba(255,130,40,.5),rgba(255,90,20,.16) 62%,rgba(255,90,20,0) 78%);}',
    '.fxc-melt-tip{position:fixed;z-index:61;pointer-events:none;font:600 10px/1 ui-monospace,monospace;',
    'color:#ffb26b;background:rgba(20,6,0,.72);border:1px solid rgba(255,120,40,.5);padding:3px 6px;',
    'letter-spacing:.08em;transform:translate(-50%,-50%);}',
  ].join('');

  var layer = null;
  var alive = false;
  var HOLD = 400;
  var records = [];        // {el, saved, mask, active, timer, drip, pool, color}
  var current = null;
  var enterAt = 0;
  var hoverTimer = 0;
  var tip = null;

  function findRec(el) {
    for (var i = 0; i < records.length; i += 1) {
      if (records[i].el === el) return records[i];
    }
    return null;
  }

  function accept(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 48 || r.height < 26) return false;
    if (r.width * r.height < 2600) return false;
    if (r.width * r.height > 360000) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'inline') return false;
    return true;
  }

  function meltColor(el) {
    var cs = getComputedStyle(el);
    var bg = cs.backgroundColor;
    if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') {
      return cs.borderTopColor && cs.borderTopColor !== 'rgba(0, 0, 0, 0)' ? cs.borderTopColor : '#ff9a4d';
    }
    return bg;
  }

  function makeDrop(rec, r) {
    var drop = document.createElement('i');
    drop.className = 'fxc-melt-drop';
    var w = U.rand(4, 8);
    var h = U.rand(9, 16);
    var x = r.left + U.rand(r.width * 0.12, r.width * 0.88);
    var y = r.top + r.height - h * 0.4;
    drop.style.left = (x - w / 2) + 'px';
    drop.style.top = y + 'px';
    drop.style.width = w + 'px';
    drop.style.height = h + 'px';
    drop.style.background = rec.color;
    layer.appendChild(drop);

    var fall = U.rand(26, 74);
    var anim = drop.animate([
      { transform: 'translateY(0) scale(1,1)', opacity: 0.95 },
      { transform: 'translateY(' + fall * 0.55 + 'px) scale(.9,1.35)', opacity: 0.9, offset: 0.5 },
      { transform: 'translateY(' + fall + 'px) scale(.55,.7)', opacity: 0 },
    ], { duration: U.rand(700, 1150), easing: 'cubic-bezier(.4,.02,.7,1)' });

    var pool = document.createElement('i');
    pool.className = 'fxc-melt-pool';
    var pw = U.rand(14, 30);
    pool.style.left = (x - pw / 2) + 'px';
    pool.style.top = (y + fall - 2) + 'px';
    pool.style.width = pw + 'px';
    pool.style.height = (pw * 0.38) + 'px';
    layer.appendChild(pool);
    pool.animate([
      { opacity: 0, transform: 'scale(.3,.2)' },
      { opacity: 0.85, transform: 'scale(1,1)', offset: 0.35 },
      { opacity: 0, transform: 'scale(1.5,1.15)' },
    ], { duration: 1500, delay: 640, easing: 'ease-out', fill: 'forwards' });

    anim.onfinish = function () { U.kill(drop); };
    setTimeout(function () { U.kill(pool); }, 2300);
  }

  function activate(rec) {
    if (rec.active) return;
    var el = rec.el;
    var r = el.getBoundingClientRect();
    if (r.width < 20) return;
    rec.active = true;
    rec.color = meltColor(el);

    var mask = document.createElement('i');
    mask.className = 'fxc-melt-mask';
    mask.style.left = r.left + 'px';
    mask.style.top = r.top + 'px';
    mask.style.width = r.width + 'px';
    mask.style.height = r.height + 'px';
    mask.style.borderRadius = getComputedStyle(el).borderRadius;
    layer.appendChild(mask);
    rec.mask = mask;
    requestAnimationFrame(function () { if (mask) mask.style.opacity = '1'; });

    el.style.transition = 'border-radius .78s cubic-bezier(.3,.9,.3,1),transform .78s cubic-bezier(.3,.9,.3,1),filter .78s ease';
    el.style.borderRadius = '10px 10px 46% 46% / 10px 10px 26% 26%';
    el.style.transform = 'translateY(5px) scaleY(1.05)';
    el.style.filter = 'saturate(1.25) blur(.35px)';

    rec.drip = setInterval(function () {
      if (!rec.active) return;
      var rr = rec.el.getBoundingClientRect();
      makeDrop(rec, rr);
    }, 190);
  }

  function restoreRec(rec, fast) {
    rec.active = false;
    clearInterval(rec.drip);
    rec.drip = 0;
    clearTimeout(rec.timer);
    rec.timer = 0;
    if (rec.mask) {
      rec.mask.style.opacity = '0';
      var m = rec.mask;
      setTimeout(function () { U.kill(m); }, 420);
      rec.mask = null;
    }
    var el = rec.el;
    if (!el) return;
    el.style.transition = 'border-radius ' + (fast ? '.25s' : '.5s')
      + ' ease,transform ' + (fast ? '.25s' : '.5s')
      + ' ease,filter ' + (fast ? '.25s' : '.5s') + ' ease';
    el.style.borderRadius = rec.saved.borderRadius || '';
    el.style.transform = rec.saved.transform || '';
    el.style.filter = rec.saved.filter || '';
    var saved = rec.saved;
    setTimeout(function () {
      if (!rec.active && el) {
        U.put(el, saved);
        el.style.transition = saved.transition || '';
      }
    }, fast ? 260 : 520);
  }

  function ensureRec(el) {
    var rec = findRec(el);
    if (rec) return rec;
    rec = {
      el: el,
      saved: U.grab(el, ['borderRadius', 'transform', 'filter', 'transition']),
      active: false,
      mask: null,
      timer: 0,
      drip: 0,
      color: '',
    };
    records.push(rec);
    return rec;
  }

  function showTip(el) {
    if (!tip || !el) return;
    var r = el.getBoundingClientRect();
    tip.style.left = (r.left + r.width / 2) + 'px';
    tip.style.top = (r.top - 8) + 'px';
    tip.style.opacity = '1';
  }

  function onMove(e) {
    if (!alive) return;
    var el = U.pick(e.clientX, e.clientY, accept);
    if (el !== current) {
      /* 换目标：上一块如果正在融化，给它 1.6s 收尾 */
      if (current) {
        var old = findRec(current);
        if (old && old.active) {
          clearTimeout(old.timer);
          old.timer = setTimeout(function () { if (old.active) restoreRec(old); }, 1600);
        }
      }
      current = el;
      enterAt = performance.now();
      if (tip) tip.style.opacity = '0';
      clearTimeout(hoverTimer);
      if (el) {
        /* 鼠标完全静止也要触发：靠定时器，不靠下一次 pointermove */
        hoverTimer = setTimeout(function () {
          if (alive && current === el) {
            activate(ensureRec(el));
            showTip(el);
          }
        }, HOLD);
      }
    }
    if (!el) return;

    var rec = ensureRec(el);
    if (!rec.active && performance.now() - enterAt >= HOLD) {
      activate(rec);
      showTip(el);
    }
  }

  function onLeave() {
    clearTimeout(hoverTimer);
    if (current) {
      var rec = findRec(current);
      if (rec && rec.active) {
        clearTimeout(rec.timer);
        rec.timer = setTimeout(function () { if (rec.active) restoreRec(rec); }, 900);
      }
    }
    current = null;
    if (tip) tip.style.opacity = '0';
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-melt-css', CSS);
    layer = U.layer('melt');
    tip = document.createElement('i');
    tip.className = 'fxc-melt-tip';
    tip.textContent = 'MELTING';
    tip.style.opacity = '0';
    layer.appendChild(tip);
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    clearTimeout(hoverTimer);
    for (var i = 0; i < records.length; i += 1) {
      if (records[i].active) restoreRec(records[i], true);
      clearTimeout(records[i].timer);
      clearInterval(records[i].drip);
      U.kill(records[i].mask);
      records[i].mask = null;
    }
    records = [];
    current = null;
    tip = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'melt', {
    name: '融化',
    note: '停留 0.4 秒，元素开始往下滴',
    free: false,
    icon: '☄',
  }, { mount: mount, unmount: unmount });
})();
