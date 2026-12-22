/**
 * My Bookings Page: lists all hotel reservations for the logged-in user
 * and allows cancelling confirmed bookings.
 */

import { tripService } from '../services/tripService.js';
import { state } from '../state.js';
import { t, formatINR, formatDate } from '../i18n.js';
import { icon, renderImageBox, escapeHtml } from '../components/icons.js';
import { showToast } from '../components/toast.js';

export function renderBookingsPage(container, { onExploreHotels }) {
  function render() {
    const bookings = tripService.getUserBookings(state.user.id);

    container.innerHTML = `
      <div class="container page-section">
        <div class="section-header">
          <div>
            <h1 style="font-size:1.55rem;">${t('bookings.title')}</h1>
            <p style="color:var(--text-muted);margin-top:0.2rem;">${t('bookings.subtitle')}</p>
          </div>
        </div>

        ${
          bookings.length === 0
            ? `
          <div class="empty-state">
            <div class="empty-state-icon">${icon('bookmark', 26)}</div>
            <h3 style="margin-bottom:0.4rem;">${t('bookings.emptyTitle')}</h3>
            <p style="color:var(--text-muted);max-width:440px;margin:0 auto 1.2rem;">${t('bookings.emptyDesc')}</p>
            <button type="button" class="btn btn-page" id="bk-empty-cta">${state.activeTrip ? t('bookings.exploreHotelsBtn') : t('dashboard.goHomeBtn')}</button>
          </div>
        `
            : `
          <div style="display:flex;flex-direction:column;gap:1rem;">
            ${bookings
              .map(
                (bk) => `
              <article class="card booking-card">
                ${renderImageBox({
                  src: bk.hotelPhoto || '',
                  alt: bk.hotelName,
                  fallbackIcon: 'hotel',
                  className: 'rounded-sm',
                  label: bk.hotelName
                })}
                <div>
                  <div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;margin-bottom:0.3rem;">
                    <span class="badge badge-page">${bk.id}</span>
                    <span class="badge ${bk.status === 'confirmed' ? 'badge-success' : 'badge-danger'}">
                      ${t(bk.status === 'confirmed' ? 'bookings.statusConfirmed' : 'bookings.statusCancelled')}
                    </span>
                  </div>
                  <h3 style="font-size:1.12rem;">${bk.hotelName}</h3>
                  <p style="font-size:0.86rem;color:var(--text-muted);margin-top:0.15rem;">
                    ${bk.location} • ${t(`rooms.${bk.roomType}`)} (${bk.roomsBooked || 1}×)
                  </p>
                  <p style="font-size:0.88rem;color:var(--text-secondary);margin-top:0.35rem;">
                    ${formatDate(bk.checkIn)} → ${formatDate(bk.checkOut)} • ${bk.nights} ${bk.nights === 1 ? t('common.night') : t('common.nights')} • ${bk.guests} ${t('common.guests')}
                  </p>
                  <p style="font-size:0.8rem;color:var(--text-muted);margin-top:0.25rem;">
                    ${escapeHtml(bk.guestName)} (${escapeHtml(bk.guestPhone)}) • ${t('bookings.bookedOn')} ${formatDate((bk.createdAt || '').slice(0, 10))}
                  </p>
                  ${
                    bk.specialRequests
                      ? `<p style="font-size:0.78rem;color:var(--text-muted);margin-top:0.15rem;">"${escapeHtml(bk.specialRequests)}"</p>`
                      : ''
                  }
                </div>
                <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:0.55rem;">
                  <div style="font-size:1.2rem;font-weight:700;color:var(--page-accent-text);">${formatINR(bk.totalPriceInr)}</div>
                  ${
                    bk.status === 'confirmed'
                      ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-booking="${bk.id}">${t('bookings.cancelBooking')}</button>`
                      : ''
                  }
                </div>
              </article>
            `
              )
              .join('')}
          </div>
        `
        }
      </div>
    `;

    const emptyCta = container.querySelector('#bk-empty-cta');
    if (emptyCta) emptyCta.addEventListener('click', onExploreHotels);

    container.querySelectorAll('[data-cancel-booking]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cancel-booking');
        tripService.cancelBooking(state.user.id, id);
        showToast(t('bookings.cancelledToast', { id }), 'warning');
        render();
      });
    });
  }

  render();
}
