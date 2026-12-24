/**
 * map-stage.js —— 地图「逐个绘制」舞台
 *
 * 往下滚动时，地图像被一笔一笔画出来：
 *   线条沿路径生长（stroke-dashoffset 技巧），
 *   节点按 orderIndex 顺序（蛇形 = 从左往右、从上到下）依次弹现，
 *   站牌 / 小龙 / 城堡跟着自己对应的节点出现。
 * 滚动进度直接映射绘制进度 —— 滚得快画得快，滚得慢画得慢，完全自适应。
 *
 * 性能约定（改动前先读）：
 *   - 监听器全部挂在 AbortController 上，返回 cleanup 给路由销毁时调用；
 *     否则每进一次地图页就泄漏一套 scroll/resize + 整棵脱离文档的 SVG。
 *   - 每帧只在「应出现个数 n」变化时才碰 DOM；画完（progress>=1）后永久空转。
 *   - 只对两条实线主干写 stroke-dashoffset；黄虚线自带 dash 样式，走淡入。
 *
 * 视觉全部住在 app.css；这里只算进度、切 class、写属性。
 * prefers-reduced-motion 或窄屏（<720px）：不做动画，整图直接呈现。
 */

export function mountMapStage(root, { instant = false } = {}) {
  const shell = root.querySelector('.map-shell');
  if (!shell) return () => {};
  const svg = shell.querySelector('.map-svg');
  if (!svg) return () => {};   // 窄屏不渲染 SVG，直接跳过

  const nodes = Array.from(svg.querySelectorAll('.node'));
  const extras = Array.from(svg.querySelectorAll('[data-draw-at]'));
  // 实线主干做「生长」；黄虚线自带 dash 样式不能覆盖，改用淡入
  const growPaths = ['map-route-base', 'map-route-surface']
    .map((cls) => svg.querySelector('.' + cls))
    .filter(Boolean);
  const centerLine = svg.querySelector('.map-route-center');
  const doneLine = svg.querySelector('.map-route-done');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = innerWidth < 720;
  const perf = document.documentElement.dataset.perf || 'full';
  const fxAllow = !window.CQFxTier || window.CQFxTier.getConfig().allowMotionFx;
  const still = reduced || narrow || perf === 'lite' || perf === 'static' || !fxAllow;

  const showAll = () => {
    nodes.forEach((n) => n.classList.add('is-drawn'));
    extras.forEach((n) => n.classList.add('is-drawn'));
    growPaths.forEach((p) => {
      p.removeAttribute('stroke-dasharray');
      p.removeAttribute('stroke-dashoffset');
    });
    if (centerLine) centerLine.classList.add('is-in');
    if (doneLine) doneLine.classList.add('is-in');
    shell.classList.add('is-complete');
  };

  /* instant：地图内部重画（换主题 / 换皮肤）时用。
     这时学生已经在看这张图了，不该再把整页图标收起来重放一遍入场。 */
  if (instant || still) {
    showAll();
    return () => {};
  }

  /* 只有确认要走「逐个绘制」时才收起内容；JS 不跑时整张纸保持可见。 */
  shell.classList.add('is-staging');

  // 预量路径长度，把线「收起来」（dashoffset = 全长 → 看不见）。
  // 必须用 setAttribute：stroke-dasharray 走 style 的话无单位值无效，线会整条漏出来。
  growPaths.forEach((p) => {
    try {
      const len = Math.ceil(p.getTotalLength());
      p.dataset.len = String(len);
      p.setAttribute('stroke-dasharray', String(len));
      p.setAttribute('stroke-dashoffset', String(len));
    } catch {
      /* 量不出长度的路径就不参与生长，保持原样 */
    }
  });

  const ac = new AbortController();
  let ticking = false;
  let lastN = -1;
  let finished = false;

  const update = () => {
    ticking = false;
    if (finished) return;
    const rect = svg.getBoundingClientRect();
    /* 图还没完成布局（高度为 0）时算出来的 progress 会直接等于 1，
       等于把剩下的图标永久判成「已画完」。等下一次 scroll / resize 再说。 */
    if (!svg.isConnected) {
      finished = true;
      return;
    }
    if (!rect.height) {
      if ((update._tries = (update._tries || 0) + 1) < 30) {
        requestAnimationFrame(update);
      } else {
        showAll();
        finished = true;
      }
      return;
    }
    const vh = innerHeight || 1;
    /*
     * 进度 = 已经「路过」的高度 / 整图高度。
     * 起点：图顶进入视口 88% 处；终点：图底升到视口 88% 处。
     * 原来用 rect.height + 0.48vh 作分母，对 1800px 的长图要求把整张图
     * 滚出屏幕才可能到 1（上限只有 0.76），最后 1/4 的节点和城堡永远不出现。
     */
    let progress = Math.min(Math.max((vh * 0.88 - rect.top) / Math.max(rect.height, 1), 0), 1);

    /*
     * 滚到页面底部时必须视为画完。
     * 原公式要求「SVG 底边升到视口 40%」才算 1，但地图高 1800+px、
     * 页面滚到底时 rect.top 最小只能到 vh - rect.height，
     * 算出来上限约 0.76 —— 最后一章的节点和终点城堡永远不出现。
     * 这是长地图必现的问题，不是滚动不够。
     */
    const doc = document.documentElement;
    if (scrollY + vh >= doc.scrollHeight - 2) progress = 1;
    const lineP = Math.min(progress * 1.18, 1);   // 线比节点稍快画完，节点「长在线上」

    growPaths.forEach((p) => {
      const len = Number(p.dataset.len || 0);
      if (len > 0) p.setAttribute('stroke-dashoffset', String(Math.ceil(len * (1 - lineP))));
    });
    if (centerLine) centerLine.classList.toggle('is-in', progress > 0.04);
    if (doneLine) doneLine.classList.toggle('is-in', progress > 0.1);

    /* 节点按顺序点亮：n = 当前应已出现的个数。
       只增不减 —— 刷新时顶栏、遮罩、字体都会让页面高度抖一下，
       如果 n 能回退，已经出现的图标就会被反复撤掉再出现，看起来就是"一直闪"。 */
    const raw = Math.round(progress * (nodes.length + 1));
    const n = Math.max(lastN, raw);
    if (n !== lastN) {
      lastN = n;
      nodes.forEach((node, i) => node.classList.toggle('is-drawn', i < n));
      extras.forEach((el) => {
        const at = Number(el.dataset.drawAt || 0);
        el.classList.toggle('is-drawn', at < n);
      });
    }

    if (progress >= 1) {
      finished = true;
      shell.classList.add('is-complete');   // CSS 里借此撤掉 will-change
    }
  };

  const onScroll = () => {
    if (!ticking && !finished) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  addEventListener('scroll', onScroll, { passive: true, signal: ac.signal });
  addEventListener('resize', onScroll, { passive: true, signal: ac.signal });
  update();

  return () => {
    ac.abort();
    finished = true;
  };
}
