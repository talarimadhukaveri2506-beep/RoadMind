/**
 * Authentication Page (Split Layout: Hero Image + Form Panel).
 * Always appears first when unauthenticated. Supports Sign Up & Login,
 * field validation, duplicate username/email checks, show/hide password,
 * language toggle (EN | తె), and dark mode toggle.
 */

import { renderLogo } from '../components/logo.js';
import { icon } from '../components/icons.js';
import { t, getLang, setLang } from '../i18n.js';
import { state, toggleTheme } from '../state.js';
import { authService } from '../services/authService.js';
import { showToast } from '../components/toast.js';

export function renderAuthPage(container, { onSuccess, onRerender }) {
  let mode = 'login'; // 'login' | 'signup'
  let showLoginPwd = false;
  let showSignupPwd = false;
  let showConfirmPwd = false;

  function render() {
    const lang = getLang();
    const isDark = state.theme === 'dark';

    container.innerHTML = `
      <div class="auth-page">
        <section class="auth-hero">
          <div class="auth-hero-top">
            ${renderLogo({ size: 46, withWordmark: true, variant: 'dark', animated: true })}
          </div>

          <div class="auth-hero-bottom">
            <h1 class="auth-hero-title" data-i18n="auth.heroTitle">${t('auth.heroTitle')}</h1>
            <p class="auth-hero-subtitle" data-i18n="auth.heroSubtitle">${t('auth.heroSubtitle')}</p>
            <div class="auth-highlights">
              <div class="auth-highlight-pill">${icon('plane', 16)} <span data-i18n="auth.pill1">${t('auth.pill1')}</span></div>
              <div class="auth-highlight-pill">${icon('hotel', 16)} <span data-i18n="auth.pill2">${t('auth.pill2')}</span></div>
              <div class="auth-highlight-pill">${icon('mapPin', 16)} <span data-i18n="auth.pill3">${t('auth.pill3')}</span></div>
              <div class="auth-highlight-pill">${icon('wallet', 16)} <span data-i18n="auth.pill4">${t('auth.pill4')}</span></div>
            </div>
          </div>
        </section>

        <section class="auth-form-panel">
          <div class="auth-top-controls">
            <div class="lang-toggle" role="group" aria-label="${t('common.language')}">
              <button type="button" class="${lang === 'en' ? 'active' : ''}" data-auth-lang="en">EN</button>
              <button type="button" class="${lang === 'te' ? 'active' : ''}" data-auth-lang="te">తె</button>
            </div>
            <button type="button" class="btn btn-outline btn-icon" id="auth-theme-btn" title="${t(isDark ? 'common.lightMode' : 'common.darkMode')}" aria-label="${t(isDark ? 'common.lightMode' : 'common.darkMode')}">
              ${icon(isDark ? 'sun' : 'moon', 18)}
            </button>
          </div>

          <div class="card auth-card">
            <div style="display:flex;justify-content:center;margin-bottom:0.75rem;">
              ${renderLogo({ size: 36, withWordmark: true, variant: 'auto', animated: true })}
            </div>

            <div class="auth-tabs" role="tablist">
              <button type="button" class="auth-tab-btn ${mode === 'login' ? 'active' : ''}" id="tab-login" data-mode="login">
                ${t('auth.loginTab')}
              </button>
              <button type="button" class="auth-tab-btn ${mode === 'signup' ? 'active' : ''}" id="tab-signup" data-mode="signup">
                ${t('auth.signupTab')}
              </button>
            </div>

            ${
              mode === 'login'
                ? `
              <div style="margin-bottom:0.95rem;">
                <h2 style="font-size:1.25rem;" data-i18n="auth.loginHeading">${t('auth.loginHeading')}</h2>
                <p style="font-size:0.86rem;color:var(--text-muted);margin-top:0.2rem;" data-i18n="auth.loginSub">${t('auth.loginSub')}</p>
              </div>
              <form id="login-form" novalidate style="display:flex;flex-direction:column;gap:0.75rem;">
                <div class="form-group">
                  <label class="form-label" for="login-id">${t('auth.loginIdentifier')}</label>
                  <input id="login-id" type="text" class="form-control" placeholder="${t('auth.loginIdentifierPlaceholder')}" autocomplete="username" />
                  <span class="form-error" id="err-login-id"></span>
                </div>
                <div class="form-group">
                  <label class="form-label" for="login-pass">${t('auth.password')}</label>
                  <div class="input-wrap">
                    <input id="login-pass" type="${showLoginPwd ? 'text' : 'password'}" class="form-control has-right-btn" placeholder="${t('auth.passwordPlaceholder')}" autocomplete="current-password" />
                    <button type="button" class="input-right-btn" id="toggle-login-pass" aria-label="${t(showLoginPwd ? 'auth.hidePassword' : 'auth.showPassword')}">
                      ${icon(showLoginPwd ? 'eyeOff' : 'eye', 17)}
                    </button>
                  </div>
                  <span class="form-error" id="err-login-pass"></span>
                </div>
                <div class="form-error" id="err-login-global" style="text-align:center;"></div>
                <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">${t('auth.loginBtn')}</button>
                <button type="button" class="btn btn-ghost btn-sm" id="switch-to-signup">${t('auth.switchToSignup')}</button>
              </form>
            `
                : `
              <div style="margin-bottom:0.75rem;">
                <h2 style="font-size:1.22rem;" data-i18n="auth.signupHeading">${t('auth.signupHeading')}</h2>
                <p style="font-size:0.84rem;color:var(--text-muted);margin-top:0.15rem;" data-i18n="auth.signupSub">${t('auth.signupSub')}</p>
              </div>
              <form id="signup-form" novalidate style="display:flex;flex-direction:column;gap:0.55rem;">
                <div class="auth-row-2">
                  <div class="form-group">
                    <label class="form-label" for="su-fullname">${t('auth.fullName')}</label>
                    <input id="su-fullname" type="text" class="form-control" placeholder="${t('auth.fullNamePlaceholder')}" autocomplete="name" />
                    <span class="form-error" id="err-su-fullname"></span>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="su-username">${t('auth.username')}</label>
                    <input id="su-username" type="text" class="form-control" placeholder="${t('auth.usernamePlaceholder')}" autocomplete="username" />
                    <span class="form-error" id="err-su-username"></span>
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="su-email">${t('auth.email')}</label>
                  <input id="su-email" type="email" class="form-control" placeholder="${t('auth.emailPlaceholder')}" autocomplete="email" />
                  <span class="form-error" id="err-su-email"></span>
                </div>
                <div class="form-group">
                  <label class="form-label" for="su-pass">${t('auth.password')}</label>
                  <div class="input-wrap">
                    <input id="su-pass" type="${showSignupPwd ? 'text' : 'password'}" class="form-control has-right-btn" placeholder="${t('auth.passwordPlaceholder')}" autocomplete="new-password" />
                    <button type="button" class="input-right-btn" id="toggle-su-pass" aria-label="${t(showSignupPwd ? 'auth.hidePassword' : 'auth.showPassword')}">
                      ${icon(showSignupPwd ? 'eyeOff' : 'eye', 17)}
                    </button>
                  </div>
                  <span class="form-error" id="err-su-pass"></span>
                </div>
                <div class="form-group">
                  <label class="form-label" for="su-confirm">${t('auth.confirmPassword')}</label>
                  <div class="input-wrap">
                    <input id="su-confirm" type="${showConfirmPwd ? 'text' : 'password'}" class="form-control has-right-btn" placeholder="${t('auth.confirmPasswordPlaceholder')}" autocomplete="new-password" />
                    <button type="button" class="input-right-btn" id="toggle-su-confirm" aria-label="${t(showConfirmPwd ? 'auth.hidePassword' : 'auth.showPassword')}">
                      ${icon(showConfirmPwd ? 'eyeOff' : 'eye', 17)}
                    </button>
                  </div>
                  <span class="form-error" id="err-su-confirm"></span>
                </div>
                <button type="submit" class="btn btn-accent" style="width:100%;margin-top:0.2rem;padding:0.7rem 1.2rem;">${t('auth.signupBtn')}</button>
                <button type="button" class="btn btn-ghost btn-sm" id="switch-to-login">${t('auth.switchToLogin')}</button>
              </form>
            `
            }
          </div>
        </section>
      </div>
    `;

    // Bind language & theme
    container.querySelectorAll('[data-auth-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLang(btn.getAttribute('data-auth-lang'));
        if (onRerender) onRerender();
        else render();
      });
    });

    container.querySelector('#auth-theme-btn').addEventListener('click', () => {
      toggleTheme();
      render();
    });

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.getAttribute('data-mode');
        render();
      });
    });

    if (mode === 'login') {
      container.querySelector('#switch-to-signup').addEventListener('click', () => {
        mode = 'signup';
        render();
      });

      container.querySelector('#toggle-login-pass').addEventListener('click', () => {
        const curVal = container.querySelector('#login-pass').value;
        const curId = container.querySelector('#login-id').value;
        showLoginPwd = !showLoginPwd;
        render();
        container.querySelector('#login-id').value = curId;
        container.querySelector('#login-pass').value = curVal;
      });

      container.querySelector('#login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const idInput = container.querySelector('#login-id');
        const passInput = container.querySelector('#login-pass');
        const errId = container.querySelector('#err-login-id');
        const errPass = container.querySelector('#err-login-pass');
        const errGlobal = container.querySelector('#err-login-global');

        errId.textContent = '';
        errPass.textContent = '';
        errGlobal.textContent = '';
        idInput.classList.remove('has-error');
        passInput.classList.remove('has-error');

        let valid = true;
        if (!idInput.value.trim()) {
          errId.textContent = t('auth.errRequired');
          idInput.classList.add('has-error');
          valid = false;
        }
        if (!passInput.value) {
          errPass.textContent = t('auth.errRequired');
          passInput.classList.add('has-error');
          valid = false;
        }
        if (!valid) return;

        const res = authService.login({
          identifier: idInput.value,
          password: passInput.value
        });
        if (!res.ok) {
          errGlobal.textContent = t(res.errorKey);
          return;
        }
        showToast(t('auth.loginSuccess'), 'success');
        onSuccess(res.user);
      });
    } else {
      container.querySelector('#switch-to-login').addEventListener('click', () => {
        mode = 'login';
        render();
      });

      const preserveAndToggle = (which) => {
        const snap = {
          fn: container.querySelector('#su-fullname').value,
          un: container.querySelector('#su-username').value,
          em: container.querySelector('#su-email').value,
          pw: container.querySelector('#su-pass').value,
          cf: container.querySelector('#su-confirm').value
        };
        if (which === 'pw') showSignupPwd = !showSignupPwd;
        else showConfirmPwd = !showConfirmPwd;
        render();
        container.querySelector('#su-fullname').value = snap.fn;
        container.querySelector('#su-username').value = snap.un;
        container.querySelector('#su-email').value = snap.em;
        container.querySelector('#su-pass').value = snap.pw;
        container.querySelector('#su-confirm').value = snap.cf;
      };

      container.querySelector('#toggle-su-pass').addEventListener('click', () => preserveAndToggle('pw'));
      container.querySelector('#toggle-su-confirm').addEventListener('click', () => preserveAndToggle('cf'));

      container.querySelector('#signup-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fnEl = container.querySelector('#su-fullname');
        const unEl = container.querySelector('#su-username');
        const emEl = container.querySelector('#su-email');
        const pwEl = container.querySelector('#su-pass');
        const cfEl = container.querySelector('#su-confirm');

        container.querySelectorAll('.form-error').forEach((el) => (el.textContent = ''));
        [fnEl, unEl, emEl, pwEl, cfEl].forEach((el) => el.classList.remove('has-error'));

        let valid = true;
        if (!fnEl.value.trim()) {
          container.querySelector('#err-su-fullname').textContent = t('auth.errRequired');
          fnEl.classList.add('has-error');
          valid = false;
        }
        if (!/^[a-zA-Z0-9_]{3,20}$/.test(unEl.value.trim())) {
          container.querySelector('#err-su-username').textContent = t('auth.errUsernameInvalid');
          unEl.classList.add('has-error');
          valid = false;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emEl.value.trim())) {
          container.querySelector('#err-su-email').textContent = t('auth.errEmailInvalid');
          emEl.classList.add('has-error');
          valid = false;
        }
        if (pwEl.value.length < 6) {
          container.querySelector('#err-su-pass').textContent = t('auth.errPasswordLength');
          pwEl.classList.add('has-error');
          valid = false;
        }
        if (cfEl.value !== pwEl.value) {
          container.querySelector('#err-su-confirm').textContent = t('auth.errPasswordMismatch');
          cfEl.classList.add('has-error');
          valid = false;
        }
        if (!valid) return;

        const res = authService.register({
          fullName: fnEl.value,
          username: unEl.value,
          email: emEl.value,
          password: pwEl.value
        });

        if (!res.ok) {
          if (res.field === 'username') {
            container.querySelector('#err-su-username').textContent = t(res.errorKey);
            unEl.classList.add('has-error');
          } else {
            container.querySelector('#err-su-email').textContent = t(res.errorKey);
            emEl.classList.add('has-error');
          }
          return;
        }

        showToast(t('auth.signupSuccess'), 'success');
        onSuccess(res.user);
      });
    }
  }

  render();
}
