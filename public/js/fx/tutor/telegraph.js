/**
 * telegraph.js —— ux-telegraph 电键零号
 *
 * 交互：你敲键盘 → 它右耳的电键「嗒」地按 90ms，头顶的电报纸带浮出点划；
 * 停手 400ms 结算成一个字母（A–Z 摩尔斯表），1.6s 后纸带淡出；
 * 2s 不打字电键灯灭（变暗）。中文输入法组字中（isComposing）不记录。
 *
 * 挂载：装饰挂 .tutor-fab 内（overflow:visible + pointer-events:none）。
 * 关卡页 body.is-level 下 fab 是 display:none，改用 FXU.stage 自绘 56px 迷你零号贴原位。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-morse-css';

  var CSS = [
    '.ux-morse-key{position:absolute;right:-14px;bottom:-6px;width:34px;height:34px;pointer-events:none;',
    '  opacity:.95;transition:rotate .09s ease-out,opacity .3s;}',
    '.ux-morse-key.is-dim{opacity:.24;}',
    '.ux-morse-tape{position:absolute;right:0;bottom:calc(100% + 6px);display:flex;align-items:center;gap:6px;',
    '  max-width:180px;padding:3px 6px;border:1px solid var(--line-2,#3d3475);background:var(--panel-2,#15122b);',
    '  font:700 10px/1 var(--font-mono,monospace);color:var(--amber,#ffd166);pointer-events:none;',
    '  opacity:0;translate:0 4px;transition:opacity .18s,translate .18s;white-space:nowrap;overflow:hidden;}',
    '.ux-morse-tape.is-on{opacity:1;translate:0 0;}',
    '.ux-morse-letter{font-size:15px;line-height:1;color:var(--cyan,#00f0ff);min-width:1em;}',
    '.ux-morse-marks{letter-spacing:.12em;}'
  ].join('\n');

  /* A–Z 摩尔斯表：'.'/'-' 编码 → 字母 */
  var MORSE = (function () {
    var raw = 'A .-|B -...|C -.-.|D -..|E .|F ..-.|G --.|H ....|I ..|J .---|K -.-|L .-..|M --|N -.|' +
      'O ---|P .--.|Q --.-|R .-.|S ...|T -|U ..-|V ...-|W .--|X -..-|Y -.--|Z --..';
    var m = {};
    raw.split('|').forEach(function (pair) {
      var bits = pair.split(' ');
      m[bits[1]] = bits[0];
    });
    return m;
  })();

  var HOST = null;
  var nodes = [];
  var keyEl = null;
  var tapeEl = null;
  var letterEl = null;
  var marksEl = null;
  var alive = false;
  var lastKey = 0;
  var marks = [];
  var tSettle = 0;
  var tFade = 0;
  var tDim = 0;

  function miniSvg(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M20 40h16" stroke="' + c.line + '" stroke-width="2"/>' +
      '</svg>';
  }

  function keySvg(c) {
    return '<svg class="ux-morse-key" viewBox="0 0 34 34" aria-hidden="true">' +
      '<g style="transform-origin:26px 26px">' +
      '<rect x="7" y="25" width="22" height="4" fill="' + c.line + '"/>' +
      '<rect x="16" y="13" width="5" height="13" fill="' + c.amber + '"/>' +
      '<circle cx="26" cy="12" r="4.6" fill="' + c.amber + '"/>' +
      '<path d="M24 8l8-4" stroke="' + c.amber + '" stroke-width="1.4" opacity=".7"/>' +
      '</g></svg>';
  }

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true" style="position:absolute;inset:0">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '</svg>';
  }

  function buildHost() {
    var fab = document.querySelector('.tutor-fab');
    if (fab && fab.isConnected && fab.getBoundingClientRect().width > 2) {
      var prev = { pos: fab.style.position, ov: fab.style.overflow };
      fab.style.position = 'relative';
      fab.style.overflow = 'visible';
      HOST = { el: fab, mini: false, stage: null, prev: prev };
      return HOST;
    }
    var S = window.FXU.stage({ cls: 'ux-morse-stage' });
    var box = window.FXU.el('div', 'ux-morse-box');
    box.style.cssText = 'position:absolute;right:16px;bottom:16px;width:56px;height:56px;pointer-events:none;';
    box.innerHTML = miniZero(S.palette());
    S.add(box);
    HOST = { el: box, mini: true, stage: S, prev: null };
    return HOST;
  }

  function killHost() {
    if (!HOST) return;
    if (HOST.mini && HOST.stage) {
      HOST.stage.destroy();
    } else if (HOST.el && HOST.prev) {
      HOST.el.style.position = HOST.prev.pos;
      HOST.el.style.overflow = HOST.prev.ov;
    }
    HOST = null;
  }

  function clearNodes() {
    for (var i = 0; i < nodes.length; i += 1) {
      var n = nodes[i];
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    nodes = [];
    keyEl = tapeEl = letterEl = marksEl = null;
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-morse-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = keySvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    keyEl = holder.querySelector('.ux-morse-key');

    tapeEl = window.FXU.el('div', 'ux-morse-tape');
    tapeEl.innerHTML = '<b class="ux-morse-letter"></b><span class="ux-morse-marks"></span>';
    HOST.el.appendChild(tapeEl);
    nodes.push(tapeEl);
    letterEl = tapeEl.querySelector('.ux-morse-letter');
    marksEl = tapeEl.querySelector('.ux-morse-marks');
  }

  function ensureHost() {
    var wantMini = document.body.classList.contains('is-level');
    if (HOST && HOST.mini === wantMini) return true;
    clearNodes();
    killHost();
    if (!buildHost()) return false;
    decorate();
    return true;
  }

  function paint() {
    if (!marksEl) return;
    marksEl.textContent = marks.join('').replace(/\./g, '·').replace(/-/g, '—');
    tapeEl.classList.add('is-on');
  }

  function press() {
    if (!keyEl) return;
    keyEl.style.rotate = '-16deg';
    clearTimeout(press.t);
    press.t = setTimeout(function () {
      if (keyEl) keyEl.style.rotate = '0deg';
    }, 90);
  }

  function settle() {
    if (!marks.length) return;
    var code = marks.join('');
    var letter = MORSE[code] || '';
    if (letterEl) letterEl.textContent = letter || '?';
    if (!letter) {
      if (marksEl) marksEl.textContent = '—';
    }
    clearTimeout(tFade);
    tFade = setTimeout(function () {
      if (tapeEl) tapeEl.classList.remove('is-on');
      marks = [];
      if (letterEl) letterEl.textContent = '';
      if (marksEl) marksEl.textContent = '';
    }, 1600);
  }

  function onKey(e) {
    if (!alive) return;
    if (e && (e.isComposing || e.keyCode === 229)) return;   // 组字中不记，不打断输入法
    ensureHost();
    var now = performance.now();
    var gap = lastKey ? now - lastKey : 9999;
    lastKey = now;
    marks.push(gap > 400 || gap < 180 ? '.' : '-');
    if (marks.length > 26) marks.shift();
    press();
    paint();
    if (keyEl) keyEl.classList.remove('is-dim');

    clearTimeout(tDim);
    tDim = setTimeout(function () {
      if (keyEl) keyEl.classList.add('is-dim');
    }, 2000);

    clearTimeout(tSettle);
    tSettle = setTimeout(settle, 400);
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    U.styleOnce(STYLE_ID, CSS);
    alive = true;
    var tries = 0;
    (function wait() {
      if (!alive) return;
      if (document.querySelector('.tutor-fab')) {
        ensureHost();
        return;
      }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', ensureHost);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', ensureHost);
    clearTimeout(tSettle);
    clearTimeout(tFade);
    clearTimeout(tDim);
    clearTimeout(press.t);
    clearNodes();
    killHost();
    marks = [];
    lastKey = 0;
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-telegraph', {
    name: '电键零号',
    note: '你敲键盘的节奏被译成电报，停手就译出一个字母',
    icon: '⌁'
  }, { mount: mount, unmount: unmount });
})();
