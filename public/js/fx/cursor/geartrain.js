/**
 * geartrain.js —— ux-geartrain 齿轮传动
 *
 * 交互：点一个零件区 → 区内按尺寸排前 6~12 个元素被上车床：按模数 8px 算出齿数
 * （z = round(2πr/8)）串成齿轮系，画在覆盖层的 SVG 里（元素本身不旋转，文字不会跟着转），
 * 转一个其余按齿数比反向转；不啮合的相邻两个之间插一枚惰轮。再点一次拆掉。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.kb-card,.kb-card-title,.panel,.card,.btn,button,.kb-examples,.kb-spec-row,'
    + '.kb-notes,.kb-pitfalls,figure,.stat,.badge,.kb-toc-item,li,.kb-module-head,'
    + '.kb-module-title,.kb-hero p,.kb-read-head,.kb-story p';
  var MODULE = 8;
  var MIN_GEAR = 6;
  var MAX_GEAR = 12;

  var alive = false;
  var layer = null;
  var svg = null;
  var chains = [];
  var raf = 0;
  var t = 0;
  var lastScope = null;
  var lastAt = 0;

  var CSS = [
    '.fxc-gt-gear{fill:rgba(120,150,180,.14);stroke:rgba(190,220,245,.8);stroke-width:1.4;}',
    '.fxc-gt-hub{fill:rgba(220,240,255,.9);}',
    '.fxc-gt-ring{fill:none;stroke:rgba(120,200,255,.35);stroke-width:1;stroke-dasharray:3 4;}',
    '.fxc-gt-link{stroke:rgba(255,180,90,.55);stroke-width:1;stroke-dasharray:4 4;fill:none;}',
    '.fxc-gt-idler{fill:rgba(255,180,90,.18);stroke:rgba(255,180,90,.8);stroke-width:1;}',
    '.fxc-gt-tag{font:10px/1 var(--font-mono,monospace);fill:rgba(230,214,180,.9);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-gt-css', CSS);
    layer = U.layer('geartrain');
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;';
    layer.appendChild(svg);
  }

  function gearPath(r, z) {
    var pitch = (Math.PI * 2) / z;
    var rOut = r + MODULE * 0.5;
    var rRoot = r - MODULE * 0.5;
    var d = '';
    for (var i = 0; i < z; i += 1) {
      var a = i * pitch;
      var p1 = [Math.cos(a) * rRoot, Math.sin(a) * rRoot];
      var p2 = [Math.cos(a + pitch * 0.18) * rOut, Math.sin(a + pitch * 0.18) * rOut];
      var p3 = [Math.cos(a + pitch * 0.42) * rOut, Math.sin(a + pitch * 0.42) * rOut];
      var p4 = [Math.cos(a + pitch * 0.60) * rRoot, Math.sin(a + pitch * 0.60) * rRoot];
      var p5 = [Math.cos(a + pitch) * rRoot, Math.sin(a + pitch) * rRoot];
      d += (i === 0 ? 'M' : 'L') + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1)
        + 'L' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1)
        + 'L' + p3[0].toFixed(1) + ' ' + p3[1].toFixed(1)
        + 'L' + p4[0].toFixed(1) + ' ' + p4[1].toFixed(1)
        + 'L' + p5[0].toFixed(1) + ' ' + p5[1].toFixed(1);
    }
    return d + 'Z';
  }

  function scopeOf(el) {
    return el.closest('.kb-cards,.kb-examples,.kb-read,.kb-shelf,.kb-page,.panel,.card,section,main')
      || el.parentElement || document.body;
  }

  function candidatesOf(scope) {
    var nodes = scope.querySelectorAll(SEL);
    var vw = window.innerWidth, vh = window.innerHeight;
    var list = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 36 || r.height < 36) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (r.width * r.height > vw * vh * 0.4) continue;
      list.push({ el: el, r: r, area: r.width * r.height });
    }
    list.sort(function (a, b) { return b.area - a.area; });
    return list.slice(0, MAX_GEAR);
  }

  function build(scope) {
    var cands = candidatesOf(scope);
    if (cands.length < MIN_GEAR) cands = candidatesOf(document.body).slice(0, MAX_GEAR);
    if (cands.length < 2) return false;

    var chain = { scope: scope, gears: [], group: null };
    chain.group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    svg.appendChild(chain.group);

    var prev = null;
    for (var i = 0; i < cands.length; i += 1) {
      var c = cands[i];
      var cx = c.r.left + c.r.width / 2;
      var cy = c.r.top + c.r.height / 2;
      var r = Math.max(10, Math.min(c.r.width, c.r.height) / 2 * 0.82);
      var z = Math.max(8, Math.round((Math.PI * 2 * r) / MODULE));

      var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'fxc-gt-gear');
      path.setAttribute('d', gearPath(r, z));
      var hub = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      hub.setAttribute('class', 'fxc-gt-hub');
      hub.setAttribute('r', '2.6');
      var ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ring.setAttribute('class', 'fxc-gt-ring');
      ring.setAttribute('r', r.toFixed(1));
      g.appendChild(path);
      g.appendChild(ring);
      g.appendChild(hub);
      g.setAttribute('transform', 'translate(' + cx.toFixed(1) + ',' + cy.toFixed(1) + ') rotate(0)');
      chain.group.appendChild(g);

      var gear = {
        el: c.el, g: g, path: path, cx: cx, cy: cy, r: r, z: z,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 46 * (12 / z) * (i % 2 === 0 ? 1 : -1),
        angle: 0,
        saved: U.grab(c.el, ['outline', 'outlineOffset']),
      };
      chain.gears.push(gear);
      try {
        c.el.style.outline = '1px dashed rgba(255,190,110,.55)';
        c.el.style.outlineOffset = '2px';
      } catch (e) { /* noop */ }

      /* 相邻两个：啮合就标啮合点，不啮合就插惰轮 */
      if (prev) {
        var dist = Math.hypot(cx - prev.cx, cy - prev.cy);
        var need = prev.r + r + 10;
        if (dist > need + 6) {
          var midX = (cx + prev.cx) / 2;
          var midY = (cy + prev.cy) / 2;
          var link = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          link.setAttribute('class', 'fxc-gt-link');
          link.setAttribute('x1', prev.cx.toFixed(1));
          link.setAttribute('y1', prev.cy.toFixed(1));
          link.setAttribute('x2', cx.toFixed(1));
          link.setAttribute('y2', cy.toFixed(1));
          chain.group.appendChild(link);
          var idler = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          idler.setAttribute('class', 'fxc-gt-idler');
          idler.setAttribute('cx', midX.toFixed(1));
          idler.setAttribute('cy', midY.toFixed(1));
          idler.setAttribute('r', '7');
          chain.group.appendChild(idler);
          var tag = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          tag.setAttribute('class', 'fxc-gt-tag');
          tag.setAttribute('x', (midX + 9).toFixed(1));
          tag.setAttribute('y', (midY - 7).toFixed(1));
          tag.textContent = '惰轮';
          chain.group.appendChild(tag);
        } else {
          var mesh = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          mesh.setAttribute('class', 'fxc-gt-idler');
          mesh.setAttribute('cx', ((prev.cx + cx) / 2).toFixed(1));
          mesh.setAttribute('cy', ((prev.cy + cy) / 2).toFixed(1));
          mesh.setAttribute('r', '3');
          chain.group.appendChild(mesh);
        }
      }
      prev = gear;
    }
    chains.push(chain);
    return true;
  }

  function removeChain(chain) {
    for (var i = 0; i < chain.gears.length; i += 1) {
      try { if (chain.gears[i].el.isConnected) U.put(chain.gears[i].el, chain.gears[i].saved); } catch (e) { /* noop */ }
    }
    if (chain.group && chain.group.parentNode) chain.group.parentNode.removeChild(chain.group);
    var at = chains.indexOf(chain);
    if (at >= 0) chains.splice(at, 1);
  }

  function removeAll() {
    while (chains.length) removeChain(chains[0]);
    if (svg) svg.innerHTML = '';
    lastScope = null;
  }

  function loop(now) {
    if (!alive) return;
    var dt = lastAt ? Math.min(60, now - lastAt) : 16;
    lastAt = now;
    t += dt;
    for (var c = 0; c < chains.length; c += 1) {
      var gears = chains[c].gears;
      for (var i = 0; i < gears.length; i += 1) {
        var gear = gears[i];
        if (!gear.el.isConnected) { removeChain(chains[c]); c -= 1; break; }
        gear.angle = (gear.angle + gear.speed * dt / 1000) % 360;
        try {
          gear.g.setAttribute('transform', 'translate(' + gear.cx.toFixed(1) + ',' + gear.cy.toFixed(1)
            + ') rotate(' + gear.angle.toFixed(2) + ')');
        } catch (e) { /* noop */ }
      }
    }
    raf = requestAnimationFrame(loop);
  }

  function onDown(e) {
    if (e.button !== 0) return;
    var el = e.target;
    if (!el || !el.closest) return;
    if (el.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    var hit = el.closest(SEL);
    if (!hit) return;
    ensure();
    var scope = scopeOf(hit);
    for (var i = 0; i < chains.length; i += 1) {
      if (chains[i].scope === scope) { removeChain(chains[i]); return; }
    }
    if (!build(scope)) return;
    lastScope = scope;
  }

  function onKey(e) { if (e.key === 'Escape' && chains.length) removeAll(); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
    removeAll();
    lastAt = 0;
    if (layer) { U.kill(layer); layer = null; svg = null; }
  }

  window.FX.register('cursor', 'ux-geartrain', {
    name: '齿轮传动',
    note: '一排卡片被车成齿轮系，转一个其余按齿数比反向转',
    icon: '⚙',
  }, { mount: mount, unmount: unmount });
})();
