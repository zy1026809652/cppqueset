/**
 * subject-track.js —— 三语赛道切换（C++ / Python / Scratch）
 *
 * 严格遵循 liquid-glass-kit + Apple HIG 设计规范：
 *   - 默认 'cpp'，零破坏现有用户与全部 580 道 C++ 关卡
 *   - 顶栏克制分段胶囊，绝不嵌套 backdrop-filter
 *   - 选中 Scratch 时给出优雅、非破坏性的 Sprint 2 预告条（可随时切回 C++ / Python）
 *   - 无任何 AudioContext，永久遵守静音不变量
 */

const KEY = 'cq:subject';
const VALID = ['cpp', 'python', 'scratch'];
const LABEL = {
  cpp: 'C++',
  python: 'Python',
  scratch: 'Scratch',
};

function readSubject() {
  try {
    const v = String(localStorage.getItem(KEY) || 'cpp').toLowerCase();
    return VALID.includes(v) ? v : 'cpp';
  } catch {
    return 'cpp';
  }
}

function writeSubject(subj) {
  try { localStorage.setItem(KEY, subj); } catch { /* ignore */ }
}

let currentSubject = readSubject();
document.documentElement.dataset.subject = currentSubject;

function syncButtons(root) {
  if (!root) return;
  root.querySelectorAll('[data-subject-btn]').forEach((btn) => {
    const on = btn.dataset.subjectBtn === currentSubject;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-checked', String(on));
  });
}

function ensureScratchBanner() {
  let banner = document.getElementById('cq-scratch-banner');
  if (currentSubject !== 'scratch') {
    if (banner) banner.hidden = true;
    return;
  }
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'cq-scratch-banner';
    banner.className = 'cq-scratch-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');

    const text = document.createElement('div');
    text.className = 'cq-scratch-banner-text';
    const title = document.createElement('b');
    title.textContent = 'Scratch 图形化空间（Sprint 2 即将上线）';
    const sub = document.createElement('span');
    sub.textContent = 'Sprint 1 已打通数据库与 Python 3.12 全链路在线判题；裁剪版 TurboWarp 积木舞台与 AST/VM 双层判题将于 Sprint 2 接入。';
    text.append(title, sub);

    const actions = document.createElement('div');
    actions.className = 'cq-scratch-banner-actions';
    const toPy = document.createElement('button');
    toPy.type = 'button';
    toPy.className = 'cq-sb-btn primary';
    toPy.textContent = '体验 Python 3.12';
    toPy.addEventListener('click', () => setSubject('python'));
    const toCpp = document.createElement('button');
    toCpp.type = 'button';
    toCpp.className = 'cq-sb-btn';
    toCpp.textContent = '返回 C++';
    toCpp.addEventListener('click', () => setSubject('cpp'));
    actions.append(toPy, toCpp);

    banner.append(text, actions);
    const view = document.getElementById('view');
    if (view && view.parentNode) {
      view.parentNode.insertBefore(banner, view);
    } else {
      document.body.prepend(banner);
    }
  }
  banner.hidden = false;
}

export function getSubject() {
  return currentSubject;
}

export function setSubject(subj) {
  const next = VALID.includes(subj) ? subj : 'cpp';
  if (next === currentSubject) {
    ensureScratchBanner();
    return currentSubject;
  }
  currentSubject = next;
  writeSubject(next);
  document.documentElement.dataset.subject = next;
  syncButtons(document.getElementById('cq-subject-seg'));
  ensureScratchBanner();
  window.dispatchEvent(new CustomEvent('cq:subject-change', { detail: { subject: next } }));
  return currentSubject;
}

function mountTopbarSwitcher() {
  const topbar = document.getElementById('topbar');
  if (!topbar || document.getElementById('cq-subject-seg')) return;

  const seg = document.createElement('div');
  seg.id = 'cq-subject-seg';
  seg.className = 'cq-subject-seg';
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', '切换编程赛道');

  VALID.forEach((subj) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'radio';
    btn.className = 'cq-subject-btn';
    btn.dataset.subjectBtn = subj;
    btn.textContent = LABEL[subj];
    btn.setAttribute('aria-checked', String(subj === currentSubject));
    btn.addEventListener('click', () => setSubject(subj));
    seg.appendChild(btn);
  });

  const tools = topbar.querySelector('.topbar-tools');
  if (tools && tools.parentNode === topbar) {
    topbar.insertBefore(seg, tools);
  } else {
    topbar.appendChild(seg);
  }
  syncButtons(seg);
}

function init() {
  mountTopbarSwitcher();
  ensureScratchBanner();
  window.CQSubject = { get: getSubject, set: setSubject };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
