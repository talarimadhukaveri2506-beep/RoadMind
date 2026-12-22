/**
 * My Trips Page: view, reopen, or delete saved multi-agent trip plans.
 */

import { tripService } from '../services/tripService.js';
import { placesService } from '../services/placesService.js';
import { state, setActiveTrip } from '../state.js';
import { t, formatINR, formatDate, pickLocalized } from '../i18n.js';
import { icon, renderImageBox } from '../components/icons.js';
import { showToast } from '../components/toast.js';

export function renderTripsPage(container, { onOpenTrip, onGoHome }) {
  function render() {
    const trips = tripService.getUserTrips(state.user.id);

    container.innerHTML = `
      <div class="container page-section">
        <div class="section-header">
          <div>
            <h1 style="font-size:1.55rem;">${t('trips.title')}</h1>
            <p style="color:var(--text-muted);margin-top:0.2rem;">${t('trips.subtitle')}</p>
          </div>
          <button type="button" class="btn btn-accent" id="trips-new-btn">
            ${icon('plus', 16)} ${t('dashboard.newPlanBtn')}
          </button>
        </div>

        ${
          trips.length === 0
            ? `
          <div class="empty-state">
            <div class="empty-state-icon">${icon('compass', 26)}</div>
            <h3 style="margin-bottom:0.4rem;">${t('trips.emptyTitle')}</h3>
            <p style="color:var(--text-muted);max-width:440px;margin:0 auto 1.2rem;">${t('trips.emptyDesc')}</p>
            <button type="button" class="btn btn-page" id="trips-empty-cta">${t('dashboard.goHomeBtn')}</button>
          </div>
        `
            : `
          <div class="dest-grid" style="grid-template-columns:repeat(auto-fill,minmax(290px,1fr));">
            ${trips
              .map((tr) => {
                const fromObj = placesService.getOriginById(tr.fromCity);
                const toObj = placesService.getDestinationById(tr.toCity);
                const destName = toObj ? pickLocalized(toObj) : tr.toCity;
                const fromName = fromObj ? pickLocalized(fromObj) : tr.fromCity;
                const total = tr.budgetSummary?.totalCost || tr.budgetInr;
                return `
                  <article class="card card-hover dest-card">
                    ${renderImageBox({
                      src: toObj?.image || '',
                      alt: destName,
                      className: 'dest-card-img',
                      fallbackIcon: 'compass',
                      label: destName
                    })}
                    <div class="dest-card-body">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
                        <h3 style="font-size:1.1rem;">${fromName} → ${destName}</h3>
                        <span class="badge badge-orange">${t(`styles.${tr.travelStyle}`)}</span>
                      </div>
                      <p style="font-size:0.85rem;color:var(--text-muted);">
                        ${formatDate(tr.startDate)} → ${formatDate(tr.endDate)} (${tr.daysCount} ${t('common.days')})
                      </p>
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.35rem;">
                        <span style="font-size:0.85rem;color:var(--text-secondary);">${tr.travellers} ${t('common.travellers')}</span>
                        <strong style="color:var(--page-accent-text);font-size:1.05rem;">${formatINR(total)}</strong>
                      </div>
                      <div style="display:flex;gap:0.5rem;margin-top:auto;padding-top:0.75rem;border-top:1px solid var(--border-color);">
                        <button type="button" class="btn btn-page btn-sm" style="flex:1;" data-open-trip="${tr.id}">${t('trips.openTrip')}</button>
                        <button type="button" class="btn btn-danger btn-sm" data-delete-trip="${tr.id}" title="${t('trips.deleteTrip')}">
                          ${icon('trash', 15)}
                        </button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>
    `;

    container.querySelector('#trips-new-btn').addEventListener('click', onGoHome);
    const emptyCta = container.querySelector('#trips-empty-cta');
    if (emptyCta) emptyCta.addEventListener('click', onGoHome);

    container.querySelectorAll('[data-open-trip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-open-trip');
        const found = trips.find((x) => x.id === id);
        if (found) {
          const toObj = placesService.getDestinationById(found.toCity);
          showToast(t('trips.loadedToast', { dest: toObj ? pickLocalized(toObj) : found.toCity }), 'success');
          onOpenTrip(found);
        }
      });
    });

    container.querySelectorAll('[data-delete-trip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-trip');
        tripService.deleteTrip(state.user.id, id);
        if (state.activeTrip && state.activeTrip.id === id) {
          setActiveTrip(null);
        }
        showToast(t('trips.deletedToast'), 'info');
        render();
      });
    });
  }

  render();
}
