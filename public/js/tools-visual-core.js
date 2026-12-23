'use strict';
/**
 * tools-visual-core.js —— 算法可视化共享图形引擎与动画播放器（window.CQVisCore）
 *
 * 为全部 32 个算法可视化模拟器提供统一的液态玻璃视觉组件：
 *   1. createPlayer()  —— 统一动画播放控制条（首步/上步/播放/下步/末步/滑块/倍速/解说/图例）
 *   2. drawGraphSvg()  —— 带双向微曲、箭头、边权衬底、多状态节点与距离副标签的 SVG 图论画板
 *   3. drawTreeSvg()   —— 三次贝塞尔曲线树枝、边标签（0/1/字母）、多状态节点的 SVG 树画板
 *   4. drawArrayHtml() —— 玻璃数组格子阵列 + 区间 [L..R] 高亮框 + 对齐指针箭头
 *   5. drawBarsSvg()   —— 五色语义圆角 SVG 柱状图 + 可选平滑趋势折线 + log10 对数缩放
 */
(function () {
  const esc = (s) => String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const STATE_PALETTE = {
    idle:    { fill: 'var(--lg-card-bg, rgba(255,255,255,0.88))', stroke: 'var(--sk-a1, var(--accent, #007aff))', ink: 'var(--ink, #111)' },
    active:  { fill: 'color-mix(in srgb, #f59e0b 26%, var(--lg-card-bg, #fff))', stroke: '#f59e0b', ink: 'var(--ink, #111)' },
    cmp:     { fill: 'color-mix(in srgb, #f59e0b 26%, var(--lg-card-bg, #fff))', stroke: '#f59e0b', ink: 'var(--ink, #111)' },
    swap:    { fill: 'color-mix(in srgb, #ef4444 26%, var(--lg-card-bg, #fff))', stroke: '#ef4444', ink: 'var(--ink, #111)' },
    done:    { fill: 'color-mix(in srgb, #10b981 26%, var(--lg-card-bg, #fff))', stroke: '#10b981', ink: 'var(--ink, #111)' },
    covered: { fill: 'color-mix(in srgb, #10b981 28%, var(--lg-card-bg, #fff))', stroke: '#10b981', ink: 'var(--ink, #111)' },
    queue:   { fill: 'color-mix(in srgb, #38bdf8 26%, var(--lg-card-bg, #fff))', stroke: '#0ea5e9', ink: 'var(--ink, #111)' },
    partial: { fill: 'color-mix(in srgb, #f59e0b 22%, var(--lg-card-bg, #fff))', stroke: '#f59e0b', ink: 'var(--ink, #111)' },
    pivot:   { fill: 'color-mix(in srgb, #8b5cf6 26%, var(--lg-card-bg, #fff))', stroke: '#8b5cf6', ink: 'var(--ink, #111)' },
    reject:  { fill: 'color-mix(in srgb, #ef4444 22%, var(--lg-card-bg, #fff))', stroke: '#ef4444', ink: 'var(--ink, #111)' },
    dim:     { fill: 'var(--lg-well-bg, rgba(128,128,128,0.12))', stroke: 'var(--line, rgba(128,128,128,0.3))', ink: 'var(--ink-2, #666)' },
  };

  const EDGE_PALETTE = {
    idle:   { color: 'var(--ink-2, #64748b)', op: 0.44, width: 2, dash: '' },
    active: { color: '#f59e0b', op: 1, width: 3.4, dash: '' },
    path:   { color: '#10b981', op: 1, width: 3.6, dash: '' },
    mst:    { color: '#10b981', op: 1, width: 3.6, dash: '' },
    done:   { color: '#0ea5e9', op: 0.9, width: 3.0, dash: '' },
    reject: { color: '#ef4444', op: 0.85, width: 2.6, dash: '6 4' },
  };

  const GROUP_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#6366f1'];

  /**
   * 统一可视化播放器
   */
  function createPlayer(host, opts = {}) {
    let frames = Array.isArray(opts.frames) && opts.frames.length ? opts.frames : [{ note: '就绪', kind: 'info' }];
    const renderFrame = opts.renderFrame || (() => {});
    const legend = Array.isArray(opts.legend) ? opts.legend : [];
    let baseMs = Number(opts.speedMs) || 680;
    let speed = 1;
    let idx = 0;
    let timer = 0;

    host.innerHTML = `
      <div class="vis-player">
        <div class="vis-ctrl-row">
          <div class="vis-btn-grp">
            <button type="button" class="btn btn-sm" data-vp="first" title="跳到首步">⏮</button>
            <button type="button" class="btn btn-sm" data-vp="prev" title="上一步">←</button>
            <button type="button" class="btn btn-sm btn-primary" data-vp="play">▶ 播放</button>
            <button type="button" class="btn btn-sm" data-vp="next" title="下一步">→</button>
            <button type="button" class="btn btn-sm" data-vp="last" title="跳到末步">⏭</button>
          </div>
          <input class="vis-scrubber" type="range" min="0" max="${Math.max(0, frames.length - 1)}" value="0" aria-label="动画进度">
          <span class="vis-step-badge" data-vp-step>0 / 0</span>
          <div class="vis-speed-grp" role="group" aria-label="播放倍速">
            <button type="button" class="vis-spd-btn" data-spd="0.5">0.5×</button>
            <button type="button" class="vis-spd-btn is-on" data-spd="1">1×</button>
            <button type="button" class="vis-spd-btn" data-spd="2">2×</button>
          </div>
        </div>
        ${legend.length ? `<div class="vis-legend">${legend.map(([cls, txt]) => `<span class="vis-leg-item"><i class="is-${esc(cls)}"></i>${esc(txt)}</span>`).join('')}</div>` : ''}
        <div class="vis-narration is-info" data-vp-note></div>
      </div>
      <div class="vis-stage" data-vp-stage></div>`;

    const playBtn = host.querySelector('[data-vp="play"]');
    const scrub = host.querySelector('.vis-scrubber');
    const stepEl = host.querySelector('[data-vp-step]');
    const noteEl = host.querySelector('[data-vp-note]');
    const stageEl = host.querySelector('[data-vp-stage]');

    function stop() {
      if (timer) { clearInterval(timer); timer = 0; }
      if (playBtn) playBtn.textContent = '▶ 播放';
    }

    function paint() {
      const f = frames[idx] || frames[0];
      if (scrub) {
        scrub.max = String(Math.max(0, frames.length - 1));
        scrub.value = String(idx);
      }
      if (stepEl) stepEl.textContent = `步 ${idx} / ${Math.max(0, frames.length - 1)}`;
      if (noteEl) {
        const k = f.kind || 'info';
        noteEl.className = `vis-narration is-${k}`;
        noteEl.textContent = f.note || '';
      }
      renderFrame(f, stageEl, idx, frames.length);
    }

    function togglePlay() {
      if (timer) { stop(); return; }
      if (idx >= frames.length - 1) idx = 0;
      paint();
      playBtn.textContent = '⏸ 暂停';
      timer = setInterval(() => {
        if (idx >= frames.length - 1) { stop(); return; }
        idx++;
        paint();
      }, Math.max(90, Math.round(baseMs / speed)));
    }

    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-vp]');
      if (b) {
        const act = b.dataset.vp;
        if (act === 'play') { togglePlay(); return; }
        stop();
        if (act === 'first') idx = 0;
        else if (act === 'prev') idx = Math.max(0, idx - 1);
        else if (act === 'next') idx = Math.min(frames.length - 1, idx + 1);
        else if (act === 'last') idx = frames.length - 1;
        paint();
        return;
      }
      const sb = e.target.closest('[data-spd]');
      if (sb) {
        speed = Number(sb.dataset.spd) || 1;
        host.querySelectorAll('[data-spd]').forEach((x) => x.classList.toggle('is-on', x === sb));
        if (timer) { stop(); togglePlay(); }
      }
    });

    if (scrub) {
      scrub.addEventListener('input', () => {
        stop();
        idx = Math.max(0, Math.min(frames.length - 1, Number(scrub.value) | 0));
        paint();
      });
    }

    paint();
    return {
      stage: stageEl,
      setFrames(newFrames, jumpIdx = 0) {
        stop();
        frames = Array.isArray(newFrames) && newFrames.length ? newFrames : [{ note: '就绪', kind: 'info' }];
        idx = Math.max(0, Math.min(frames.length - 1, jumpIdx));
        paint();
      },
      go(targetIdx) {
        stop();
        idx = Math.max(0, Math.min(frames.length - 1, targetIdx));
        paint();
      },
      stop,
      cleanup: stop,
    };
  }

  /**
   * 图论 SVG 画板（支持自定义坐标/双向弯边/多色状态边与节点）
   */
  function drawGraphSvg(opts = {}) {
    const nodes = opts.nodes || [];
    const edges = opts.edges || [];
    const directed = Boolean(opts.directed);
    const W = opts.W || 560, H = opts.H || 270;
    const cx = W / 2, cy = H / 2 - 4;
    const R = Math.min(cx - 56, cy - 40);
    if (!nodes.length) return '<p class="st-empty">暂无图节点数据</p>';

    const pos = {};
    nodes.forEach((id, i) => {
      if (opts.posMap && opts.posMap[id]) {
        pos[id] = opts.posMap[id];
      } else if (nodes.length === 1) {
        pos[id] = { x: cx, y: cy };
      } else {
        const ang = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
        pos[id] = { x: cx + Math.cos(ang) * R * 1.18, y: cy + Math.sin(ang) * R };
      }
    });

    const nodeStates = opts.nodeStates || {};
    const edgeStates = opts.edgeStates || {};
    const nodeSub = opts.nodeSub || {};
    const groupOf = opts.groupOf || null;

    // 检测反向平行边用于微曲防重叠
    const hasRev = (u, v) => directed && edges.some((x) => String(x.u) === String(v) && String(x.v) === String(u));

    const edgeSvg = edges.map((e, idx) => {
      const a = pos[e.u], b = pos[e.v];
      if (!a || !b) return '';
      const keyA = `${e.u}-${e.v}`, keyB = `${e.v}-${e.u}`;
      const stName = edgeStates[idx] || edgeStates[keyA] || (!directed && edgeStates[keyB]) || 'idle';
      const st = EDGE_PALETTE[stName] || EDGE_PALETTE.idle;

      if (String(e.u) === String(e.v)) {
        // 自环
        const sx = a.x, sy = a.y - 18;
        return `<path d="M ${sx - 8} ${sy} C ${sx - 24} ${sy - 34}, ${sx + 24} ${sy - 34}, ${sx + 8} ${sy}" fill="none" stroke="${st.color}" stroke-opacity="${st.op}" stroke-width="${st.width}"${directed ? ' marker-end="url(#visArr_' + stName + ')"' : ''}/>`;
      }

      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const rOff = 20;
      const x1 = a.x + ux * rOff, y1 = a.y + uy * rOff;
      const x2 = b.x - ux * (rOff + (directed ? 3 : 0)), y2 = b.y - uy * (rOff + (directed ? 3 : 0));

      let pathD = '', lx = (x1 + x2) / 2, ly = (y1 + y2) / 2;
      if (hasRev(e.u, e.v)) {
        const nx = -uy * 22, ny = ux * 22;
        const cpx = (x1 + x2) / 2 + nx, cpy = (y1 + y2) / 2 + ny;
        pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cpx.toFixed(1)} ${cpy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        lx = 0.25 * x1 + 0.5 * cpx + 0.25 * x2;
        ly = 0.25 * y1 + 0.5 * cpy + 0.25 * y2;
      } else {
        pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }

      const wTxt = (e.w !== '' && e.w !== undefined) ? String(e.w) : '';
      const dashAttr = st.dash ? ` stroke-dasharray="${st.dash}"` : '';
      return `<g>
        <path d="${pathD}" fill="none" stroke="${st.color}" stroke-opacity="${st.op}" stroke-width="${st.width}"${dashAttr}${directed ? ` marker-end="url(#visArr_${stName})"` : ''}/>
        ${wTxt ? `<g>
          <rect x="${(lx - 11).toFixed(1)}" y="${(ly - 9).toFixed(1)}" width="22" height="17" rx="5" fill="var(--panel, #fff)" fill-opacity="0.92" stroke="${st.color}" stroke-opacity="0.45" stroke-width="1"/>
          <text x="${lx.toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${stName === 'idle' ? 'var(--ink, #111)' : st.color}">${esc(wTxt)}</text>
        </g>` : ''}
      </g>`;
    }).join('');

    const nodeSvg = nodes.map((id) => {
      const p = pos[id];
      const stName = nodeStates[id] || 'idle';
      let st = STATE_PALETTE[stName] || STATE_PALETTE.idle;
      if (groupOf && groupOf[id] !== undefined && stName === 'idle') {
        const gc = GROUP_COLORS[groupOf[id] % GROUP_COLORS.length];
        st = { fill: `color-mix(in srgb, ${gc} 22%, var(--lg-card-bg, #fff))`, stroke: gc, ink: 'var(--ink, #111)' };
      }
      const sub = nodeSub[id] !== undefined ? String(nodeSub[id]) : '';
      const isActive = stName === 'active' || stName === 'swap';
      return `<g>
        ${isActive ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="24" fill="none" stroke="${st.stroke}" stroke-opacity="0.4" stroke-width="2.5"/>` : ''}
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="18.5" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${isActive ? '2.8' : '2.2'}"/>
        <text x="${p.x.toFixed(1)}" y="${(p.y + 4.5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${st.ink}">${esc(id)}</text>
        ${sub ? `<rect x="${(p.x - Math.max(18, sub.length * 3.8 + 6)).toFixed(1)}" y="${(p.y + 21).toFixed(1)}" width="${Math.max(36, sub.length * 7.6 + 12).toFixed(1)}" height="16" rx="5" fill="var(--panel, #fff)" fill-opacity="0.88" stroke="${st.stroke}" stroke-opacity="0.35" stroke-width="1"/>
        <text x="${p.x.toFixed(1)}" y="${(p.y + 32.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="660" fill="${stName === 'idle' ? 'var(--sk-a1, var(--accent, #007aff))' : st.stroke}">${esc(sub)}</text>` : ''}
      </g>`;
    }).join('');

    const markers = Object.entries(EDGE_PALETTE).map(([name, cfg]) =>
      `<marker id="visArr_${name}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.2 L 10 5 L 0 8.8 z" fill="${cfg.color}"/></marker>`
    ).join('');

    return `<svg class="st-graph-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="图论算法可视化"><defs>${markers}</defs>${edgeSvg}${nodeSvg}</svg>`;
  }

  /**
   * SVG 树形图（三次贝塞尔曲线分支 + 边标签 + 多节点状态）
   * root 节点约定: { id?, v, children?: [] } 或 { id?, v, l?, r?, edgeLabel? }
   */
  function drawTreeSvg(root, opts = {}) {
    if (!root) return '<p class="st-empty">树为空</p>';
    const list = [];
    const edges = [];
    let leafX = 0;
    const getChildren = (n) => {
      if (Array.isArray(n.children)) return n.children.filter(Boolean);
      const out = [];
      if (n.l) out.push(Object.assign({ _branch: n.l.edgeLabel !== undefined ? n.l.edgeLabel : '' }, n.l));
      if (n.r) out.push(Object.assign({ _branch: n.r.edgeLabel !== undefined ? n.r.edgeLabel : '' }, n.r));
      return out;
    };

    const layout = (node, depth, branchLbl) => {
      const kids = getChildren(node);
      let x;
      const kidInfos = kids.map((ch) => layout(ch, depth + 1, ch._branch || ch.edgeLabel || ''));
      if (!kidInfos.length) {
        x = leafX++;
      } else if (kidInfos.length === 1) {
        x = kidInfos[0].x;
      } else {
        x = (kidInfos[0].x + kidInfos[kidInfos.length - 1].x) / 2;
      }
      const info = {
        id: node.id !== undefined ? String(node.id) : String(node.v),
        val: node.v,
        sub: node.sub || '',
        x,
        y: depth,
        branchLbl,
      };
      list.push(info);
      kidInfos.forEach((k) => edges.push([info, k]));
      return info;
    };
    layout(root, 0, '');

    const maxX = Math.max(1, leafX - 1);
    const maxY = Math.max(1, ...list.map((n) => n.y));
    const W = Math.max(440, Math.min(760, list.length * 48));
    const rowH = opts.compact ? 48 : 58;
    const H = Math.max(190, (maxY + 1) * rowH + 30);
    const px = (n) => (leafX <= 1 ? W / 2 : 38 + (n.x / maxX) * (W - 76));
    const py = (n) => 30 + n.y * rowH;

    const nodeStates = opts.nodeStates || {};
    const nodeSub = opts.nodeSub || {};
    const edgeLabels = opts.edgeLabels || {};

    const eSvg = edges.map(([a, b]) => {
      const x1 = px(a), y1 = py(a), x2 = px(b), y2 = py(b);
      const my = (y1 + y2) / 2;
      const stB = nodeStates[b.id] || 'idle';
      const hl = stB === 'active' || stB === 'done' || stB === 'covered' || stB === 'queue';
      const col = hl ? (STATE_PALETTE[stB]?.stroke || '#10b981') : 'var(--ink-2, #64748b)';
      const lbl = edgeLabels[`${a.id}-${b.id}`] || b.branchLbl || '';
      const mx = (x1 + x2) / 2, ly = (y1 + y2) / 2;
      return `<g>
        <path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-opacity="${hl ? '0.95' : '0.42'}" stroke-width="${hl ? '2.8' : '2'}"/>
        ${lbl !== '' ? `<rect x="${(mx - 10).toFixed(1)}" y="${(ly - 9).toFixed(1)}" width="20" height="17" rx="5" fill="var(--panel, #fff)" fill-opacity="0.94" stroke="${col}" stroke-opacity="0.45" stroke-width="1"/>
        <text x="${mx.toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${hl ? col : 'var(--ink, #111)'}">${esc(lbl)}</text>` : ''}
      </g>`;
    }).join('');

    const nSvg = list.map((n) => {
      const x = px(n), y = py(n);
      const stName = nodeStates[n.id] || 'idle';
      const st = STATE_PALETTE[stName] || STATE_PALETTE.idle;
      const valStr = String(n.val);
      const rx = Math.max(16, Math.min(34, valStr.length * 4.5 + 8));
      const sub = nodeSub[n.id] !== undefined ? nodeSub[n.id] : n.sub;
      return `<g>
        <rect x="${(x - rx).toFixed(1)}" y="${(y - 16).toFixed(1)}" width="${(rx * 2).toFixed(1)}" height="32" rx="16" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${stName === 'idle' ? '2' : '2.7'}"/>
        <text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${st.ink}">${esc(valStr)}</text>
        ${sub ? `<text x="${x.toFixed(1)}" y="${(y + 27).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${st.stroke}">${esc(sub)}</text>` : ''}
      </g>`;
    }).join('');

    return `<svg class="st-graph-svg" viewBox="0 0 ${W} ${H}">${eSvg}${nSvg}</svg>`;
  }

  /**
   * 玻璃数组格子 + 区间框 + 指针标签
   */
  function drawArrayHtml(arr, opts = {}) {
    const states = opts.states || {};
    const pointers = opts.pointers || {}; // { index: ['L','i'] }
    const win = opts.windowRange || null; // [L, R]
    const subLabels = opts.subLabels || {};
    return `<div class="vis-array">${arr.map((v, i) => {
      const st = states[i] || (win && i >= win[0] && i <= win[1] ? 'queue' : 'idle');
      const ptrs = Array.isArray(pointers[i]) ? pointers[i] : (pointers[i] ? [pointers[i]] : []);
      const sub = subLabels[i] !== undefined ? subLabels[i] : '';
      return `<div class="vis-cell-wrap">
        <span class="vis-idx">[${i}]</span>
        <div class="vis-cell is-${esc(st)}">${esc(v)}</div>
        ${sub !== '' ? `<span class="vis-sub">${esc(sub)}</span>` : ''}
        <div class="vis-ptrs">${ptrs.map((p) => `<span class="vis-ptr">▲ ${esc(p)}</span>`).join('')}</div>
      </div>`;
    }).join('')}</div>`;
  }

  /**
   * 五色语义 SVG 柱状图 + 可选折线 + log10 对数缩放
   */
  function drawBarsSvg(arr, opts = {}) {
    if (!arr.length) return '<p class="st-empty">暂无数值</p>';
    const W = opts.W || 560, H = opts.H || 175;
    const states = opts.states || {};
    const labels = opts.labels || null;
    const logScale = Boolean(opts.logScale);
    const vals = arr.map((x) => {
      const n = Number(x) || 0;
      return logScale ? (n <= 0 ? 0 : Math.log10(n + 1)) : Math.abs(n);
    });
    const maxV = Math.max(1e-6, ...vals);
    const padX = 18, padTop = 24, padBot = 26;
    const plotW = W - padX * 2, plotH = H - padTop - padBot;
    const colW = plotW / arr.length;
    const barW = Math.max(10, Math.min(34, colW * 0.66));

    const BAR_COLS = {
      idle: 'var(--sk-a1, var(--accent, #007aff))',
      cmp: '#f59e0b',
      active: '#f59e0b',
      swap: '#ef4444',
      pivot: '#8b5cf6',
      done: '#10b981',
      queue: '#0ea5e9',
    };

    const pts = [];
    const bars = arr.map((raw, i) => {
      const h = Math.max(8, (vals[i] / maxV) * plotH);
      const x = padX + i * colW + (colW - barW) / 2;
      const y = H - padBot - h;
      const cx = x + barW / 2;
      pts.push(`${cx.toFixed(1)},${y.toFixed(1)}`);
      const st = states[i] || 'idle';
      const fill = BAR_COLS[st] || BAR_COLS.idle;
      const disp = String(raw).length > 6 ? String(raw).slice(0, 5) + '…' : String(raw);
      const lbl = labels ? labels[i] : i;
      return `<g>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${fill}" fill-opacity="${st === 'idle' ? '0.78' : '0.96'}"/>
        <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink, #111)">${esc(disp)}</text>
        <text x="${cx.toFixed(1)}" y="${(H - 8).toFixed(1)}" text-anchor="middle" font-size="10" fill="var(--ink-2, #666)">${esc(lbl)}</text>
      </g>`;
    }).join('');

    const curve = opts.showCurve && pts.length >= 2
      ? `<polyline points="${pts.join(' ')}" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.88"/>`
      : '';

    return `<svg class="st-graph-svg" style="max-height:195px;" viewBox="0 0 ${W} ${H}">${bars}${curve}</svg>`;
  }

  window.CQVisCore = {
    esc,
    GROUP_COLORS,
    createPlayer,
    drawGraphSvg,
    drawTreeSvg,
    drawArrayHtml,
    drawBarsSvg,
  };
})();
