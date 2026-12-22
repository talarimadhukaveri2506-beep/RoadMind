/**
 * Flight Details Modal showing only verified real aircraft photos matching the
 * airline and aircraft type, with Wikimedia Commons credits.
 */

import { icon, renderImageBox, escapeHtml } from './icons.js';
import { t, formatINR } from '../i18n.js';
import { buildFlightGallery, getAirlineBadgeMeta, loadFlightCredits } from '../../data/flightsData.js';

function renderCreditHtml(item) {
  if (!item || (!item.author && !item.license && !item.sourceUrl)) return '';
  const parts = [];
  if (item.author) parts.push(`Photo: ${escapeHtml(item.author)}`);
  if (item.license) {
    parts.push(
      item.licenseUrl
        ? `<a href="${escapeHtml(item.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.license)}</a>`
        : escapeHtml(item.license)
    );
  }
  if (item.sourceUrl) {
    parts.push(
      `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.sourceLabel || 'Wikimedia Commons')}</a>`
    );
  }
  return parts.join(' • ');
}

function formatDuration(mins) {
  const h = Math.floor((mins || 0) / 60);
  const m = (mins || 0) % 60;
  return `${h}h ${m}m`;
}

export function openFlightModal({ flight, dest, origin, trip, onSelectFlight }) {
  const existing = document.getElementById('rm-flight-modal');
  if (existing) existing.remove();

  let gallery = buildFlightGallery(flight, dest);
  const badge = getAirlineBadgeMeta(flight);
  const isSelected = trip?.selectedFlightId === flight.id;

  let activeIdx = 0;

  const modal = document.createElement('div');
  modal.id = 'rm-flight-modal';
  modal.className = 'modal-backdrop';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', `${flight.airline} ${flight.flightNumber} details`);

  const getFiltered = () => gallery;

  const closeModal = () => {
    document.getElementById('hm-lightbox')?.remove();
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };

  function openLightbox(items, startIdx) {
    document.getElementById('hm-lightbox')?.remove();
    let lbIdx = startIdx;
    const lb = document.createElement('div');
    lb.id = 'hm-lightbox';
    lb.className = 'hm-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');

    const renderLb = () => {
      const cur = items[lbIdx];
      const hasMultiple = items.length > 1;
      const creditLine = renderCreditHtml(cur);
      lb.innerHTML = `
        <div class="hm-lightbox-topbar">
          <div>
            <span class="hm-lightbox-title">${escapeHtml(cur.caption)}${cur.representative ? ' (Representative image)' : ''}</span>
            <span class="hm-lightbox-counter" id="fm-lb-counter">${lbIdx + 1} / ${items.length}</span>
          </div>
          <button type="button" class="hm-lightbox-close" id="fm-lb-close" aria-label="${t('common.close')}">
            ${icon('close', 20)}
          </button>
        </div>
        <div class="hm-lightbox-stage">
          ${
            hasMultiple
              ? `<button type="button" class="hm-lightbox-nav hm-lightbox-prev" id="fm-lb-prev" aria-label="Previous photo">${icon('chevronLeft', 24)}</button>`
              : ''
          }
          ${renderImageBox({
            src: cur.url,
            alt: cur.caption,
            className: 'hm-lightbox-img-box',
            fallbackIcon: 'plane',
            label: cur.caption
          })}
          ${
            hasMultiple
              ? `<button type="button" class="hm-lightbox-nav hm-lightbox-next" id="fm-lb-next" aria-label="Next photo">${icon('chevronRight', 24)}</button>`
              : ''
          }
        </div>
        ${creditLine ? `<p class="flight-photo-credit" style="text-align:center;color:rgba(255,255,255,0.8);padding:0.25rem 1rem 0;">${creditLine}</p>` : ''}
        ${
          hasMultiple
            ? `<div class="hm-lightbox-thumbs">
          ${items
            .map(
              (p, i) => `
              <button type="button" class="gallery-thumb-btn ${i === lbIdx ? 'active' : ''}" data-fm-lb-idx="${i}" aria-label="${escapeHtml(p.caption)}">
                ${renderImageBox({ src: p.url, alt: p.caption, fallbackIcon: 'plane', label: p.category })}
              </button>
            `
            )
            .join('')}
        </div>`
            : ''
        }
      `;

      const stepLb = (delta) => {
        lbIdx = (lbIdx + delta + items.length) % items.length;
        renderLb();
      };
      lb.querySelector('#fm-lb-prev')?.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLb(-1);
      });
      lb.querySelector('#fm-lb-next')?.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLb(1);
      });
      lb.querySelector('#fm-lb-close')?.addEventListener('click', closeLb);
      lb.querySelectorAll('[data-fm-lb-idx]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          lbIdx = Number(b.getAttribute('data-fm-lb-idx')) || 0;
          renderLb();
        });
      });
      lb.addEventListener('click', (e) => {
        if (e.target === lb) closeLb();
      });
    };

    const onLbKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeLb();
      } else if (e.key === 'ArrowLeft') {
        lb.querySelector('#fm-lb-prev')?.click();
      } else if (e.key === 'ArrowRight') {
        lb.querySelector('#fm-lb-next')?.click();
      }
    };

    const closeLb = () => {
      lb.remove();
      document.removeEventListener('keydown', onLbKey, true);
    };

    document.addEventListener('keydown', onLbKey, true);
    document.body.appendChild(lb);
    renderLb();
  }

  function renderModal() {
    const items = getFiltered();
    if (activeIdx >= items.length) activeIdx = 0;
    const current = items[activeIdx];
    const hasMultiple = items.length > 1;
    const destLabel = dest?.nameEn || flight.toCode;
    const originLabel = origin?.nameEn || flight.fromCode;
    const creditLine = current ? renderCreditHtml(current) : '';

    modal.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:0.75rem;">
            <span class="airline-logo-circle" style="background:${badge.color};width:42px;height:42px;font-size:0.9rem;">
              ${escapeHtml(badge.initials)}
            </span>
            <div>
              <h3 style="font-size:1.15rem;">${escapeHtml(badge.name)} • ${escapeHtml(flight.flightNumber)}</h3>
              <p style="font-size:0.84rem;color:var(--text-muted);">
                ${escapeHtml(originLabel)} (${escapeHtml(flight.fromCode)}) → ${escapeHtml(destLabel)} (${escapeHtml(flight.toCode)}) • ${escapeHtml(flight.cabinClass)}
              </p>
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-icon" id="fm-close" aria-label="${t('common.close')}">
            ${icon('close', 20)}
          </button>
        </div>

        <div class="modal-body" style="display:flex;flex-direction:column;gap:1.1rem;">
          <!-- Gallery Stage -->
          ${
            current
              ? `<div>
            <div class="hm-gallery-stage" id="fm-gallery-stage">
              ${renderImageBox({
                src: current.url,
                alt: current.caption,
                className: 'gallery-main',
                fallbackIcon: 'plane',
                label: current.caption
              })}
              ${
                current.representative
                  ? `<span class="flight-rep-badge">Representative image</span>`
                  : ''
              }
              ${
                hasMultiple
                  ? `<button type="button" class="hm-gallery-nav hm-gallery-prev" id="fm-prev" aria-label="Previous photo">${icon('chevronLeft', 20)}</button>
              <button type="button" class="hm-gallery-nav hm-gallery-next" id="fm-next" aria-label="Next photo">${icon('chevronRight', 20)}</button>`
                  : ''
              }
              <span class="hm-gallery-counter" id="fm-counter">${activeIdx + 1} / ${items.length} ${items.length === 1 ? 'photo' : 'photos'}</span>
              <button type="button" class="hm-gallery-expand" id="fm-expand" aria-label="View fullscreen">
                ${icon('maximize', 16)}
              </button>
            </div>
            <p style="font-size:0.82rem;color:var(--text-muted);margin-top:0.35rem;">${escapeHtml(current.caption)}</p>
            ${creditLine ? `<p class="flight-photo-credit">${creditLine}</p>` : ''}
            ${
              hasMultiple
                ? `<div class="gallery-thumbs" id="fm-thumbs">
              ${items
                .map(
                  (p, i) => `
                  <button type="button" class="gallery-thumb-btn ${i === activeIdx ? 'active' : ''}" data-fm-idx="${i}" aria-label="${escapeHtml(p.caption)}">
                    ${renderImageBox({ src: p.url, alt: p.caption, fallbackIcon: 'plane', label: p.category })}
                  </button>
                `
                )
                .join('')}
            </div>`
                : ''
            }
          </div>`
              : `<div class="empty-state"><p style="color:var(--text-muted);">No verified aircraft photos available for this airline.</p></div>`
          }

          <!-- Flight Info Grid -->
          <div class="flight-modal-specs">
            <div class="flight-spec-item">
              <span class="flight-spec-label">Departure</span>
              <strong>${escapeHtml(flight.departureTime)} • ${escapeHtml(flight.fromCode)}</strong>
            </div>
            <div class="flight-spec-item">
              <span class="flight-spec-label">Arrival</span>
              <strong>${escapeHtml(flight.arrivalTime)} • ${escapeHtml(flight.toCode)}</strong>
            </div>
            <div class="flight-spec-item">
              <span class="flight-spec-label">Duration</span>
              <strong>${formatDuration(flight.durationMinutes)} (${flight.stops === 0 ? 'Non-stop' : `1 stop: ${escapeHtml(flight.stopCity || '')}`})</strong>
            </div>
            <div class="flight-spec-item">
              <span class="flight-spec-label">Aircraft</span>
              <strong>${escapeHtml(flight.aircraftType || 'Jetliner')}</strong>
            </div>
            <div class="flight-spec-item">
              <span class="flight-spec-label">Cabin Class</span>
              <strong>${escapeHtml(flight.cabinClass)}</strong>
            </div>
            <div class="flight-spec-item">
              <span class="flight-spec-label">Baggage</span>
              <strong>Cabin ${escapeHtml(flight.baggageCabin || '7 kg')} • Check-in ${escapeHtml(flight.baggageCheckIn || '15 kg')}</strong>
            </div>
          </div>

          <!-- Footer Actions -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;padding-top:0.75rem;border-top:1px solid var(--border-color);">
            <div>
              <strong style="font-size:1.3rem;color:var(--page-accent-text);">${formatINR(flight.pricePerPerson)}</strong>
              <span style="font-size:0.8rem;color:var(--text-muted);"> / person</span>
            </div>
            <div style="display:flex;gap:0.5rem;">
              <button type="button" class="btn btn-outline" id="fm-close-btn">${t('common.close')}</button>
              <button type="button" class="btn ${isSelected ? 'btn-page' : 'btn-accent'}" id="fm-select-btn">
                ${isSelected ? `${icon('check', 16)} ${t('common.selected')}` : t('common.select')}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    modal.querySelector('#fm-close')?.addEventListener('click', closeModal);
    modal.querySelector('#fm-close-btn')?.addEventListener('click', closeModal);

    modal.querySelectorAll('[data-fm-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.getAttribute('data-fm-cat');
        activeIdx = 0;
        renderModal();
      });
    });

    const stepPhoto = (delta) => {
      activeIdx = (activeIdx + delta + items.length) % items.length;
      renderModal();
    };
    modal.querySelector('#fm-prev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepPhoto(-1);
    });
    modal.querySelector('#fm-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepPhoto(1);
    });
    modal.querySelector('#fm-expand')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openLightbox(items, activeIdx);
    });
    modal.querySelector('#fm-gallery-stage .gallery-main')?.addEventListener('click', () => {
      openLightbox(items, activeIdx);
    });
    modal.querySelectorAll('[data-fm-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeIdx = Number(btn.getAttribute('data-fm-idx')) || 0;
        renderModal();
      });
    });
    modal.querySelector('#fm-select-btn')?.addEventListener('click', () => {
      if (onSelectFlight) onSelectFlight(flight.id);
      closeModal();
    });
  }

  function onKey(e) {
    if (document.getElementById('hm-lightbox')) return;
    if (e.key === 'Escape') closeModal();
    else if (e.key === 'ArrowLeft') modal.querySelector('#fm-prev')?.click();
    else if (e.key === 'ArrowRight') modal.querySelector('#fm-next')?.click();
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(modal);
  renderModal();

  loadFlightCredits().then(() => {
    if (!modal.isConnected) return;
    gallery = buildFlightGallery(flight, dest);
    renderModal();
  });
}
