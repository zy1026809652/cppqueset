/**
 * login.js —— 登录 / 注册（同一个卡片，两个页签）
 *
 * 学生自己注册即可。班级是选填项，只用于老师端报表分组。
 */

import { login, register, RULES } from './auth.js?v=20261224g';
import { api } from './api.js?v=20261224g';
import { esc, toast } from './ui.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';

export function renderLogin(view, ctx) {
  view.classList.remove('is-wide');

  // 背景代码雨：C++ 关键字列缓缓下落，营造赛博空间氛围。
  // 纯 CSS 动画、无定时器，随路由卸载 view.innerHTML 清空即自动停止，零泄漏。
  const RAIN_WORDS = ['int', 'for', 'while', 'cout', 'cin', 'return', 'if', 'else', 'std::', 'main()', '0', '1', '{', '}', ';', 'vector', '++', '#include'];
  let rainHtml = '<div class="code-rain" aria-hidden="true">';
  for (let i = 0; i < 8; i++) {
    const left = (4 + i * 12 + Math.random() * 4).toFixed(1);
    const dur = (9 + Math.random() * 8).toFixed(1);
    const delay = (-Math.random() * 12).toFixed(1);
    const words = Array.from({ length: 14 }, () => RAIN_WORDS[Math.floor(Math.random() * RAIN_WORDS.length)]).join('\n');
    rainHtml += `<span class="rain-col" style="left:${left}%;animation-duration:${dur}s;animation-delay:${delay}s">${esc(words)}</span>`;
  }
  rainHtml += '</div>';

  view.innerHTML = `
    <div class="auth-wrap rise">
      ${rainHtml}
      <section class="panel panel-notch auth-card">
        <div class="auth-card-bar">
          <span class="acb-name">学生入口</span>
          <span class="acb-status"><i></i>账号安全</span>
        </div>
        <h1 class="auth-title" style="margin:6px 0 2px;font-size:1.25rem;line-height:1.3">小铁匠 C++ 闯关练习</h1>
        <p class="field-hint" style="margin:0 0 12px">已有学号直接登录，新生点右侧「注册」开号</p>
        <div class="tabs" role="tablist">
          <button type="button" role="tab" id="tab-login" aria-controls="panel-login" aria-selected="true" data-tab="login">登录</button>
          <button type="button" role="tab" id="tab-register" aria-controls="panel-register" aria-selected="false" data-tab="register">注册</button>
        </div>
        <p class="auth-lead">每关 5 道题 · 通关攒积分 · 积分可换外观</p>

        <form id="panel-login" role="tabpanel" aria-labelledby="tab-login" data-form="login" novalidate>
          <div class="auth-err" id="loginErr" data-slot="error" role="alert" aria-live="assertive" hidden></div>
          <label class="field">
            <span>账号 / 昵称</span>
            <input name="username" id="loginUser" autocomplete="username" autocapitalize="off"
                   spellcheck="false" placeholder="学号，或老师给你起的昵称" required>
            <small class="field-hint">昵称重名时，用学号最稳</small>
          </label>
          <label class="field">
            <span>密码</span>
            <span class="pw-wrap">
              <input name="password" id="loginPass" type="password" autocomplete="current-password"
                     placeholder="6 位以上，自己想得起来的那串" required>
              <button type="button" class="pw-toggle" data-pw-toggle aria-label="显示密码" aria-pressed="false">显示</button>
            </span>
          </label>
          <button class="btn btn-submit btn-block" type="submit">进入闯关</button>
          <p class="field-hint" style="margin-top:10px">关闭浏览器后会自动退出；公用电脑用完请点「清除本机记录」（手机端在底部「更多」里退出）。</p>
          <p class="auth-links">
            <button type="button" class="link-btn" data-auth-help="forgot">忘记密码？</button>
            <span aria-hidden="true">·</span>
            <button type="button" class="link-btn" data-auth-clear>清除本机记录</button>
            <span aria-hidden="true">·</span>
            <button type="button" class="link-btn" data-auth-help="privacy">隐私说明</button>
          </p>
        </form>

        <form id="panel-register" role="tabpanel" aria-labelledby="tab-register" data-form="register" hidden novalidate>
          <div class="auth-err" data-slot="error" role="alert" aria-live="assertive" hidden></div>
          <div class="auth-role-seg" role="radiogroup" aria-label="选择注册身份">
            <button type="button" class="auth-role-btn is-on" data-reg-role="student" aria-checked="true">🎓 注册学生</button>
            <button type="button" class="auth-role-btn" data-reg-role="teacher" aria-checked="false">👨‍🏫 老师注册</button>
          </div>
          <label class="field" data-reg-field="cohort">
            <span>班级 <button type="button" class="link" id="retryCohortsBtn" hidden style="margin-left:8px;font-size:12px">重试加载班级</button></span>
            <select name="cohort" id="regCohort" required>
              <option value="">正在加载班级…</option>
            </select>
            <small class="field-hint">从下拉里挑老师建的班，统计和作业都按班走</small>
          </label>
          <label class="field" data-reg-field="invite" hidden>
            <span>教师权限码</span>
            <span class="pw-wrap">
              <input name="inviteCode" id="regInvite" type="password" autocomplete="off"
                     placeholder="请输入教师权限码">
              <button type="button" class="pw-toggle" data-pw-toggle aria-label="显示密码" aria-pressed="false">显示</button>
            </span>
            <small class="field-hint">验证通过后立即拥有独立隔离的完整教师后台</small>
          </label>
          <label class="field">
            <span>账号</span>
            <input name="username" id="regUser" autocomplete="username" autocapitalize="off"
                   spellcheck="false" placeholder="英文或数字，例：xiaolin01（不能含汉字或空格）" aria-describedby="regUserHint" required>
            <small class="field-hint" id="regUserHint">${esc(RULES.username.hint)}</small>
          </label>
          <label class="field">
            <span>昵称</span>
            <input name="displayName" id="regDisplay" autocomplete="nickname" placeholder="同学和老师看到的名字" aria-describedby="regNameHint" required>
            <small class="field-hint" id="regNameHint">${esc(RULES.displayName.hint)}</small>
          </label>
          <label class="field">
            <span>密码</span>
            <span class="pw-wrap">
              <input name="password" id="regPass" type="password" autocomplete="new-password"
                     placeholder="6 位以上，别用生日，自己记得住" aria-describedby="regPwHint" required>
              <button type="button" class="pw-toggle" data-pw-toggle aria-label="显示密码" aria-pressed="false">显示</button>
            </span>
            <small class="field-hint" id="regPwHint" data-pw-strength>密码至少 6 位，别用 123456 / 生日 / 账号本身</small>
          </label>
          <button class="btn btn-submit btn-block" type="submit">注册并开始</button>
        </form>
      </section>

      <div class="auth-help" data-auth-modal hidden role="dialog" aria-modal="true" aria-labelledby="authHelpTitle">
        <div class="auth-help-card panel">
          <div class="auth-help-head">
            <h2 id="authHelpTitle" data-auth-title>提示</h2>
            <button type="button" class="ib-btn" data-auth-close aria-label="关闭">×</button>
          </div>
          <div class="auth-help-body" data-auth-body></div>
          <div class="auth-help-foot"><button type="button" class="btn btn-primary btn-sm" data-auth-close>知道了</button></div>
        </div>
      </div>
    </div>`;

  const tabs = Array.from(view.querySelectorAll('[data-tab]'));
  const forms = {
    login: view.querySelector('[data-form="login"]'),
    register: view.querySelector('[data-form="register"]'),
  };

  const switchTab = (name) => {
    sfx.tick();
    clear(forms.login);
    clear(forms.register);
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    Object.entries(forms).forEach(([key, form]) => { form.hidden = key !== name; });
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      const first = forms[name].querySelector('.field:not([hidden]) input, select');
      if (first) first.focus();
    }
  };

  tabs.forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  /* 记住上次账号（只存账号不存密码）；点「显示」能看清自己有没有打错 */
  try {
    const lastUser = localStorage.getItem('cq-last-user');
    const uInput = view.querySelector('#loginUser');
    if (lastUser && uInput && !uInput.value) uInput.value = lastUser;
  } catch (e) { /* 隐私模式 */ }

  /* #11 忘记密码 / #99 隐私说明 / #97 清除本机记录：都在登录页原地说明，不跳走 */
  const helpModal = view.querySelector('[data-auth-modal]');
  const HELP = {
    forgot: {
      title: '忘记密码怎么办？',
      html: `<ol class="auth-help-list">
        <li>找当班老师（或班主任）说一声「我忘记密码了」，报学号或昵称就行。</li>
        <li>老师在后台「学生」里点一次「重置密码」，会生成一个新密码发给你。</li>
        <li>用新密码登录后，按提示把密码改成自己记得住的那一串。</li>
        <li>不需要自己找回，也不用把新密码告诉同学。</li>
      </ol>`,
    },
    privacy: {
      title: '我们记了什么、不记什么',
      html: `<div class="auth-help-list">
        <p><b>会记录：</b>账号、昵称、班级；闯关与考级进度、提交的代码和判题结果、获得的积分与兑换记录，用来判题、算分和让老师看学情。</p>
        <p><b>只存在这台电脑上：</b>主题、字号、草稿、常看的提示、上次登录的账号（只记账号，不存密码）。</p>
        <p><b>不会记录：</b>明文密码（只存加密校验值）、与学习无关的个人信息；也不会把你的数据公开排行。</p>
        <p><b>公用电脑：</b>用完请点「清除本机记录」，或到手机端底部「更多 → 退出登录」退出账号。</p>
      </div>`,
    },
  };
  const openHelp = (kind) => {
    const item = HELP[kind];
    if (!item || !helpModal) return;
    const t = helpModal.querySelector('[data-auth-title]');
    const b = helpModal.querySelector('[data-auth-body]');
    if (t) t.textContent = item.title;
    if (b) b.innerHTML = item.html;
    helpModal.hidden = false;
    const closeBtn = helpModal.querySelector('[data-auth-close]');
    if (closeBtn) closeBtn.focus();
  };
  const closeHelp = () => { if (helpModal) helpModal.hidden = true; };

  view.addEventListener('click', (e) => {
    const pwBtn = e.target.closest('[data-pw-toggle]');
    if (pwBtn) {
      const input = pwBtn.closest('.pw-wrap')?.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pwBtn.textContent = show ? '隐藏' : '显示';
      pwBtn.setAttribute('aria-pressed', String(show));
      pwBtn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      return;
    }
    if (e.target.closest('[data-auth-clear]')) {
      try { localStorage.removeItem('cq-last-user'); } catch { /* 隐私模式 */ }
      const u = view.querySelector('#loginUser');
      if (u) { u.value = ''; u.focus(); }
      toast('本机记录已清除：没有留下账号，密码也从未保存', 'ok');
      return;
    }
    const helpBtn = e.target.closest('[data-auth-help]');
    if (helpBtn) { sfx.tick(); openHelp(helpBtn.dataset.authHelp); return; }
    if (e.target.closest('[data-auth-close]') || e.target === helpModal) closeHelp();
  });

  const rememberUser = () => {
    try {
      const v = (forms.login.querySelector('#loginUser')?.value || '').trim();
      if (v) localStorage.setItem('cq-last-user', v);
    } catch (e) { /* 隐私模式 */ }
  };
  forms.login.addEventListener('submit', rememberUser, true);

  /* app.js 渲染完会把焦点放到 #view；仅桌面端自动聚焦账号框，手机端不主动顶起软键盘 */
  if (!window.matchMedia || window.matchMedia('(pointer: fine)').matches) {
    requestAnimationFrame(() => {
      setTimeout(() => {
        const u = view.querySelector('#loginUser');
        if (u && !u.value) u.focus();
        else if (u) forms.login.querySelector('#loginPass')?.focus();
      }, 60);
    });
  }

  const fail = (form, message) => {
    const slot = form.querySelector('[data-slot="error"]');
    slot.hidden = false;
    slot.innerHTML = `<p class="form-error">${esc(message)}</p>`;
    sfx.error();
  };

  const clear = (form) => {
    const slot = form.querySelector('[data-slot="error"]');
    slot.innerHTML = '';
    slot.hidden = true;
  };

  const submitForm = async (form, handler, btn, opts = {}) => {
    clear(form);
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = form === forms.login ? '稍等，正在认你。' : '稍等，正在给你开号。';
    try {
      const user = await handler();
      btn.textContent = form === forms.login ? '进去啦，马上到。' : '好啦，马上到。';
      sfx.pass();
      const isNewTeacher = user && user.role === 'teacher' && form === forms.register;
      toast(isNewTeacher ? '老师账号注册成功，已为您开通专属教师后台' : '登录成功，从下一关继续', 'ok');
      ctx.afterLogin();
      if (isNewTeacher) location.hash = '#/admin';
      else if (location.hash === '#/login' || !location.hash || opts.redirect) location.hash = opts.redirect || '#/map';
    } catch (err) {
      // 服务端的中文错误信息已经很具体（「账号或密码错误」「账号已被占用」），直接展示
      fail(form, err.message || '请求失败，稍后再试');
      btn.disabled = false;
      btn.textContent = original;
      const pw = form.querySelector('input[name="password"]');
      if (pw) {
        pw.select();
        pw.focus();
      }
    }
  };

  forms.login.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = forms.login.querySelector('button[type="submit"]');
    const username = forms.login.username.value.trim();
    const password = forms.login.password.value;

    if (!username) return fail(forms.login, '先把学号（或昵称）写上去。');
    if (!password) return fail(forms.login, '密码还没写，就是老师发你的那串。');

    submitForm(forms.login, () => login(username, password), btn);
  });

  /* 注册身份切换（学生选班 / 老师权限码） */
  let regRole = 'student';
  const roleBtns = Array.from(forms.register.querySelectorAll('[data-reg-role]'));
  const cohortField = forms.register.querySelector('[data-reg-field="cohort"]');
  const inviteField = forms.register.querySelector('[data-reg-field="invite"]');
  const cohortSelect = forms.register.querySelector('select[name="cohort"]');
  const inviteInput = forms.register.querySelector('input[name="inviteCode"]');
  const regSubmitBtn = forms.register.querySelector('button[type="submit"]');

  const setRegRole = (nextRole) => {
    regRole = nextRole === 'teacher' ? 'teacher' : 'student';
    const isTeacher = regRole === 'teacher';
    roleBtns.forEach((b) => {
      const on = b.dataset.regRole === regRole;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
    if (cohortField) cohortField.hidden = isTeacher;
    if (inviteField) inviteField.hidden = !isTeacher;
    if (cohortSelect) cohortSelect.required = !isTeacher;
    if (inviteInput) inviteInput.required = isTeacher;
    if (regSubmitBtn) regSubmitBtn.textContent = isTeacher ? '注册老师账号并进入后台' : '注册并开始';
    clear(forms.register);
  };
  roleBtns.forEach((b) => b.addEventListener('click', () => { sfx.tick(); setRegRole(b.dataset.regRole); }));

  const retryCohortsBtn = forms.register.querySelector('#retryCohortsBtn');
  const loadCohorts = async () => {
    if (!cohortSelect) return;
    cohortSelect.disabled = true;
    if (retryCohortsBtn) retryCohortsBtn.hidden = true;
    try {
      const data = await api.get('/api/auth/cohorts');
      const list = (data && data.cohorts) || [];
      if (!list.length) {
        cohortSelect.innerHTML = '<option value="">老师还没建班，请联系老师</option>';
        if (retryCohortsBtn) retryCohortsBtn.hidden = false;
        return;
      }
      cohortSelect.innerHTML = '<option value="">请选择班级</option>'
        + list.map((c) => {
          const name = typeof c === 'string' ? c : (c && c.name) || '';
          const teacher = typeof c === 'string' ? '' : (c && c.teacher) || '';
          const label = teacher ? `${name}（${teacher}）` : name;
          return '<option value="' + esc(name) + '">' + esc(label) + '</option>';
        }).join('');
      cohortSelect.disabled = false;
    } catch {
      cohortSelect.innerHTML = '<option value="">班级加载失败，请点上方重试</option>';
      cohortSelect.disabled = false;
      if (retryCohortsBtn) retryCohortsBtn.hidden = false;
    }
  };
  loadCohorts();
  if (retryCohortsBtn) retryCohortsBtn.addEventListener('click', (e) => { e.preventDefault(); loadCohorts(); });
  if (cohortSelect) {
    cohortSelect.addEventListener('change', () => {
      if (cohortSelect.value === '' && cohortSelect.options.length === 1) loadCohorts();
    });
  }

  /* #98 弱密码提示：不拦正常密码，只拦太好猜的（123456 / 纯生日 / 账号本身） */
  const regPw = forms.register.querySelector('#regPass');
  const regPwHint = forms.register.querySelector('[data-pw-strength]');
  const WEAK_PWS = new Set(['123456', '1234567', '12345678', '123456789', '111111', '000000', 'abc123', 'password', 'qwerty', '654321', '888888', '666666', '520520', 'woaini', 'admin123']);
  const pwIssue = (value, username, displayName) => {
    const s = String(value || '');
    if (s.length < 6) return '再长一点：至少 6 位';
    const low = s.toLowerCase();
    if (WEAK_PWS.has(low)) return '这个密码太好猜了，换一个带字母的';
    if (/^\d+$/.test(s) && s.length <= 8) return '纯数字生日 / 学号容易被猜到，加几个字母更稳';
    if (username && low.includes(String(username).toLowerCase())) return '别把账号本身放进密码里';
    if (displayName && low.includes(String(displayName).toLowerCase())) return '别把昵称本身当密码';
    return '';
  };
  if (regPw) {
    regPw.addEventListener('input', () => {
      if (!regPwHint) return;
      const v = regPw.value;
      if (!v) {
        regPwHint.textContent = '密码至少 6 位，别用 123456 / 生日 / 账号本身';
        regPwHint.classList.remove('is-ok', 'is-warn');
        return;
      }
      const issue = pwIssue(v, forms.register.username?.value, forms.register.displayName?.value);
      regPwHint.textContent = issue || '✓ 密码强度可以';
      regPwHint.classList.toggle('is-warn', Boolean(issue));
      regPwHint.classList.toggle('is-ok', !issue);
    });
  }

  forms.register.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = forms.register.querySelector('button[type="submit"]');
    const cohort = forms.register.cohort ? forms.register.cohort.value.trim() : '';
    const inviteCode = inviteInput ? inviteInput.value.trim() : '';
    const username = forms.register.username.value.trim();
    const displayName = forms.register.displayName.value.trim();
    const password = forms.register.password.value;

    if (regRole === 'teacher') {
      if (!inviteCode) return fail(forms.register, '请输入教师权限码（开通独立教师后台必填）。');
    } else {
      if (!cohort) return fail(forms.register, '先挑一个班，下拉里就有。');
      if (!RULES.cohort.test(cohort)) return fail(forms.register, `班级名字太长：${RULES.cohort.hint}`);
    }
    if (!RULES.username.test(username)) return fail(forms.register, '这个账号写不对，看看是不是少了字母或数字。');
    if (!RULES.displayName.test(displayName)) return fail(forms.register, '昵称写 1-16 个字就行。');
    if (!RULES.password.test(password)) return fail(forms.register, '密码写 6 位以上，自己记得住就好。');
    const weak = pwIssue(password, username, displayName);
    if (weak) return fail(forms.register, `密码太好猜了：${weak}。换一个自己记得住、别人猜不到的。`);

    submitForm(
      forms.register,
      () => register({ role: regRole, cohort, inviteCode, username, displayName, password }),
      btn,
    );
  });

  switchTab('login');

  return () => {};                      // 登录页已经没有需要清理的定时器
}
