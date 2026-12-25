/**
 * milestone.js —— 「每满 4 关额外 +30 分」的半屏通知
 *
 * 设计要点：
 *   1. 判定在服务端（point_events.kind='milestone'），前端只负责「没看过的才弹」，
 *      已读记录存 localStorage，换设备会再弹一次 —— 这是可接受的，宁可重复也不漏。
 *   2. 通知是「半屏」：底部抽屉式，占屏幕下半部分，但不加遮罩、不锁滚动，
 *      学生正在写代码时也不会被挡住操作。
 *   3. 5 秒自动收起，右上角 × 可立即关闭；鼠标点到面板外也关。
 *   4. 不发任何请求失败提示：这是奖励，不该因为网络抖动打扰学生。
 */
import { api } from './api.js?v=20261224g';

const SEEN_KEY = 'cq:ms:seen';
const SHOW_MS = 5000;

function readSeen() {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveSeen(set) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(set).slice(-60)));
  } catch {
    /* 隐私模式：不记也已读，下次会再弹，不影响功能 */
  }
}

let hideTimer = 0;

/** 弹出半屏奖励通知。levels=达到的关数，points=本次合计奖励 */
export function showMilestoneSheet({ levels, points, tiers = 1 }) {
  const old = document.querySelector('.ms-sheet');
  if (old) old.remove();
  clearTimeout(hideTimer);

  const el = document.createElement('section');
  el.className = 'ms-sheet';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `
    <div class="ms-inner">
      <p class="ms-kicker mono">MILESTONE · 里程碑</p>
      <h2 class="ms-title">已经通过 <em>${levels}</em> 关</h2>
      <p class="ms-desc">每满 4 关额外奖励 <b>30</b> 分${tiers > 1 ? ` · 本次一次补发 ${tiers} 档` : ''}</p>
      <p class="ms-points mono">+${points}<i>分</i></p>
    </div>
    <button type="button" class="ms-close" aria-label="关闭通知">×</button>
    <i class="ms-bar" aria-hidden="true"></i>`;

  document.body.appendChild(el);

  const close = () => {
    clearTimeout(hideTimer);
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 240);
  };

  el.querySelector('.ms-close').addEventListener('click', (e) => {
    e.stopPropagation();
    close();
  });
  // 点面板空白处也能关，但不要拦截里面的文字选择
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
  document.addEventListener('keydown', function onEsc(e) {
    if (e.key === 'Escape' && document.body.contains(el)) {
      close();
      document.removeEventListener('keydown', onEsc);
    }
  });

  hideTimer = setTimeout(close, SHOW_MS);
}

/**
 * 拉一次积分状态，把没看过的里程碑合并成一条通知。
 * 失败静默：奖励通知不该在断网时弹错误。
 */
export async function checkMilestones() {
  try {
    const st = await api.get('/api/points/state');
    if (!st || !Array.isArray(st.milestones) || !st.milestones.length) return;
    const seen = readSeen();
    const fresh = st.milestones.filter((m) => m.ref && !seen.has(m.ref));
    if (!fresh.length) return;

    const top = fresh.reduce((a, b) => (b.levels > a.levels ? b : a), fresh[0]);
    const points = fresh.reduce((sum, m) => sum + (Number(m.points) || 0), 0);
    fresh.forEach((m) => seen.add(m.ref));
    saveSeen(seen);

    showMilestoneSheet({ levels: top.levels, points, tiers: fresh.length });
  } catch {
    /* 静默 */
  }
}
