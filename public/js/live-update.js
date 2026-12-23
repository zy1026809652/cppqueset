/**
 * live-update.js —— 【已停用】
 *
 * 2026-12-05 用户要求关闭：app.js 里的 initLiveUpdate() 调用已注释。
 * 原逻辑：启动时向 /api/version 要构建号，之后每 20 秒再问一次，号变了自动刷新。
 * 保留文件是为了随时可恢复。
 *
 * 做法：启动时向 /api/version 要一个构建号（public/ 下 html/js/css 的文件指纹），
 * 之后每 20 秒（以及切回标签页时）再问一次；号变了就自动刷新。
 *
 * 为什么可以放心自动刷新：
 *   · 代码草稿存在本机（localStorage），刷新后原样恢复；
 *   · 刷新前会先让当前页面把草稿 flush 掉（levels.js 里监听 pagehide）；
 *   · 只在标签页可见时刷，学生切到别的窗口时不会突然闪一下。
 *
 * 什么情况下不刷：
 *   · 正在提交评测（body[data-judging="1"]）——等它结束；
 *   · 页面上有 modal/公告打开（避免打断「本次更新」的阅读）——最多等 2 分钟。
 */

const POLL_MS = 20000;
const RELOAD_DELAY_MS = 1500;

let myBuild = null;

async function fetchBuild() {
  try {
    const r = await fetch('/api/version', { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.v ? String(j.v) : null;
  } catch {
    return null;      // 断网/接口挂了：安静地等下一轮
  }
}

function busy() {
  if (document.body.dataset.judging === '1') return true;
  // 公告/弹窗开着时不打断
  if (document.querySelector('.wn.is-in')) return true;
  return false;
}

function notifyAndReload(next) {
  document.documentElement.dataset.build = next;
  const box = document.getElementById('liveUpdate');
  if (box) return;
  const el = document.createElement('div');
  el.id = 'liveUpdate';
  el.className = 'live-update';
  el.setAttribute('role', 'status');
  el.innerHTML = '<i></i><span>网站刚更新，正在为你载入新版…</span>';
  document.body.appendChild(el);
  setTimeout(() => {
    const drafts = document.querySelectorAll('[data-editor]').length;
    if (drafts) window.dispatchEvent(new Event('pagehide'));
    location.reload();
  }, RELOAD_DELAY_MS);
}

/**
 * 启动轮询。返回 stop()，路由切换不用停 —— 它是页面级的。
 */
export function initLiveUpdate() {
  let stopped = false;
  let pendingTimer = null;

  fetchBuild().then((v) => {
    if (!v) return;
    myBuild = v;
    document.documentElement.dataset.build = v;
  });

  const check = async () => {
    if (stopped || document.visibilityState === 'hidden') return;
    const v = await fetchBuild();
    if (!v || !myBuild || v === myBuild) return;

    // 版本变了。忙的话等一会儿再看（最多等 2 分钟）
    if (busy()) {
      if (!pendingTimer) {
        pendingTimer = setTimeout(() => { pendingTimer = null; }, 120000);
      }
      setTimeout(check, 5000);
      return;
    }
    notifyAndReload(v);
  };

  const timer = setInterval(check, POLL_MS);
  const onVisible = () => { if (document.visibilityState === 'visible') check(); };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onVisible);

  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', onVisible);
  };
}
