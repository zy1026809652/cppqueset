/**
 * whatsnew.js —— 「本次更新」横幅
 *
 * 每个学生**接下来三次**打开站点会看到它，之后不再打扰（服务端计数，换设备也算）。
 *
 * 三个刻意的设计：
 *   1. 从底部滑上来、内容可滚动 —— 模仿游戏更新公告，而不是一个普通弹窗；
 *   2. 卡片四角用 superellipse(4)（四次超椭圆）+ 大圆角，和 Dock / 顶栏同一套曲线；
 *   3. 文案写成「跟你说话」的口气，每条都回答「这跟我有什么关系」。
 */
import { api } from './api.js';
import { esc } from './ui.js';
import { setFxPaused } from './customize.js?v=20261224f';
import { GlassKit } from './glasskit.js';

const ENTRIES = [
  {
    badge: '🗺️',
    kind: '重做',
    title: '关卡地图整容成功',
    body: '全部 116 个关卡变成玻璃图标砖，砖心画的就是这一关要学的东西：箭头、环、树、格阵。九个章节从青一路烧到金，你现在走到哪一段，一眼就能看出来。',
  },
  {
    badge: '🔧',
    kind: '修复',
    title: '修好了「点不进去」',
    body: '之前换皮肤或切主题之后，地图会悄悄失灵——看着好好的，点下去没反应。现在怎么点都灵，连关卡名字和砖下面的空白都能点。',
  },
  {
    badge: '🐳',
    kind: '优化',
    title: '底部 Dock 长大了',
    body: '图标从 44 涨到 52，间距也松开了。以前要瞄准，现在大概齐就能点中——机房那种老鼠标尤其明显。',
  },
  {
    badge: '✨',
    kind: '修复',
    title: '刷新时乱闪的毛病没了',
    body: '以前一刷新，地图图标会闪好几下才稳定。现在它们一次画好就不再动，只有当前那一关还会轻轻呼吸。',
  },
  {
    badge: '📚',
    kind: '新增',
    title: '知识库加了两样硬货',
    body: '每篇文章后面都跟着 4 道例题：一道模板题、一道边界题、一道找错题、一道变形题，讲解默认折叠，先自己想。再加一份考场笔记，15 条以上，全是能直接抄去用的规则。',
  },
  {
    badge: '💰',
    kind: '福利',
    title: '一个测试点 20 分',
    body: '以前答对一个测试点只有 2 分，现在是 20 分。一道题十个点全过，就是 200 分——商城里那些一百多的特效，认真做几关就够得着了。',
  },
  {
    badge: '🎟️',
    kind: '福利',
    title: '通关送兑换券',
    body: '每通过一关，额外发一张兑换券。券不挑东西：商城里的任意特效，看中哪个直接换，不扣积分。同一关只发一张，别想着刷。',
  },
  {
    badge: '🛒',
    kind: '改版',
    title: '商城搬到了右上角',
    body: '那颗金灿灿、一直在发光的大按钮就是。上面直接写着你有多少分，不用点进去才知道买不买得起。',
  },
  {
    badge: '🔔',
    kind: '新增',
    title: '赚到东西会弹横幅',
    body: '交完代码如果拿了分、或者刚好过了一关，顶上会滑下来一条横幅告诉你赚了多少。不用再自己算。',
  },
  {
    badge: '📝',
    kind: '新增',
    title: '每道例题都把话说清楚了',
    body: '知识库里的每一道例题，以前只有一两句话，看不出输入长什么样、输出要几行。现在每道题都写明输入格式、输出格式，模板题和变形题还配了样例输入输出；边界题和找错题直接把代码摆在题面里，答案留在讲解里。样例不是瞎写的——每一道我们都把讲解里的程序真编译真跑了一遍，输出对得上才算数。',
  },
  {
    badge: '🧩',
    kind: '修复',
    title: '做题页不再叠成一团',
    body: '字号放大之后，评测结果会盖在代码上，「题面」两个字还被挤成了一竖排。现在左栏题面、右栏代码、下面是评测结果，各归各位；手机上也不会再出现横向拖动。',
  },
  {
    badge: '🔠',
    kind: '新增',
    title: '字号可以自己调了',
    body: '顶栏多了 A− 和 A+，一次 10%，从 80% 到 280% 随你定，刷新之后还记得你调的是多少。地图上的字也跟着变。',
  },
  {
    badge: '🎨',
    kind: '优化',
    title: '全站的曲线和玻璃统一了',
    body: '圆角、模糊、动效曲线以前有五十多种写法，现在收敛成一套；顶栏、更新公告、阅读页、底部 Dock 用的是同一种玻璃材质，看起来像一套东西。',
  },
];

let shown = false;

export async function maybeShowWhatsNew() {
  if (shown) return;

  let info;
  try {
    info = await api.get('/api/notice');
  } catch {
    return;                     // 拉不到就当没有，绝不挡路
  }
  if (!info || !info.show) return;
  shown = true;

  document.getElementById('whatsnew')?.remove();

  const root = document.createElement('div');
  root.id = 'whatsnew';
  root.className = 'wn';
  root.innerHTML = `
    <div class="wn-veil" data-wn-close></div>
    <section class="wn-card" role="dialog" aria-modal="true" aria-labelledby="wn-title"
             data-glass data-gk-variant="panel" data-gk-radius="46" data-gk-order="3">
      <header class="wn-head">
        <div class="wn-head-main">
          <span class="wn-kicker mono">版本更新说明 · ${esc(info.version || '')}</span>
          <h2 class="wn-title" id="wn-title">铁匠铺大修，共 ${ENTRIES.length} 条</h2>
          <p class="wn-sub">都是这两天为你改的。往下滑，一条一条看。</p>
        </div>
        <button type="button" class="wn-x" data-wn-close aria-label="关闭更新说明">✕</button>
      </header>

      <div class="wn-list" tabindex="0" aria-label="更新内容，可滚动">
        ${ENTRIES.map((e, i) => `
          <article class="wn-item">
            <span class="wn-badge" aria-hidden="true">${e.badge}</span>
            <div class="wn-item-main">
              <div class="wn-item-top">
                <span class="wn-kind wn-kind-${e.kind}">${e.kind}</span>
                <h3>${esc(e.title)}</h3>
                <span class="wn-no mono">${String(i + 1).padStart(2, '0')}</span>
              </div>
              <p>${esc(e.body)}</p>
            </div>
          </article>`).join('')}
        <p class="wn-end">—— 就这些。去写两行代码试试？</p>
      </div>

      <footer class="wn-foot">
        <span class="wn-hint mono">向下滑动查看全部 ↓</span>
        <button type="button" class="btn btn-primary" data-wn-close>知道了，去试试</button>
      </footer>
    </section>`;

  document.body.appendChild(root);
  document.documentElement.classList.add('wn-open');
  // 公告期间不跑任何会动、会扭曲、会盖住文字的特效
  setFxPaused('whatsnew', true);
  GlassKit.setPaused(true);
  GlassKit.init(root);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    root.classList.add('is-out');
    document.documentElement.classList.remove('wn-open');
    setFxPaused('whatsnew', false);
    GlassKit.setPaused(false);
    // 显示过才记账：这样「拉接口」不会白吃一次机会
    api.post('/api/notice/ack', {}).catch(() => {});
    setTimeout(() => root.remove(), 260);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  root.querySelectorAll('[data-wn-close]').forEach((el) => el.addEventListener('click', close));
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => {
    root.classList.add('is-in');
    root.querySelector('.wn-x')?.focus();
  });
}
