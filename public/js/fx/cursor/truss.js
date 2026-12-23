/**
 * truss.js —— ux-truss 铆接桁架
 *
 * 交互：点一个卡片/按钮 → 它和上下相邻的 3~9 个兄弟被铆成一条连续桁架
 * （上/下弦杆 + 三角腹杆 + 一排铆钉），滚动、展开折叠都按真实 rect 重算；
 * 再点这一段拆掉，Esc 全拆。杆件只画在 pointer-events:none 的覆盖层里，不挡点击。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CHAINABLE = '.kb-card,.kb-toc-item,.kb-module,.kb-module-head,.btn,button,.panel,.card,'
    + '.lv-card,.kb-ex-body,.kb-story p,.kb-examples,.kb-spec-row,li,section';
  var MAX_CHAIN = 6;
  var SPAN = 9;            // 一条链最多跨 9 个元素
  var alive = false;
  var layer = null;
  var svg = null;
  var chains = [];         // { el, key, els, saved, members, rivets }
  var refreshTimer = 0;
  var aliveRaf = 0;
  var lastDraw = 0;

  var CSS = [
    '.fxc-tr-svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;}',
    '.fxc-tr-mem{fill:none;stroke:rgba(214,150,72,.62);stroke-width:2;stroke-linecap:round;}',
    '.fxc-tr-riv{fill:rgba(255,196,110,.9);}',
    '.fxc-tr-tag{font:10px/1 var(--font-mono,monospace);fill:rgba(240,190,120,.85);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-tr-css', CSS);
    layer = U.layer('truss');
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'fxc-tr-svg');
    layer.appendChild(svg);
  }

  function rectOf(el) {
    try { return el.getBoundingClientRect(); } catch (e) { return null; }
  }

  function siblingsOf(el) {
    var parent = el.parentElement;
    if (!parent) return [el];
    var kids = [];
    for (var i = 0; i < parent.children.length; i += 1) {
      var k = parent.children[i];
      if (U.skip(k)) continue;
      var r = rectOf(k);
      if (!r || r.width < 40 || r.height < 14) continue;
      kids.push(k);
    }
    var at = kids.indexOf(el);
    if (at < 0) return [el];
    var half = Math.floor(SPAN / 2);
    var from = Math.max(0, at - half);
    var slice = kids.slice(from, from + SPAN);
    return slice.length ? slice : [el];
  }

  function removeChain(chain) {
    for (var i = 0; i < chain.els.length; i += 1) {
      try { if (chain.els[i].el.isConnected) U.put(chain.els[i].el, chain.els[i].saved); } catch (e) { /* noop */ }
    }
    if (chain.group && chain.group.parentNode) chain.group.parentNode.removeChild(chain.group);
    var at = chains.indexOf(chain);
    if (at >= 0) chains.splice(at, 1);
  }

  function removeAll() {
    while (chains.length) removeChain(chains[0]);
    if (svg) svg.innerHTML = '';
  }

  function drawChain(chain) {
    var els = chain.els;
    var r = [];
    for (var i = 0; i < els.length; i += 1) {
      if (!els[i].el.isConnected) { removeChain(chain); return; }
      var rr = rectOf(els[i].el);
      if (!rr || rr.bottom < -80 || rr.top > window.innerHeight + 80) { r.push(null); continue; }
      r.push(rr);
    }
    var dMem = '';
    var dRiv = '';
    var nodes = 0;

    for (var k = 0; k < r.length; k += 1) {
      var b = r[k];
      if (!b) continue;
      /* 每个元素四个角各一颗铆钉 */
      var corners = [[b.left, b.top], [b.right, b.top], [b.left, b.bottom], [b.right, b.bottom]];
      for (var c = 0; c < corners.length; c += 1) {
        dRiv += 'M' + (corners[c][0] - 2.4).toFixed(1) + ' ' + corners[c][1].toFixed(1)
          + 'a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0';
      }
      /* 上弦杆、下弦杆 */
      dMem += 'M' + b.left.toFixed(1) + ' ' + (b.top - 5).toFixed(1) + 'H' + b.right.toFixed(1)
        + 'M' + b.left.toFixed(1) + ' ' + (b.bottom + 5).toFixed(1) + 'H' + b.right.toFixed(1);

      var next = r[k + 1];
      if (next) {
        /* 跨间：上弦、下弦 + 两道三角腹杆（之字形） */
        var midX = (b.right + next.left) / 2;
        dMem += 'M' + b.right.toFixed(1) + ' ' + (b.top - 5).toFixed(1)
          + 'L' + next.left.toFixed(1) + ' ' + (next.top - 5).toFixed(1);
        dMem += 'M' + b.right.toFixed(1) + ' ' + (b.bottom + 5).toFixed(1)
          + 'L' + next.left.toFixed(1) + ' ' + (next.bottom + 5).toFixed(1);
        dMem += 'M' + b.right.toFixed(1) + ' ' + (b.bottom + 5).toFixed(1)
          + 'L' + midX.toFixed(1) + ' ' + (Math.min(b.top, next.top) - 5).toFixed(1)
          + 'L' + next.left.toFixed(1) + ' ' + (next.bottom + 5).toFixed(1);
        nodes += 3;
      }
      nodes += 4;
    }

    if (!chain.group) {
      chain.group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      chain.members = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      chain.members.setAttribute('class', 'fxc-tr-mem');
      chain.rivets = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      chain.rivets.setAttribute('class', 'fxc-tr-riv');
      chain.label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      chain.label.setAttribute('class', 'fxc-tr-tag');
      chain.group.appendChild(chain.members);
      chain.group.appendChild(chain.rivets);
      chain.group.appendChild(chain.label);
      svg.appendChild(chain.group);
    }
    chain.members.setAttribute('d', dMem);
    chain.rivets.setAttribute('d', dRiv);
    chain.nodes = nodes;

    var first = r[0];
    var last = r[r.length - 1];
    if (first) {
      chain.label.textContent = (r.length - 1) + ' 跨 · ' + nodes + ' 铆钉/' + (r.length * 4) + ' 颗';
      chain.label.setAttribute('x', Math.round(first.left));
      chain.label.setAttribute('y', Math.round(Math.min(first.top, last ? last.top : first.top) - 12));
    }
  }

  function addChain(el) {
    ensure();
    for (var i = 0; i < chains.length; i += 1) {
      if (chains[i].els.some(function (o) { return o.el === el; })) { removeChain(chains[i]); return; }
    }
    if (chains.length >= MAX_CHAIN) removeChain(chains[0]);
    var els = siblingsOf(el);
    var chain = { el: el, els: [], group: null, nodes: 0 };
    for (var k = 0; k < els.length; k += 1) {
      var saved = U.grab(els[k], ['outline', 'outlineOffset', 'boxShadow']);
      try {
        els[k].style.outline = '1px dashed rgba(214,150,72,.45)';
        els[k].style.outlineOffset = '2px';
      } catch (e) { /* noop */ }
      chain.els.push({ el: els[k], saved: saved });
    }
    chains.push(chain);
    drawChain(chain);
  }

  function refresh() {
    for (var i = chains.length - 1; i >= 0; i -= 1) {
      if (!chains[i].el.isConnected) { removeChain(chains[i]); continue; }
      drawChain(chains[i]);
    }
  }

  function scheduleRefresh() {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () { refreshTimer = 0; if (alive) refresh(); }, 140);
  }

  function onDown(e) {
    if (e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    var el = t.closest(CHAINABLE);
    if (!el || U.skip(el)) return;
    var r = rectOf(el);
    if (!r || r.width < 40 || r.height < 14) return;
    try { addChain(el); } catch (err) { /* noop */ }
  }

  function onKey(e) {
    if (e.key === 'Escape' && chains.length) removeAll();
  }

  function loop() {
    if (!alive) return;
    var now = performance.now();
    /* 每 100ms 重算一次 rect（6 条链 × ≤9 个元素 = ≤54 次/100ms，不逐帧） */
    if (chains.length && now - lastDraw > 100) { lastDraw = now; refresh(); }
    aliveRaf = requestAnimationFrame(loop);
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', scheduleRefresh, { passive: true });
    window.addEventListener('resize', scheduleRefresh);
    aliveRaf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (aliveRaf) cancelAnimationFrame(aliveRaf);
    aliveRaf = 0;
    if (refreshTimer) { clearTimeout(refreshTimer); refreshTimer = 0; }
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('scroll', scheduleRefresh);
    window.removeEventListener('resize', scheduleRefresh);
    removeAll();
    if (layer) { U.kill(layer); layer = null; svg = null; }
  }

  window.FX.register('cursor', 'ux-truss', {
    name: '铆接桁架',
    note: '点一列卡片，把它们铆成一条跟着页面变形的钢桁架',
    icon: '⋈',
  }, { mount: mount, unmount: unmount });
})();
