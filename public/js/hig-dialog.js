/* hig-dialog.js — Apple HIG & WCAG 2.2 风格非阻塞模态确认/输入弹窗，替代原生 confirm/prompt */
(function () {
  'use strict';
  if (window.uiDialog) return;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openDialog(mode, opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    const title = o.title || (mode === 'prompt' ? '请输入信息' : '请确认操作');
    const message = o.message || '';
    const confirmText = o.confirmText || '确定';
    const cancelText = o.cancelText || '取消';
    const placeholder = o.placeholder || '';
    const defaultValue = o.defaultValue || '';
    const danger = Boolean(o.danger);

    return new Promise((resolve) => {
      const prevFocus = document.activeElement;
      const backdrop = document.createElement('div');
      backdrop.className = 'hig-dialog-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'higDialogTitle');

      const msgHtml = esc(message).replace(/\n/g, '<br>');
      backdrop.innerHTML = `
        <div class="hig-dialog-card">
          <h3 class="hig-dialog-title" id="higDialogTitle">${esc(title)}</h3>
          ${message ? `<p class="hig-dialog-msg">${msgHtml}</p>` : ''}
          ${mode === 'prompt' ? `<input type="text" class="hig-dialog-input" id="higDialogInput" value="${esc(defaultValue)}" placeholder="${esc(placeholder)}" autocomplete="off">` : ''}
          <div class="hig-dialog-actions">
            <button type="button" class="hig-dialog-btn hig-dialog-cancel" data-act="cancel">${esc(cancelText)}</button>
            <button type="button" class="hig-dialog-btn ${danger ? 'hig-dialog-danger' : 'hig-dialog-primary'}" data-act="ok">${esc(confirmText)}</button>
          </div>
        </div>
      `;

      let settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKey, true);
        backdrop.remove();
        if (prevFocus && typeof prevFocus.focus === 'function') {
          try { prevFocus.focus(); } catch {}
        }
        resolve(val);
      }

      function submit() {
        if (mode === 'prompt') {
          const inp = backdrop.querySelector('#higDialogInput');
          finish(inp ? inp.value : '');
        } else {
          finish(true);
        }
      }

      function cancel() {
        finish(mode === 'prompt' ? null : false);
      }

      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        } else if (e.key === 'Enter' && mode === 'prompt') {
          const inp = backdrop.querySelector('#higDialogInput');
          if (document.activeElement === inp) {
            e.preventDefault();
            submit();
          }
        }
      }

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) { cancel(); return; }
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        if (btn.dataset.act === 'ok') submit();
        else cancel();
      });

      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(backdrop);

      requestAnimationFrame(() => {
        const target = mode === 'prompt'
          ? backdrop.querySelector('#higDialogInput')
          : backdrop.querySelector('[data-act="ok"]');
        if (target) target.focus();
      });
    });
  }

  window.uiDialog = {
    confirm: (opts) => openDialog('confirm', opts),
    prompt: (opts) => openDialog('prompt', opts),
  };
})();
