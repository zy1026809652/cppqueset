'use strict';
/**
 * tools-visual.js —— ◈ 算法可视化版块（32 个动画步进模拟器与交互图形引擎）
 * 依赖 tools-visual-core.js (window.CQVisCore)，挂载至 window.CQToolsVisual。
 */
(function () {
  const V = () => window.CQVisCore;

  function parseEdgeList(txt) {
    const ns = new Set(), es = [];
    String(txt || '').trim().split(/\n+/).filter(Boolean).forEach((l) => {
      const p = l.trim().split(/[\s,]+/);
      if (p.length >= 2) {
        ns.add(p[0]); ns.add(p[1]);
        es.push({ u: p[0], v: p[1], w: p[2] !== undefined && p[2] !== '' ? Number(p[2]) : '' });
      } else if (p[0]) ns.add(p[0]);
    });
    return { nodes: Array.from(ns).slice(0, 16), edges: es };
  }

  function parseNums(txt, limit = 14) {
    return String(txt || '').trim().split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite).slice(0, limit);
  }

  function buildTreeFromLevel(toks) {
    if (!toks.length || toks[0] === 'null' || toks[0] === '#') return null;
    let nid = 1;
    const mk = (v) => ({ id: 'n' + (nid++), v, l: null, r: null });
    const root = mk(toks[0]);
    const q = [root];
    let idx = 1;
    while (q.length && idx < toks.length) {
      const cur = q.shift();
      if (idx < toks.length && toks[idx] !== 'null' && toks[idx] !== '#') { cur.l = mk(toks[idx]); q.push(cur.l); }
      idx++;
      if (idx < toks.length && toks[idx] !== 'null' && toks[idx] !== '#') { cur.r = mk(toks[idx]); q.push(cur.r); }
      idx++;
    }
    return root;
  }

  const TOOLS = [
    // ══════════════════════════════════════════════════════════════════════════
    // 分组 A：图论与树结构可视化 (8)
    // ══════════════════════════════════════════════════════════════════════════
    {
      id: 'graph', tab: 'visual', group: '图论与树', label: '图论边表与 BFS/DFS 动画画板',
      desc: '预设/自定义边表绘制有向/无向带权图，并逐帧动画演示 BFS 广度或 DFS 深度遍历',
      render(box) {
        const C = V();
        const PRESETS = {
          city: '1 2 5\n1 3 3\n2 4 2\n3 4 7\n3 5 4\n4 5 1\n2 6 6',
          tree: '1 2 1\n1 3 1\n2 4 1\n2 5 1\n3 6 1\n3 7 1',
          cycle: '1 2 4\n2 3 2\n3 4 5\n4 1 3\n2 4 6',
          dag: '1 2 2\n1 3 4\n2 4 3\n3 4 1\n4 5 2\n3 5 5',
        };
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;">
            <div class="st-inline-row">
              <select data-pre><option value="city">城市路网 (6点)</option><option value="tree">二叉树状图</option><option value="cycle">带权环图</option><option value="dag">有向无环 DAG</option></select>
              <select data-trav><option value="bfs">BFS 广度优先</option><option value="dfs">DFS 深度优先</option></select>
              <label>起点 <input data-s type="text" value="1" style="width:48px;"></label>
              <label><input data-dir type="checkbox"> 有向图</label>
            </div>
          </div>
          <textarea data-in rows="4">${PRESETS.city}</textarea>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const dir = box.querySelector('[data-dir]').checked;
          const trav = box.querySelector('[data-trav]').value;
          const { nodes, edges } = parseEdgeList(box.querySelector('[data-in]').value);
          const adj = {};
          nodes.forEach((u) => { adj[u] = []; });
          edges.forEach((e, idx) => {
            if (adj[e.u]) adj[e.u].push({ to: e.v, idx });
            if (!dir && adj[e.v]) adj[e.v].push({ to: e.u, idx });
          });
          const s = nodes.includes(box.querySelector('[data-s]').value.trim()) ? box.querySelector('[data-s]').value.trim() : (nodes[0] || '');
          const frames = [];
          const vis = new Set(), treeEdges = new Set(), order = [];
          const snap = (cur, front, note, kind = 'info') => {
            const ns = {}, es = {};
            nodes.forEach((u) => { if (vis.has(u)) ns[u] = 'done'; else if (front.includes(u)) ns[u] = 'queue'; });
            if (cur) ns[cur] = 'active';
            treeEdges.forEach((i) => { es[i] = 'path'; });
            frames.push({ nodes, edges, dir, ns, es, order: order.slice(), front: front.slice(), note, kind });
          };
          if (s) {
            if (trav === 'bfs') {
              const q = [s]; vis.add(s);
              snap(null, q, `起点 ${s} 入队准备开始 BFS`, 'info');
              while (q.length) {
                const u = q.shift(); order.push(u);
                snap(u, q, `弹出队首 ${u}（访问序：${order.join(' → ')}）`, 'cmp');
                for (const { to, idx } of adj[u] || []) {
                  if (!vis.has(to)) { vis.add(to); treeEdges.add(idx); q.push(to); }
                }
                snap(u, q, `扫描 ${u} 邻边，当前队列 [${q.join(', ')}]`, 'info');
              }
            } else {
              const st = [];
              const dfs = (u) => {
                vis.add(u); order.push(u); st.push(u);
                snap(u, st, `DFS 深入访问 ${u}（当前递归栈 [${st.join(' › ')}]）`, 'cmp');
                for (const { to, idx } of adj[u] || []) {
                  if (!vis.has(to)) { treeEdges.add(idx); dfs(to); }
                }
                st.pop();
              };
              dfs(s);
            }
            snap(null, [], `✅ 遍历完成！共访问 ${order.length}/${nodes.length} 个顶点：${order.join(' → ')}`, 'ok');
          } else {
            frames.push({ nodes, edges, dir, ns: {}, es: {}, order: [], front: [], note: '请输入有效边表', kind: 'info' });
          }

          const renderFrame = (f, st) => {
            st.innerHTML = `<div class="st-graph-box">${C.drawGraphSvg({ nodes: f.nodes, edges: f.edges, directed: f.dir, nodeStates: f.ns, edgeStates: f.es })}</div>
              <div class="vis-split2">
                <div class="vis-panel"><div class="vis-subhead">访问序列 (${f.order.length})</div><div class="vis-queue-pipe">${f.order.map((x) => `<span class="vis-q-node is-front">${C.esc(x)}</span>`).join('') || '<span class="st-muted">待开始</span>'}</div></div>
                <div class="vis-panel"><div class="vis-subhead">${trav === 'bfs' ? 'BFS 队列' : 'DFS 递归栈'}</div><div class="vis-queue-pipe">${f.front.map((x) => `<span class="vis-q-node">${C.esc(x)}</span>`).join('') || '<span class="st-muted">空</span>'}</div></div>
              </div>`;
          };

          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['idle', '未访问'], ['queue', '队列/栈中'], ['active', '当前处理'], ['done', '已访问 / 生成树边']], speedMs: 700 });
          else pl.setFrames(frames, 0);
        };

        box.querySelector('[data-pre]').addEventListener('change', (e) => {
          box.querySelector('[data-in]').value = PRESETS[e.target.value];
          box.querySelector('[data-dir]').checked = e.target.value === 'dag';
          rebuild();
        });
        box.querySelector('[data-in]').addEventListener('input', rebuild);
        box.querySelector('[data-s]').addEventListener('input', rebuild);
        box.querySelector('[data-dir]').addEventListener('change', rebuild);
        box.querySelector('[data-trav]').addEventListener('change', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'treevis', tab: 'visual', group: '图论与树', label: '二叉树与四大遍历步进动画',
      desc: '绘制 SVG 树形图并逐步高亮前序 / 中序 / 后序 / 层序遍历的每个访问瞬间',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:180px;">层序数组：<input data-in type="text" value="1 2 3 4 5 null 7 8 9" style="width:100%;"></label>
            <select data-ord><option value="pre">前序 (根-左-右)</option><option value="in">中序 (左-根-右)</option><option value="post">后序 (左-右-根)</option><option value="bfs">层序 (BFS 队列)</option></select>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const toks = box.querySelector('[data-in]').value.trim().split(/[\s,]+/).filter(Boolean).slice(0, 23);
          const root = buildTreeFromLevel(toks);
          const mode = box.querySelector('[data-ord]').value;
          const frames = [];
          const seq = [], doneIds = new Set();
          const snap = (cur, note, kind = 'info') => {
            const ns = {};
            doneIds.forEach((id) => { ns[id] = 'done'; });
            if (cur) ns[cur] = 'active';
            frames.push({ root, ns, seq: seq.slice(), note, kind });
          };
          snap(null, '准备按选定顺序遍历整棵二叉树', 'info');
          if (root) {
            const dfs = (u) => {
              if (!u) return;
              if (mode === 'pre') { seq.push(u.v); doneIds.add(u.id); snap(u.id, `访问根 ${u.v} → 再递归左、右子树`, 'cmp'); }
              dfs(u.l);
              if (mode === 'in') { seq.push(u.v); doneIds.add(u.id); snap(u.id, `左子树完毕，访问根 ${u.v} → 再进右子树`, 'cmp'); }
              dfs(u.r);
              if (mode === 'post') { seq.push(u.v); doneIds.add(u.id); snap(u.id, `左右子树皆完成，输出 ${u.v}`, 'cmp'); }
            };
            if (mode === 'bfs') {
              const q = [root];
              while (q.length) {
                const u = q.shift();
                seq.push(u.v); doneIds.add(u.id);
                snap(u.id, `队列弹出 ${u.v} 并将其左右孩子入队`, 'cmp');
                if (u.l) q.push(u.l);
                if (u.r) q.push(u.r);
              }
            } else {
              dfs(root);
            }
            snap(null, `✅ 遍历完成！完整序列：[ ${seq.join(' , ')} ]`, 'ok');
          }
          const renderFrame = (f, st) => {
            st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(f.root, { nodeStates: f.ns })}</div>
              <div class="vis-panel"><div class="vis-subhead">实时输出序列 (${f.seq.length})</div><div class="vis-queue-pipe">${f.seq.map((x, i) => `<span class="vis-q-node${i === f.seq.length - 1 ? ' is-front' : ''}">${C.esc(x)}</span>`).join('') || '<span class="st-muted">尚未访问</span>'}</div></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前访问节点'], ['done', '已输出节点']], speedMs: 650 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-in]').addEventListener('input', rebuild);
        box.querySelector('[data-ord]').addEventListener('change', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'bstvis', tab: 'visual', group: '图论与树', label: '二叉搜索树 (BST) 构造与查找动画',
      desc: '交互插入节点构树并逐步动画追踪查找路径，左小右大一目了然',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:190px;">插入序列：<input data-seq type="text" value="50 30 70 20 40 60 80 35" style="width:100%;"></label>
            <label>查找值：<input data-find type="number" value="35" style="width:78px;"></label>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const nums = parseNums(box.querySelector('[data-seq]').value, 15);
          const target = Number(box.querySelector('[data-find]').value);
          let nid = 1, root = null;
          const ins = (u, v) => {
            if (!u) return { id: 'b' + (nid++), v, l: null, r: null };
            if (v < u.v) u.l = ins(u.l, v);
            else if (v > u.v) u.r = ins(u.r, v);
            return u;
          };
          nums.forEach((x) => { root = ins(root, x); });
          const frames = [];
          const visited = new Set(), pathVals = [];
          let cur = root, found = false, steps = 0;
          frames.push({ root, ns: {}, pathVals: [], note: `准备在 BST 中查找目标 ${target}`, kind: 'info' });
          while (cur) {
            steps++;
            pathVals.push(cur.v);
            const ns = {};
            visited.forEach((id) => { ns[id] = 'dim'; });
            if (cur.v === target) {
              ns[cur.id] = 'done';
              found = true;
              frames.push({ root, ns, pathVals: pathVals.slice(), note: `✅ 第 ${steps} 次比较：${cur.v} == ${target}，成功命中！`, kind: 'ok' });
              break;
            }
            ns[cur.id] = 'active';
            const goLeft = target < cur.v;
            frames.push({ root, ns, pathVals: pathVals.slice(), note: `第 ${steps} 次比较：${target} ${goLeft ? '<' : '>'} ${cur.v}，转向${goLeft ? '左' : '右'}子树`, kind: 'cmp' });
            visited.add(cur.id);
            cur = goLeft ? cur.l : cur.r;
          }
          if (!found && root) {
            const ns = {};
            visited.forEach((id) => { ns[id] = 'reject'; });
            frames.push({ root, ns, pathVals: pathVals.slice(), note: `❌ 到达空指针，BST 中不存在 ${target}（共比较 ${steps} 次）`, kind: 'err' });
          }
          const ino = [];
          const getIn = (u) => { if (!u) return; getIn(u.l); ino.push(u.v); getIn(u.r); };
          getIn(root);
          const renderFrame = (f, st) => {
            st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(f.root, { nodeStates: f.ns })}</div>
              <div class="vis-panel"><div class="vis-subhead">中序遍历（永远严格有序）</div>${C.drawArrayHtml(ino)}</div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前比较'], ['done', '命中目标'], ['reject', '未找到']], speedMs: 720 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-seq]').addEventListener('input', rebuild);
        box.querySelector('[data-find]').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'heapvis', tab: 'visual', group: '图论与树', label: '二叉堆 (siftUp/siftDown) 动画模拟',
      desc: '交互 Push / Pop，逐交换步进演示上浮与下沉过程，树形与 1-based 数组实时联动',
      render(box) {
        const C = V();
        let heap = [52, 34, 41, 16, 25, 19, 12];
        let isMin = false;
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-mode><option value="max">大根堆 (max-heap)</option><option value="min">小根堆 (greater&lt;int&gt;)</option></select>
            <input data-val type="number" value="60" style="width:78px;">
            <button type="button" class="btn btn-sm btn-primary" data-push>Push 并演示上浮</button>
            <button type="button" class="btn btn-sm" data-pop>Pop 堆顶并演示下沉</button>
          </div>
          <div data-player></div>
        </div>`;

        const cmp = (a, b) => (isMin ? a < b : a > b);
        const mkTree = (arr, hlSet) => {
          const mk = (i) => (i >= arr.length ? null : { id: 'h' + i, v: arr[i], sub: `[${i + 1}]`, l: mk(2 * i + 1), r: mk(2 * i + 2) });
          const ns = {};
          (hlSet || []).forEach((i) => { ns['h' + i] = 'swap'; });
          if (arr.length && !(hlSet || []).includes(0)) ns.h0 = 'done';
          return { root: mk(0), ns };
        };
        const pHost = box.querySelector('[data-player]');
        const renderFrame = (f, st) => {
          const { root, ns } = mkTree(f.arr, f.hl);
          const as = {};
          (f.hl || []).forEach((i) => { as[i] = 'swap'; });
          if (f.arr.length && !as[0]) as[0] = 'done';
          st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(root, { nodeStates: ns })}</div>
            <div class="vis-panel"><div class="vis-subhead">底层 1-based 存储数组（父 i/2 · 左 2i · 右 2i+1）</div>${C.drawArrayHtml(f.arr, { states: as, subLabels: Object.fromEntries(f.arr.map((_, i) => [i, `[${i + 1}]`])) })}</div>`;
        };
        const pl = C.createPlayer(pHost, {
          frames: [{ arr: heap.slice(), hl: [0], note: '当前堆已就绪，点击 Push 或 Pop 观看上浮/下沉动画', kind: 'ok' }],
          renderFrame,
          legend: [['done', '堆顶 top()'], ['swap', '正在比较 / 交换节点']],
          speedMs: 650,
        });

        box.querySelector('[data-mode]').addEventListener('change', (e) => {
          isMin = e.target.value === 'min';
          const copy = heap.slice(); heap = [];
          copy.forEach((v) => {
            heap.push(v);
            let i = heap.length - 1;
            while (i > 0) { const p = (i - 1) >> 1; if (cmp(heap[i], heap[p])) { [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } else break; }
          });
          pl.setFrames([{ arr: heap.slice(), hl: [0], note: `已切换为${isMin ? '小根堆' : '大根堆'}`, kind: 'info' }], 0);
        });

        box.querySelector('[data-push]').addEventListener('click', () => {
          const v = Number(box.querySelector('[data-val]').value);
          if (!Number.isFinite(v) || heap.length >= 15) return;
          const frames = [];
          heap.push(v);
          let i = heap.length - 1;
          frames.push({ arr: heap.slice(), hl: [i], note: `末尾插入 ${v} (下标 [${i + 1}])，准备向上 siftUp`, kind: 'info' });
          while (i > 0) {
            const p = (i - 1) >> 1;
            frames.push({ arr: heap.slice(), hl: [i, p], note: `比较子 [${i + 1}]=${heap[i]} 与父 [${p + 1}]=${heap[p]}`, kind: 'cmp' });
            if (cmp(heap[i], heap[p])) {
              [heap[i], heap[p]] = [heap[p], heap[i]];
              frames.push({ arr: heap.slice(), hl: [i, p], note: `满足交换条件，${heap[p]} 上浮至 [${p + 1}]`, kind: 'swap' });
              i = p;
            } else break;
          }
          frames.push({ arr: heap.slice(), hl: [], note: `✅ 上浮完成，当前堆顶 top() = ${heap[0]}`, kind: 'ok' });
          pl.setFrames(frames, 0);
          box.querySelector('[data-vp="play"]').click();
        });

        box.querySelector('[data-pop]').addEventListener('click', () => {
          if (!heap.length) return;
          const frames = [];
          const oldTop = heap[0], last = heap.pop();
          if (!heap.length) {
            pl.setFrames([{ arr: [], hl: [], note: `已弹出最后一个元素 ${oldTop}`, kind: 'ok' }], 0);
            return;
          }
          heap[0] = last;
          frames.push({ arr: heap.slice(), hl: [0], note: `弹出堆顶 ${oldTop}，将末位 ${last} 移至堆顶，准备 siftDown`, kind: 'info' });
          let i = 0;
          while (true) {
            let best = i, l = 2 * i + 1, r = 2 * i + 2;
            if (l < heap.length && cmp(heap[l], heap[best])) best = l;
            if (r < heap.length && cmp(heap[r], heap[best])) best = r;
            if (best === i) break;
            frames.push({ arr: heap.slice(), hl: [i, best], note: `比较父 [${i + 1}]=${heap[i]} 与更优子 [${best + 1}]=${heap[best]}，准备下沉`, kind: 'cmp' });
            [heap[i], heap[best]] = [heap[best], heap[i]];
            frames.push({ arr: heap.slice(), hl: [i, best], note: `交换后 ${heap[i]} 升至 [${i + 1}]`, kind: 'swap' });
            i = best;
          }
          frames.push({ arr: heap.slice(), hl: [], note: `✅ 下沉完成，新堆顶 top() = ${heap[0]}`, kind: 'ok' });
          pl.setFrames(frames, 0);
          box.querySelector('[data-vp="play"]').click();
        });
        return () => pl.cleanup();
      },
    },

    {
      id: 'dsuvis', tab: 'visual', group: '图论与树', label: '并查集 (DSU) 森林与路径压缩可视化',
      desc: '按连通分量绘制多棵树森林，交互执行 Unite / Find 并对比路径压缩动画',
      render(box, kit) {
        const C = V();
        let fa = [0, 1, 2, 3, 4, 5, 6, 7, 8];
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>a:<input data-a type="number" min="1" max="8" value="1" style="width:54px;"></label>
            <label>b:<input data-b type="number" min="1" max="8" value="2" style="width:54px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-u>Unite(a,b)</button>
            <button type="button" class="btn btn-sm" data-find>Find(a) 路径压缩</button>
            <button type="button" class="btn btn-sm btn-ghost" data-rst>重置</button>
          </div>
          <div class="st-graph-box" data-svg></div>
          <div class="vis-panel" data-arr></div>
        </div>`;

        const rootOf = (x) => {
          let r = x;
          while (fa[r] !== r) r = fa[r];
          return r;
        };

        const draw = (hlSet = new Set(), note = '') => {
          const nodes = ['1', '2', '3', '4', '5', '6', '7', '8'];
          const children = {};
          nodes.forEach((n) => { children[n] = []; });
          const roots = [];
          for (let i = 1; i <= 8; i++) {
            if (fa[i] === i) roots.push(String(i));
            else children[String(fa[i])].push(String(i));
          }
          const mk = (id) => ({ id, v: id, sub: fa[Number(id)] === Number(id) ? '根' : `→${fa[Number(id)]}`, children: (children[id] || []).map(mk) });
          const forest = { id: 'root', v: 'DSU 森林', children: roots.map(mk) };
          const ns = { root: 'dim' };
          hlSet.forEach((id) => { ns[String(id)] = 'active'; });
          roots.forEach((r) => { if (!ns[r]) ns[r] = 'done'; });

          box.querySelector('[data-svg]').innerHTML = C.drawTreeSvg(forest, { nodeStates: ns, compact: true });
          box.querySelector('[data-arr]').innerHTML = `
            <div class="vis-subhead"><span>fa[] 父指针数组（连通分量 ${roots.length} 个）</span><span>${C.esc(note)}</span></div>
            ${C.drawArrayHtml(fa.slice(1), { subLabels: Object.fromEntries(nodes.map((n, i) => [i, `点${n}`])) })}`;
        };

        box.querySelector('[data-u]').addEventListener('click', () => {
          const a = Math.max(1, Math.min(8, Number(box.querySelector('[data-a]').value) | 0));
          const b = Math.max(1, Math.min(8, Number(box.querySelector('[data-b]').value) | 0));
          const ra = rootOf(a), rb = rootOf(b);
          if (ra !== rb) { fa[rb] = ra; draw(new Set([ra, rb]), `合并树根 ${rb} → ${ra}`); }
          else draw(new Set([a, b]), `${a} 与 ${b} 已在同一集合 (根 ${ra})`);
        });

        box.querySelector('[data-find]').addEventListener('click', () => {
          const a = Math.max(1, Math.min(8, Number(box.querySelector('[data-a]').value) | 0));
          const chain = [];
          let p = a;
          while (fa[p] !== p) { chain.push(p); p = fa[p]; }
          chain.forEach((x) => { fa[x] = p; });
          draw(new Set([a, p, ...chain]), chain.length ? `压缩 [${chain.join('→')}] 直连树根 ${p}` : `${a} 本身即为树根`);
        });

        box.querySelector('[data-rst]').addEventListener('click', () => {
          fa = [0, 1, 2, 3, 4, 5, 6, 7, 8];
          draw(new Set(), '已重置为 8 个独立单点树');
        });
        draw(new Set(), '点击 Unite(a,b) 合并两棵树，或 Find(a) 触发路径压缩');
      },
    },

    {
      id: 'dijkvis', tab: 'visual', group: '图论与树', label: 'Dijkstra 最短路松弛与优队动画',
      desc: '步进展示优先队列弹出最小 dist[u]、松弛邻边及最终最短路生成树',
      render(box) {
        const C = V();
        const nodes = ['1', '2', '3', '4', '5', '6'];
        const posMap = { 1: { x: 76, y: 135 }, 2: { x: 205, y: 58 }, 3: { x: 205, y: 212 }, 4: { x: 355, y: 58 }, 5: { x: 355, y: 212 }, 6: { x: 484, y: 135 } };
        const edges = [
          { u: '1', v: '2', w: 2 }, { u: '1', v: '3', w: 5 },
          { u: '2', v: '3', w: 1 }, { u: '2', v: '4', w: 6 },
          { u: '3', v: '4', w: 2 }, { u: '3', v: '5', w: 7 },
          { u: '4', v: '5', w: 1 }, { u: '4', v: '6', w: 4 }, { u: '5', v: '6', w: 2 },
        ];
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>源点：<select data-s>${nodes.map((u) => `<option value="${u}">${u} 号点</option>`).join('')}</select></label></div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const src = box.querySelector('[data-s]').value;
          const dist = {}, preEdge = {}, vis = new Set(), frames = [];
          nodes.forEach((u) => { dist[u] = Infinity; preEdge[u] = -1; });
          dist[src] = 0;

          const snap = (cur, tryEdge, note, kind = 'info') => {
            const ns = {}, es = {}, sub = {};
            nodes.forEach((u) => {
              if (vis.has(u)) ns[u] = 'done';
              else if (dist[u] < Infinity) ns[u] = 'queue';
              sub[u] = dist[u] === Infinity ? '∞' : `d=${dist[u]}`;
            });
            if (cur) ns[cur] = 'active';
            Object.values(preEdge).forEach((ei) => { if (ei >= 0) es[ei] = 'path'; });
            if (tryEdge >= 0) es[tryEdge] = 'active';
            const pq = nodes.filter((u) => !vis.has(u) && dist[u] < Infinity).sort((a, b) => dist[a] - dist[b]).map((u) => `${u}:${dist[u]}`);
            frames.push({ ns, es, sub, dist: { ...dist }, pq, note, kind });
          };

          snap(null, -1, `初始化源点 dist[${src}] = 0，其余点为 ∞`, 'info');
          for (let step = 0; step < nodes.length; step++) {
            let u = null;
            nodes.forEach((x) => { if (!vis.has(x) && (u === null || dist[x] < dist[u])) u = x; });
            if (!u || dist[u] === Infinity) break;
            vis.add(u);
            snap(u, -1, `从优队弹出最小距离顶点 ${u} (dist=${dist[u]})`, 'cmp');
            edges.forEach((e, idx) => {
              const v = e.u === u ? e.v : (e.v === u ? e.u : null);
              if (v && !vis.has(v)) {
                if (dist[u] + e.w < dist[v]) {
                  dist[v] = dist[u] + e.w; preEdge[v] = idx;
                  snap(u, idx, `松弛成功 (${u}→${v}, w=${e.w})：更新 dist[${v}] = ${dist[v]}`, 'swap');
                }
              }
            });
          }
          snap(null, -1, `✅ 全部顶点已确定最短路！绿边即最短路生成树`, 'ok');

          const renderFrame = (f, st) => {
            const dArr = nodes.map((u) => (f.dist[u] === Infinity ? '∞' : f.dist[u]));
            const dStates = {};
            nodes.forEach((u, i) => { if (f.ns[u] && f.ns[u] !== 'idle') dStates[i] = f.ns[u]; });
            st.innerHTML = `<div class="st-graph-box">${C.drawGraphSvg({ nodes, edges, posMap, nodeStates: f.ns, edgeStates: f.es, nodeSub: f.sub })}</div>
              <div class="vis-split2">
                <div class="vis-panel"><div class="vis-subhead">dist[] 实时距离表</div>${C.drawArrayHtml(dArr, { states: dStates, subLabels: Object.fromEntries(nodes.map((u, i) => [i, `点${u}`])) })}</div>
                <div class="vis-panel"><div class="vis-subhead">优先队列 (按 dist 升序)</div><div class="vis-queue-pipe">${f.pq.map((x, i) => `<span class="vis-q-node${i === 0 ? ' is-front' : ''}">${C.esc(x)}</span>`).join('') || '<span class="st-muted">空</span>'}</div></div>
              </div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前扩展点/松弛边'], ['queue', '候选中'], ['done', '已定型 / 最短路树']], speedMs: 680 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-s]').addEventListener('change', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'mstvis', tab: 'visual', group: '图论与树', label: 'Kruskal 最小生成树贪心选边动画',
      desc: '按边权升序审视每条候选边，以连通分量着色高亮绿色入选边与红色虚线成环跳过边',
      render(box) {
        const C = V();
        const nodes = ['1', '2', '3', '4', '5', '6'];
        const posMap = { 1: { x: 86, y: 135 }, 2: { x: 215, y: 54 }, 3: { x: 215, y: 216 }, 4: { x: 365, y: 54 }, 5: { x: 365, y: 216 }, 6: { x: 478, y: 135 } };
        const edges = [
          { u: '1', v: '2', w: 4 }, { u: '1', v: '3', w: 2 }, { u: '2', v: '3', w: 1 },
          { u: '2', v: '4', w: 5 }, { u: '3', v: '4', w: 3 }, { u: '3', v: '5', w: 6 },
          { u: '4', v: '5', w: 2 }, { u: '4', v: '6', w: 7 }, { u: '5', v: '6', w: 3 },
        ];
        const sorted = edges.map((e, i) => ({ ...e, i })).sort((a, b) => a.w - b.w);
        const fa = { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' };
        const find = (x) => (fa[x] === x ? x : (fa[x] = find(fa[x])));
        const chosen = new Set(), rejected = new Set();
        let total = 0;
        const frames = [];
        const snap = (curIdx, stepIdx, note, kind) => {
          const es = {}, grp = {};
          chosen.forEach((i) => { es[i] = 'mst'; });
          rejected.forEach((i) => { es[i] = 'reject'; });
          if (curIdx >= 0 && !chosen.has(curIdx) && !rejected.has(curIdx)) es[curIdx] = 'active';
          nodes.forEach((u) => { grp[u] = Number(find(u)); });
          frames.push({ es, grp, stepIdx, total, note, kind });
        };

        snap(-1, -1, '将所有 9 条边按权值从小到大排序，准备贪心选边', 'info');
        sorted.forEach((e, k) => {
          snap(e.i, k, `审视候选边 (${e.u}-${e.v}, w=${e.w})`, 'cmp');
          const ra = find(e.u), rb = find(e.v);
          if (ra !== rb) {
            fa[rb] = ra; chosen.add(e.i); total += e.w;
            snap(e.i, k, `✅ 两端分属不同集合，入选 MST！累计总权值 = ${total}`, 'ok');
          } else {
            rejected.add(e.i);
            snap(e.i, k, `❌ 两端同属根 ${ra}，若连边必成环，跳过！`, 'err');
          }
        });

        const pHost = document.createElement('div');
        box.innerHTML = '';
        box.appendChild(pHost);
        const pl = C.createPlayer(pHost, {
          frames,
          legend: [['active', '当前考察边'], ['mst', '已入选 MST 边'], ['reject', '成环跳过边(虚线)']],
          speedMs: 680,
          renderFrame(f, st) {
            const pills = sorted.map((e, k) => {
              const cls = f.es[e.i] === 'mst' ? ' is-front' : (f.es[e.i] === 'reject' ? ' is-reject' : '');
              return `<span class="vis-q-node${cls}" style="${k === f.stepIdx ? 'outline:2px solid #f59e0b;' : ''}">(${e.u}-${e.v}):${e.w}</span>`;
            }).join('');
            st.innerHTML = `<div class="vis-panel"><div class="vis-subhead"><span>边权升序候选队列</span><span>MST 总权值：${f.total}</span></div><div class="vis-queue-pipe">${pills}</div></div>
              <div class="st-graph-box">${C.drawGraphSvg({ nodes, edges, posMap, edgeStates: f.es, groupOf: f.grp })}</div>`;
          },
        });
        return () => pl.cleanup();
      },
    },

    {
      id: 'topovis', tab: 'visual', group: '图论与树', label: '拓扑排序 (Kahn 算法) 入度剥离动画',
      desc: '预设无环 DAG 与含环有向图，逐步展示零入度点入队出队与环检测高亮',
      render(box) {
        const C = V();
        const PRESETS = {
          dag: '1 2\n1 3\n2 4\n3 4\n4 5\n3 6\n6 5',
          cycle: '1 2\n2 3\n3 4\n4 2\n4 5',
        };
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-pre><option value="dag">正常有向无环图 (DAG)</option><option value="cycle">含环有向图 (演示判环)</option></select>
          </div>
          <textarea data-in rows="4">${PRESETS.dag}</textarea>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const { nodes, edges } = parseEdgeList(box.querySelector('[data-in]').value);
          const adj = {}, indeg = {};
          nodes.forEach((u) => { adj[u] = []; indeg[u] = 0; });
          edges.forEach((e, idx) => { if (adj[e.u]) { adj[e.u].push({ to: e.v, idx }); indeg[e.v] = (indeg[e.v] || 0) + 1; } });
          const deg = { ...indeg }, q = nodes.filter((u) => deg[u] === 0), ord = [], done = new Set(), frames = [];
          const snap = (cur, note, kind) => {
            const ns = {}, sub = {};
            nodes.forEach((u) => {
              if (done.has(u)) ns[u] = 'done';
              else if (q.includes(u)) ns[u] = 'queue';
              sub[u] = `in=${deg[u]}`;
            });
            if (cur) ns[cur] = 'active';
            frames.push({ ns, sub, q: q.slice(), ord: ord.slice(), deg: { ...deg }, note, kind });
          };
          snap(null, `统计初始入度：零入度点 [${q.join(', ') || '无'}] 入队`, 'info');
          while (q.length) {
            const u = q.shift(); done.add(u); ord.push(u);
            snap(u, `弹出零入度点 ${u}，删除其全部出边`, 'cmp');
            for (const { to } of adj[u] || []) {
              deg[to]--;
              if (deg[to] === 0) q.push(to);
            }
            snap(u, `邻接点入度减 1，当前队列 [${q.join(', ') || '空'}]`, 'info');
          }
          if (ord.length === nodes.length) snap(null, `✅ 拓扑排序成功：[ ${ord.join(' → ')} ]`, 'ok');
          else {
            const ns = {}, sub = {};
            nodes.forEach((u) => { ns[u] = done.has(u) ? 'done' : 'reject'; sub[u] = `in=${deg[u]}`; });
            frames.push({ ns, sub, q: [], ord: ord.slice(), deg: { ...deg }, note: `❌ 发现有向环！红标节点入度永远无法降为 0`, kind: 'err' });
          }

          const renderFrame = (f, st) => {
            st.innerHTML = `<div class="st-graph-box">${C.drawGraphSvg({ nodes, edges, directed: true, nodeStates: f.ns, nodeSub: f.sub })}</div>
              <div class="vis-split2">
                <div class="vis-panel"><div class="vis-subhead">零入度队列</div><div class="vis-queue-pipe">${f.q.map((x) => `<span class="vis-q-node">${C.esc(x)}</span>`).join('') || '<span class="st-muted">空</span>'}</div></div>
                <div class="vis-panel"><div class="vis-subhead">已排出拓扑序 (${f.ord.length}/${nodes.length})</div><div class="vis-queue-pipe">${f.ord.map((x) => `<span class="vis-q-node is-front">${C.esc(x)}</span>`).join('') || '<span class="st-muted">待排出</span>'}</div></div>
              </div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['queue', '入度=0 在队中'], ['active', '当前剥离点'], ['done', '已排出'], ['reject', '死锁环节点']], speedMs: 680 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-pre]').addEventListener('change', (e) => { box.querySelector('[data-in]').value = PRESETS[e.target.value]; rebuild(); });
        box.querySelector('[data-in]').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    // ══════════════════════════════════════════════════════════════════════════
    // 分组 B：排序、指针、栈队与编码可视化 (8)
    // ══════════════════════════════════════════════════════════════════════════
    {
      id: 'sortvis', tab: 'visual', group: '排序与查找', label: '五大经典排序 SVG 五色语义动画',
      desc: '冒泡 / 选择 / 插入 / 希尔 / 快速排序统一播放器控制，区分比较/交换/基准/已归位四色语义',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-algo><option value="bubble">冒泡排序 O(n²)</option><option value="select">选择排序 O(n²)</option><option value="insert">插入排序 O(n²)</option><option value="shell">希尔排序 (增量)</option><option value="quick">快速排序 O(n log n)</option></select>
            <select data-pre><option value="38,12,54,7,29,66,18,45">随机序列</option><option value="90,78,65,52,41,30,18,9">完全逆序 (最坏)</option><option value="12,18,29,25,38,45,66,54">近乎有序</option></select>
            <input data-arr type="text" value="38, 12, 54, 7, 29, 66, 18, 45" style="flex:1;min-width:160px;">
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const raw = parseNums(box.querySelector('[data-arr]').value, 14);
          const a = raw.length >= 2 ? raw : [38, 12, 54, 7, 29, 66, 18, 45];
          const algo = box.querySelector('[data-algo]').value;
          const frames = [{ arr: a.slice(), states: {}, note: '初始待排数组，点击播放观看过程', kind: 'info' }];
          const done = new Set();
          let cmp = 0, swp = 0;
          const push = (stMap, note, kind = 'info') => {
            const st = {};
            done.forEach((k) => { st[k] = 'done'; });
            Object.assign(st, stMap);
            frames.push({ arr: a.slice(), states: st, note, kind });
          };
          if (algo === 'bubble') {
            for (let i = 0; i < a.length; i++) {
              for (let j = 0; j + 1 < a.length - i; j++) {
                cmp++;
                push({ [j]: 'cmp', [j + 1]: 'cmp' }, `比较 a[${j}]=${a[j]} 与 a[${j + 1}]=${a[j + 1]}`, 'cmp');
                if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; swp++; push({ [j]: 'swap', [j + 1]: 'swap' }, `逆序交换！${a[j]} ↔ ${a[j + 1]}`, 'swap'); }
              }
              done.add(a.length - 1 - i);
            }
          } else if (algo === 'select') {
            for (let i = 0; i < a.length - 1; i++) {
              let m = i;
              for (let j = i + 1; j < a.length; j++) { cmp++; push({ [m]: 'pivot', [j]: 'cmp' }, `打擂台：当前最小 a[${m}]=${a[m]} vs a[${j}]=${a[j]}`, 'cmp'); if (a[j] < a[m]) m = j; }
              if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; swp++; push({ [i]: 'swap', [m]: 'swap' }, `第 ${i + 1} 轮最小值 ${a[i]} 归位下标 ${i}`, 'swap'); }
              done.add(i);
            }
            done.add(a.length - 1);
          } else if (algo === 'insert') {
            done.add(0);
            for (let i = 1; i < a.length; i++) {
              let j = i;
              while (j > 0 && (++cmp, a[j - 1] > a[j])) {
                [a[j - 1], a[j]] = [a[j], a[j - 1]]; swp++;
                push({ [j - 1]: 'swap', [j]: 'cmp' }, `将 ${a[j - 1]} 向左插入有序区`, 'swap');
                j--;
              }
              done.add(i);
            }
          } else if (algo === 'shell') {
            for (let gap = a.length >> 1; gap > 0; gap >>= 1) {
              for (let i = gap; i < a.length; i++) {
                let j = i;
                while (j >= gap && (++cmp, a[j - gap] > a[j])) {
                  [a[j - gap], a[j]] = [a[j], a[j - gap]]; swp++;
                  push({ [j - gap]: 'swap', [j]: 'cmp' }, `增量 gap=${gap}：跨步交换 a[${j - gap}] ↔ a[${j}]`, 'swap');
                  j -= gap;
                }
              }
            }
          } else {
            const qs = (l, r) => {
              if (l > r) return;
              if (l === r) { done.add(l); return; }
              const piv = a[r]; let i = l;
              for (let j = l; j < r; j++) {
                cmp++;
                push({ [r]: 'pivot', [j]: 'cmp', [i]: 'queue' }, `以 a[${r}]=${piv} 为基准扫描 a[${j}]=${a[j]}`, 'cmp');
                if (a[j] < piv) { if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; swp++; push({ [r]: 'pivot', [i]: 'swap', [j]: 'swap' }, `${a[i]} < ${piv}，换至左侧下标 ${i}`, 'swap'); } i++; }
              }
              [a[i], a[r]] = [a[r], a[i]]; swp++;
              done.add(i);
              push({ [i]: 'done' }, `基准 ${piv} 彻底归位下标 ${i}`, 'ok');
              qs(l, i - 1); qs(i + 1, r);
            };
            qs(0, a.length - 1);
          }
          const finalSt = Object.fromEntries(a.map((_, i) => [i, 'done']));
          frames.push({ arr: a.slice(), states: finalSt, note: `✅ 排序完成！累计比较 ${cmp} 次 · 交换 ${swp} 次`, kind: 'ok' });

          const renderFrame = (f, st) => { st.innerHTML = C.drawBarsSvg(f.arr, { states: f.states }); };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['cmp', '正在比较'], ['swap', '发生交换'], ['pivot', '基准 / 最值'], ['done', '已归位有序']], speedMs: 360 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-algo]').addEventListener('change', rebuild);
        box.querySelector('[data-pre]').addEventListener('change', (e) => { box.querySelector('[data-arr]').value = e.target.value; rebuild(); });
        box.querySelector('[data-arr]').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'mergevis', tab: 'visual', group: '排序与查找', label: '归并排序分治树与逆序对动画',
      desc: '上方展示完整分治递归树并高亮当前区间，下方双指针合并左右有序段并实时统计逆序对',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <label>数组 (最多 10 项)：<input data-in type="text" value="5 2 8 1 4 7 3 6" style="width:240px;"></label>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const init = parseNums(box.querySelector('[data-in]').value, 10);
          const a = init.length >= 2 ? init : [5, 2, 8, 1, 4, 7, 3, 6];
          let nid = 1;
          const buildSegTree = (l, r) => {
            const id = `m_${l}_${r}_${nid++}`;
            if (l === r) return { id, v: `${a[l]}`, l: null, r: null, range: [l, r] };
            const m = (l + r) >> 1;
            return { id, v: `[${l}..${r}]`, l: buildSegTree(l, m), r: buildSegTree(m + 1, r), range: [l, r] };
          };
          const treeRoot = buildSegTree(0, a.length - 1);
          const frames = [{ arr: a.slice(), hlRange: null, left: [], right: [], merged: [], inv: 0, activeRange: '', note: '初始序列，准备自顶向下递归拆分、自底向上归并', kind: 'info' }];
          let inv = 0;

          const work = a.slice();
          const ms = (l, r, node) => {
            if (l >= r) return;
            const m = (l + r) >> 1;
            ms(l, m, node.l); ms(m + 1, r, node.r);
            const left = work.slice(l, m + 1), right = work.slice(m + 1, r + 1);
            let i = 0, j = 0, k = l, add = 0;
            const merged = [];
            while (i < left.length && j < right.length) {
              if (left[i] <= right[j]) { work[k++] = left[i]; merged.push(left[i++]); }
              else { add += left.length - i; inv += left.length - i; work[k++] = right[j]; merged.push(right[j++]); }
            }
            while (i < left.length) { work[k++] = left[i]; merged.push(left[i++]); }
            while (j < right.length) { work[k++] = right[j]; merged.push(right[j++]); }
            node.v = `[${merged.join(',')}]`;
            frames.push({
              arr: work.slice(), hlRange: [l, r], left, right, merged, inv, activeNodeId: node.id,
              note: `归并 [${l}..${m}] 与 [${m + 1}..${r}] → 新增逆序对 +${add}（累计 ${inv} 对）`, kind: add > 0 ? 'swap' : 'ok',
            });
          };
          ms(0, a.length - 1, treeRoot);
          frames.push({ arr: work.slice(), hlRange: [0, a.length - 1], left: [], right: [], merged: work.slice(), inv, activeNodeId: treeRoot.id, note: `✅ 归并排序完成！全局逆序对总数 = ${inv}`, kind: 'ok' });

          const renderFrame = (f, st) => {
            const as = {};
            if (f.hlRange) for (let p = f.hlRange[0]; p <= f.hlRange[1]; p++) as[p] = 'done';
            const ns = {};
            if (f.activeNodeId) ns[f.activeNodeId] = 'active';
            st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(treeRoot, { nodeStates: ns, compact: true })}</div>
              <div class="vis-panel"><div class="vis-subhead"><span>当前完整数组状态</span><span>累计逆序对：${f.inv}</span></div>${C.drawArrayHtml(f.arr, { states: as })}</div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '正在合并区间'], ['done', '合并完毕区间']], speedMs: 780 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-in]').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'countsortvis', tab: 'visual', group: '排序与查找', label: '计数 / 桶排序两阶段动画',
      desc: '阶段 1 逐个扫描输入投入桶柱 cnt[v]，阶段 2 按桶频次展开写回有序数组',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <label>0~12 内整数：<input data-in type="text" value="4 2 2 8 3 3 1 5 4 2" style="width:240px;"></label>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = parseNums(box.querySelector('input').value, 16).filter((x) => Number.isInteger(x) && x >= 0 && x <= 12);
          const maxV = Math.max(0, ...a);
          const cnt = Array(maxV + 1).fill(0), res = [];
          const frames = [{ scanIdx: -1, cnt: cnt.slice(), res: [], hlBucket: -1, note: `阶段 1：准备开辟大小为 ${maxV + 1} 的值域桶 cnt[]`, kind: 'info' }];
          a.forEach((v, i) => {
            cnt[v]++;
            frames.push({ scanIdx: i, cnt: cnt.slice(), res: [], hlBucket: v, note: `扫描 a[${i}]=${v}，投入桶 cnt[${v}] → 频次变为 ${cnt[v]}`, kind: 'cmp' });
          });
          for (let v = 0; v <= maxV; v++) {
            if (!cnt[v]) continue;
            for (let k = 0; k < cnt[v]; k++) res.push(v);
            frames.push({ scanIdx: a.length, cnt: cnt.slice(), res: res.slice(), hlBucket: v, note: `阶段 2：按桶输出 ${cnt[v]} 个 ${v} 到结果序列`, kind: 'ok' });
          }
          const renderFrame = (f, st) => {
            const as = {};
            if (f.scanIdx >= 0 && f.scanIdx < a.length) as[f.scanIdx] = 'active';
            const bs = {};
            if (f.hlBucket >= 0) bs[f.hlBucket] = f.scanIdx >= a.length ? 'done' : 'swap';
            st.innerHTML = `<div class="vis-panel"><div class="vis-subhead">原始输入数组</div>${C.drawArrayHtml(a, { states: as, pointers: f.scanIdx >= 0 && f.scanIdx < a.length ? { [f.scanIdx]: '扫描' } : {} })}</div>
              ${C.drawBarsSvg(f.cnt, { states: bs, labels: f.cnt.map((_, v) => `桶${v}`) })}
              <div class="vis-panel"><div class="vis-subhead">阶段 2 展开有序数组 (${f.res.length}/${a.length})</div>${C.drawArrayHtml(f.res, { states: Object.fromEntries(f.res.map((_, i) => [i, 'done'])) })}</div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '正在扫描'], ['swap', '投入桶计数+1'], ['done', '写回结果']], speedMs: 420 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('input').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'bsvis', tab: 'visual', group: '排序与查找', label: '二分查找 L/Mid/R 区间收缩动画',
      desc: '支持精确查找、lower_bound (首个 ≥x) 与 upper_bound (首个 >x)，实时标注 L/Mid/R 指针',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:190px;">有序数组：<input data-a type="text" value="2 5 8 12 16 23 23 38 56 72 91" style="width:100%;"></label>
            <label>目标 x：<input data-t type="number" value="23" style="width:72px;"></label>
            <select data-m><option value="eq">精确查找 (== x)</option><option value="lb">lower_bound (首个 ≥ x)</option><option value="ub">upper_bound (首个 > x)</option></select>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = parseNums(box.querySelector('[data-a]').value, 16).sort((x, y) => x - y);
          const x = Number(box.querySelector('[data-t]').value);
          const mode = box.querySelector('[data-m]').value;
          const frames = [];
          if (mode === 'eq') {
            let l = 0, r = a.length - 1, found = -1;
            frames.push({ l, r, mid: -1, found: -1, note: `初始搜索区间 [${l}, ${r}]`, kind: 'info' });
            while (l <= r) {
              const mid = l + ((r - l) >> 1);
              frames.push({ l, r, mid, found: -1, note: `计算 mid=${mid}，比较 a[${mid}]=${a[mid]} 与目标 ${x}`, kind: 'cmp' });
              if (a[mid] === x) { found = mid; frames.push({ l, r, mid, found, note: `✅ 命中！a[${mid}] == ${x}`, kind: 'ok' }); break; }
              if (a[mid] < x) { l = mid + 1; frames.push({ l, r, mid: -1, found: -1, note: `${a[mid]} < ${x}，右移左边界 l = ${l}`, kind: 'info' }); }
              else { r = mid - 1; frames.push({ l, r, mid: -1, found: -1, note: `${a[mid]} > ${x}，左移右边界 r = ${r}`, kind: 'info' }); }
            }
            if (found < 0) frames.push({ l, r, mid: -1, found: -1, note: `❌ 未找到 ${x}，区间已交错`, kind: 'err' });
          } else {
            let l = 0, r = a.length;
            frames.push({ l, r: r - 1, mid: -1, found: -1, note: `左闭右开区间 [${l}, ${r}) 准备二分答案`, kind: 'info' });
            while (l < r) {
              const mid = l + ((r - l) >> 1);
              const ok = mode === 'lb' ? a[mid] >= x : a[mid] > x;
              frames.push({ l, r: r - 1, mid, found: -1, note: `mid=${mid} (a[mid]=${a[mid]}) ${ok ? '满足条件，收缩 r=mid' : '不满足，收缩 l=mid+1'}`, kind: 'cmp' });
              if (ok) r = mid; else l = mid + 1;
            }
            frames.push({ l, r: l, mid: l, found: l, note: l < a.length ? `✅ 答案下标 = ${l}（值 a[${l}]=${a[l]}）` : `✅ 所有元素均不满足，返回末尾 ${a.length}`, kind: 'ok' });
          }
          const renderFrame = (f, st) => {
            const states = {}, ptrs = {};
            a.forEach((_, i) => {
              if (i === f.found) states[i] = 'done';
              else if (i === f.mid) states[i] = 'active';
              else if (i < f.l || i > f.r) states[i] = 'dim';
              else states[i] = 'queue';
            });
            const addP = (i, txt) => { if (i >= 0 && i < a.length) (ptrs[i] = ptrs[i] || []).push(txt); };
            addP(f.l, 'L'); addP(f.mid, 'Mid'); addP(f.r, 'R');
            st.innerHTML = `<div class="vis-panel">${C.drawArrayHtml(a, { states, pointers: ptrs })}</div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['queue', '当前活跃区间 [L..R]'], ['active', '检查中点 Mid'], ['done', '最终命中/边界'], ['dim', '已排除区间']], speedMs: 720 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input, select').forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'twoptrvis', tab: 'visual', group: '排序与查找', label: '双指针滑动窗口弹性区间动画',
      desc: '可视化左右指针 [L..R] 扩张与收缩全过程，实时追踪窗口和与最短满足长度',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:170px;">正整数数组：<input data-a type="text" value="2 3 1 2 4 3 1 5" style="width:100%;"></label>
            <label>目标和 S ≥ <input data-s type="number" value="7" style="width:68px;"></label>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = parseNums(box.querySelector('[data-a]').value, 14);
          const S = Number(box.querySelector('[data-s]').value) || 7;
          let l = 0, sum = 0, bestLen = Infinity, bestRange = null;
          const frames = [{ l: 0, r: -1, sum: 0, bestLen, bestRange, note: `目标：找到总和 ≥ ${S} 的最短连续子数组`, kind: 'info' }];
          for (let r = 0; r < a.length; r++) {
            sum += a[r];
            frames.push({ l, r, sum, bestLen, bestRange, note: `右指针 R→${r} 纳入 ${a[r]}，窗口和 = ${sum}`, kind: sum >= S ? 'cmp' : 'info' });
            while (sum >= S && l <= r) {
              if (r - l + 1 < bestLen) { bestLen = r - l + 1; bestRange = [l, r]; }
              frames.push({ l, r, sum, bestLen, bestRange: bestRange.slice(), note: `✅ 窗口 [${l}..${r}] 和=${sum} ≥ ${S}，更新最短长=${bestLen}，准备左缩 L`, kind: 'ok' });
              sum -= a[l++];
            }
          }
          const renderFrame = (f, st) => {
            const states = {}, ptrs = {};
            a.forEach((_, i) => {
              if (f.bestRange && i >= f.bestRange[0] && i <= f.bestRange[1] && f.r === a.length - 1 && f.sum < S) states[i] = 'done';
              else if (i >= f.l && i <= f.r) states[i] = f.sum >= S ? 'done' : 'queue';
            });
            if (f.l < a.length) (ptrs[f.l] = ptrs[f.l] || []).push('L');
            if (f.r >= 0 && f.r < a.length) (ptrs[f.r] = ptrs[f.r] || []).push('R');
            st.innerHTML = `<div class="vis-panel">
              <div class="vis-subhead"><span>当前窗口和：${f.sum} / 目标 ${S}</span><span>历史最短：${f.bestLen === Infinity ? '未达成' : `${f.bestLen} ([${f.bestRange.join('..')}])`}</span></div>
              ${C.drawArrayHtml(a, { states, pointers: ptrs })}
            </div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['queue', '当前窗口 [L..R]'], ['done', '满足条件窗口']], speedMs: 650 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input').forEach((el) => el.addEventListener('input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'monostackvis', tab: 'visual', group: '排序与查找', label: '单调栈 (下一更大元素) 玻璃栈筒动画',
      desc: '上方扫描原数组，下方竖向玻璃栈筒实时入栈/批量弹栈并填写 ans[] 结果数组',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <label>数组：<input data-a type="text" value="2 1 5 6 2 3 8" style="width:240px;"></label>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = parseNums(box.querySelector('input').value, 12);
          const ans = Array(a.length).fill('?');
          const st = [], frames = [{ cur: -1, st: [], ans: ans.slice(), popped: [], note: '维护单调递减栈（下标），准备找右侧首个更大值', kind: 'info' }];
          for (let i = 0; i < a.length; i++) {
            const popped = [];
            while (st.length && a[i] > a[st[st.length - 1]]) {
              const top = st.pop(); ans[top] = a[i]; popped.push(top);
              frames.push({ cur: i, st: st.slice(), ans: ans.slice(), popped: popped.slice(), note: `${a[i]} > 栈顶 a[${top}]=${a[top]} → 弹栈并结算 ans[${top}] = ${a[i]}！`, kind: 'swap' });
            }
            st.push(i);
            frames.push({ cur: i, st: st.slice(), ans: ans.slice(), popped: [], note: `下标 ${i} (值 ${a[i]}) 压入栈顶`, kind: 'cmp' });
          }
          st.forEach((k) => { ans[k] = -1; });
          frames.push({ cur: a.length, st: st.slice(), ans: ans.slice(), popped: [], note: `✅ 扫描结束！栈内剩余元素右侧无更大值，设为 -1`, kind: 'ok' });

          const renderFrame = (f, container) => {
            const inStates = {}, outStates = {};
            if (f.cur >= 0 && f.cur < a.length) inStates[f.cur] = 'active';
            f.popped.forEach((p) => { inStates[p] = 'done'; outStates[p] = 'done'; });
            f.ans.forEach((v, i) => { if (v !== '?' && v !== -1 && !outStates[i]) outStates[i] = 'queue'; });
            container.innerHTML = `<div class="vis-panel"><div class="vis-subhead">扫描数组与结果 ans[]</div>
              ${C.drawArrayHtml(a, { states: inStates, pointers: f.cur >= 0 && f.cur < a.length ? { [f.cur]: 'i' } : {} })}
              ${C.drawArrayHtml(f.ans, { states: outStates, subLabels: Object.fromEntries(f.ans.map((_, i) => [i, 'ans'])) })}</div>
              <div class="vis-panel"><div class="vis-subhead">单调递减栈 (底部 → 顶部)</div>
                <div class="vis-stack-box">${f.st.map((idx, si) => `<div class="vis-stack-item${si === f.st.length - 1 ? ' is-top' : ''}">a[${idx}] = ${a[idx]}</div>`).join('') || '<span class="st-muted" style="text-align:center;">栈空</span>'}</div>
              </div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前入栈值'], ['swap', '弹栈结算'], ['queue', '已求得结果']], speedMs: 650 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('input').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'monoqvis', tab: 'visual', group: '排序与查找', label: '单调队列滑动窗口最值管道动画',
      desc: 'O(n) 维护双端队列单调递减性：可视化队头过期淘汰与队尾碾压淘汰',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:170px;">数组：<input data-a type="text" value="1 3 -1 -3 5 3 6 7" style="width:100%;"></label>
            <label>窗长 K：<input data-k type="number" min="1" max="8" value="3" style="width:62px;"></label>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = parseNums(box.querySelector('[data-a]').value, 14);
          const k = Math.max(1, Math.min(a.length || 1, Number(box.querySelector('[data-k]').value) | 0));
          const dq = [], res = [], frames = [{ i: -1, dq: [], res: [], kicked: null, note: `窗口大小 K = ${k}，队列始终保持下标对应值单调递减`, kind: 'info' }];
          for (let i = 0; i < a.length; i++) {
            while (dq.length && dq[0] <= i - k) {
              const out = dq.shift();
              frames.push({ i, dq: dq.slice(), res: res.slice(), kicked: { idx: out, reason: '队头过期出窗' }, note: `下标 ${out} 已滑出窗口 [${i - k + 1}..${i}]，从队头移出`, kind: 'err' });
            }
            while (dq.length && a[dq[dq.length - 1]] <= a[i]) {
              const out = dq.pop();
              frames.push({ i, dq: dq.slice(), res: res.slice(), kicked: { idx: out, reason: '队尾不如新值大' }, note: `a[${i}]=${a[i]} ≥ a[${out}]=${a[out]}，队尾永远没机会做最值，淘汰！`, kind: 'swap' });
            }
            dq.push(i);
            if (i >= k - 1) res.push(a[dq[0]]);
            frames.push({ i, dq: dq.slice(), res: res.slice(), kicked: null, note: i >= k - 1 ? `✅ 窗口 [${i - k + 1}..${i}] 队头即最大值：${a[dq[0]]}` : `窗口尚未填满 (${i + 1}/${k})`, kind: i >= k - 1 ? 'ok' : 'info' });
          }
          const renderFrame = (f, container) => {
            const winL = Math.max(0, f.i - k + 1), winR = f.i;
            const states = {}, ptrs = {};
            a.forEach((_, idx) => {
              if (idx === f.i) states[idx] = 'active';
              else if (f.i >= 0 && idx >= winL && idx <= winR) states[idx] = idx === f.dq[0] ? 'done' : 'queue';
            });
            if (f.i >= 0) { if (winL < a.length) ptrs[winL] = ['L']; (ptrs[winR] = ptrs[winR] || []).push('R'); }
            const qHtml = f.dq.map((idx, qi) => `<span class="vis-q-node${qi === 0 ? ' is-front' : ''}">[${idx}]:${a[idx]}</span>`).join('')
              + (f.kicked ? `<span class="vis-q-node is-reject">[${f.kicked.idx}]:${a[f.kicked.idx]}</span>` : '');
            container.innerHTML = `<div class="vis-panel"><div class="vis-subhead">当前滑动窗口 [${f.i >= 0 ? `${winL}..${winR}` : '-'}]</div>${C.drawArrayHtml(a, { states, pointers: ptrs })}</div>
              <div class="vis-panel"><div class="vis-subhead"><span>双端单调队列 (队头最值 → 队尾)</span><span>已输出最值：[${f.res.join(', ')}]</span></div><div class="vis-queue-pipe">${qHtml || '<span class="st-muted">空</span>'}</div></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['done', '队头最大值'], ['queue', '当前窗口内'], ['active', '新扫描元素'], ['reject', '被淘汰节点']], speedMs: 650 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input').forEach((el) => el.addEventListener('input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'huffmanvis', tab: 'visual', group: '排序与查找', label: '哈夫曼树贪心合并与 0/1 编码动画',
      desc: '逐步演示优先队列每次取出最小两权合并成树，SVG 标注 0/1 分支编码与 WPL 推算',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <label>字符:权值：<input data-in type="text" value="A:5 B:9 C:12 D:13 E:16 F:45" style="width:280px;"></label>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          let nid = 1;
          const items = box.querySelector('input').value.trim().split(/\s+/).map((x) => x.split(':')).filter((p) => p.length === 2 && Number(p[1]) > 0)
            .map(([ch, w]) => ({ id: 'hf' + (nid++), v: `${ch}:${w}`, ch, w: Number(w), l: null, r: null }));
          if (items.length < 2) { pHost.innerHTML = '<p class="st-empty">请输入至少 2 组 字符:权值</p>'; return; }
          const pq = items.slice(), frames = [];
          const cloneTree = (u) => (!u ? null : { id: u.id, v: u.v, ch: u.ch, w: u.w, l: cloneTree(u.l), r: cloneTree(u.r) });
          const mkForest = (list, hlA, hlB) => {
            const root = list.length === 1 ? cloneTree(list[0]) : { id: 'fRoot', v: `森林(${list.length})`, children: list.map(cloneTree) };
            const ns = { fRoot: 'dim' };
            if (hlA) ns[hlA] = 'active';
            if (hlB) ns[hlB] = 'active';
            return { root, ns };
          };
          frames.push({ ...mkForest(pq), wpl: 0, codes: [], note: `初始 ${pq.length} 个独立单节点森林`, kind: 'info' });
          let step = 0;
          while (pq.length > 1) {
            pq.sort((a, b) => a.w - b.w);
            const a = pq.shift(), b = pq.shift();
            frames.push({ ...mkForest([a, b, ...pq], a.id, b.id), wpl: 0, codes: [], note: `第 ${++step} 次合并：选最小两棵子树 ${a.v} 和 ${b.v}`, kind: 'cmp' });
            const nw = a.w + b.w;
            a.edgeLabel = '0'; b.edgeLabel = '1';
            const merged = { id: 'hf' + (nid++), v: String(nw), ch: null, w: nw, l: a, r: b };
            pq.push(merged);
            const stSnapshot = mkForest(pq, merged.id, null);
            stSnapshot.ns[merged.id] = 'done';
            frames.push({ ...stSnapshot, wpl: 0, codes: [], note: `合并生成新根 ${nw} (左0 / 右1)，放回队列`, kind: 'swap' });
          }
          const finalRoot = pq[0], codes = [];
          let wpl = 0;
          const dfs = (u, path) => {
            if (!u) return;
            if (u.ch) { codes.push([u.ch, u.w, path || '0']); wpl += u.w * (path.length || 1); return; }
            if (u.l) u.l.edgeLabel = '0';
            if (u.r) u.r.edgeLabel = '1';
            dfs(u.l, path + '0'); dfs(u.r, path + '1');
          };
          dfs(finalRoot, '');
          // Ensure edgeLabels exist on final frame
          const addLbl = (u) => { if (!u) return; if (u.l) { u.l.edgeLabel = '0'; addLbl(u.l); } if (u.r) { u.r.edgeLabel = '1'; addLbl(u.r); } };
          addLbl(finalRoot);
          frames.push({ root: finalRoot, ns: { [finalRoot.id]: 'done' }, wpl, codes, note: `✅ 哈夫曼树构建完成！最小带权路径长度 WPL = ${wpl}`, kind: 'ok' });

          const renderFrame = (f, st) => {
            const tbl = f.codes.length
              ? `<table class="st-mini-tbl"><thead><tr><th>字符</th><th>权值</th><th>前缀编码</th><th>贡献 w×len</th></tr></thead><tbody>${f.codes.map(([c, w, code]) => `<tr><td><b>${C.esc(c)}</b></td><td>${w}</td><td class="is-hl">${code}</td><td>${w}×${code.length}=${w * code.length}</td></tr>`).join('')}</tbody></table>`
              : '';
            st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(f.root, { nodeStates: f.ns })}</div>${tbl ? `<div class="vis-panel"><div class="vis-subhead"><span>最优前缀编码表</span><span>WPL = ${f.wpl}</span></div>${tbl}</div>` : ''}`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '本轮最小两节点'], ['done', '合并结果 / 树根']], speedMs: 750 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('input').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    // ══════════════════════════════════════════════════════════════════════════
    // 分组 C：搜索与动态规划动画可视化 (8)
    // ══════════════════════════════════════════════════════════════════════════
    {
      id: 'maze', tab: 'visual', group: '搜索与动态规划', label: '二维迷宫 BFS 波纹扩散动画画板',
      desc: '点击画墙/起终点/随机迷宫，动画演示 BFS 距离层层波纹推进与金色最短路回溯',
      render(box, kit) {
        const C = V();
        const R = 7, COLS = 11;
        let mode = 'wall', start = [0, 0], end = [6, 10];
        const walls = new Set(['1-2', '2-2', '3-2', '4-2', '3-3', '1-6', '2-6', '3-6', '4-6', '5-6', '2-8', '3-8']);
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;">
            <div class="st-inline-row">
              <button type="button" class="btn btn-sm is-on" data-m="wall">画/拆墙 (#)</button>
              <button type="button" class="btn btn-sm" data-m="start">起点 (S)</button>
              <button type="button" class="btn btn-sm" data-m="end">终点 (T)</button>
              <button type="button" class="btn btn-sm" data-rand>随机障碍</button>
              <button type="button" class="btn btn-sm" data-clr>清空</button>
            </div>
            <button type="button" class="btn btn-sm btn-primary" data-exp>导出 0/1</button>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;

        const rebuild = (jumpToLast = false) => {
          const dist = Array.from({ length: R }, () => Array(COLS).fill(-1));
          const prev = Array.from({ length: R }, () => Array(COLS).fill(null));
          const layers = {};
          const q = [start];
          dist[start[0]][start[1]] = 0;
          let maxD = 0, found = false;
          while (q.length) {
            const [x, y] = q.shift();
            const d = dist[x][y];
            (layers[d] = layers[d] || []).push(`${x}-${y}`);
            if (x === end[0] && y === end[1]) { found = true; maxD = d; break; }
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && nx < R && ny >= 0 && ny < COLS && !walls.has(`${nx}-${ny}`) && dist[nx][ny] === -1) {
                dist[nx][ny] = d + 1; maxD = Math.max(maxD, d + 1); prev[nx][ny] = [x, y]; q.push([nx, ny]);
              }
            }
          }
          const pathSet = new Set();
          if (found) { let cur = end; while (cur) { pathSet.add(`${cur[0]}-${cur[1]}`); cur = prev[cur[0]][cur[1]]; } }

          const frames = [];
          for (let d = 0; d <= maxD; d++) {
            const vis = new Set(), front = new Set(layers[d] || []);
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) {
              if (dist[r][c] >= 0 && dist[r][c] < d) vis.add(`${r}-${c}`);
            }
            frames.push({ vis, front, showPath: false, dist, note: `BFS 第 ${d} 层波纹扩展（当前前沿 ${front.size} 格）`, kind: 'cmp' });
          }
          if (found) {
            const vis = new Set();
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) if (dist[r][c] >= 0) vis.add(`${r}-${c}`);
            frames.push({ vis, front: new Set(), showPath: true, dist, note: `✅ 到达终点！回溯最短路径共 ${dist[end[0]][end[1]]} 步`, kind: 'ok' });
          } else {
            const vis = new Set();
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) if (dist[r][c] >= 0) vis.add(`${r}-${c}`);
            frames.push({ vis, front: new Set(), showPath: false, dist, note: '❌ 起点无法到达终点，请点击拆除障碍墙', kind: 'err' });
          }

          const renderFrame = (f, st) => {
            const cells = [];
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) {
              const k = `${r}-${c}`;
              let cls = 'st-maze-cell', txt = '';
              if (r === start[0] && c === start[1]) { cls += ' is-start'; txt = 'S'; }
              else if (r === end[0] && c === end[1]) { cls += ' is-end'; txt = 'T'; }
              else if (walls.has(k)) { cls += ' is-wall'; txt = '#'; }
              else if (f.showPath && pathSet.has(k)) { cls += ' is-path'; txt = String(f.dist[r][c]); }
              else if (f.front.has(k)) { cls += ' is-front'; txt = String(f.dist[r][c]); }
              else if (f.vis.has(k)) { cls += ' is-vis'; txt = String(f.dist[r][c]); }
              cells.push(`<button type="button" class="${cls}" data-cell="${r},${c}">${txt}</button>`);
            }
            st.innerHTML = `<div class="st-maze-grid" style="grid-template-columns:repeat(${COLS},minmax(26px,1fr));max-width:460px;">${cells.join('')}</div>`;
          };

          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前层波纹'], ['queue', '已扩散层'], ['done', '最短路径']], speedMs: 320 });
          else pl.setFrames(frames, jumpToLast ? frames.length - 1 : 0);
        };

        box.addEventListener('click', (e) => {
          const mb = e.target.closest('[data-m]');
          if (mb) { mode = mb.dataset.m; box.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('is-on', b === mb)); return; }
          if (e.target.closest('[data-clr]')) { walls.clear(); rebuild(true); return; }
          if (e.target.closest('[data-rand]')) {
            walls.clear();
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) {
              if ((r === start[0] && c === start[1]) || (r === end[0] && c === end[1])) continue;
              if (Math.random() < 0.28) walls.add(`${r}-${c}`);
            }
            rebuild(false); return;
          }
          if (e.target.closest('[data-exp]')) {
            const ls = [`${R} ${COLS}`];
            for (let r = 0; r < R; r++) ls.push(Array.from({ length: COLS }, (_, c) => (walls.has(`${r}-${c}`) ? '1' : '0')).join(' '));
            kit.copyText(ls.join('\n'), '已复制 0/1 迷宫矩阵'); return;
          }
          const cell = e.target.closest('[data-cell]');
          if (cell) {
            const [r, c] = cell.dataset.cell.split(',').map(Number), k = `${r}-${c}`;
            if (mode === 'start') { walls.delete(k); start = [r, c]; }
            else if (mode === 'end') { walls.delete(k); end = [r, c]; }
            else if (!(r === start[0] && c === start[1]) && !(r === end[0] && c === end[1])) {
              if (walls.has(k)) walls.delete(k); else walls.add(k);
            }
            rebuild(true);
          }
        });
        rebuild(true);
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'dfsgridvis', tab: 'visual', group: '搜索与动态规划', label: 'DFS 岛屿 Flood Fill 逐格染色动画',
      desc: '点击切换陆地/海洋，动画演示四方向深度优先漫水染色与多岛面积统计',
      render(box) {
        const C = V();
        const R = 6, COLS = 9;
        const land = new Set(['0-0', '0-1', '1-0', '1-3', '1-4', '2-4', '2-5', '3-7', '4-7', '4-8', '5-2', '5-3', '4-2']);
        const colors = ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6'];
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm" data-rand>随机生成海岛</button>
            <span class="st-muted" style="margin:0;">提示：点击网格任意格子可直接修改陆地/海洋</span>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = (jumpLast = false) => {
          const comp = {}, sizes = [], frames = [];
          let cid = 0;
          const dfs = (r, c, id) => {
            const k = `${r}-${c}`;
            if (r < 0 || r >= R || c < 0 || c >= COLS || !land.has(k) || comp[k]) return 0;
            comp[k] = id;
            frames.push({ comp: { ...comp }, cur: k, cid: id, sizes: sizes.slice(), note: `DFS 染色第 ${id} 号岛屿：(${r}, ${c})`, kind: 'cmp' });
            return 1 + dfs(r + 1, c, id) + dfs(r - 1, c, id) + dfs(r, c + 1, id) + dfs(r, c - 1, id);
          };
          frames.push({ comp: {}, cur: null, cid: 0, sizes: [], note: '扫描网格寻找未染色陆地格子，发现新岛即触发 Flood Fill', kind: 'info' });
          for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) {
            const k = `${r}-${c}`;
            if (land.has(k) && !comp[k]) { cid++; const sz = dfs(r, c, cid); sizes.push([cid, sz]); }
          }
          frames.push({ comp: { ...comp }, cur: null, cid, sizes: sizes.slice(), note: `✅ 搜索完毕！共发现 ${cid} 个岛屿 · 面积分别为 [${sizes.map((x) => x[1]).join(', ')}]`, kind: 'ok' });

          const renderFrame = (f, st) => {
            const html = [];
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) {
              const k = `${r}-${c}`, id = f.comp[k] || 0, isLand = land.has(k);
              let style = '';
              if (id) style = `background:${colors[(id - 1) % colors.length]};color:#fff;border-color:transparent;`;
              else if (isLand) style = 'background:rgba(148,163,184,0.42);';
              if (f.cur === k) style += 'outline:3px solid #fff;transform:scale(1.06);';
              html.push(`<button type="button" class="st-maze-cell" style="${style}" data-c="${k}">${id || (isLand ? '▲' : '')}</button>`);
            }
            const badges = f.sizes.map(([id, sz]) => `<span class="vis-q-node" style="background:${colors[(id - 1) % colors.length]}28;border-color:${colors[(id - 1) % colors.length]}">#${id} 面积=${sz}</span>`).join('');
            st.innerHTML = `<div class="st-maze-grid" style="grid-template-columns:repeat(${COLS},minmax(28px,1fr));max-width:400px;">${html.join('')}</div>
              <div class="vis-queue-pipe">${badges || '<span class="st-muted">待染色</span>'}</div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, speedMs: 180 });
          else pl.setFrames(frames, jumpLast ? frames.length - 1 : 0);
        };

        box.addEventListener('click', (e) => {
          if (e.target.closest('[data-rand]')) {
            land.clear();
            for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) if (Math.random() < 0.36) land.add(`${r}-${c}`);
            rebuild(false); return;
          }
          const b = e.target.closest('[data-c]');
          if (b) { const k = b.dataset.c; if (land.has(k)) land.delete(k); else land.add(k); rebuild(true); }
        });
        rebuild(true);
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'nqueensvis', tab: 'visual', group: '搜索与动态规划', label: 'N 皇后回溯与攻击射线可视化',
      desc: '支持回溯试探步进动画 + 点击棋盘皇后发射横/竖/双斜线冲突检查射线',
      render(box) {
        const C = V();
        let activeSolIdx = 0;
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>N (4~7)：<input data-n type="number" min="4" max="7" value="5" style="width:62px;"></label>
            <select data-mode><option value="trace">回溯试探过程动画</option><option value="sols">全部合法解逐个浏览</option></select>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null, curN = 5, hoverQueen = null;

        const rebuild = () => {
          curN = Math.max(4, Math.min(7, Number(box.querySelector('[data-n]').value) | 0));
          const mode = box.querySelector('[data-mode]').value;
          const sols = [], trace = [];
          const col = Array(curN).fill(false), d1 = Array(2 * curN).fill(false), d2 = Array(2 * curN).fill(false), pos = Array(curN).fill(-1);
          let foundFirst = false;

          const dfs = (r) => {
            if (r === curN) {
              sols.push(pos.slice());
              if (!foundFirst) {
                foundFirst = true;
                trace.push({ pos: pos.slice(), tryCell: null, atk: null, note: `✅ 成功摆满 ${curN} 行！找到合法解 (${pos.map((x) => x + 1).join(', ')})`, kind: 'ok' });
              }
              return;
            }
            for (let c = 0; c < curN; c++) {
              const conflict = col[c] || d1[r - c + curN] || d2[r + c];
              if (!foundFirst && trace.length < 90) {
                trace.push({
                  pos: pos.slice(),
                  tryCell: [r, c],
                  atk: conflict ? [r, c] : null,
                  note: conflict ? `行 ${r + 1} 列 ${c + 1} 受同列或对角线攻击，剪枝回退` : `在 (${r + 1}, ${c + 1}) 落子合法，继续下一行`,
                  kind: conflict ? 'err' : 'cmp',
                });
              }
              if (conflict) continue;
              col[c] = d1[r - c + curN] = d2[r + c] = true; pos[r] = c;
              dfs(r + 1);
              col[c] = d1[r - c + curN] = d2[r + c] = false; pos[r] = -1;
            }
          };
          dfs(0);
          hoverQueen = null;

          const frames = mode === 'trace'
            ? trace
            : sols.map((s, idx) => ({ pos: s, tryCell: null, atk: null, note: `第 ${idx + 1} / ${sols.length} 解（点击任意 ♛ 可亮出攻击射线）`, kind: 'ok' }));

          const renderFrame = (f, st) => {
            const cells = [];
            const refQ = hoverQueen || f.atk;
            for (let r = 0; r < curN; r++) for (let c = 0; c < curN; c++) {
              const hasQ = f.pos[r] === c;
              const isTry = f.tryCell && f.tryCell[0] === r && f.tryCell[1] === c;
              const isAtk = refQ && !(refQ[0] === r && refQ[1] === c) && (refQ[0] === r || refQ[1] === c || Math.abs(refQ[0] - r) === Math.abs(refQ[1] - c));
              const dark = (r + c) % 2 === 1;
              let cls = 'st-maze-cell';
              if (hasQ) cls += ' is-start';
              else if (isTry && f.atk) cls += ' is-end';
              else if (isTry) cls += ' is-front';
              else if (isAtk) cls += ' is-attack';
              const style = `${!hasQ && !isTry && !isAtk && dark ? 'opacity:.65;' : ''}display:grid;place-items:center;font-size:17px;`;
              cells.push(`<button type="button" class="${cls}" style="${style}" data-qc="${r},${c}">${hasQ ? '♛' : (isTry && f.atk ? '✕' : '')}</button>`);
            }
            st.innerHTML = `<div class="st-maze-grid" style="grid-template-columns:repeat(${curN},minmax(32px,44px));">${cells.join('')}</div>`;
          };

          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, speedMs: 260 });
          else pl.setFrames(frames, 0);
        };

        box.addEventListener('click', (e) => {
          const qc = e.target.closest('[data-qc]');
          if (qc) {
            const [r, c] = qc.dataset.qc.split(',').map(Number);
            hoverQueen = (hoverQueen && hoverQueen[0] === r && hoverQueen[1] === c) ? null : [r, c];
            if (pl) pl.go(Number(box.querySelector('.vis-scrubber').value));
          }
        });
        box.querySelector('[data-n]').addEventListener('input', rebuild);
        box.querySelector('[data-mode]').addEventListener('change', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'knapvis', tab: 'visual', group: '搜索与动态规划', label: '0-1 背包 DP 逐格转移与回溯动画',
      desc: '动画逐步填入二维 DP 矩阵，同时高亮「不选」与「选」双来源格并回溯选中物品',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>容量 W (1~10)：<input data-w type="number" min="1" max="10" value="7" style="width:62px;"></label>
            <label style="flex:1;min-width:190px;">物品 (重:价)：<input data-it type="text" value="2:3 3:4 4:5 5:8" style="width:100%;"></label>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const W = Math.max(1, Math.min(10, Number(box.querySelector('[data-w]').value) | 0));
          const items = box.querySelector('[data-it]').value.trim().split(/\s+/).map((x) => x.split(':').map(Number)).filter((p) => p.length === 2 && p[0] > 0 && p[1] >= 0).slice(0, 6);
          const n = items.length;
          const dp = Array.from({ length: n + 1 }, () => Array(W + 1).fill(0));
          const shown = Array.from({ length: n + 1 }, () => Array(W + 1).fill(null));
          for (let j = 0; j <= W; j++) shown[0][j] = 0;
          const frames = [{ dp: shown.map((r) => r.slice()), cur: null, src1: null, src2: null, path: new Set(), note: '第 0 行（无物品）初始化全为 0，准备逐物品填表', kind: 'info' }];

          for (let i = 1; i <= n; i++) {
            const [wi, vi] = items[i - 1];
            for (let j = 0; j <= W; j++) {
              if (j >= wi) {
                const keep = dp[i - 1][j], take = dp[i - 1][j - wi] + vi;
                dp[i][j] = Math.max(keep, take);
                shown[i][j] = dp[i][j];
                frames.push({
                  dp: shown.map((r) => r.slice()), cur: [i, j], src1: [i - 1, j], src2: [i - 1, j - wi], path: new Set(),
                  note: `dp[${i}][${j}] = max(不选 ${keep}, 选#${i}: ${dp[i - 1][j - wi]}+${vi}=${take}) = ${dp[i][j]}`, kind: take > keep ? 'ok' : 'cmp',
                });
              } else {
                dp[i][j] = dp[i - 1][j];
                shown[i][j] = dp[i][j];
                frames.push({
                  dp: shown.map((r) => r.slice()), cur: [i, j], src1: [i - 1, j], src2: null, path: new Set(),
                  note: `容量 ${j} < 重 ${wi} 装不下，直接继承 dp[${i - 1}][${j}] = ${dp[i][j]}`, kind: 'info',
                });
              }
            }
          }
          const path = new Set(), picked = [];
          let rem = W;
          for (let i = n; i >= 1; i--) {
            path.add(`${i}-${rem}`);
            if (dp[i][rem] !== dp[i - 1][rem]) { picked.push(`#${i}(w=${items[i - 1][0]},v=${items[i - 1][1]})`); rem -= items[i - 1][0]; }
          }
          path.add(`0-${rem}`);
          frames.push({ dp: shown.map((r) => r.slice()), cur: null, src1: null, src2: null, path, note: `✅ 回溯最优解：总价值 ${dp[n][W]} · 选中 [${picked.reverse().join(' + ') || '不选'}]`, kind: 'ok' });

          const eq = (p, r, c) => p && p[0] === r && p[1] === c;
          const renderFrame = (f, st) => {
            const th = '<tr><th>物品\\W</th>' + Array.from({ length: W + 1 }, (_, j) => `<th>${j}</th>`).join('') + '</tr>';
            const trs = f.dp.map((row, ri) => `<tr><th>${ri === 0 ? '无' : `#${ri}(${items[ri - 1][0]}:${items[ri - 1][1]})`}</th>${row.map((v, ci) => {
              let cls = '';
              if (eq(f.cur, ri, ci)) cls = 'is-cur';
              else if (eq(f.src2, ri, ci)) cls = 'is-src2';
              else if (eq(f.src1, ri, ci)) cls = 'is-src1';
              else if (f.path.has(`${ri}-${ci}`)) cls = 'is-path';
              return `<td class="${cls}">${v === null ? '·' : v}</td>`;
            }).join('')}</tr>`).join('');
            st.innerHTML = `<div class="st-table-scroll"><table class="st-mini-tbl vis-dp-tbl"><thead>${th}</thead><tbody>${trs}</tbody></table></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['done', '当前填格'], ['queue', '来源1(不选)'], ['active', '来源2(选物品)/最优路径']], speedMs: 280 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'lcsvis', tab: 'visual', group: '搜索与动态规划', label: 'LCS 二维 DP 填表与方向箭头回溯',
      desc: '逐格演示 ↖ 匹配+1 / ↑ / ← 状态转移并高亮最终公共子序列回溯链',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>串 A：<input data-a type="text" value="ABCBDAB" maxlength="9" style="width:140px;"></label>
            <label>串 B：<input data-b type="text" value="BDCABA" maxlength="9" style="width:140px;"></label>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = box.querySelector('[data-a]').value.slice(0, 9), b = box.querySelector('[data-b]').value.slice(0, 9);
          const n = a.length, m = b.length;
          const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
          const dir = Array.from({ length: n + 1 }, () => Array(m + 1).fill(''));
          const shown = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
          for (let i = 0; i <= n; i++) shown[i][0] = 0;
          for (let j = 0; j <= m; j++) shown[0][j] = 0;

          const frames = [{ dp: shown.map((r) => r.slice()), dir: dir.map((r) => r.slice()), cur: null, src: null, path: new Set(), lcs: '', note: '第 0 行与第 0 列空串边界均初始化为 0', kind: 'info' }];
          for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
            const match = a[i - 1] === b[j - 1];
            if (match) {
              dp[i][j] = dp[i - 1][j - 1] + 1; dir[i][j] = '↖';
              shown[i][j] = dp[i][j];
              frames.push({ dp: shown.map((r) => r.slice()), dir: dir.map((r) => r.slice()), cur: [i, j], src: [i - 1, j - 1], path: new Set(), lcs: '', note: `A[${i}]='${a[i - 1]}' == B[${j}]='${b[j - 1]}' 匹配！↖ +1 = ${dp[i][j]}`, kind: 'ok' });
            } else {
              const fromTop = dp[i - 1][j] >= dp[i][j - 1];
              dp[i][j] = fromTop ? dp[i - 1][j] : dp[i][j - 1]; dir[i][j] = fromTop ? '↑' : '←';
              shown[i][j] = dp[i][j];
              frames.push({ dp: shown.map((r) => r.slice()), dir: dir.map((r) => r.slice()), cur: [i, j], src: fromTop ? [i - 1, j] : [i, j - 1], path: new Set(), lcs: '', note: `'${a[i - 1]}' ≠ '${b[j - 1]}'，取 max(↑${dp[i - 1][j]}, ←${dp[i][j - 1]}) = ${dp[i][j]}`, kind: 'cmp' });
            }
          }
          const path = new Set();
          let i = n, j = m, lcs = '';
          while (i > 0 && j > 0) {
            path.add(`${i}-${j}`);
            if (a[i - 1] === b[j - 1]) { lcs = a[i - 1] + lcs; i--; j--; }
            else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
          }
          frames.push({ dp: shown.map((r) => r.slice()), dir, cur: null, src: null, path, lcs, note: `✅ 回溯完成！最长公共子序列长度 = ${dp[n][m]} · 结果 "${lcs}"`, kind: 'ok' });

          const eq = (p, r, c) => p && p[0] === r && p[1] === c;
          const renderFrame = (f, st) => {
            const th = '<tr><th></th><th>∅</th>' + Array.from(b).map((ch) => `<th>${C.esc(ch)}</th>`).join('') + '</tr>';
            const trs = f.dp.map((row, ri) => `<tr><th>${ri === 0 ? '∅' : C.esc(a[ri - 1])}</th>${row.map((v, ci) => {
              let cls = '';
              if (eq(f.cur, ri, ci)) cls = 'is-cur';
              else if (eq(f.src, ri, ci)) cls = 'is-src1';
              else if (f.path.has(`${ri}-${ci}`)) cls = 'is-path';
              const d = f.dir[ri][ci] || '';
              return `<td class="${cls}">${v === null ? '·' : `${d}${v}`}</td>`;
            }).join('')}</tr>`).join('');
            st.innerHTML = `<div class="st-table-scroll"><table class="st-mini-tbl vis-dp-tbl"><thead>${th}</thead><tbody>${trs}</tbody></table></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['done', '当前填格'], ['queue', '来源格'], ['active', '金色回溯链']], speedMs: 250 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input').forEach((el) => el.addEventListener('input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'lisvis', tab: 'visual', group: '搜索与动态规划', label: 'LIS 耐心排序扑克牌堆演进动画',
      desc: '直观把 O(n log n) tail[] 渲染成一列列扑克牌堆，展示二分查找首个 ≥x 的堆顶并叠放',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <label>数组：<input data-a type="text" value="10 9 2 5 3 7 101 18 6" style="width:260px;"></label>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const a = parseNums(box.querySelector('input').value, 14);
          const piles = [], frames = [{ cur: -1, piles: [], activePile: -1, note: '准备逐个读取数字：找到首个堆顶 ≥ x 的牌堆叠放，否则新开牌堆', kind: 'info' }];
          a.forEach((x, idx) => {
            let l = 0, r = piles.length;
            while (l < r) {
              const m = (l + r) >> 1;
              const top = piles[m][piles[m].length - 1];
              if (top >= x) r = m; else l = m + 1;
            }
            const isNew = l === piles.length;
            if (isNew) piles.push([x]);
            else piles[l].push(x);
            frames.push({
              cur: idx, piles: piles.map((p) => p.slice()), activePile: l,
              note: isNew ? `读入 ${x} 大于所有堆顶 → 新开第 ${l + 1} 个牌堆` : `读入 ${x} 二分定位到第 ${l + 1} 堆，叠压旧堆顶 (更新 tail[${l}]=${x})`,
              kind: isNew ? 'ok' : 'cmp',
            });
          });
          frames.push({
            cur: a.length, piles: piles.map((p) => p.slice()), activePile: -1,
            note: `✅ 扫描结束！牌堆总数 = ${piles.length} 即为 LIS 最长上升子序列长度`, kind: 'ok',
          });

          const renderFrame = (f, st) => {
            const pHtml = f.piles.map((pile, pi) => `
              <div class="vis-pile-col${pi === f.activePile ? ' is-active' : ''}">
                ${pile.map((v, ci) => `<div class="vis-pile-card${ci === pile.length - 1 ? ' is-tail' : ''}">${v}</div>`).join('')}
                <span class="vis-idx">堆${pi + 1}</span>
              </div>`).join('');
            st.innerHTML = `<div class="vis-panel"><div class="vis-subhead">输入序列</div>${C.drawArrayHtml(a, { states: f.cur >= 0 && f.cur < a.length ? { [f.cur]: 'active' } : {}, pointers: f.cur >= 0 && f.cur < a.length ? { [f.cur]: 'x' } : {} })}</div>
              <div class="vis-panel"><div class="vis-subhead"><span>扑克牌堆视图 (牌堆底值严格递增 = tail[])</span><span>LIS 长度 = ${f.piles.length}</span></div><div class="vis-piles">${pHtml || '<span class="st-muted">暂无牌堆</span>'}</div></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前读入 / 更新牌堆'], ['idle', '各堆最新堆顶 tail[i]']], speedMs: 680 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('input').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'prefix2dvis', tab: 'visual', group: '搜索与动态规划', label: '二维前缀和容斥四阶段透视图',
      desc: '交互切换「原矩区域 / +大前缀 / -上块 / -左块 / +补回左上角」五步透视理解容斥原理',
      render(box) {
        const mat = [[1, 2, 3, 1, 2], [4, 1, 2, 3, 1], [2, 3, 1, 4, 2], [1, 2, 4, 1, 3]];
        const R = 4, COLS = 5;
        const S = Array.from({ length: R + 1 }, () => Array(COLS + 1).fill(0));
        for (let i = 1; i <= R; i++) for (let j = 1; j <= COLS; j++) S[i][j] = mat[i - 1][j - 1] + S[i - 1][j] + S[i][j - 1] - S[i - 1][j - 1];
        let stage = 0; // 0:target 1:+S[x2,y2] 2:-S1 3:-S2 4:+S3
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>x1:<input data-f="x1" type="number" min="1" max="4" value="2" style="width:52px;"></label>
            <label>y1:<input data-f="y1" type="number" min="1" max="5" value="2" style="width:52px;"></label>
            <label>x2:<input data-f="x2" type="number" min="1" max="4" value="4" style="width:52px;"></label>
            <label>y2:<input data-f="y2" type="number" min="1" max="5" value="4" style="width:52px;"></label>
          </div>
          <div class="st-inline-row" data-stages>
            <button type="button" class="btn btn-sm is-on" data-st="0">目标子矩阵</button>
            <button type="button" class="btn btn-sm" data-st="1">+ S[x2][y2]</button>
            <button type="button" class="btn btn-sm" data-st="2">- S[x1-1][y2]</button>
            <button type="button" class="btn btn-sm" data-st="3">- S[x2][y1-1]</button>
            <button type="button" class="btn btn-sm" data-st="4">+ 补回左上 S[x1-1][y1-1]</button>
          </div>
          <div class="vis-split2" data-mats></div>
          <div class="vis-narration is-ok" data-eq></div>
        </div>`;

        const draw = () => {
          const x1 = Math.max(1, Math.min(4, Number(box.querySelector('[data-f="x1"]').value) | 0));
          const y1 = Math.max(1, Math.min(5, Number(box.querySelector('[data-f="y1"]').value) | 0));
          const x2 = Math.max(x1, Math.min(4, Number(box.querySelector('[data-f="x2"]').value) | 0));
          const y2 = Math.max(y1, Math.min(5, Number(box.querySelector('[data-f="y2"]').value) | 0));
          const ans = S[x2][y2] - S[x1 - 1][y2] - S[x2][y1 - 1] + S[x1 - 1][y1 - 1];

          const trsA = mat.map((row, ri) => `<tr><th>r${ri + 1}</th>${row.map((v, ci) => {
            const r = ri + 1, c = ci + 1;
            let cls = '';
            if (stage === 0 && r >= x1 && r <= x2 && c >= y1 && c <= y2) cls = 'is-cur';
            else if (stage === 1 && r <= x2 && c <= y2) cls = 'is-cur';
            else if (stage === 2 && r <= x1 - 1 && c <= y2) cls = 'is-src2';
            else if (stage === 3 && r <= x2 && c <= y1 - 1) cls = 'is-src2';
            else if (stage === 4 && r <= x1 - 1 && c <= y1 - 1) cls = 'is-path';
            return `<td class="${cls}">${v}</td>`;
          }).join('')}</tr>`).join('');

          const trsS = S.slice(1).map((row, ri) => `<tr><th>r${ri + 1}</th>${row.slice(1).map((v, ci) => {
            const r = ri + 1, c = ci + 1;
            let cls = '';
            if (r === x2 && c === y2) cls = 'is-cur';
            else if ((r === x1 - 1 && c === y2) || (r === x2 && c === y1 - 1)) cls = 'is-src2';
            else if (r === x1 - 1 && c === y1 - 1) cls = 'is-path';
            return `<td class="${cls}">${v}</td>`;
          }).join('')}</tr>`).join('');

          const head = '<tr><th></th><th>c1</th><th>c2</th><th>c3</th><th>c4</th><th>c5</th></tr>';
          box.querySelector('[data-mats]').innerHTML = `
            <div class="vis-panel"><div class="vis-subhead">原矩阵 A (区域高亮)</div><table class="st-mini-tbl vis-dp-tbl"><thead>${head}</thead><tbody>${trsA}</tbody></table></div>
            <div class="vis-panel"><div class="vis-subhead">二维前缀和矩阵 S</div><table class="st-mini-tbl vis-dp-tbl"><thead>${head}</thead><tbody>${trsS}</tbody></table></div>`;
          box.querySelector('[data-eq]').textContent = `子矩阵和 = S[${x2}][${y2}](${S[x2][y2]}) - S[${x1 - 1}][${y2}](${S[x1 - 1][y2]}) - S[${x2}][${y1 - 1}](${S[x2][y1 - 1]}) + S[${x1 - 1}][${y1 - 1}](${S[x1 - 1][y1 - 1]}) = ${ans}`;
        };

        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', draw));
        box.querySelector('[data-stages]').addEventListener('click', (e) => {
          const b = e.target.closest('[data-st]');
          if (!b) return;
          stage = Number(b.dataset.st);
          box.querySelectorAll('[data-st]').forEach((x) => x.classList.toggle('is-on', x === b));
          draw();
        });
        draw();
      },
    },

    {
      id: 'bitvis', tab: 'visual', group: '搜索与动态规划', label: '树状数组 c[i] 管辖区间与 lowbit 跳步动画',
      desc: '绘制 1..16 真实树状数组各节点管辖线段长度图 + add(x)/sum(x) 逐跳动画演示',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>下标 x (1~16)：<input data-x type="number" min="1" max="16" value="7" style="width:66px;"></label>
            <select data-op><option value="add">add(x) 单点修改（向上 x += lowbit）</option><option value="sum">sum(x) 前缀求和（向下 x -= lowbit）</option></select>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const x = Math.max(1, Math.min(16, Number(box.querySelector('[data-x]').value) | 0));
          const op = box.querySelector('[data-op]').value;
          const chain = [];
          if (op === 'add') for (let i = x; i <= 16; i += i & -i) chain.push(i);
          else for (let i = x; i > 0; i -= i & -i) chain.push(i);

          const frames = [{ cur: -1, vis: new Set(), note: `${op}(${x}) 起点：lowbit(${x}) = ${x & -x} (二进制 ${x.toString(2).padStart(5, '0')})`, kind: 'info' }];
          const vis = new Set();
          chain.forEach((node) => {
            vis.add(node);
            const lb = node & -node, l = node - lb + 1;
            frames.push({
              cur: node, vis: new Set(vis),
              note: `${op === 'add' ? '向上更新' : '累加'} c[${node}]，管辖 [${l}..${node}]（长 lowbit=${lb}），下一跳 ${op === 'add' ? node + lb : node - lb}`,
              kind: 'cmp',
            });
          });
          frames.push({ cur: -1, vis: new Set(vis), note: `✅ ${op}(${x}) 共访问 ${chain.length} 个区间节点：[${chain.join(' → ')}]`, kind: 'ok' });

          const renderFrame = (f, st) => {
            // SVG showing 1..16 interval bars grouped by trailing zeros (layer 0..4)
            const W = 560, H = 195, colW = (W - 44) / 16;
            const rows = [];
            for (let i = 1; i <= 16; i++) {
              const lb = i & -i, l = i - lb + 1;
              let lvl = 0, tmp = lb;
              while (tmp > 1) { tmp >>= 1; lvl++; }
              const x1 = 22 + (l - 1) * colW + 2;
              const bw = lb * colW - 4;
              const y = 162 - lvl * 31;
              const isCur = f.cur === i, isVis = f.vis.has(i);
              const fill = isCur ? '#f59e0b' : (isVis ? '#10b981' : 'var(--sk-a1, #007aff)');
              const opA = isCur || isVis ? 0.92 : 0.24;
              rows.push(`<g>
                <rect x="${x1.toFixed(1)}" y="${y}" width="${Math.max(10, bw).toFixed(1)}" height="22" rx="6" fill="${fill}" fill-opacity="${opA}" stroke="${fill}" stroke-width="${isCur ? '2.2' : '1'}"/>
                <text x="${(x1 + bw / 2).toFixed(1)}" y="${y + 15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${isCur || isVis ? '#fff' : 'var(--ink, #111)'}">c[${i}]</text>
              </g>`);
            }
            const ruler = Array.from({ length: 16 }, (_, k) => `<text x="${(22 + (k + 0.5) * colW).toFixed(1)}" y="191" text-anchor="middle" font-size="9.5" fill="var(--ink-2, #666)">${k + 1}</text>`).join('');
            st.innerHTML = `<div class="st-graph-box" style="min-height:200px;"><svg class="st-graph-svg" viewBox="0 0 ${W} ${H}">${rows.join('')}${ruler}</svg></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['active', '当前跳到节点'], ['done', '跳链已访问节点']], speedMs: 650 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-x]').addEventListener('input', rebuild);
        box.querySelector('[data-op]').addEventListener('change', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    // ══════════════════════════════════════════════════════════════════════════
    // 分组 D：数据结构、字符串、递归与逻辑电路可视化 (8)
    // ══════════════════════════════════════════════════════════════════════════
    {
      id: 'segvis', tab: 'visual', group: '数据结构与串', label: '线段树区间查询与单点修改动画',
      desc: '支持 Query(L,R) 与 Update(pos,val) 动画，区分绿色(完全覆盖返回)、琥珀(下潜分裂)与灰(剪枝)',
      render(box) {
        const C = V();
        const baseArr = [3, 1, 4, 2, 5, 7, 2, 6];
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>L:<input data-l type="number" min="1" max="8" value="2" style="width:52px;"></label>
            <label>R:<input data-r type="number" min="1" max="8" value="7" style="width:52px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-q>演示 Query(L,R)</button>
            <label style="margin-left:6px;">点 <input data-p type="number" min="1" max="8" value="4" style="width:48px;"></label>
            <label>改值 <input data-v type="number" min="0" max="99" value="9" style="width:54px;"></label>
            <button type="button" class="btn btn-sm" data-u>演示 Update</button>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;

        const buildTree = (arr) => {
          const mk = (l, r) => {
            const id = `seg_${l}_${r}`;
            if (l === r) return { id, l, r, sum: arr[l - 1], v: `[${l}]`, sub: `=${arr[l - 1]}`, lc: null, rc: null };
            const m = (l + r) >> 1;
            const lc = mk(l, m), rc = mk(m + 1, r);
            const sum = lc.sum + rc.sum;
            return { id, l, r, sum, v: `[${l},${r}]`, sub: `=${sum}`, lc, rc };
          };
          const root = mk(1, 8);
          const toVis = (u) => (!u ? null : { id: u.id, v: u.v, sub: u.sub, l: toVis(u.lc), r: toVis(u.rc) });
          return { root, vis: toVis(root) };
        };

        const runQuery = () => {
          const ql = Math.max(1, Math.min(8, Number(box.querySelector('[data-l]').value) | 0));
          const qr = Math.max(ql, Math.min(8, Number(box.querySelector('[data-r]').value) | 0));
          const { root, vis } = buildTree(baseArr);
          const frames = [{ vis, ns: {}, picked: [], sum: 0, note: `准备在 [1,8] 线段树上查询区间 [${ql}, ${qr}] 的区间和`, kind: 'info' }];
          const ns = {}, picked = [];
          let ans = 0;

          const dfs = (u) => {
            if (!u) return;
            if (u.r < ql || u.l > qr) {
              ns[u.id] = 'dim';
              frames.push({ vis, ns: { ...ns }, picked: picked.slice(), sum: ans, note: `节点 [${u.l},${u.r}] 与 [${ql},${qr}] 无交集，剪枝跳过`, kind: 'info' });
              return;
            }
            if (ql <= u.l && u.r <= qr) {
              ns[u.id] = 'covered'; picked.push(`[${u.l},${u.r}]:${u.sum}`); ans += u.sum;
              frames.push({ vis, ns: { ...ns }, picked: picked.slice(), sum: ans, note: `✅ 节点 [${u.l},${u.r}] 被 [${ql},${qr}] 完全覆盖！直接返回和 ${u.sum}`, kind: 'ok' });
              return;
            }
            ns[u.id] = 'partial';
            frames.push({ vis, ns: { ...ns }, picked: picked.slice(), sum: ans, note: `节点 [${u.l},${u.r}] 部分重叠，向下分裂递归左右儿子`, kind: 'cmp' });
            dfs(u.lc); dfs(u.rc);
          };
          dfs(root);
          frames.push({ vis, ns: { ...ns }, picked: picked.slice(), sum: ans, note: `✅ 查询完成！仅合并 ${picked.length} 个绿色节点：总和 = ${ans}`, kind: 'ok' });
          updatePlayer(frames);
        };

        const runUpdate = () => {
          const pos = Math.max(1, Math.min(8, Number(box.querySelector('[data-p]').value) | 0));
          const val = Math.max(0, Math.min(99, Number(box.querySelector('[data-v]').value) | 0));
          const before = baseArr.slice();
          baseArr[pos - 1] = val;
          const { root, vis } = buildTree(before);
          const frames = [{ vis, ns: {}, picked: [], sum: root.sum, note: `准备单点修改 a[${pos}] = ${val}（先下潜到叶子，再回溯 pushUp）`, kind: 'info' }];
          const ns = {}, chain = [];
          const down = (u) => {
            chain.push(u);
            ns[u.id] = 'active';
            frames.push({ vis, ns: { ...ns }, picked: [], sum: root.sum, note: `下潜经过节点 [${u.l},${u.r}]`, kind: 'cmp' });
            if (u.l === u.r) return;
            const m = (u.l + u.r) >> 1;
            if (pos <= m) down(u.lc); else down(u.rc);
          };
          down(root);
          const updated = buildTree(baseArr).vis;
          for (let i = chain.length - 1; i >= 0; i--) ns[chain[i].id] = 'done';
          frames.push({ vis: updated, ns: { ...ns }, picked: [`a[${pos}]=${val}`], sum: updated.sub.slice(1), note: `✅ 沿绿色回溯路径逐层 pushUp 更新区间和完毕！`, kind: 'ok' });
          updatePlayer(frames);
        };

        const renderFrame = (f, st) => {
          st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(f.vis, { nodeStates: f.ns, compact: true })}</div>
            <div class="vis-panel"><div class="vis-subhead"><span>底数组 a[1..8]</span><span>已合并结果：${f.sum}</span></div>${C.drawArrayHtml(baseArr, { subLabels: Object.fromEntries(baseArr.map((_, i) => [i, `[${i + 1}]`])) })}</div>`;
        };
        const updatePlayer = (frames) => {
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['covered', '完全覆盖直接返回'], ['partial', '部分重叠继续分裂'], ['dim', '无交集剪枝']], speedMs: 560 });
          else pl.setFrames(frames, 0);
        };

        box.querySelector('[data-q]').addEventListener('click', runQuery);
        box.querySelector('[data-u]').addEventListener('click', runUpdate);
        runQuery();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'kmpvis', tab: 'visual', group: '数据结构与串', label: 'KMP 模式串滑移对齐与 pi[] 动画',
      desc: '动画演示模式串在文本串下方逐字符比对与失配时按 pi[j-1] O(1) 右滑跳转，绝不回退主指针',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:150px;">文本串 T：<input data-t type="text" value="ababaabababac" style="width:100%;"></label>
            <label>模式串 P：<input data-p type="text" value="ababac" style="width:120px;"></label>
          </div>
          <div data-player></div>
        </div>`;
        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const text = box.querySelector('[data-t]').value.slice(0, 22);
          const pat = box.querySelector('[data-p]').value.slice(0, 12);
          if (!text || !pat) return;
          const pi = Array(pat.length).fill(0);
          for (let i = 1; i < pat.length; i++) {
            let j = pi[i - 1];
            while (j > 0 && pat[i] !== pat[j]) j = pi[j - 1];
            if (pat[i] === pat[j]) j++;
            pi[i] = j;
          }
          const frames = [{ offset: 0, i: 0, j: 0, state: 'cmp', hits: [], note: `已算出前缀函数 pi = [${pi.join(', ')}]，准备开始 KMP 匹配`, kind: 'info' }];
          const hits = [];
          for (let i = 0, j = 0; i < text.length; i++) {
            while (j > 0 && text[i] !== pat[j]) {
              frames.push({ offset: i - j, i, j, state: 'bad', hits: hits.slice(), note: `失配 T[${i}]='${text[i]}' ≠ P[${j}]='${pat[j]}' → 查 pi[${j - 1}]=${pi[j - 1]}，模式串右滑！`, kind: 'err' });
              j = pi[j - 1];
            }
            if (text[i] === pat[j]) {
              frames.push({ offset: i - j, i, j, state: 'ok', hits: hits.slice(), note: `匹配 T[${i}] == P[${j}] ('${pat[j]}')，双指针前移`, kind: 'cmp' });
              j++;
            } else {
              frames.push({ offset: i, i, j: 0, state: 'bad', hits: hits.slice(), note: `T[${i}]='${text[i]}' ≠ P[0]='${pat[0]}'，主指针 i 右移`, kind: 'info' });
            }
            if (j === pat.length) {
              const startAt = i - pat.length + 1;
              hits.push(startAt);
              frames.push({ offset: startAt, i, j: pat.length - 1, state: 'hit', hits: hits.slice(), note: `✅ 完整匹配！起始下标 = ${startAt}，j 跳回 pi[${pat.length - 1}]=${pi[pat.length - 1]} 继续找下一处`, kind: 'ok' });
              j = pi[j - 1];
            }
          }

          const renderFrame = (f, st) => {
            const tRow = Array.from(text).map((c, idx) => {
              let cls = 'vis-kmp-ch';
              if (idx === f.i) cls += f.state === 'bad' ? ' is-bad' : ' is-ok';
              else if (idx >= f.offset && idx < f.i) cls += ' is-ok';
              return `<div class="${cls}">${C.esc(c)}</div>`;
            }).join('');
            const padGhost = Array(Math.max(0, f.offset)).fill('<div class="vis-kmp-ch is-ghost"></div>').join('');
            const pRow = Array.from(pat).map((c, idx) => {
              let cls = 'vis-kmp-ch';
              if (f.state === 'hit') cls += ' is-ok';
              else if (idx < f.j) cls += ' is-ok';
              else if (idx === f.j) cls += f.state === 'bad' ? ' is-bad' : ' is-cur';
              return `<div class="${cls}">${C.esc(c)}</div>`;
            }).join('');
            st.innerHTML = `<div class="vis-kmp-stage">
                <div class="vis-subhead" style="margin-bottom:6px;"><span>模式串实时滑移轨道</span><span>已命中起始下标：[${f.hits.join(', ') || '暂无'}]</span></div>
                <div class="vis-kmp-row">${tRow}</div>
                <div class="vis-kmp-row">${padGhost}${pRow}</div>
              </div>
              <div class="vis-panel"><div class="vis-subhead">前缀函数 pi[]（最长相等真前后缀长度）</div>${C.drawArrayHtml(pi, { subLabels: Object.fromEntries(Array.from(pat).map((c, idx) => [idx, `'${c}'`])) })}</div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, speedMs: 540 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input').forEach((el) => el.addEventListener('input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'trievis', tab: 'visual', group: '数据结构与串', label: 'Trie 字典树分层 SVG 与前缀检索动画',
      desc: '自动绘制共享前缀分叉 SVG 字典树（带字母边标与 ★ 词尾），并高亮前缀检索遍历路径',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label style="flex:1;min-width:190px;">词表：<input data-w type="text" value="app apple apt bat batch cat" style="width:100%;"></label>
            <label>检索前缀：<input data-q type="text" value="app" style="width:92px;"></label>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const rebuild = () => {
          const words = box.querySelector('[data-w]').value.trim().split(/[\s,]+/).filter(Boolean).slice(0, 12);
          const q = box.querySelector('[data-q]').value.trim();
          let nid = 1;
          const mk = (ch, edgeLabel) => ({ id: 'tr' + (nid++), v: ch || 'root', edgeLabel: edgeLabel || '', ch: {}, end: 0, children: [] });
          const root = mk('root', '');
          let nodeCnt = 1;
          words.forEach((w) => {
            let u = root;
            for (const c of w.slice(0, 8)) {
              if (!u.ch[c]) {
                const nxt = mk(c, c);
                u.ch[c] = nxt; u.children.push(nxt); nodeCnt++;
              }
              u = u.ch[c];
            }
            u.end++;
            u.sub = '★词尾';
          });
          // Sort children alphabetically for tidy layout
          const sortTree = (u) => { u.children.sort((a, b) => a.v.localeCompare(b.v)); u.children.forEach(sortTree); };
          sortTree(root);

          const frames = [{ ns: { [root.id]: 'done' }, matched: [], note: `共构建 ${nodeCnt} 个 Trie 节点，准备从 root 检索前缀 "${q}"`, kind: 'info' }];
          let cur = root, ok = true;
          const ns = { [root.id]: 'done' };
          for (let i = 0; i < q.length; i++) {
            const c = q[i];
            if (cur.ch[c]) {
              cur = cur.ch[c];
              ns[cur.id] = 'active';
              frames.push({ ns: { ...ns }, matched: [], note: `沿字母边 '${c}' 走入节点 ${cur.v}`, kind: 'cmp' });
              ns[cur.id] = 'done';
            } else {
              ok = false;
              ns[cur.id] = 'reject';
              frames.push({ ns: { ...ns }, matched: [], note: `❌ 节点不存在 '${c}' 分支，前缀 "${q}" 不在字典树中`, kind: 'err' });
              break;
            }
          }
          if (ok) {
            const matched = words.filter((w) => w.startsWith(q));
            frames.push({ ns: { ...ns }, matched, note: `✅ 到达前缀 "${q}" 终点，命中 ${matched.length} 个单词：${matched.join(', ') || '仅作为前缀'}`, kind: 'ok' });
          }

          const renderFrame = (f, st) => {
            st.innerHTML = `<div class="st-graph-box">${C.drawTreeSvg(root, { nodeStates: f.ns, compact: true })}</div>
              <div class="vis-panel"><div class="vis-subhead"><span>共享前缀节省空间：${nodeCnt} 节点 (原总字符 ${words.join('').length})</span><span>命中单词</span></div>
                <div class="vis-queue-pipe">${f.matched.map((w) => `<span class="vis-q-node is-front">${C.esc(w)}</span>`).join('') || '<span class="st-muted">随检索步进高亮前缀路径</span>'}</div>
              </div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, legend: [['done', '已匹配路径'], ['active', '当前字符节点'], ['reject', '失配断点']], speedMs: 620 });
          else pl.setFrames(frames, 0);
        };
        box.querySelectorAll('input').forEach((el) => el.addEventListener('input', rebuild));
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'stackqvis', tab: 'visual', group: '数据结构与串', label: '栈 (LIFO) vs 队列 (FIFO) 玻璃容器对照',
      desc: '交互 Push/Pop 并可一键演示「10,20,30,40 全进后连续弹出」，直观对比垂直栈筒与水平队列管道',
      render(box) {
        const C = V();
        let st = [10, 20, 30], q = [10, 20, 30], nxt = 40;
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <input data-v type="number" value="40" style="width:68px;">
            <button type="button" class="btn btn-sm btn-primary" data-push>同时 Push</button>
            <button type="button" class="btn btn-sm" data-pop>同时 Pop</button>
            <button type="button" class="btn btn-sm" data-demo>动画演示进出顺序</button>
            <button type="button" class="btn btn-sm btn-ghost" data-rst>重置</button>
          </div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        const renderFrame = (f, container) => {
          container.innerHTML = `<div class="vis-split2">
            <div class="vis-panel">
              <div class="vis-subhead"><span>栈 Stack (LIFO 后进先出)</span><span>pop顺序：[${f.stOut.join(', ')}]</span></div>
              <div class="vis-stack-box">${f.st.map((v, i) => `<div class="vis-stack-item${i === f.st.length - 1 ? ' is-top' : ''}">${v}${i === f.st.length - 1 ? ' ← top' : ''}</div>`).join('') || '<span class="st-muted" style="text-align:center;">空栈</span>'}</div>
            </div>
            <div class="vis-panel">
              <div class="vis-subhead"><span>队列 Queue (FIFO 先进先出)</span><span>pop顺序：[${f.qOut.join(', ')}]</span></div>
              <div class="vis-queue-pipe" style="min-height:148px;align-content:center;">${f.q.map((v, i) => `<span class="vis-q-node${i === 0 ? ' is-front' : ''}">${i === 0 ? 'front:' : ''}${v}</span>`).join('') || '<span class="st-muted">空队</span>'}</div>
            </div>
          </div>`;
        };
        let stOut = [], qOut = [];
        const pl = C.createPlayer(pHost, {
          frames: [{ st: st.slice(), q: q.slice(), stOut: [], qOut: [], note: '当前栈与队列内容相同 [10, 20, 30]，试试点击 Pop 对比输出差异！', kind: 'info' }],
          renderFrame,
          speedMs: 550,
        });

        box.querySelector('[data-push]').addEventListener('click', () => {
          const inp = box.querySelector('[data-v]');
          const v = Number(inp.value);
          if (!Number.isFinite(v) || st.length >= 10) return;
          st.push(v); q.push(v); nxt = v + 10; inp.value = String(nxt);
          pl.setFrames([{ st: st.slice(), q: q.slice(), stOut: stOut.slice(), qOut: qOut.slice(), note: `同时压入 ${v}：栈置于顶部，队列排在队尾`, kind: 'cmp' }], 0);
        });
        box.querySelector('[data-pop]').addEventListener('click', () => {
          if (!st.length) { pl.setFrames([{ st: [], q: [], stOut: stOut.slice(), qOut: qOut.slice(), note: '⚠️ 已空，C++ 编程注意先判 !empty() 防 RE', kind: 'err' }], 0); return; }
          const sv = st.pop(), qv = q.shift();
          stOut.push(sv); qOut.push(qv);
          pl.setFrames([{ st: st.slice(), q: q.slice(), stOut: stOut.slice(), qOut: qOut.slice(), note: `✅ 栈弹出 top=${sv}（后进先出） vs 队列弹出 front=${qv}（先进先出）`, kind: 'ok' }], 0);
        });
        box.querySelector('[data-rst]').addEventListener('click', () => {
          st = [10, 20, 30]; q = [10, 20, 30]; stOut = []; qOut = []; box.querySelector('[data-v]').value = '40';
          pl.setFrames([{ st: st.slice(), q: q.slice(), stOut: [], qOut: [], note: '已重置为 [10, 20, 30]', kind: 'info' }], 0);
        });
        box.querySelector('[data-demo]').addEventListener('click', () => {
          const dSt = [], dQ = [], dSO = [], dQO = [], frames = [];
          frames.push({ st: [], q: [], stOut: [], qOut: [], note: '演示开始：将依次 Push 10, 20, 30, 40，再全部 Pop', kind: 'info' });
          [10, 20, 30, 40].forEach((v) => {
            dSt.push(v); dQ.push(v);
            frames.push({ st: dSt.slice(), q: dQ.slice(), stOut: [], qOut: [], note: `Push ${v} 进入栈与队列`, kind: 'cmp' });
          });
          while (dSt.length) {
            dSO.push(dSt.pop()); dQO.push(dQ.shift());
            frames.push({ st: dSt.slice(), q: dQ.slice(), stOut: dSO.slice(), qOut: dQO.slice(), note: `Pop：栈出 ${dSO[dSO.length - 1]} · 队出 ${dQO[dQO.length - 1]}`, kind: 'ok' });
          }
          pl.setFrames(frames, 0);
          box.querySelector('[data-vp="play"]').click();
        });
        return () => pl.cleanup();
      },
    },

    {
      id: 'exprtreevis', tab: 'visual', group: '数据结构与串', label: '中缀转后缀调度场 + 表达式树 SVG',
      desc: '逐 Token 动画演示运算符栈调度转逆波兰 (RPN)，并同步构建 SVG 抽象语法表达式树与求值',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <label>中缀表达式：<input data-in type="text" value="(3 + 4) * 5 - 6 / 2"></label>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const prec = { '+': 1, '-': 1, '*': 2, '/': 2 };
        const rebuild = () => {
          const toks = box.querySelector('input').value.match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [];
          const out = [], ops = [], frames = [{ idx: -1, ops: [], out: [], exprRoot: null, val: '', note: `共切分 ${toks.length} 个词元，准备使用调度场算法转后缀表达式`, kind: 'info' }];
          toks.forEach((t, idx) => {
            if (/^\d/.test(t)) {
              out.push(t);
              frames.push({ idx, ops: ops.slice(), out: out.slice(), exprRoot: null, val: '', note: `数字 ${t} 直接送入后缀输出队列`, kind: 'cmp' });
            } else if (t === '(') {
              ops.push(t);
              frames.push({ idx, ops: ops.slice(), out: out.slice(), exprRoot: null, val: '', note: `左括号 ( 压入运算符栈`, kind: 'info' });
            } else if (t === ')') {
              while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
              ops.pop();
              frames.push({ idx, ops: ops.slice(), out: out.slice(), exprRoot: null, val: '', note: `遇到 )：不断弹栈至左括号消除`, kind: 'swap' });
            } else {
              while (ops.length && prec[ops[ops.length - 1]] >= prec[t]) out.push(ops.pop());
              ops.push(t);
              frames.push({ idx, ops: ops.slice(), out: out.slice(), exprRoot: null, val: '', note: `运算符 ${t} 弹出栈顶高优先级运算符后入栈`, kind: 'cmp' });
            }
          });
          while (ops.length) out.push(ops.pop());

          // Build AST & evaluate RPN
          let nid = 1;
          const treeSt = [], valSt = [];
          for (const t of out) {
            if (/^\d/.test(t)) {
              treeSt.push({ id: 'ex' + (nid++), v: t, l: null, r: null });
              valSt.push(Number(t));
            } else if (treeSt.length >= 2) {
              const rNode = treeSt.pop(), lNode = treeSt.pop();
              const b = valSt.pop(), a = valSt.pop();
              const res = t === '+' ? a + b : (t === '-' ? a - b : (t === '*' ? a * b : a / b));
              valSt.push(res);
              treeSt.push({ id: 'ex' + (nid++), v: t, sub: `=${res}`, l: lNode, r: rNode });
            }
          }
          const finalRoot = treeSt.length === 1 ? treeSt[0] : null;
          const finalVal = valSt.length === 1 ? String(valSt[0]) : '表达式不完整';
          frames.push({ idx: toks.length, ops: [], out: out.slice(), exprRoot: finalRoot, val: finalVal, note: `✅ 转换完毕！后缀 RPN = [ ${out.join(' ')} ] · 计算结果 = ${finalVal}`, kind: 'ok' });

          const renderFrame = (f, st) => {
            const tap = C.drawArrayHtml(toks, { states: f.idx >= 0 && f.idx < toks.length ? { [f.idx]: 'active' } : {} });
            st.innerHTML = `<div class="vis-panel"><div class="vis-subhead">词元扫描带</div>${tap}</div>
              <div class="vis-split2">
                <div class="vis-panel"><div class="vis-subhead">运算符栈 ops</div><div class="vis-stack-box" style="min-height:90px;">${f.ops.map((o, i) => `<div class="vis-stack-item${i === f.ops.length - 1 ? ' is-top' : ''}">${C.esc(o)}</div>`).join('') || '<span class="st-muted" style="text-align:center;">空</span>'}</div></div>
                <div class="vis-panel"><div class="vis-subhead">后缀 RPN 输出</div><div class="vis-queue-pipe" style="min-height:90px;">${f.out.map((o) => `<span class="vis-q-node is-front">${C.esc(o)}</span>`).join('') || '<span class="st-muted">待输出</span>'}</div></div>
              </div>
              ${f.exprRoot ? `<div class="st-graph-box">${C.drawTreeSvg(f.exprRoot, { nodeStates: { [f.exprRoot.id]: 'done' }, compact: true })}</div>` : ''}`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, speedMs: 560 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('input').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'hanoivis', tab: 'visual', group: '数据结构与串', label: '汉诺塔 SVG 三柱彩色圆盘搬运动画',
      desc: '支持 n = 1..6 盘，绘制三柱渐缩彩色圆盘及顶层圆盘弧线搬运轨迹动画',
      render(box) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>圆盘数量 n (1~6)：<input data-n type="number" min="1" max="6" value="3" style="width:66px;"></label></div>
          <div data-player></div>
        </div>`;

        const pHost = box.querySelector('[data-player]');
        let pl = null;
        const discColors = ['#ef4444', '#f59e0b', '#10b981', '#0ea5e9', '#8b5cf6', '#ec4899'];
        const rebuild = () => {
          const n = Math.max(1, Math.min(6, Number(box.querySelector('[data-n]').value) | 0));
          const pegs = { A: Array.from({ length: n }, (_, i) => n - i), B: [], C: [] };
          const frames = [{ pegs: { A: pegs.A.slice(), B: [], C: [] }, move: null, note: `初始 ${n} 个圆盘叠放于柱 A（最少需 ${(1 << n) - 1} 步移至柱 C）`, kind: 'info' }];
          const h = (k, from, to, aux) => {
            if (k === 0) return;
            h(k - 1, from, aux, to);
            const disk = pegs[from].pop(); pegs[to].push(disk);
            frames.push({ pegs: { A: pegs.A.slice(), B: pegs.B.slice(), C: pegs.C.slice() }, move: [from, to, disk], note: `搬运盘 #${disk}：${from} 柱 ➔ ${to} 柱`, kind: k === n ? 'ok' : 'cmp' });
            h(k - 1, aux, to, from);
          };
          h(n, 'A', 'C', 'B');
          frames[frames.length - 1].note = `✅ 共用 ${frames.length - 1} 步将全部 ${n} 盘完美移至柱 C！`;
          frames[frames.length - 1].kind = 'ok';

          const pegX = { A: 105, B: 280, C: 455 };
          const renderFrame = (f, st) => {
            const W = 560, H = 225, baseY = 192;
            const poles = ['A', 'B', 'C'].map((name) => {
              const cx = pegX[name];
              const discs = (f.pegs[name] || []).map((d, di) => {
                const dw = 26 + d * 18;
                const dy = baseY - (di + 1) * 20;
                const col = discColors[(d - 1) % discColors.length];
                const isMoving = f.move && f.move[1] === name && f.move[2] === d;
                return `<g>
                  <rect x="${(cx - dw / 2).toFixed(1)}" y="${dy}" width="${dw}" height="17" rx="7" fill="${col}" fill-opacity="0.92" stroke="${isMoving ? '#fff' : 'rgba(0,0,0,0.2)'}" stroke-width="${isMoving ? '2.2' : '1'}"/>
                  <text x="${cx}" y="${dy + 12}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">${d}</text>
                </g>`;
              }).join('');
              return `<g>
                <rect x="${cx - 4}" y="52" width="8" height="140" rx="4" fill="var(--ink-2, #64748b)" fill-opacity="0.38"/>
                <rect x="${cx - 64}" y="${baseY}" width="128" height="8" rx="4" fill="var(--ink-2, #64748b)" fill-opacity="0.55"/>
                <text x="${cx}" y="${baseY + 23}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink, #111)">柱 ${name}</text>
                ${discs}
              </g>`;
            }).join('');

            let arc = '';
            if (f.move) {
              const [from, to, d] = f.move, x1 = pegX[from], x2 = pegX[to], mx = (x1 + x2) / 2;
              arc = `<path d="M ${x1} 44 Q ${mx} 8 ${x2} 44" fill="none" stroke="#f59e0b" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#hnArr)"/>
                <text x="${mx}" y="22" text-anchor="middle" font-size="11" font-weight="700" fill="#f59e0b">盘#${d}: ${from}→${to}</text>`;
            }
            st.innerHTML = `<div class="st-graph-box" style="min-height:230px;"><svg class="st-graph-svg" viewBox="0 0 ${W} ${H}">
              <defs><marker id="hnArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/></marker></defs>
              ${poles}${arc}</svg></div>`;
          };
          if (!pl) pl = C.createPlayer(pHost, { frames, renderFrame, speedMs: 480 });
          else pl.setFrames(frames, 0);
        };
        box.querySelector('[data-n]').addEventListener('input', rebuild);
        rebuild();
        return () => pl && pl.cleanup();
      },
    },

    {
      id: 'seq', tab: 'visual', group: '数据结构与串', label: '经典数学数列趋势折线与对数图',
      desc: '柱状图叠加平滑趋势折线，一键切换线性 / log10 对数坐标系直观对比指数与多项式增长',
      render(box, kit) {
        const C = V();
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-k>
              <option value="fib">斐波那契数列 (O(φⁿ))</option>
              <option value="pow2">2 的幂 2^k (指数爆炸)</option>
              <option value="fact">阶乘表 k! (超指数)</option>
              <option value="primes">前 N 个质数</option>
              <option value="sq">完全平方数 k²</option>
              <option value="tri">三角数 k(k+1)/2</option>
            </select>
            <label>N：<input data-n type="number" min="3" max="24" value="12" style="width:62px;"></label>
            <label><input data-log type="checkbox"> log10 对数纵轴</label>
            <button type="button" class="btn btn-sm" data-copy>复制数列</button>
          </div>
          <div data-svg></div>
          <div class="vis-narration is-info" data-formula></div>
          <textarea data-out rows="2" readonly></textarea>
        </div>`;

        const out = box.querySelector('[data-out]');
        const META = {
          fib: '递推式：F[i] = F[i-1] + F[i-2]，比值趋近黄金比例 φ ≈ 1.618',
          pow2: '递推式：a[i] = 2 * a[i-1]，每增 10 项约放大 1024 倍（2^20 ≈ 10^6）',
          fact: '递推式：f[i] = i * f[i-1]，20! ≈ 2.43×10^18 接近 long long 上限',
          primes: '由埃氏筛 O(n log log n) 生成，密度约 n / ln(n)',
          sq: '通项公式：a[i] = i²，二阶差分为常数 2',
          tri: '高斯求和：a[i] = i(i+1)/2，等价于完全图握手次数',
        };

        const run = () => {
          const k = box.querySelector('[data-k]').value;
          const n = Math.max(3, Math.min(24, Number(box.querySelector('[data-n]').value) | 0));
          const logScale = box.querySelector('[data-log]').checked;
          const arr = [];
          if (k === 'fib') { let a = 0n, b = 1n; for (let i = 0; i < n; i++) { arr.push(a); [a, b] = [b, a + b]; } }
          else if (k === 'pow2') { for (let i = 0; i < n; i++) arr.push(1n << BigInt(i)); }
          else if (k === 'fact') { let f = 1n; for (let i = 1; i <= n; i++) { f *= BigInt(i); arr.push(f); } }
          else if (k === 'primes') { for (let x = 2; arr.length < n; x++) { let ok = true; for (let d = 2; d * d <= x; d++) if (x % d === 0) { ok = false; break; } if (ok) arr.push(BigInt(x)); } }
          else if (k === 'sq') { for (let i = 1; i <= n; i++) arr.push(BigInt(i * i)); }
          else { for (let i = 1; i <= n; i++) arr.push(BigInt((i * (i + 1)) / 2)); }

          out.value = arr.map(String).join(', ');
          const plotArr = arr.slice(0, 14).map((x) => {
            const num = Number(x);
            return Number.isFinite(num) && num < 1e15 ? num : 1e15;
          });
          box.querySelector('[data-svg]').innerHTML = C.drawBarsSvg(plotArr, {
            showCurve: true,
            logScale,
            states: { [plotArr.length - 1]: 'done' },
            labels: plotArr.map((_, i) => `#${i + 1}`),
          });
          box.querySelector('[data-formula]').textContent = META[k] || '';
        };
        box.querySelector('[data-k]').addEventListener('change', run);
        box.querySelector('[data-n]').addEventListener('input', run);
        box.querySelector('[data-log]').addEventListener('change', run);
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.value));
        run();
      },
    },

    {
      id: 'truthvis', tab: 'visual', group: '数据结构与串', label: '数字逻辑门电路与交互真值表',
      desc: '将布尔表达式解析为 SVG 逻辑门电路图（AND/OR/NOT/XOR），切换 A/B/C 开关或点击真值表行实时点亮高电平信号线',
      render(box) {
        const C = V();
        const envState = { A: 1, B: 1, C: 0 };
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;">
            <label style="flex:1;min-width:190px;">表达式 (A,B,C 与 &amp;&amp; || ! ^)：<input data-in type="text" value="(A && B) || !C" style="width:100%;"></label>
            <div class="vis-switch-bar" data-switches></div>
          </div>
          <div class="st-graph-box" data-circuit style="min-height:210px;"></div>
          <div class="st-table-scroll" data-tbl></div>
        </div>`;

        const parseAst = (expr) => {
          const clean = expr.replace(/&&/g, '&').replace(/\|\|/g, '|').replace(/\s+/g, '');
          if (!/^[ABC&|^!()01]+$/.test(clean)) throw new Error('仅支持变量 A/B/C 与 && || ! ^ ()');
          const toks = clean.match(/[ABC01&|^!()]/g) || [];
          let pos = 0;
          const pk = () => toks[pos], nxt = () => toks[pos++];
          const pOr = () => { let v = pXor(); while (pk() === '|') { nxt(); v = { op: 'OR', l: v, r: pXor() }; } return v; };
          const pXor = () => { let v = pAnd(); while (pk() === '^') { nxt(); v = { op: 'XOR', l: v, r: pAnd() }; } return v; };
          const pAnd = () => { let v = pNot(); while (pk() === '&') { nxt(); v = { op: 'AND', l: v, r: pNot() }; } return v; };
          const pNot = () => {
            if (pk() === '!') { nxt(); return { op: 'NOT', l: pNot() }; }
            if (pk() === '(') { nxt(); const v = pOr(); if (nxt() !== ')') throw new Error('括号不匹配'); return v; }
            const t = nxt();
            if (t === '0' || t === '1') return { op: 'CONST', v: Number(t) };
            if (t === 'A' || t === 'B' || t === 'C') return { op: 'VAR', v: t };
            throw new Error('语法错误');
          };
          const ast = pOr();
          if (pos !== toks.length) throw new Error('尾部有多余字符');
          return ast;
        };

        const evalAst = (node, env) => {
          if (node.op === 'CONST') return node.v;
          if (node.op === 'VAR') return env[node.v] ? 1 : 0;
          if (node.op === 'NOT') return evalAst(node.l, env) ? 0 : 1;
          const lv = evalAst(node.l, env), rv = evalAst(node.r, env);
          if (node.op === 'AND') return lv & rv;
          if (node.op === 'OR') return lv | rv;
          return lv ^ rv;
        };

        const drawCircuit = (ast, env) => {
          // Layout AST left-to-right (inputs on left, final output on right)
          const nodes = [], edges = [];
          let leafY = 0;
          const build = (n, depth) => {
            const val = evalAst(n, env);
            if (n.op === 'VAR' || n.op === 'CONST') {
              const y = leafY++;
              const item = { lbl: String(n.v), sub: `=${val}`, val, x: depth, y };
              nodes.push(item);
              return item;
            }
            const l = build(n.l, depth + 1);
            const r = n.r ? build(n.r, depth + 1) : null;
            const y = r ? (l.y + r.y) / 2 : l.y;
            const item = { lbl: n.op, sub: `=${val}`, val, x: depth, y };
            nodes.push(item);
            edges.push([l, item, l.val]);
            if (r) edges.push([r, item, r.val]);
            return item;
          };
          const root = build(ast, 0);
          const maxD = Math.max(1, ...nodes.map((n) => n.x));
          const maxY = Math.max(1, leafY - 1);
          const W = 540, H = Math.max(175, leafY * 54 + 28);
          const px = (n) => W - 62 - (n.x / maxD) * (W - 124);
          const py = (n) => (leafY <= 1 ? H / 2 : 28 + (n.y / maxY) * (H - 56));

          const eSvg = edges.map(([src, dst, sig]) => {
            const x1 = px(src), y1 = py(src), x2 = px(dst), y2 = py(dst), mx = (x1 + x2) / 2;
            const col = sig ? '#10b981' : 'var(--ink-2, #64748b)';
            return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-opacity="${sig ? '0.95' : '0.35'}" stroke-width="${sig ? '3' : '2'}"/>`;
          }).join('');

          const nSvg = nodes.map((n) => {
            const x = px(n), y = py(n), on = n.val === 1;
            const isOut = n === root;
            const fill = on ? 'color-mix(in srgb, #10b981 26%, var(--lg-card-bg, #fff))' : 'var(--lg-card-bg, #fff)';
            const stroke = on ? '#10b981' : 'var(--lg-rim-edge, #94a3b8)';
            return `<g>
              <rect x="${(x - 24).toFixed(1)}" y="${(y - 16).toFixed(1)}" width="48" height="32" rx="${isOut ? '16' : '9'}" fill="${fill}" stroke="${stroke}" stroke-width="${isOut || on ? '2.6' : '1.8'}"/>
              <text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--ink, #111)">${n.lbl}</text>
              <text x="${(x + 31).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="10.5" font-weight="700" fill="${on ? '#10b981' : 'var(--ink-2, #64748b)'}">${n.val}</text>
            </g>`;
          }).join('');

          return `<svg class="st-graph-svg" style="max-height:215px;" viewBox="0 0 ${W} ${H}">${eSvg}${nSvg}</svg>`;
        };

        const run = () => {
          const s = box.querySelector('[data-in]').value;
          const vars = ['A', 'B', 'C'].filter((v) => s.includes(v));
          box.querySelector('[data-switches]').innerHTML = vars.map((v) =>
            `<button type="button" class="vis-sw-btn${envState[v] ? ' is-1' : ''}" data-sw="${v}">${v} = ${envState[v]}</button>`
          ).join('');
          if (!vars.length) {
            box.querySelector('[data-circuit]').innerHTML = '';
            box.querySelector('[data-tbl]').innerHTML = '<p class="st-muted">请包含逻辑变量 A / B / C</p>';
            return;
          }
          try {
            const ast = parseAst(s);
            box.querySelector('[data-circuit]').innerHTML = drawCircuit(ast, envState);
            const rows = [];
            for (let m = 0; m < (1 << vars.length); m++) {
              const env = {};
              vars.forEach((v, i) => { env[v] = (m >> (vars.length - 1 - i)) & 1; });
              const val = evalAst(ast, env);
              const isCur = vars.every((v) => env[v] === envState[v]);
              rows.push(`<tr data-row="${vars.map((v) => `${v}:${env[v]}`).join(',')}" style="cursor:pointer;${isCur ? 'outline:2px solid #10b981;' : ''}">${vars.map((v) => `<td>${env[v]}</td>`).join('')}<td class="${val ? 'is-hl' : ''}">${val}</td></tr>`);
            }
            box.querySelector('[data-tbl]').innerHTML = `<table class="st-mini-tbl"><thead><tr>${vars.map((v) => `<th>${v}</th>`).join('')}<th>输出 Y</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
          } catch (e) {
            box.querySelector('[data-circuit]').innerHTML = '';
            box.querySelector('[data-tbl]').innerHTML = `<p class="st-muted">❌ ${C.esc(e.message)}</p>`;
          }
        };

        box.addEventListener('click', (e) => {
          const sw = e.target.closest('[data-sw]');
          if (sw) { envState[sw.dataset.sw] = envState[sw.dataset.sw] ? 0 : 1; run(); return; }
          const tr = e.target.closest('tr[data-row]');
          if (tr) {
            tr.dataset.row.split(',').forEach((kv) => { const [k, v] = kv.split(':'); envState[k] = Number(v); });
            run();
          }
        });
        box.querySelector('[data-in]').addEventListener('input', run);
        run();
      },
    },
  ];

  window.CQToolsVisual = TOOLS;
})();
