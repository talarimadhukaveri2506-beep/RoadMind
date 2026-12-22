/**
 * Traveller Profile Page: view & edit Full Name, Username, and Email.
 */

import { state } from '../state.js';
import { authService } from '../services/authService.js';
import { tripService } from '../services/tripService.js';
import { t, formatDate } from '../i18n.js';
import { icon, escapeHtml } from '../components/icons.js';
import { showToast } from '../components/toast.js';

export function renderProfilePage(container, { onProfileUpdated }) {
  const user = state.user;
  const initials = (user.fullName || user.username || 'R')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const tripsCount = tripService.getUserTrips(user.id).length;
  const bookingsCount = tripService.getUserBookings(user.id).length;

  container.innerHTML = `
    <div class="container page-section" style="max-width:740px;">
      <div class="section-header">
        <div>
          <h1 style="font-size:1.55rem;">${t('profile.title')}</h1>
          <p style="color:var(--text-muted);margin-top:0.2rem;">${t('profile.subtitle')}</p>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-bottom:1.25rem;">
        <div class="card kpi-card">
          <div class="kpi-label">${t('profile.savedTripsCount')}</div>
          <div class="kpi-value" style="color:var(--rm-teal);">${tripsCount}</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">${t('profile.bookingsCount')}</div>
          <div class="kpi-value" style="color:var(--rm-orange);">${bookingsCount}</div>
        </div>
      </div>

      <div class="card" style="padding:1.75rem;">
        <div style="display:flex;align-items:center;gap:1rem;padding-bottom:1.25rem;border-bottom:1px solid var(--border-color);margin-bottom:1.25rem;">
          <div class="user-avatar" style="width:58px;height:58px;font-size:1.3rem;">${escapeHtml(initials)}</div>
          <div>
            <h2 style="font-size:1.25rem;">${escapeHtml(user.fullName)}</h2>
            <p style="color:var(--text-muted);font-size:0.9rem;">@${escapeHtml(user.username)} • ${t('profile.memberSince')} ${formatDate((user.createdAt || '').slice(0, 10))}</p>
          </div>
        </div>

        <form id="profile-form" novalidate style="display:flex;flex-direction:column;gap:1rem;">
          <div class="form-group">
            <label class="form-label" for="prof-fullname">${t('auth.fullName')}</label>
            <input id="prof-fullname" type="text" class="form-control" value="${escapeHtml(user.fullName)}" />
            <span class="form-error" id="err-prof-fullname"></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="prof-username">${t('auth.username')}</label>
            <input id="prof-username" type="text" class="form-control" value="${escapeHtml(user.username)}" />
            <span class="form-error" id="err-prof-username"></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="prof-email">${t('auth.email')}</label>
            <input id="prof-email" type="email" class="form-control" value="${escapeHtml(user.email)}" />
            <span class="form-error" id="err-prof-email"></span>
          </div>

          <div style="display:flex;justify-content:flex-end;margin-top:0.5rem;">
            <button type="submit" class="btn btn-primary">
              ${icon('check', 16)} ${t('profile.saveChanges')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fnEl = container.querySelector('#prof-fullname');
    const unEl = container.querySelector('#prof-username');
    const emEl = container.querySelector('#prof-email');

    container.querySelectorAll('.form-error').forEach((el) => (el.textContent = ''));

    let valid = true;
    if (!fnEl.value.trim()) {
      container.querySelector('#err-prof-fullname').textContent = t('auth.errRequired');
      valid = false;
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(unEl.value.trim())) {
      container.querySelector('#err-prof-username').textContent = t('auth.errUsernameInvalid');
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emEl.value.trim())) {
      container.querySelector('#err-prof-email').textContent = t('auth.errEmailInvalid');
      valid = false;
    }
    if (!valid) return;

    const res = authService.updateProfile(user.id, {
      fullName: fnEl.value,
      username: unEl.value,
      email: emEl.value
    });

    if (!res.ok) {
      if (res.field === 'username') {
        container.querySelector('#err-prof-username').textContent = t(res.errorKey);
      } else {
        container.querySelector('#err-prof-email').textContent = t(res.errorKey);
      }
      return;
    }

    state.user = res.user;
    showToast(t('profile.updatedToast'), 'success');
    onProfileUpdated(res.user);
  });
}
