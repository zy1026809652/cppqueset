/**
 * dunhuang.js —— ux-dunhuang 敦煌飘带
 *
 * 交互：pointermove 取方向与速度当「气流」，零号背后两条帛带（自绘 SVG 路径）
 *       的第二控制点按气流抬高（快 40px、慢 8px），带尾分三波节点；
 *       停手 2s 用 transition 0.9s 归位。
 *       带尾 40px 半径内最多 4 个 .panel/.level-card/.chip 被「拂」一下：
 *       translateX 4px + filter blur(.35px)，0.35s 后回到原位。
 *       浅色主题带色转石青、暗色转朱砂（读 data-theme 与 computed 背景亮度）。
 * 还原：被拂元素的 translate / filter 走 pulse 回滚；帛带在 stage 里，卸载即 destroy。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var svg = null;
  var p1 = null;
  var p2 = null;
  var alive = false;
  var poll = 0;
  var obs = null;
  var raf = 0;

  var wind = { x: 0, y: 0, mag: 0 };
  var target = { x: 0, y: 0, mag: 0 };
  var lastMove = 0;
  var lastPath = 0;
  var lastSweep = 0;
  var themeObs = null;
  var live = [];
  var idleTimer = 0;

  var W = 320;
  var H = 220;
  var OX = 236;    // 零号中心在 svg 内的坐标
  var OY = 110;

  var CSS = [
    '.ux-dhk-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-dhk-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-dhk-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-dhk-mini>i:nth-child(2){left:33px;top:22px;}',
    '.ux-dhk-svg{position:absolute;pointer-events:none;overflow:visible;}',
    '.ux-dhk-svg path{fill:none;stroke-linecap:round;transition:opacity .6s;}'
  ].join('\n');

  function fabBox() {
    var f = document.querySelector('.tutor-fab');
    if (!f) return null;
    var r = f.getBoundingClientRect();
    return r.width > 24 ? { el: f, box: r } : null;
  }

  function ensureMini() {
    if (mini || !S) return;
    mini = document.createElement('div');
    mini.className = 'ux-dhk-mini';
    mini.innerHTML = '<i></i><i></i>';
    S.add(mini);
  }

  function syncHost() {
    if (!alive) return;
    if (!fabBox()) {
      ensureMini();
      if (mini) mini.style.display = '';
    } else if (mini) {
      mini.style.display = 'none';
    }
    placeSvg();
  }

  function home() {
    var f = fabBox();
    if (f) return { x: f.box.left + f.box.width / 2, y: f.box.top + f.box.height / 2 };
    if (mini) {
      var m = mini.getBoundingClientRect();
      if (m.width > 24) return { x: m.left + m.width / 2, y: m.top + m.height / 2 };
    }
    return { x: window.innerWidth - 44, y: window.innerHeight - 44 };
  }

  /* ── 主题色：浅色石青、暗色朱砂 ───────────────────────── */
  function ribbonColors() {
    var light = document.documentElement.dataset.theme === 'light';
    if (light) return { a: '#2f6f8f', b: '#5b9bb5' };
    return { a: '#c8442a', b: '#e8896a' };
  }

  function paint() {
    if (!p1 || !p2) return;
    var c = ribbonColors();
    p1.setAttribute('stroke', c.a);
    p2.setAttribute('stroke', c.b);
    p1.setAttribute('stroke-width', '7');
    p2.setAttribute('stroke-width', '4.5');
    p1.setAttribute('opacity', '0.45');
    p2.setAttribute('opacity', '0.62');
  }

  /* ── 帛带路径 ─────────────────────────────────────────── */
  function placeSvg() {
    if (!svg) return;
    var hm = home();
    svg.style.left = Math.round(hm.x - OX) + 'px';
    svg.style.top = Math.round(hm.y - OY) + 'px';
  }

  function bothPaths() {
    var mag = wind.mag;
    var lift = 8 + Math.min(1, mag / 900) * 32;         // 慢 8px、快 40px
    var dx = wind.x * (0.35 + Math.min(1, mag / 1200) * 0.65);
    var dy = wind.y * (0.35 + Math.min(1, mag / 1200) * 0.65);
    var sway = Math.sin(performance.now() / 900) * 3;

    /* 起点在零号左肩/左腰，尾部朝风向甩出去 */
    var tail1x = OX - 96 - dx * 0.10;
    var tail1y = OY - 34 + dy * 0.10 + sway;
    var tail2x = OX - 128 - dx * 0.14;
    var tail2y = OY + 16 + dy * 0.14 - sway;

    var c1x = OX - 44;
    var c1y = OY - 46 - lift;
    var c2x = OX - 50;
    var c2y = OY + 34 + lift * 0.55;

    if (p1) p1.setAttribute('d', 'M' + OX + ' ' + (OY - 22) + ' Q' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + tail1x.toFixed(1) + ' ' + tail1y.toFixed(1));
    if (p2) p2.setAttribute('d', 'M' + OX + ' ' + (OY + 6) + ' Q' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + tail2x.toFixed(1) + ' ' + tail2y.toFixed(1));

    return { x: hmX() + (tail1x - OX), y: hmY() + (tail1y - OY) };
  }

  function hmX() { return home().x; }
  function hmY() { return home().y; }

  /* ── 被拂的元素 ───────────────────────────────────────── */
  /* 同一元素同一属性可能被连拂两三下：只留一条记录、顶住最初的原值，只续期。
     append=true 时新值从「最初原值」拼起，不会自己叠自己（filter 会越叠越长）。 */
  function pulseStyle(el, prop, val, ms, append) {
    if (!el || !el.isConnected) return;
    for (var i = 0; i < live.length; i += 1) {
      var r = live[i];
      if (r.el === el && r.prop === prop) {
        if (r.t) clearTimeout(r.t);
        try { el.style.setProperty(prop, append ? ((r.old ? r.old + ' ' : '') + val) : val, r.pri); }
        catch (e) { /* 忽略 */ }
        r.t = setTimeout(function () { dropRec(r); }, ms);
        return;
      }
    }
    var old = el.style.getPropertyValue(prop);
    var rec = { el: el, prop: prop, old: old, pri: el.style.getPropertyPriority(prop), t: 0 };
    live.push(rec);
    try { el.style.setProperty(prop, append ? ((old ? old + ' ' : '') + val) : val, rec.pri); }
    catch (e) { return; }
    rec.t = setTimeout(function () { dropRec(rec); }, ms);
  }

  function dropRec(rec) {
    var i = live.indexOf(rec);
    if (i >= 0) live.splice(i, 1);
    putBack(rec);
  }

  function putBack(rec) {
    if (!rec || !rec.el || !rec.el.isConnected) return;
    try {
      if (rec.old) rec.el.style.setProperty(rec.prop, rec.old, rec.pri);
      else rec.el.style.removeProperty(rec.prop);
    } catch (e) { /* 忽略 */ }
  }

  function revertAll() {
    while (live.length) {
      var rec = live.pop();
      if (rec.t) clearTimeout(rec.t);
      putBack(rec);
    }
  }

  function sweep(tx, ty, dir) {
    var hits = [];
    var seen = [];
    var probes = [[tx, ty], [tx - 22, ty - 6], [tx - 44, ty + 10]];
    for (var p = 0; p < probes.length && hits.length < 4; p += 1) {
      var list = [];
      try { list = document.elementsFromPoint(probes[p][0], probes[p][1]); } catch (e) { list = []; }
      for (var i = 0; i < list.length && hits.length < 4; i += 1) {
        var el = list[i];
        var box = el.closest ? el.closest('.panel, .level-card, .kb-card, .chip, .btn') : null;
        if (!box) continue;
        if (seen.indexOf(box) >= 0) continue;
        if (box.closest('.CodeMirror') || box.closest('.tutor') || box.closest('.fxu-stage') || box.closest('.cz')) continue;
        seen.push(box);
        hits.push(box);
      }
    }

    for (var k = 0; k < hits.length; k += 1) {
      (function (el) {
        pulseStyle(el, 'translate', (dir >= 0 ? 4 : -4) + 'px 0', 350);
        pulseStyle(el, 'filter', 'blur(.35px)', 350, true);
      })(hits[k]);
    }
  }

  /* ── 气流 ─────────────────────────────────────────────── */
  function onMove(e) {
    if (!alive) return;
    var dx = e.clientX - (lastX === null ? e.clientX : lastX);
    var dy = e.clientY - (lastY === null ? e.clientY : lastY);
    lastX = e.clientX;
    lastY = e.clientY;
    var mag = Math.sqrt(dx * dx + dy * dy);
    target.x = target.x * 0.6 + dx * 0.4;
    target.y = target.y * 0.6 + dy * 0.4;
    target.mag = target.mag * 0.6 + mag * 0.4;
    lastMove = performance.now();
  }

  var lastX = null;
  var lastY = null;

  function frame(now) {
    if (!alive) { raf = 0; return; }

    /* 停手 2s 后气流归零（CSS transition 0.9s 把它拉回去） */
    if (now - lastMove > 2000) {
      target.x *= 0.9;
      target.y *= 0.9;
      target.mag *= 0.9;
      if (Math.abs(target.mag) < 0.4) { target.x = 0; target.y = 0; target.mag = 0; }
    }

    wind.x += (target.x - wind.x) * 0.18;
    wind.y += (target.y - wind.y) * 0.18;
    wind.mag += (target.mag - wind.mag) * 0.18;

    if (now - lastPath > 50) {
      lastPath = now;
      var tail = bothPaths();
      /* 只在指针**正在动**时拂：停手后不再续命，350ms 内一定回位 */
      if (now - lastSweep > 120 && now - lastMove < 240 && target.mag > 6) {
        lastSweep = now;
        sweep(tail.x, tail.y, wind.x >= 0 ? 1 : -1);
      }
    }

    raf = requestAnimationFrame(frame);
  }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-dhk-stage' });
    var st = document.createElement('style');
    st.id = 'ux-dhk-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;

    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ux-dhk-svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', String(W));
    svg.setAttribute('height', String(H));
    svg.setAttribute('aria-hidden', 'true');
    p1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.appendChild(p1);
    svg.appendChild(p2);
    S.add(svg);
    paint();

    document.addEventListener('pointermove', onMove, { passive: true });

    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) { clearInterval(poll); poll = 0; }
    }, 150);
    syncHost();

    obs = new MutationObserver(function () { syncHost(); });
    try { obs.observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }

    /* 主题切换重取色，避免脏色 */
    themeObs = new MutationObserver(function () { paint(); });
    try { themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* 忽略 */ }

    bothPaths();
    raf = requestAnimationFrame(frame);
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    if (themeObs) { themeObs.disconnect(); themeObs = null; }
    document.removeEventListener('pointermove', onMove);
    revertAll();
    var st = document.getElementById('ux-dhk-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    svg = p1 = p2 = null;
    lastX = lastY = null;
  }

  window.FX.register('tutor', 'ux-dunhuang', {
    name: '敦煌飘带',
    note: '两条帛带跟着你的鼠标飘，带尾把身边的东西轻轻拂开',
    icon: '〰'
  }, { mount: mount, unmount: unmount });
})();
