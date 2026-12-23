/**
 * xray.js —— X 光
 *
 * 指针扫过哪里，哪里的盒模型就被摊开：
 *   margin / border / padding / content 四层色块按 devtools 配色叠出来，
 *   外加宽高标签、padding 数值、元素选择器名、底部尺寸标尺与光标坐标。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CSS = [
    '.fxc-x-box{position:absolute;box-sizing:border-box;pointer-events:none;}',
    '.fxc-x-margin{background:rgba(246,178,107,.30);}',
    '.fxc-x-border{background:rgba(255,229,100,.26);border:1px solid rgba(255,229,100,.75);}',
    '.fxc-x-padding{background:rgba(162,221,144,.30);border:1px solid rgba(162,221,144,.7);}',
    '.fxc-x-content{background:rgba(111,168,220,.34);border:1px dashed rgba(160,210,255,.85);',
    'background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.14) 0 3px,rgba(255,255,255,0) 3px 7px);}',
    '.fxc-x-label{position:absolute;pointer-events:none;font:600 10px/1.25 ui-monospace,Menlo,monospace;',
    'color:#eaf6ff;background:rgba(6,12,22,.88);border:1px solid rgba(120,200,255,.45);',
    'padding:2px 5px;white-space:nowrap;letter-spacing:.04em;z-index:2;}',
    '.fxc-x-tag{color:#0b1220;background:#9be7ff;border-color:#fff;font-weight:700;}',
    '.fxc-x-legend{position:absolute;right:14px;top:14px;display:flex;gap:10px;',
    'font:600 10px/1 ui-monospace,monospace;color:#dff3ff;background:rgba(6,12,22,.82);',
    'border:1px solid rgba(120,200,255,.3);padding:6px 9px;}',
    '.fxc-x-legend i{display:inline-block;width:8px;height:8px;margin-right:4px;vertical-align:-1px;}',
    '.fxc-x-cross{position:absolute;left:0;top:0;width:1px;height:100%;background:rgba(0,240,255,.14);}',
    '.fxc-x-cross.y{width:100%;height:1px;}',
    '.fxc-x-hr{position:absolute;pointer-events:none;background:rgba(0,240,255,.7);}',
    '.fxc-x-hr::before,.fxc-x-hr::after{content:"";position:absolute;background:rgba(0,240,255,.9);}',
    '.fxc-x-hr.w{height:1px;}',
    '.fxc-x-hr.w::before{left:0;top:-4px;width:1px;height:9px;}',
    '.fxc-x-hr.w::after{right:0;top:-4px;width:1px;height:9px;}',
    '.fxc-x-hr.h{width:1px;}',
    '.fxc-x-hr.h::before{top:0;left:-4px;height:1px;width:9px;}',
    '.fxc-x-hr.h::after{bottom:0;left:-4px;height:1px;width:9px;}',
  ].join('');

  var layer = null;
  var alive = false;
  var boxes = null;       // {margin,border,padding,content}
  var labels = [];
  var tag = null;
  var legend = null;
  var hrW = null;
  var hrH = null;
  var crossX = null;
  var crossY = null;
  var curEl = null;
  var raf = 0;
  var need = false;
  var mx = 0;
  var my = 0;

  var LABEL_POOL = 12;

  function elName(el) {
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    var cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean);
    if (cls.length) s += '.' + cls.slice(0, 3).join('.');
    return s;
  }

  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function accept(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    if (r.width * r.height > window.innerWidth * window.innerHeight * 0.94) return false;
    return true;
  }

  function label(i, text, left, top, isTag) {
    var node = labels[i];
    if (!node) return;
    node.textContent = text;
    node.className = 'fxc-x-label' + (isTag ? ' fxc-x-tag' : '');
    node.style.left = Math.round(left) + 'px';
    node.style.top = Math.round(top) + 'px';
    node.style.display = '';
  }

  function hideLabels(from) {
    for (var i = from; i < labels.length; i += 1) labels[i].style.display = 'none';
  }

  function render() {
    need = false;
    if (!alive) return;
    if (crossX) {
      crossX.style.transform = 'translate3d(' + mx + 'px,0,0)';
      crossY.style.transform = 'translate3d(0,' + my + 'px,0)';
    }
    if (!curEl || !document.documentElement.contains(curEl)) {
      if (boxes) {
        boxes.margin.style.display = 'none';
        boxes.border.style.display = 'none';
        boxes.padding.style.display = 'none';
        boxes.content.style.display = 'none';
      }
      hideLabels(0);
      if (tag) tag.style.display = 'none';
      if (hrW) hrW.style.display = 'none';
      if (hrH) hrH.style.display = 'none';
      curEl = null;
      return;
    }

    var el = curEl;
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    var mt = num(cs.marginTop);
    var mr = num(cs.marginRight);
    var mb = num(cs.marginBottom);
    var ml = num(cs.marginLeft);
    var pt = num(cs.paddingTop);
    var pr = num(cs.paddingRight);
    var pb = num(cs.paddingBottom);
    var pl = num(cs.paddingLeft);
    var bt = num(cs.borderTopWidth);
    var br = num(cs.borderRightWidth);
    var bb = num(cs.borderBottomWidth);
    var bl = num(cs.borderLeftWidth);

    if (!boxes) return;
    var m = boxes.margin;
    m.style.display = '';
    m.style.left = (r.left - ml) + 'px';
    m.style.top = (r.top - mt) + 'px';
    m.style.width = (r.width + ml + mr) + 'px';
    m.style.height = (r.height + mt + mb) + 'px';

    var b = boxes.border;
    b.style.display = '';
    b.style.left = r.left + 'px';
    b.style.top = r.top + 'px';
    b.style.width = r.width + 'px';
    b.style.height = r.height + 'px';

    var p = boxes.padding;
    p.style.display = '';
    p.style.left = (r.left + bl) + 'px';
    p.style.top = (r.top + bt) + 'px';
    p.style.width = Math.max(0, r.width - bl - br) + 'px';
    p.style.height = Math.max(0, r.height - bt - bb) + 'px';

    var cw = Math.max(0, r.width - bl - br - pl - pr);
    var ch = Math.max(0, r.height - bt - bb - pt - pb);
    var c = boxes.content;
    c.style.display = '';
    c.style.left = (r.left + bl + pl) + 'px';
    c.style.top = (r.top + bt + pt) + 'px';
    c.style.width = cw + 'px';
    c.style.height = ch + 'px';

    var i = 0;
    label(i, elName(el), r.left - ml, r.top - mt - 18, true);
    i += 1;
    label(i, Math.round(cw) + ' × ' + Math.round(ch), r.left + bl + pl + 3, r.top + bt + pt + 3);
    i += 1;
    if (pt > 0) label(i++, 'pad ' + Math.round(pt), r.left + r.width / 2 - 22, r.top + bt + 2);
    if (pb > 0) label(i++, 'pad ' + Math.round(pb), r.left + r.width / 2 - 22, r.bottom - bb - pb - 14);
    if (pl > 0) label(i++, 'pad ' + Math.round(pl), r.left + bl + 2, r.top + r.height / 2 - 7);
    if (pr > 0) label(i++, 'pad ' + Math.round(pr), r.right - br - pr + 2, r.top + r.height / 2 - 7);
    if (mt > 0) label(i++, 'margin ' + Math.round(mt), r.left - ml + 2, r.top - mt + 2);
    if (ml > 0) label(i++, 'margin ' + Math.round(ml), r.left - ml + 2, r.top + r.height / 2 + 10);
    if (bl > 0 && bt > 0) label(i++, 'border ' + Math.round(bt), r.left + 4, r.top + 2);
    label(i++, Math.round(r.width) + ' × ' + Math.round(r.height) + ' @' + Math.round(r.left) + ',' + Math.round(r.top),
      r.right + 6, r.bottom + 4);
    hideLabels(i);

    if (tag) {
      tag.style.display = '';
      tag.textContent = '<' + el.tagName.toLowerCase() + '> ' + Math.round(r.width) + 'px';
      tag.style.left = Math.round(r.left) + 'px';
      tag.style.top = Math.round(r.top - 18) + 'px';
    }

    if (hrW) {
      hrW.style.display = '';
      hrW.style.left = r.left + 'px';
      hrW.style.top = (r.top - mt - 26) + 'px';
      hrW.style.width = r.width + 'px';
    }
    if (hrH) {
      hrH.style.display = '';
      hrH.style.left = (r.right + 10) + 'px';
      hrH.style.top = r.top + 'px';
      hrH.style.height = r.height + 'px';
    }
  }

  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    var el = U.pick(e.clientX, e.clientY, accept);
    if (el !== curEl) {
      curEl = el;
      if (tag) tag.style.display = 'none';
    }
    if (!need) {
      need = true;
      raf = requestAnimationFrame(render);
    }
  }

  function onLeave() {
    curEl = null;
    if (!need) {
      need = true;
      raf = requestAnimationFrame(render);
    }
  }

  function makeBox(cls) {
    var d = document.createElement('div');
    d.className = 'fxc-x-box ' + cls;
    layer.appendChild(d);
    return d;
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-xray-css', CSS);
    layer = U.layer('xray');

    crossX = document.createElement('i');
    crossX.className = 'fxc-x-cross';
    crossY = document.createElement('i');
    crossY.className = 'fxc-x-cross y';
    layer.appendChild(crossX);
    layer.appendChild(crossY);

    boxes = {
      margin: makeBox('fxc-x-margin'),
      border: makeBox('fxc-x-border'),
      padding: makeBox('fxc-x-padding'),
      content: makeBox('fxc-x-content'),
    };

    for (var i = 0; i < LABEL_POOL; i += 1) {
      var l = document.createElement('i');
      l.className = 'fxc-x-label';
      l.style.display = 'none';
      layer.appendChild(l);
      labels.push(l);
    }

    tag = document.createElement('i');
    tag.className = 'fxc-x-label fxc-x-tag';
    tag.style.display = 'none';
    layer.appendChild(tag);

    hrW = document.createElement('i');
    hrW.className = 'fxc-x-hr w';
    hrW.style.display = 'none';
    layer.appendChild(hrW);
    hrH = document.createElement('i');
    hrH.className = 'fxc-x-hr h';
    hrH.style.display = 'none';
    layer.appendChild(hrH);

    legend = document.createElement('div');
    legend.className = 'fxc-x-legend';
    legend.innerHTML = '<span><i style="background:rgba(246,178,107,.8)"></i>margin</span>'
      + '<span><i style="background:rgba(255,229,100,.9)"></i>border</span>'
      + '<span><i style="background:rgba(162,221,144,.9)"></i>padding</span>'
      + '<span><i style="background:rgba(111,168,220,.9)"></i>content</span>';
    layer.appendChild(legend);

    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', onLeave);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    need = false;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', onLeave);
    boxes = null;
    labels = [];
    tag = null;
    legend = null;
    hrW = null;
    hrH = null;
    crossX = null;
    crossY = null;
    curEl = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'xray', {
    name: 'X 光',
    note: '照出元素的盒模型和尺寸',
    free: true,
    icon: '▣',
  }, { mount: mount, unmount: unmount });
})();
