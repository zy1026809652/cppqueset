/**
 * apple-hig-motion.js —— Apple Fluid Interfaces 全站交互与物理弹簧引擎（CSP 安全，零内联脚本）
 *
 * 严格依据 `apple-design` skill（WWDC Designing Fluid Interfaces + Apple HIG）：
 *   1) Analytic Damped Harmonic Oscillator Spring Engine (`SpringRunner`)：
 *      采用 Apple 双参数（dampingRatio + response），默认临界阻尼（1.0, 0.34s），
 *      动量甩动微回弹（0.8, 0.30s）；2D 独立 X/Y/W/H 分解弹簧，打断重目标时无缝继承
 *      实时呈现坐标与实时速度（零速度断崖）。
 *   2) Interruptible Sliding Pills：覆盖全站 11 类导航/分段/标签/筛选栏，全程由
 *      SpringRunner 驱动，快速连点中途任意转向均丝滑连贯。
 *   3) 1:1 Pointer Drag + Synced Backdrop Dimming + Rubber-Band + Momentum Projection：
 *      抽屉（积分商城）与弹层（更新日志/留言箱/工具箱/弹窗/趣味实验室）支持跟手拖曳、
 *      抓取偏移保真、越界橡皮筋阻力、Apple `project(v, 0.998)` 动量外推 + 松手速度无缝
 *      接力进弹簧、飞行中途可再次抓取反转，以及底层内容景深后推（避开 .level-page 护住 sticky）。
 *   4) Interruptible <details> Disclosures + Popup Auto-Dismiss
 *   5) Scroll-Edge Elevation + 50% Split-View Detent + Multimodal Harmony (Haptic + Visual)
 *   6) Global Pointer-Down Immediate Response (10px Hysteresis Drag-Away Cancel)
 *   7) Offline/Online Gentle Toast + VisualViewport Soft-Keyboard Guard + Capture Esc Stack
 */
