/**
 * Branded Footer component with white-text RoamMind logo, navigation links, and copyright.
 */

import { renderLogo } from './logo.js';
import { t } from '../i18n.js';

export function renderFooter() {
  return `
    <footer class="rm-footer no-print">
      <div class="container">
        <div class="rm-footer-grid">
          <div>
            ${renderLogo({ size: 36, withWordmark: true, variant: 'dark' })}
            <p style="margin-top:0.75rem;color:#94A3B8;font-size:0.9rem;max-width:340px;" data-i18n="brand.tagline">${t('brand.tagline')}</p>
            <p style="margin-top:0.4rem;color:#64748B;font-size:0.84rem;max-width:380px;" data-i18n="footer.desc">${t('footer.desc')}</p>
          </div>

          <div class="rm-footer-links">
            <h4 style="color:#FFFFFF;font-size:0.95rem;margin-bottom:0.35rem;" data-i18n="footer.explore">${t('footer.explore')}</h4>
            <button type="button" data-footer-nav="home" data-i18n="nav.home">${t('nav.home')}</button>
            <button type="button" data-footer-nav="dashboard:flights" data-i18n="nav.flights">${t('nav.flights')}</button>
            <button type="button" data-footer-nav="dashboard:hotels" data-i18n="nav.hotels">${t('nav.hotels')}</button>
            <button type="button" data-footer-nav="dashboard:places" data-i18n="nav.places">${t('nav.places')}</button>
          </div>

          <div class="rm-footer-links">
            <h4 style="color:#FFFFFF;font-size:0.95rem;margin-bottom:0.35rem;" data-i18n="footer.account">${t('footer.account')}</h4>
            <button type="button" data-footer-nav="dashboard:itinerary" data-i18n="nav.itinerary">${t('nav.itinerary')}</button>
            <button type="button" data-footer-nav="dashboard:budget" data-i18n="nav.budget">${t('nav.budget')}</button>
            <button type="button" data-footer-nav="bookings" data-i18n="nav.bookings">${t('nav.bookings')}</button>
            <button type="button" data-footer-nav="trips" data-i18n="nav.trips">${t('nav.trips')}</button>
            <button type="button" data-footer-nav="profile" data-i18n="nav.profile">${t('nav.profile')}</button>
          </div>
        </div>

        <div class="rm-footer-bottom">
          <span data-i18n="footer.copyright">${t('footer.copyright')}</span>
          <span>RoamMind • TripMate AI</span>
        </div>
      </div>
    </footer>
  `;
}

export function bindFooterEvents(root, onNavigate) {
  root.querySelectorAll('[data-footer-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-footer-nav');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (target.startsWith('dashboard:')) {
        onNavigate('dashboard', target.split(':')[1]);
      } else {
        onNavigate(target);
      }
    });
  });
}
