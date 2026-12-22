/**
 * Sticky Navigation Bar component.
 * Includes RoamMind logo, section links, language toggle (EN | తె),
 * dark mode toggle, user avatar pill, and logout button.
 */

import { renderLogo } from './logo.js';
import { icon, escapeHtml } from './icons.js';
import { t, getLang, setLang } from '../i18n.js';
import { state, toggleTheme } from '../state.js';

export function renderNavbar({ onNavigate, onLogout, onLangChange }) {
  const user = state.user;
  if (!user) return '';

  const initials = (user.fullName || user.username || 'R')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const lang = getLang();
  const isDark = state.theme === 'dark';

  const isDashTab = (tab) => state.route === 'dashboard' && state.dashboardTab === tab;

  return `
    <header class="rm-navbar">
      <div class="container rm-navbar-inner">
        <button class="rm-nav-brand" data-nav="home" aria-label="RoamMind Home">
          ${renderLogo({ size: 34, withWordmark: true, variant: 'auto' })}
        </button>

        <nav class="rm-nav-links" id="rm-nav-links" aria-label="Primary Navigation">
          <button class="rm-nav-link ${state.route === 'home' ? 'active' : ''}" data-nav="home">
            ${icon('home', 16)} <span data-i18n="nav.home">${t('nav.home')}</span>
          </button>
          <button class="rm-nav-link ${isDashTab('flights') ? 'active' : ''}" data-nav="dashboard:flights">
            ${icon('plane', 16)} <span data-i18n="nav.flights">${t('nav.flights')}</span>
          </button>
          <button class="rm-nav-link ${isDashTab('hotels') ? 'active' : ''}" data-nav="dashboard:hotels">
            ${icon('hotel', 16)} <span data-i18n="nav.hotels">${t('nav.hotels')}</span>
          </button>
          <button class="rm-nav-link ${isDashTab('places') ? 'active' : ''}" data-nav="dashboard:places">
            ${icon('mapPin', 16)} <span data-i18n="nav.places">${t('nav.places')}</span>
          </button>
          <button class="rm-nav-link ${isDashTab('itinerary') ? 'active' : ''}" data-nav="dashboard:itinerary">
            ${icon('calendar', 16)} <span data-i18n="nav.itinerary">${t('nav.itinerary')}</span>
          </button>
          <button class="rm-nav-link ${isDashTab('budget') ? 'active' : ''}" data-nav="dashboard:budget">
            ${icon('wallet', 16)} <span data-i18n="nav.budget">${t('nav.budget')}</span>
          </button>
          <button class="rm-nav-link ${state.route === 'bookings' ? 'active' : ''}" data-nav="bookings">
            ${icon('bookmark', 16)} <span data-i18n="nav.bookings">${t('nav.bookings')}</span>
          </button>
          <button class="rm-nav-link ${state.route === 'trips' ? 'active' : ''}" data-nav="trips">
            ${icon('compass', 16)} <span data-i18n="nav.trips">${t('nav.trips')}</span>
          </button>
          <button type="button" class="rm-nav-link rm-nav-logout-mobile" id="nav-logout-mobile-btn" style="color:var(--color-danger);">
            ${icon('logout', 16)} <span data-i18n="nav.logout">${t('nav.logout')}</span>
          </button>
        </nav>

        <div class="rm-nav-actions">
          <div class="lang-toggle" role="group" aria-label="${t('common.language')}">
            <button type="button" class="${lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
            <button type="button" class="${lang === 'te' ? 'active' : ''}" data-lang="te">తె</button>
          </div>

          <button type="button" class="btn btn-ghost btn-icon" id="nav-theme-btn" title="${t(isDark ? 'common.lightMode' : 'common.darkMode')}" aria-label="${t(isDark ? 'common.lightMode' : 'common.darkMode')}">
            ${icon(isDark ? 'sun' : 'moon', 18)}
          </button>

          <button type="button" class="user-pill" data-nav="profile" title="${t('nav.profile')}">
            <span class="user-avatar">${escapeHtml(initials)}</span>
            <span class="user-name-text">@${escapeHtml(user.username)}</span>
          </button>

          <button type="button" class="btn btn-outline btn-sm rm-nav-logout-desktop" id="nav-logout-btn" title="${t('nav.logout')}">
            ${icon('logout', 15)} <span class="user-name-text" data-i18n="nav.logout">${t('nav.logout')}</span>
          </button>

          <button type="button" class="btn btn-ghost btn-icon mobile-menu-btn" id="mobile-menu-toggle" aria-label="Menu">
            ${icon('menu', 20)}
          </button>
        </div>
      </div>
    </header>
  `;
}

export function bindNavbarEvents(root, { onNavigate, onLogout, onLangChange }) {
  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav');
      const menu = root.querySelector('#rm-nav-links');
      if (menu) menu.classList.remove('open');
      if (target.startsWith('dashboard:')) {
        const tab = target.split(':')[1];
        onNavigate('dashboard', tab);
      } else {
        onNavigate(target);
      }
    });
  });

  root.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      setLang(lang);
      if (onLangChange) onLangChange(lang);
    });
  });

  const themeBtn = root.querySelector('#nav-theme-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => toggleTheme());
  }

  const logoutBtn = root.querySelector('#nav-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => onLogout());
  }

  const logoutMobileBtn = root.querySelector('#nav-logout-mobile-btn');
  if (logoutMobileBtn) {
    logoutMobileBtn.addEventListener('click', () => onLogout());
  }

  const mobileToggle = root.querySelector('#mobile-menu-toggle');
  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
      const menu = root.querySelector('#rm-nav-links');
      if (menu) menu.classList.toggle('open');
    });
  }
}