(() => {
  'use strict';
  if (window.__CQ_APPLE_HIG_MOTION_INIT) return;
  window.__CQ_APPLE_HIG_MOTION_INIT = true;

  const REDUCED_MQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function allowMotion() {
    if (REDUCED_MQ && REDUCED_MQ.matches) return false;
    if (document.body && document.body.classList.contains('no-motion')) return false;
    const tier = document.documentElement.dataset.fxTier;
    if (tier === 'off' || tier === 'minimal') return false;
    return true;
  }

  function haptic(ms = 6) {
    try {
      const active = !navigator.userActivation || navigator.userActivation.hasBeenActive;
      if (active && navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {}
  }

  /* =========================================================================
   * 0. 解析阻尼谐振弹簧引擎（Apple WWDC dampingRatio + response 模型）
   * ========================================================================= */
  function rubberband(overshoot, dim, constant = 0.55) {
    const abs = Math.abs(overshoot);
    const val = (abs * dim * constant) / (dim + constant * abs);
    return overshoot < 0 ? -val : val;
  }

  function project(velocityPxPerSec, decelerationRate = 0.998) {
    return (velocityPxPerSec / 1000) * decelerationRate / (1 - decelerationRate);
  }

  function stepSpringAxis(ax, dt) {
    const omega = (2 * Math.PI) / Math.max(0.08, ax.response);
    const zeta = Math.max(0.2, ax.damping);
    const x0 = ax.value - ax.target;
    const v0 = ax.velocity;

    let x, v;
    if (Math.abs(zeta - 1) < 1e-4) {
      const exp = Math.exp(-omega * dt);
      const a = x0;
      const b = v0 + omega * x0;
      x = (a + b * dt) * exp;
      v = (b - omega * (a + b * dt)) * exp;
    } else if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const exp = Math.exp(-zeta * omega * dt);
      const cos = Math.cos(wd * dt);
      const sin = Math.sin(wd * dt);
      const c1 = x0;
      const c2 = (v0 + zeta * omega * x0) / wd;
      x = exp * (c1 * cos + c2 * sin);
      v = exp * ((c2 * wd - c1 * zeta * omega) * cos - (c1 * wd + c2 * zeta * omega) * sin);
    } else {
      const s = omega * Math.sqrt(zeta * zeta - 1);
      const r1 = -zeta * omega + s;
      const r2 = -zeta * omega - s;
      const c1 = (v0 - r2 * x0) / (r1 - r2);
      const c2 = x0 - c1;
      const e1 = Math.exp(r1 * dt);
      const e2 = Math.exp(r2 * dt);
      x = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }

    ax.value = ax.target + x;
    ax.velocity = v;
    const settled = Math.abs(x) < ax.epsilon && Math.abs(v) < ax.vEpsilon;
    if (settled) {
      ax.value = ax.target;
      ax.velocity = 0;
    }
    return settled;
  }

  function createSpring({ values, damping = 1.0, response = 0.34, onUpdate, onComplete }) {
    const keys = Object.keys(values);
    const axes = {};
    for (const k of keys) {
      axes[k] = {
        value: Number(values[k]) || 0,
        target: Number(values[k]) || 0,
        velocity: 0,
        damping,
        response,
        epsilon: 0.15,
        vEpsilon: 0.8,
      };
    }

    let raf = 0;
    let lastT = 0;
    let cancelled = false;

    const snapshot = () => {
      const out = {};
      for (const k of keys) out[k] = axes[k].value;
      return out;
    };

    const tick = (now) => {
      raf = 0;
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;

      let allDone = true;
      for (const k of keys) {
        if (!stepSpringAxis(axes[k], dt)) allDone = false;
      }
      if (onUpdate) onUpdate(snapshot(), axes);
      if (allDone) {
        if (onComplete) onComplete(snapshot());
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    return {
      setTarget(nextTargets, opts = {}) {
        cancelled = false;
        const d = opts.damping !== undefined ? opts.damping : damping;
        const r = opts.response !== undefined ? opts.response : response;
        for (const k of keys) {
          if (nextTargets[k] !== undefined) axes[k].target = Number(nextTargets[k]);
          if (opts.velocities && opts.velocities[k] !== undefined) axes[k].velocity = Number(opts.velocities[k]);
          if (opts.immediate && nextTargets[k] !== undefined) {
            axes[k].value = Number(nextTargets[k]);
            axes[k].velocity = 0;
          }
          axes[k].damping = d;
          axes[k].response = r;
        }
        if (opts.immediate) {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          if (onUpdate) onUpdate(snapshot(), axes);
          if (onComplete) onComplete(snapshot());
          return;
        }
        if (!raf) {
          lastT = performance.now();
          raf = requestAnimationFrame(tick);
        }
      },
      stop() {
        cancelled = true;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      },
      getState() {
        const out = {};
        for (const k of keys) out[k] = { value: axes[k].value, velocity: axes[k].velocity, target: axes[k].target };
        return out;
      },
      isRunning() {
        return raf !== 0;
      },
    };
  }

  window.__CQ_APPLE_SPRING = { createSpring, project, rubberband, version: '2.0' };

  /* =========================================================================
   * 1. 原点锚定（Anchored Origins）
   * ========================================================================= */
  let lastTriggerRect = null;
  let lastTriggerAt = 0;

  document.addEventListener('pointerdown', (e) => {
    const btn = e.target && e.target.closest
      ? e.target.closest('button, a, [role="button"], summary')
      : null;
    if (!btn) return;
    lastTriggerRect = btn.getBoundingClientRect();
    lastTriggerAt = performance.now();
  }, { passive: true, capture: true });

  function anchorToTrigger(box) {
    if (!box || !lastTriggerRect || performance.now() - lastTriggerAt > 800) return;
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const tx = (lastTriggerRect.left + lastTriggerRect.width / 2) - r.left;
    const ty = (lastTriggerRect.top + lastTriggerRect.height / 2) - r.top;
    const cx = Math.max(-40, Math.min(r.width + 40, tx));
    const cy = Math.max(-40, Math.min(r.height + 40, ty));
    box.style.transformOrigin = `${Math.round(cx)}px ${Math.round(cy)}px`;
  }

  /* =========================================================================
   * 2. 全局 11 类可打断速度连续弹簧滑动胶囊指示器
   * ========================================================================= */
  const PILL_CONFIGS = [
    { container: '.nav', active: 'a.is-active, a[aria-current="page"]' },
    { container: '.seg', active: 'button.active, button[aria-pressed="true"]' },
    { container: '.admin .tabs', active: 'button.active' },
    { container: '.auth-role-seg', active: 'button.is-on, button[aria-pressed="true"], button.active' },
    { container: '.cz-tabs', active: 'button.active, button[aria-selected="true"]' },
    { container: '.ib-tabs', active: 'button.is-on, button.active' },
    { container: '.st-tabs', active: 'button.is-on, button.active' },
    { container: '.kb-skins', active: 'button[aria-pressed="true"]' },
    { container: '.kb-filter-bar', active: 'button.is-on, button[aria-pressed="true"]' },
    { container: '.cz-filter-bar', active: 'button.is-on, button[aria-pressed="true"]' },
    { container: '.fun-tabs', active: 'button.is-on, button.active, button[aria-selected="true"]' },
  ];

  const pillMap = new WeakMap();
  const pillSpringMap = new WeakMap();
  const observedBoxes = new WeakSet();
  const resizeObs = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => schedulePillSync())
    : null;

  function syncPill(box, activeSel) {
    if (!box || !box.isConnected) return;
    if (resizeObs && !observedBoxes.has(box)) {
      observedBoxes.add(box);
      try { resizeObs.observe(box); } catch {}
    }

    const target = box.querySelector(activeSel);
    let pill = pillMap.get(box);
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'apple-seg-pill';
      pill.setAttribute('aria-hidden', 'true');
      box.insertBefore(pill, box.firstChild);
      pillMap.set(box, pill);
    }

    if (!target || target.offsetParent === null || !allowMotion()) {
      const sp = pillSpringMap.get(pill);
      if (sp) sp.stop();
      if (pill.classList.contains('is-ready')) pill.classList.remove('is-ready');
      return;
    }

    const boxRect = box.getBoundingClientRect();
    const tgtRect = target.getBoundingClientRect();
    if (!tgtRect.width || !tgtRect.height || !boxRect.width) return;

    const nextX = tgtRect.left - boxRect.left + box.scrollLeft;
    const nextY = tgtRect.top - boxRect.top + box.scrollTop;
    const nextW = tgtRect.width;
    const nextH = tgtRect.height;

    let spring = pillSpringMap.get(pill);
    const wasReady = pill.classList.contains('is-ready');
    if (!spring) {
      spring = createSpring({
        values: { x: nextX, y: nextY, w: nextW, h: nextH },
        damping: 1.0,
        response: 0.30,
        onUpdate(val) {
          pill.style.transform = `translate3d(${val.x.toFixed(2)}px, ${val.y.toFixed(2)}px, 0)`;
          pill.style.width = `${Math.max(0, val.w).toFixed(2)}px`;
          pill.style.height = `${Math.max(0, val.h).toFixed(2)}px`;
        },
      });
      pillSpringMap.set(pill, spring);
    }

    const cur = spring.getState();
    if (
      wasReady &&
      Math.abs(cur.x.target - nextX) < 0.5 &&
      Math.abs(cur.y.target - nextY) < 0.5 &&
      Math.abs(cur.w.target - nextW) < 0.5 &&
      Math.abs(cur.h.target - nextH) < 0.5
    ) {
      return;
    }

    pill.dataset.x = String(nextX);
    pill.dataset.y = String(nextY);
    pill.dataset.w = String(nextW);
    pill.dataset.h = String(nextH);
    pill.classList.add('is-ready');

    spring.setTarget(
      { x: nextX, y: nextY, w: nextW, h: nextH },
      { immediate: !wasReady, damping: 1.0, response: 0.30 }
    );
  }

  let pillRaf = 0;
  function syncAllPills() {
    pillRaf = 0;
    for (const cfg of PILL_CONFIGS) {
      document.querySelectorAll(cfg.container).forEach((box) => syncPill(box, cfg.active));
    }
  }

  function schedulePillSync() {
    if (pillRaf) return;
    pillRaf = requestAnimationFrame(syncAllPills);
  }

  /* =========================================================================
   * 3. 苹果抓手条注入 + 顶栏磨砂提示迁移 + 模态底层景深状态同步
   * ========================================================================= */
  function syncSheetDepth() {
    if (!document.body) return;
    const hasOpenSheet = Boolean(
      document.querySelector('.cz.is-open, .wn.is-open, .ib-modal:not([hidden]), .st-veil:not([hidden]), #modal:not([hidden]), .fun-veil:not([hidden])')
    );
    document.body.classList.toggle('apple-sheet-depth', hasOpenSheet && allowMotion());
  }

  function updateNavOverflow() {
    document.querySelectorAll('.topbar .nav').forEach((nav) => {
      const overflowing = nav.scrollWidth > nav.clientWidth + 2;
      nav.classList.toggle('is-overflowing', overflowing);
    });
  }

  function enhanceChrome() {
    updateNavOverflow();
    document.querySelectorAll('.wn-head, .ib-head, .st-head, .fun-head').forEach((head) => {
      if (head.querySelector('.apple-grabber')) return;
      const g = document.createElement('i');
      g.className = 'apple-grabber';
      g.setAttribute('aria-hidden', 'true');
      head.appendChild(g);
    });
    document.querySelectorAll('.cz-panel').forEach((panel) => {
      if (panel.querySelector('.apple-grabber-side')) return;
      const g = document.createElement('i');
      g.className = 'apple-grabber apple-grabber-side';
      g.setAttribute('aria-hidden', 'true');
      panel.appendChild(g);
    });
    document.querySelectorAll('.topbar-tools .icon-btn[title]').forEach((btn) => {
      const tip = btn.getAttribute('title');
      if (!tip) return;
      if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', tip);
      btn.setAttribute('data-apple-tip', tip);
      btn.removeAttribute('title');
    });
    syncSheetDepth();
  }

  /* =========================================================================
   * 4. 1:1 跟手拖曳 + 遮罩联动淡出 + 橡皮筋阻力 + 动量外推 + 速度接力弹簧
   * ========================================================================= */
  function readLiveOffset(el, axis) {
    if (el._springOffset !== undefined && el._springDriver && el._springDriver.isRunning()) {
      return el._springOffset;
    }
    const tr = getComputedStyle(el).transform;
    if (!tr || tr === 'none') return 0;
    try {
      const m = new DOMMatrixReadOnly(tr);
      return axis === 'x' ? m.m41 : m.m42;
    } catch {
      return 0;
    }
  }

  function wireSwipeDismiss({ panelSel, handleSel, axis, closeSel, veilSel }) {
    document.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !allowMotion()) return;
      const target = e.target;
      if (!target || !target.closest) return;
      if (target.closest('button, a, input, textarea, select, [contenteditable="true"]')) return;

      const handle = target.closest(handleSel);
      const panel = target.closest(panelSel);
      if (!panel || (!handle && axis === 'y')) return;

      const veil = veilSel
        ? (panel.parentElement && panel.parentElement.querySelector(veilSel)) || document.querySelector(veilSel)
        : null;

      let startOffset = readLiveOffset(panel, axis);
      if (panel._springDriver) {
        panel._springDriver.stop();
        panel._springDriver = null;
      }

      const pointerId = e.pointerId;
      const startClient = axis === 'x' ? e.clientX : e.clientY;
      const crossStart = axis === 'x' ? e.clientY : e.clientX;
      let committed = Math.abs(startOffset) > 1;
      let currentOffset = startOffset;
      const samples = [{ pos: startOffset, t: performance.now() }];

      const applyOffset = (offset, dim) => {
        panel._springOffset = offset;
        panel.style.transform = axis === 'x'
          ? `translate3d(${offset.toFixed(1)}px, 0, 0)`
          : `translate3d(0, ${offset.toFixed(1)}px, 0)`;
        if (veil) {
          const progress = Math.max(0, Math.min(1, offset / dim));
          veil.style.opacity = String(Math.max(0.15, 1 - progress * 0.85));
        }
      };

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId) return;
        const delta = (axis === 'x' ? ev.clientX : ev.clientY) - startClient;
        const crossDelta = (axis === 'x' ? ev.clientY : ev.clientX) - crossStart;

        if (!committed) {
          if (Math.abs(delta) < 10 && Math.abs(crossDelta) < 10) return;
          if (Math.abs(crossDelta) > Math.abs(delta) * 1.15) {
            cleanup();
            return;
          }
          committed = true;
          try { panel.setPointerCapture(pointerId); } catch {}
        }

        const raw = startOffset + delta;
        const dim = axis === 'x' ? Math.max(240, panel.offsetWidth) : Math.max(240, panel.offsetHeight);
        currentOffset = raw >= 0 ? raw : rubberband(raw, dim, 0.55);

        const now = performance.now();
        samples.push({ pos: currentOffset, t: now });
        while (samples.length > 6 || (samples.length > 2 && now - samples[0].t > 110)) {
          samples.shift();
        }

        applyOffset(currentOffset, dim);
      };

      const onEnd = (ev) => {
        if (ev.pointerId !== pointerId) return;
        cleanup();
        if (!committed) return;

        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = Math.max(12, last.t - first.t);
        const velocity = ((last.pos - first.pos) / dt) * 1000;
        const dim = axis === 'x' ? Math.max(240, panel.offsetWidth) : Math.max(240, panel.offsetHeight);
        const projected = currentOffset + project(velocity, 0.998);
        const shouldClose = currentOffset > 0 && (projected > dim * 0.42 || currentOffset > dim * 0.38);

        haptic(6);

        if (shouldClose) {
          const exitTarget = axis === 'x' ? dim : Math.min(dim, 360);
          let closed = false;
          const finishClose = () => {
            if (closed) return;
            closed = true;
            if (panel._springDriver) { panel._springDriver.stop(); panel._springDriver = null; }
            panel._springOffset = 0;
            panel.style.transform = '';
            panel.style.opacity = '';
            if (veil) veil.style.opacity = '';
            const closeBtn = panel.querySelector(closeSel) || (panel.parentElement && panel.parentElement.querySelector(closeSel));
            if (closeBtn) closeBtn.click();
          };
          const driver = createSpring({
            values: { pos: currentOffset },
            damping: 1.0,
            response: 0.24,
            onUpdate(v) {
              applyOffset(v.pos, dim);
              const prog = Math.max(0, Math.min(1, v.pos / exitTarget));
              panel.style.opacity = String(Math.max(0, 1 - prog * 0.92));
            },
            onComplete: finishClose,
          });
          panel._springDriver = driver;
          driver.setTarget({ pos: exitTarget }, { velocities: { pos: Math.max(velocity, 360) }, damping: 1.0, response: 0.24 });
          setTimeout(finishClose, 380);
        } else {
          const driver = createSpring({
            values: { pos: currentOffset },
            damping: 0.82,
            response: 0.30,
            onUpdate(v) {
              applyOffset(v.pos, dim);
            },
            onComplete() {
              if (panel._springDriver === driver) panel._springDriver = null;
              panel._springOffset = 0;
              panel.style.transform = '';
              if (veil) veil.style.opacity = '';
            },
          });
          panel._springDriver = driver;
          driver.setTarget({ pos: 0 }, { velocities: { pos: velocity }, damping: 0.82, response: 0.30 });
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', onEnd, { passive: true });
      window.addEventListener('pointercancel', onEnd, { passive: true });
    });
  }

  /* =========================================================================
   * 5. 全局即时 Pointer-Down 按压反馈（10px 拖离取消，零点击阻断）
   * ========================================================================= */
  const PRESS_SEL = [
    '.ib-btn', '.ib-lv-link', '.st-rail-item', '.st-item', '.st-edge-btn',
    '.st-edge-toggle', '.cq-fxt-row', '.gdk-more-item', '.cz-special',
    '.m-app', '.m-sheet-item', '.dsk-side-item', '.dsk-dock-item',
    '.fun-tab', '.fun-btn', '.ad-row-btn', '.admin .btn',
  ].join(', ');

  function wireImmediatePress() {
    document.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !allowMotion()) return;
      const el = e.target && e.target.closest ? e.target.closest(PRESS_SEL) : null;
      if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      el.classList.add('is-apple-pressed');
      const pid = e.pointerId;
      const x0 = e.clientX;
      const y0 = e.clientY;
      const clear = () => {
        el.classList.remove('is-apple-pressed');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', clear);
        window.removeEventListener('pointercancel', clear);
      };
      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        const r = el.getBoundingClientRect();
        const outside = ev.clientX < r.left - 10 || ev.clientX > r.right + 10
          || ev.clientY < r.top - 10 || ev.clientY > r.bottom + 10;
        if (outside || Math.hypot(ev.clientX - x0, ev.clientY - y0) > 22) clear();
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', clear, { passive: true, once: true });
      window.addEventListener('pointercancel', clear, { passive: true, once: true });
    }, { passive: true });
  }

  /* =========================================================================
   * 6. 可打断顺滑折叠面板（<details>）与弹出菜单自动收起
   * ========================================================================= */
  const ACCORDION_SEL = 'details.acc, details.kb-details, details.kb-archive, details.kb-ex-sol';
  const POPUP_DETAILS_SEL = 'details.pg-more-actions, details.ad-more, details.ad-menu';

  function wireDetailsMotion() {
    document.addEventListener('click', (e) => {
      const summary = e.target && e.target.closest ? e.target.closest('summary') : null;
      if (!summary) return;
      const details = summary.parentElement;
      if (!details || !details.matches || !details.matches(ACCORDION_SEL)) return;
      if (!allowMotion() || typeof details.animate !== 'function') return;

      e.preventDefault();

      const curH = details.offsetHeight;
      if (details._detTimer) {
        clearTimeout(details._detTimer);
        details._detTimer = 0;
      }
      if (details._detAnim) {
        const old = details._detAnim;
        details._detAnim = null;
        old.onfinish = null;
        old.oncancel = null;
        try { old.cancel(); } catch {}
      }

      const closing = details.open && details.dataset.detClosing !== '1';
      if (closing) {
        const endH = summary.offsetHeight;
        if (curH <= endH + 2) {
          details.open = false;
          details.dataset.detClosing = '';
          return;
        }
        details.dataset.detClosing = '1';
        details.style.overflow = 'hidden';
        const anim = details.animate(
          [{ height: `${curH}px` }, { height: `${endH}px` }],
          { duration: 220, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
        );
        details._detAnim = anim;
        let finished = false;
        const finishClose = () => {
          if (finished) return;
          finished = true;
          if (details._detTimer) {
            clearTimeout(details._detTimer);
            details._detTimer = 0;
          }
          if (details._detAnim === anim) details._detAnim = null;
          details.open = false;
          details.dataset.detClosing = '';
          details.style.overflow = '';
          details.style.height = '';
        };
        anim.onfinish = finishClose;
        anim.oncancel = finishClose;
        details._detTimer = setTimeout(finishClose, 280);
      } else {
        details.dataset.detClosing = '';
        const startH = curH || summary.offsetHeight;
        details.open = true;
        const endH = details.scrollHeight;
        if (endH <= startH + 2) return;
        details.style.overflow = 'hidden';
        const anim = details.animate(
          [{ height: `${startH}px` }, { height: `${endH}px` }],
          { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
        );
        details._detAnim = anim;
        let finished = false;
        const finishOpen = () => {
          if (finished) return;
          finished = true;
          if (details._detTimer) {
            clearTimeout(details._detTimer);
            details._detTimer = 0;
          }
          if (details._detAnim === anim) details._detAnim = null;
          details.style.overflow = '';
          details.style.height = '';
        };
        anim.onfinish = finishOpen;
        anim.oncancel = finishOpen;
        details._detTimer = setTimeout(finishOpen, 320);
      }
    });

    document.addEventListener('pointerdown', (e) => {
      document.querySelectorAll(`${POPUP_DETAILS_SEL}[open]`).forEach((d) => {
        if (!d.contains(e.target)) d.open = false;
      });
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      document.querySelectorAll(`${POPUP_DETAILS_SEL}[open]`).forEach((d) => { d.open = false; });
    });
  }

  /* =========================================================================
   * 7. 滚动边缘状态（body.is-scrolled）+ 50% 分栏居中磁吸 + 多模态和谐反馈
   * ========================================================================= */
  function wireScrollEdge() {
    let raf = 0;
    let lastScrolled = null;
    const update = () => {
      raf = 0;
      const v = document.getElementById('view');
      const y = (window.scrollY || 0) + (v ? (v.scrollTop || 0) : 0);
      const next = y > 8;
      if (document.body && next !== lastScrolled) {
        lastScrolled = next;
        document.body.classList.toggle('is-scrolled', next);
      }
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const v = document.getElementById('view');
    if (v) v.addEventListener('scroll', onScroll, { passive: true });
    update();
  }

  function wireSplitterDetent() {
    let inDetent = false;
    let isDraggingSplitter = false;
    let activeSplitter = null;
    document.addEventListener('pointerdown', (e) => {
      const sp = e.target && e.target.closest ? e.target.closest('.pane-splitter') : null;
      if (sp) {
        isDraggingSplitter = true;
        activeSplitter = sp;
      }
    }, { passive: true });
    document.addEventListener('pointermove', () => {
      if (!isDraggingSplitter) return;
      const splitter = activeSplitter && activeSplitter.classList.contains('is-dragging')
        ? activeSplitter
        : document.querySelector('.pane-splitter.is-dragging');
      if (!splitter) { inDetent = false; return; }
      const lp = splitter.closest('.level-page');
      if (!lp) return;
      const raw = parseFloat(lp.style.getPropertyValue('--split-left'));
      if (!Number.isFinite(raw)) return;
      let pct = raw;
      if (Math.abs(raw - 50) <= 1.5) {
        pct = 50;
        lp.style.setProperty('--split-left', '50%');
        if (!inDetent) {
          inDetent = true;
          haptic(6);
        }
      } else {
        inDetent = false;
      }
      const tip = splitter.querySelector('.pane-splitter-tip');
      if (tip) {
        const leftR = Math.round(pct);
        tip.textContent = leftR === 50 ? '50% · 50%（居中）' : `${leftR}% · ${100 - leftR}%`;
      }
    }, { passive: true });

    const endDrag = () => {
      if (!isDraggingSplitter) return;
      isDraggingSplitter = false;
      const tip = activeSplitter ? activeSplitter.querySelector('.pane-splitter-tip') : null;
      activeSplitter = null;
      inDetent = false;
      if (tip && tip.textContent.includes('%')) {
        tip.textContent = '拖动调宽 · 双击复原';
      }
    };
    document.addEventListener('pointerup', endDrag, { passive: true });
    document.addEventListener('pointercancel', endDrag, { passive: true });
  }

  function wireCopyMicroFeedback() {
    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.sample-copy, .st-copy-btn') : null;
      if (!btn) return;
      btn.classList.add('is-copied');
      haptic(5);
      clearTimeout(btn._appleCopyTimer);
      btn._appleCopyTimer = setTimeout(() => {
        btn.classList.remove('is-copied');
      }, 1400);
    }, { passive: true });
  }

  function triggerAuthShake(errEl) {
    if (!allowMotion() || !errEl || errEl.hidden || !errEl.textContent.trim()) return;
    const card = errEl.closest('.auth-card, .login-card');
    if (!card) return;
    haptic(12);
    card.classList.remove('apple-shake');
    void card.offsetWidth;
    card.classList.add('apple-shake');
    setTimeout(() => card.classList.remove('apple-shake'), 420);
  }

  /* =========================================================================
   * 8. 初始化与全局 DOM 观察
   * ========================================================================= */
  function init() {
    enhanceChrome();
    schedulePillSync();
    wireImmediatePress();
    wireDetailsMotion();
    wireScrollEdge();
    wireSplitterDetent();
    wireCopyMicroFeedback();

    let chromeRaf = 0;
    const scheduleChrome = () => {
      if (chromeRaf) return;
      chromeRaf = requestAnimationFrame(() => {
        chromeRaf = 0;
        enhanceChrome();
      });
    };

    const pillContainerSel = PILL_CONFIGS.map((c) => c.container).join(', ');
    const isDecorativeChildList = (m) => {
      if (window.CQEnv && window.CQEnv.isDecorativeMutations([m])) return true;
      const t = m.target;
      if (t && t.nodeType === 1 && (
        t.matches('.cz-trail-layer, .fxc-layer, .fxu-stage, .tutor, .tutor-fab, #cyberParticles, #toasts')
        || t.closest('.cz-trail-layer, .fxc-layer, .fxu-stage, .tutor, #cyberParticles')
        || (typeof t.className === 'string' && /(?:^|\s)(?:ux-|fxc-|fxu-)/.test(t.className))
      )) {
        return true;
      }
      const total = m.addedNodes.length + m.removedNodes.length;
      if (!total) return true;
      for (let i = 0; i < m.addedNodes.length; i += 1) {
        const n = m.addedNodes[i];
        if (n && n.nodeType === 3) continue;
        const cn = n && typeof n.className === 'string' ? n.className : '';
        if (!n || n.nodeType !== 1 || (!n.matches('.cz-tr, .cz-trail-canvas, .mat-sheen, .mat-shard, .cy-particle, #cq4kSweep, .fx-trail-canvas, .fxc-layer, .fxu-stage, .apple-seg-pill') && !/(?:^|\s)(?:ux-|fxc-|fxu-)/.test(cn))) return false;
      }
      for (let i = 0; i < m.removedNodes.length; i += 1) {
        const n = m.removedNodes[i];
        if (n && n.nodeType === 3) continue;
        const cn = n && typeof n.className === 'string' ? n.className : '';
        if (!n || n.nodeType !== 1 || (!n.matches('.cz-tr, .cz-trail-canvas, .mat-sheen, .mat-shard, .cy-particle, #cq4kSweep, .fx-trail-canvas, .fxc-layer, .fxu-stage, .apple-seg-pill') && !/(?:^|\s)(?:ux-|fxc-|fxu-)/.test(cn))) return false;
      }
      return true;
    };

    const obs = new MutationObserver((mutations) => {
      let needPill = false;
      let needChrome = false;
      for (const m of mutations) {
        if (m.type === 'attributes') {
          const el = m.target;
          if (el && el.nodeType === 1 && (
            el.classList.contains('apple-seg-pill') || el.classList.contains('apple-grabber')
            || el.matches('.cz-tr, .cz-trail-canvas, .mat-sheen, .mat-shard, .cy-particle, #cq4kSweep, .fxc-layer, .fxu-stage, .tutor-fab')
            || el.closest('.fxc-layer, .fxu-stage, .cz-trail-layer, .tutor-fab')
            || (typeof el.className === 'string' && /(?:^|\s)(?:ux-|fxc-|fxu-)/.test(el.className))
          )) {
            continue;
          }
          if (m.attributeName === 'class' || m.attributeName === 'aria-pressed' || m.attributeName === 'aria-current' || m.attributeName === 'aria-selected') {
            if (el && el.nodeType === 1 && (el.matches(pillContainerSel) || (el.parentElement && el.parentElement.closest(pillContainerSel)))) {
              needPill = true;
            }
          }
          if (m.attributeName === 'hidden' || m.attributeName === 'class') {
            if (el && el.nodeType === 1) {
              if (el.matches('#loginErr, .auth-err') && !el.hidden) {
                triggerAuthShake(el);
              }
              if (el.matches('.cz, .wn, .ib-modal, .st-veil, #modal, .fun-veil')) {
                needChrome = true;
              }
              const dialog = el.matches('.ib-dialog, .st-modal, .wn-card, .modal-card, .cq-fxt-pop, .tutor-panel, .fb-panel, .fun-modal')
                ? el
                : (m.attributeName === 'hidden' || el.matches('.cz, .wn, .ib-modal, .st-veil, #modal, .fun-veil')
                  ? el.querySelector('.ib-dialog, .st-modal, .wn-card, .modal-card, .fun-modal')
                  : null);
              if (dialog && !el.hidden) {
                anchorToTrigger(dialog);
                needPill = true;
                needChrome = true;
              }
            }
          }
        } else if (m.type === 'childList') {
          if (isDecorativeChildList(m)) continue;
          needPill = true;
          needChrome = true;
        }
      }
      if (needChrome) scheduleChrome();
      if (needPill) schedulePillSync();
    });

    obs.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'aria-pressed', 'aria-current', 'aria-selected', 'hidden'],
    });

    window.addEventListener('hashchange', () => { scheduleChrome(); schedulePillSync(); }, { passive: true });
    window.addEventListener('resize', () => { updateNavOverflow(); schedulePillSync(); }, { passive: true });
    window.addEventListener('themechange', schedulePillSync, { passive: true });
    window.addEventListener('skinchanged', schedulePillSync, { passive: true });
    window.addEventListener('fontscalechange', () => { updateNavOverflow(); schedulePillSync(); }, { passive: true });

    wireSwipeDismiss({
      panelSel: '.cz.is-open .cz-panel',
      handleSel: '.cz-head',
      axis: 'x',
      closeSel: '[data-cz-close], .cz-close',
      veilSel: '.cz-veil',
    });
    wireSwipeDismiss({
      panelSel: '.wn.is-open .wn-card',
      handleSel: '.wn-head',
      axis: 'y',
      closeSel: '.wn-x, .wn-close, .wn-foot button',
      veilSel: '.wn',
    });
    wireSwipeDismiss({
      panelSel: '.ib-modal:not([hidden]) .ib-dialog',
      handleSel: '.ib-head',
      axis: 'y',
      closeSel: '[data-ib-close]',
      veilSel: null,
    });
    wireSwipeDismiss({
      panelSel: '.st-veil:not([hidden]) .st-modal',
      handleSel: '.st-head',
      axis: 'y',
      closeSel: '[data-st-close]',
      veilSel: null,
    });
    wireSwipeDismiss({
      panelSel: '#modal:not([hidden]) .modal-card',
      handleSel: '#modalTitle',
      axis: 'y',
      closeSel: '#modalCancel',
      veilSel: null,
    });
    wireSwipeDismiss({
      panelSel: '.fun-veil:not([hidden]) .fun-modal',
      handleSel: '.fun-head',
      axis: 'y',
      closeSel: '[data-fun-close], .fun-close',
      veilSel: null,
    });

    const pushNetToast = (msg, kind) => {
      const host = document.getElementById('toasts');
      if (!host) return;
      const el = document.createElement('div');
      el.className = 'toast' + (kind ? ' ' + kind : '');
      el.textContent = msg;
      host.appendChild(el);
      setTimeout(() => {
        if (!allowMotion()) { el.remove(); return; }
        el.classList.add('is-out');
        setTimeout(() => el.remove(), 200);
      }, 3300);
    };
    window.addEventListener('offline', () => pushNetToast('网络已断开，本地草稿仍会保存在当前浏览器，恢复后可继续提交', 'warn'));
    window.addEventListener('online', () => pushNetToast('网络已恢复连接', 'ok'));

    if (window.visualViewport) {
      const syncKb = () => {
        const diff = window.innerHeight - window.visualViewport.height;
        if (document.body) {
          document.body.classList.toggle('kb-soft-open', diff > 140 && window.innerWidth <= 960);
        }
      };
      window.visualViewport.addEventListener('resize', syncKb, { passive: true });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const topLayers = [
        { open: () => document.getElementById('emp-photo'), close: (el) => el.querySelector('.emp-close')?.click() },
        { open: () => document.querySelector('#modal:not([hidden])'), close: (el) => el.querySelector('#modalCancel')?.click() },
        { open: () => document.querySelector('.cq-fxt-pop:not([hidden])'), close: () => document.getElementById('btn-fx-tier')?.click() },
        { open: () => document.querySelector('#gdkMore:not([hidden])'), close: (el) => { el.hidden = true; } },
        { open: () => document.querySelector('.st-veil:not([hidden])'), close: (el) => el.querySelector('[data-st-close]')?.click() },
        { open: () => document.querySelector('#cqInboxModal:not([hidden])'), close: (el) => el.querySelector('[data-ib-close]')?.click() },
        { open: () => document.querySelector('.fun-veil:not([hidden])'), close: (el) => el.querySelector('[data-fun-close], .fun-close')?.click() },
        { open: () => document.querySelector('.cz.is-open'), close: (el) => el.querySelector('[data-cz-close]')?.click() },
        { open: () => document.querySelector('.wn.is-open'), close: (el) => el.querySelector('.wn-x, .wn-close')?.click() },
        { open: () => document.querySelector('.tutor-panel.is-open, .tutor-panel:not([hidden])'), close: (el) => el.querySelector('.tutor-x, [data-tutor-close]')?.click() },
        { open: () => document.querySelector('.fb-panel.is-open, .fb-modal:not([hidden])'), close: (el) => el.querySelector('.fb-close, [data-fb-close]')?.click() },
      ];
      let openCount = 0;
      let topmost = null;
      for (const layer of topLayers) {
        const el = layer.open();
        if (el) {
          openCount += 1;
          if (!topmost) topmost = { layer, el };
        }
      }
      if (openCount >= 2 && topmost) {
        e.preventDefault();
        e.stopImmediatePropagation();
        topmost.layer.close(topmost.el);
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
