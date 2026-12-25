/**
 * password.js —— 强制改密页
 *
 * 触发条件：老师批量建号时发的是统一初始密码，账号上 must_change_password=TRUE。
 * 只要这个标记还在，app.js 会把任何路由都拦到这里。
 *
 * 为什么必须拦：全班共用一个密码时，谁都能登别人的号看进度、替别人交作业，
 * 老师事后完全分不出作业是谁做的。这不是「建议」，是账号能不能用的问题。
 */

import { changePassword, currentUser } from './auth.js?v=20261224g';
import { esc, toast } from './ui.js?v=20261224g';

export function renderPassword(view) {
  view.classList.remove('is-wide');
  const forced = Boolean(currentUser()?.mustChangePassword);
  const kicker = forced ? 'STEP 0 / 先改密码' : '账号安全 / 修改密码';
  const title = forced ? '把初始密码换掉' : '更换登录密码';
  const sub = forced
    ? '老师发给你的是<strong>全班统一的密码</strong>。如果不改，谁都能用这个密码登进你的号，替你做题、看你的进度。改成只有你自己知道的一个。'
    : '输入当前密码并设置新密码。改完后会自动返回关卡地图。';
  const oldLabel = forced ? '当前密码（老师发你的那个）' : '当前密码';
  const btnText = forced ? '保存，开始闯关' : '保存新密码';

  view.innerHTML = `
    <div class="auth-wrap rise" style="grid-template-columns:1fr">
      <section class="panel panel-notch auth-card" style="max-width:520px;margin:40px auto;width:100%">
        <span class="auth-kicker">${kicker}</span>
        <h1 class="page-title" style="margin-top:8px">${title}</h1>
        <p class="page-sub">${sub}</p>

        <form data-form="pw" novalidate style="margin-top:22px">
          <div class="auth-err" data-slot="error" role="alert" aria-live="assertive" hidden></div>

          <label class="field">
            <span>${oldLabel}</span>
            <span class="pw-wrap">
              <input name="oldPassword" type="password" autocomplete="current-password" required>
              <button type="button" class="pw-toggle" data-pw-toggle aria-label="显示密码" aria-pressed="false">显示</button>
            </span>
          </label>

          <label class="field">
            <span>新密码</span>
            <span class="pw-wrap">
              <input name="newPassword" type="password" autocomplete="new-password"
                     placeholder="6 位以上，自己记得住就好" required>
              <button type="button" class="pw-toggle" data-pw-toggle aria-label="显示密码" aria-pressed="false">显示</button>
            </span>
          </label>

          <label class="field">
            <span>再输一次新密码</span>
            <span class="pw-wrap">
              <input name="confirm" type="password" autocomplete="new-password" required>
              <button type="button" class="pw-toggle" data-pw-toggle aria-label="显示密码" aria-pressed="false">显示</button>
            </span>
          </label>

          <button class="btn btn-submit btn-block" type="submit">${btnText}</button>

          <p class="field-hint" style="margin-top:12px">
            改完密码后其他设备上的登录会失效 —— 如果你在机房登过别人的号，记得也让他改一下。
          </p>
        </form>
      </section>
    </div>`;

  const form = view.querySelector('[data-form="pw"]');
  const slot = view.querySelector('[data-slot="error"]');
  const btn = form.querySelector('button[type="submit"]');
  let busy = false;

  form.addEventListener('click', (e) => {
    const tBtn = e.target.closest('[data-pw-toggle]');
    if (!tBtn) return;
    const inp = tBtn.closest('.pw-wrap')?.querySelector('input');
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    tBtn.textContent = show ? '隐藏' : '显示';
    tBtn.setAttribute('aria-pressed', String(show));
    tBtn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
  });

  const showError = (msg) => {
    slot.hidden = false;
    slot.innerHTML = `<p class="form-error" style="margin-bottom:12px">${esc(msg)}</p>`;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    const fd = new FormData(form);
    const oldPassword = String(fd.get('oldPassword') || '');
    const newPassword = String(fd.get('newPassword') || '');
    const confirm = String(fd.get('confirm') || '');

    slot.innerHTML = '';
    slot.hidden = true;

    if (!oldPassword) return showError(forced ? '先把老师给你的那个密码写上。' : '先把当前密码写上。');
    if (newPassword.length < 6) return showError('新密码写 6 位以上，自己记得住就好。');
    if (newPassword === oldPassword) return showError('新的跟旧的一模一样，那等于没改。');
    if (newPassword !== confirm) return showError('两次写得不一样，再对一遍。');

    busy = true;
    btn.disabled = true;
    btn.textContent = '稍等，正在换锁…';

    try {
      await changePassword(oldPassword, newPassword);
      btn.textContent = '密码已改好，正在返回地图…';
      toast('密码已改好，正在返回关卡地图', 'ok');
      // 先切到 #/map 再重载，避免原地 reload 死回 #/password；同时拿新的 csrfToken
      setTimeout(() => {
        window.location.replace('#/map');
        window.location.reload();
      }, 700);
    } catch (err) {
      showError(err && err.message ? err.message : '这次没改成，代码没丢，再点一次就行。');
      busy = false;
      btn.disabled = false;
      btn.textContent = btnText;
    }
  };

  form.addEventListener('submit', onSubmit);

  return () => {
    form.removeEventListener('submit', onSubmit);
  };
}
