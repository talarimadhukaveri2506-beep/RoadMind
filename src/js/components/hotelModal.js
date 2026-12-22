/**
 * Hotel Details & Full Booking Flow Modal.
 * Features:
 * - Interactive 20-photo gallery carousel
 * - Room & property facilities grid with icons
 * - Room type selector (Standard, Deluxe, Suite) with individual room photos & INR prices
 * - Live booking form -> summary -> Confirm Booking -> Booking ID confirmation screen
 */

import { icon, facilityIcon, renderImageBox, escapeHtml } from './icons.js';
import { t, formatINR, formatDate } from '../i18n.js';
import { state } from '../state.js';
import { tripService } from '../services/tripService.js';
import { showToast } from './toast.js';
import { mountReviewsSection } from './reviewsSection.js';
import { getReviewSummary } from '../services/reviewService.js';
import { placesService } from '../services/placesService.js';
import { mountLocationSection, resolveCoords, geocodeItemCoords } from './mapView.js';

function localIsoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function calcNights(checkIn, checkOut) {
  const s = new Date(`${checkIn}T00:00:00`);
  const e = new Date(`${checkOut}T00:00:00`);
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24));
  return diff;
}

export function openHotelModal({ hotel, trip, initialRoomType, onSelectForTrip, onNavigateBookings }) {
  const existing = document.getElementById('rm-hotel-modal');
  if (existing) existing.remove();

  let activePhotoIdx = 0;
  let selectedRoomType = initialRoomType || 'Deluxe';
  let step = 'details'; // 'details' | 'booking' | 'confirmed'
  let confirmedBooking = null;

  const user = state.user;
  const defaultCheckIn = trip?.startDate || localIsoDate(0);
  const defaultCheckOut = trip?.endDate || localIsoDate(3);

  const modalWrap = document.createElement('div');
  modalWrap.id = 'rm-hotel-modal';
  modalWrap.className = 'modal-backdrop';
  modalWrap.setAttribute('role', 'dialog');
  modalWrap.setAttribute('aria-modal', 'true');

  function getGallery() {
    return Array.isArray(hotel.images) && hotel.images.length ? hotel.images : hotel.photos || [];
  }

  function getSelectedRoom() {
    return hotel.rooms.find((r) => r.type === selectedRoomType) || hotel.rooms[0];
  }

  function renderModal() {
    const gallery = getGallery();
    const room = getSelectedRoom();
    const stars = '★'.repeat(hotel.starRating);

    if (step === 'details') {
      modalWrap.innerHTML = `
        <div class="modal-dialog">
          <div class="modal-header">
            <div>
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <h3 style="font-size:1.2rem;">${hotel.name}</h3>
                <span class="badge badge-page" id="hm-rating-badge">★ ${getReviewSummary('hotel', hotel.id, hotel.name).average.toFixed(1)} (${getReviewSummary('hotel', hotel.id, hotel.name).count})</span>
              </div>
              <p style="font-size:0.85rem;color:var(--text-muted);">
                <span style="color:#F59E0B;">${stars}</span> • ${hotel.location} • ${t('common.kmFromCenter', { km: hotel.distanceKm })}
              </p>
            </div>
            <button type="button" class="btn btn-ghost btn-icon" id="hm-close" aria-label="${t('common.close')}">
              ${icon('close', 20)}
            </button>
          </div>

          <div class="modal-body" style="display:flex;flex-direction:column;gap:1.25rem;">
            <!-- Photo Gallery -->
            <div>
              <div class="hm-gallery-stage" id="hm-gallery-stage">
                ${renderImageBox({
                  src: gallery[activePhotoIdx],
                  alt: `${hotel.name} photo ${activePhotoIdx + 1}`,
                  className: 'gallery-main',
                  fallbackIcon: 'hotel',
                  label: hotel.name
                })}
                <button type="button" class="hm-gallery-nav hm-gallery-prev" id="hm-gallery-prev" aria-label="Previous photo">
                  ${icon('chevronLeft', 20)}
                </button>
                <button type="button" class="hm-gallery-nav hm-gallery-next" id="hm-gallery-next" aria-label="Next photo">
                  ${icon('chevronRight', 20)}
                </button>
                <span class="hm-gallery-counter" id="hm-gallery-counter">${activePhotoIdx + 1} / ${gallery.length}</span>
                <button type="button" class="hm-gallery-expand" id="hm-gallery-expand" aria-label="View fullscreen">
                  ${icon('maximize', 16)}
                </button>
              </div>
              <div class="gallery-thumbs" id="hm-gallery-thumbs">
                ${gallery
                  .map(
                    (photo, i) => `
                    <button type="button" class="gallery-thumb-btn ${i === activePhotoIdx ? 'active' : ''}" data-photo-idx="${i}" aria-label="Photo ${i + 1}">
                      ${renderImageBox({ src: photo, alt: `${hotel.name} thumb ${i + 1}`, fallbackIcon: 'hotel' })}
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <p style="color:var(--text-secondary);font-size:0.95rem;">${hotel.description}</p>

            <!-- Room & Property Facilities -->
            <div>
              <h4 style="font-size:1rem;margin-bottom:0.65rem;">${t('hotels.roomFacilities')}</h4>
              <div class="facilities-grid">
                ${hotel.facilities
                  .map(
                    (fac) => `
                    <div class="facility-item">
                      ${facilityIcon(fac)}
                      <span>${t(`facilities.${fac}`)}</span>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <!-- Room Types -->
            <div>
              <h4 style="font-size:1rem;margin-bottom:0.65rem;">${t('hotels.roomTypes')}</h4>
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                ${hotel.rooms
                  .map(
                    (r) => `
                    <div class="room-option-card ${r.type === selectedRoomType ? 'selected' : ''}" data-room-type="${r.type}">
                      ${renderImageBox({
                        src: r.photos[0],
                        alt: t(`rooms.${r.type}`),
                        fallbackIcon: 'hotel',
                        className: 'rounded-sm',
                        label: r.type
                      })}
                      <div>
                        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                          <strong>${t(`rooms.${r.type}`)}</strong>
                          <span class="badge badge-muted">${r.sizeSqFt} sq.ft • ${r.bedType}</span>
                        </div>
                        <p style="font-size:0.83rem;color:var(--text-muted);margin-top:0.2rem;">
                          ${t('rooms.maxGuests', { n: r.maxGuests })} • ${r.amenities.map((a) => t(`facilities.${a}`)).join(' • ')}
                        </p>
                        <div class="room-photos-strip" aria-label="${escapeHtml(t(`rooms.${r.type}`))} photos">
                          ${r.photos
                            .map(
                              (rp, ri) => `
                              <button type="button" class="room-photo-mini" data-room-lightbox="${r.type}" data-room-photo-idx="${ri}" aria-label="${escapeHtml(t(`rooms.${r.type}`))} photo ${ri + 1}">
                                ${renderImageBox({ src: rp, alt: `${r.type} photo ${ri + 1}`, fallbackIcon: 'hotel' })}
                              </button>
                            `
                            )
                            .join('')}
                        </div>
                      </div>
                      <div style="text-align:right;">
                        <div style="font-weight:700;font-size:1.08rem;color:var(--rm-teal);">${formatINR(r.pricePerNight)}</div>
                        <div style="font-size:0.78rem;color:var(--text-muted);">${t('common.perNight')}</div>
                      </div>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <!-- Location -->
            <div id="hm-location-mount"></div>

            <!-- Reviews -->
            <div id="hm-reviews-mount"></div>

            <!-- Footer CTA -->
            <div style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border-color);">
              <button type="button" class="btn btn-outline" id="hm-use-budget">
                ${icon('check', 16)} ${t('hotels.selectHotel')} (${t(`rooms.${room.type}`)})
              </button>
              <button type="button" class="btn btn-accent" id="hm-start-booking">
                ${icon('bookmark', 16)} ${t('hotels.bookRoomBtn')}
              </button>
            </div>
          </div>
        </div>
      `;

      const updateMainGallery = (newIdx) => {
        const total = gallery.length;
        activePhotoIdx = (newIdx + total) % total;
        const stage = modalWrap.querySelector('#hm-gallery-stage');
        const box = stage?.querySelector('.gallery-main');
        const img = box?.querySelector('img');
        if (box && img) {
          box.classList.remove('is-fallback');
          img.src = gallery[activePhotoIdx];
          img.alt = `${hotel.name} photo ${activePhotoIdx + 1}`;
        }
        const counter = modalWrap.querySelector('#hm-gallery-counter');
        if (counter) counter.textContent = `${activePhotoIdx + 1} / ${total}`;
        modalWrap.querySelectorAll('#hm-gallery-thumbs [data-photo-idx]').forEach((btn) => {
          const isAct = Number(btn.getAttribute('data-photo-idx')) === activePhotoIdx;
          btn.classList.toggle('active', isAct);
          if (isAct) btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        });
      };

      modalWrap.querySelector('#hm-gallery-prev')?.addEventListener('click', (e) => {
        e.stopPropagation();
        updateMainGallery(activePhotoIdx - 1);
      });

      modalWrap.querySelector('#hm-gallery-next')?.addEventListener('click', (e) => {
        e.stopPropagation();
        updateMainGallery(activePhotoIdx + 1);
      });

      modalWrap.querySelector('#hm-gallery-expand')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openLightbox(gallery, activePhotoIdx, hotel.name);
      });

      modalWrap.querySelector('#hm-gallery-stage .gallery-main')?.addEventListener('click', () => {
        openLightbox(gallery, activePhotoIdx, hotel.name);
      });

      modalWrap.querySelectorAll('[data-photo-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          updateMainGallery(Number(btn.getAttribute('data-photo-idx')));
        });
      });

      modalWrap.querySelectorAll('[data-room-lightbox]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const rType = btn.getAttribute('data-room-lightbox');
          const rIdx = Number(btn.getAttribute('data-room-photo-idx')) || 0;
          const roomObj = hotel.rooms.find((x) => x.type === rType);
          if (roomObj?.photos?.length) {
            openLightbox(roomObj.photos, rIdx, `${hotel.name} — ${t(`rooms.${rType}`)}`);
          }
        });
      });

      modalWrap.querySelectorAll('[data-room-type]').forEach((card) => {
        card.addEventListener('click', () => {
          selectedRoomType = card.getAttribute('data-room-type');
          renderModal();
        });
      });

      modalWrap.querySelector('#hm-use-budget').addEventListener('click', () => {
        if (onSelectForTrip) onSelectForTrip(hotel.id, selectedRoomType);
        closeModal();
      });

      modalWrap.querySelector('#hm-start-booking').addEventListener('click', () => {
        step = 'booking';
        renderModal();
      });

      const hmLocationMount = modalWrap.querySelector('#hm-location-mount');
      if (hmLocationMount) {
        const destObj = placesService.getDestinationById(hotel.destinationId);
        const locCoords = resolveCoords(hotel, destObj);
        if (locCoords) {
          mountLocationSection(hmLocationMount, {
            lat: locCoords.lat,
            lng: locCoords.lng,
            label: hotel.name,
            approx: locCoords.approx
          });
        }
        geocodeItemCoords(hotel, destObj).then((exact) => {
          if (!hmLocationMount.isConnected || !exact) return;
          if (!locCoords || exact.lat !== locCoords.lat || exact.lng !== locCoords.lng) {
            mountLocationSection(hmLocationMount, {
              lat: exact.lat,
              lng: exact.lng,
              label: hotel.name,
              approx: Boolean(exact.approx)
            });
          }
        });
      }

      const reviewsMount = modalWrap.querySelector('#hm-reviews-mount');
      if (reviewsMount) {
        mountReviewsSection(reviewsMount, {
          type: 'hotel',
          id: hotel.id,
          label: hotel.name,
          onStatsChange: ({ average, count }) => {
            const badge = modalWrap.querySelector('#hm-rating-badge');
            if (badge) badge.textContent = `★ ${average.toFixed(1)} (${count})`;
          }
        });
      }
    } else if (step === 'booking') {
      const nights = Math.max(1, calcNights(defaultCheckIn, defaultCheckOut));
      const guests = trip?.travellers || 2;
      const roomsNeeded = Math.max(1, Math.ceil(guests / room.maxGuests));
      const total = room.pricePerNight * nights * roomsNeeded;

      modalWrap.innerHTML = `
        <div class="modal-dialog">
          <div class="modal-header">
            <div>
              <h3 style="font-size:1.15rem;">${t('hotels.bookingTitle')}</h3>
              <p style="font-size:0.85rem;color:var(--text-muted);">${hotel.name} • ${t(`rooms.${room.type}`)}</p>
            </div>
            <button type="button" class="btn btn-ghost btn-icon" id="hm-close" aria-label="${t('common.close')}">
              ${icon('close', 20)}
            </button>
          </div>

          <div class="modal-body">
            <form id="hm-booking-form" style="display:flex;flex-direction:column;gap:1rem;">
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:0.85rem;">
                <div class="form-group">
                  <label class="form-label" for="bk-room">${t('hotels.roomTypes')}</label>
                  <select id="bk-room" class="form-control">
                    ${hotel.rooms
                      .map(
                        (r) => `<option value="${r.type}" ${r.type === selectedRoomType ? 'selected' : ''}>${t(`rooms.${r.type}`)} (${formatINR(r.pricePerNight)})</option>`
                      )
                      .join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-checkin">${t('hotels.checkIn')}</label>
                  <input id="bk-checkin" type="date" class="form-control" value="${defaultCheckIn}" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-checkout">${t('hotels.checkOut')}</label>
                  <input id="bk-checkout" type="date" class="form-control" value="${defaultCheckOut}" required />
                  <span class="form-error" id="err-bk-checkout"></span>
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-guests">${t('hotels.guestCount')}</label>
                  <input id="bk-guests" type="number" min="1" max="12" class="form-control" value="${guests}" required />
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0.85rem;">
                <div class="form-group">
                  <label class="form-label" for="bk-name">${t('hotels.guestName')}</label>
                  <input id="bk-name" type="text" class="form-control" value="${escapeHtml(user?.fullName || '')}" required />
                  <span class="form-error" id="err-bk-name"></span>
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-email">${t('hotels.guestEmail')}</label>
                  <input id="bk-email" type="email" class="form-control" value="${escapeHtml(user?.email || '')}" required />
                  <span class="form-error" id="err-bk-email"></span>
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-phone">${t('hotels.guestPhone')}</label>
                  <input id="bk-phone" type="tel" class="form-control" placeholder="9876543210" required />
                  <span class="form-error" id="err-bk-phone"></span>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="bk-notes">${t('hotels.specialRequests')}</label>
                <input id="bk-notes" type="text" class="form-control" placeholder="${t('hotels.specialRequestsPlaceholder')}" />
              </div>

              <div id="bk-room-preview" class="bk-room-preview">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.4rem;">
                  <strong style="font-size:0.88rem;">${t(`rooms.${room.type}`)} Photos</strong>
                  <span class="badge badge-muted">${room.photos.length} photos</span>
                </div>
                <div class="room-photos-strip bk-room-photos-strip" id="bk-room-photos-strip">
                  ${room.photos
                    .map(
                      (rp, ri) => `
                      <button type="button" class="room-photo-mini bk-room-photo-btn" data-bk-room-idx="${ri}" aria-label="${escapeHtml(t(`rooms.${room.type}`))} photo ${ri + 1}">
                        ${renderImageBox({ src: rp, alt: `${room.type} photo ${ri + 1}`, fallbackIcon: 'hotel' })}
                      </button>
                    `
                    )
                    .join('')}
                </div>
              </div>

              <div class="card" style="padding:1rem;background:var(--bg-surface-muted);">
                <div class="bk-summary-hero">
                  ${renderImageBox({
                    src: gallery[0],
                    alt: hotel.name,
                    className: 'bk-summary-hero-img rounded-sm',
                    fallbackIcon: 'hotel',
                    label: hotel.name
                  })}
                  <div style="min-width:0;flex:1;">
                    <h4 style="font-size:0.95rem;margin-bottom:0.2rem;">${t('hotels.bookingSummary')}</h4>
                    <p style="font-size:0.83rem;color:var(--text-muted);margin-bottom:0.45rem;">${hotel.name} • ${hotel.location}</p>
                    <div id="bk-summary-lines" style="display:flex;flex-direction:column;gap:0.35rem;font-size:0.9rem;">
                      <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                        <span>${t(`rooms.${room.type}`)} × ${roomsNeeded} (${nights} ${nights === 1 ? t('common.night') : t('common.nights')})</span>
                        <strong>${formatINR(total)}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div style="display:flex;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline" id="hm-back-details">${t('common.back')}</button>
                <button type="submit" class="btn btn-accent btn-lg" id="hm-confirm-booking">
                  ${icon('check', 18)} ${t('hotels.confirmBookingBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      `;

      const bindBkRoomPhotos = (rm) => {
        modalWrap.querySelectorAll('[data-bk-room-idx]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const ri = Number(btn.getAttribute('data-bk-room-idx')) || 0;
            openLightbox(rm.photos, ri, `${hotel.name} — ${t(`rooms.${rm.type}`)}`);
          });
        });
      };
      bindBkRoomPhotos(room);

      const updateSummary = () => {
        const rmType = modalWrap.querySelector('#bk-room').value;
        selectedRoomType = rmType;
        const rm = getSelectedRoom();
        const previewEl = modalWrap.querySelector('#bk-room-preview');
        if (previewEl) {
          previewEl.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.4rem;">
              <strong style="font-size:0.88rem;">${t(`rooms.${rm.type}`)} Photos</strong>
              <span class="badge badge-muted">${rm.photos.length} photos</span>
            </div>
            <div class="room-photos-strip bk-room-photos-strip" id="bk-room-photos-strip">
              ${rm.photos
                .map(
                  (rp, ri) => `
                  <button type="button" class="room-photo-mini bk-room-photo-btn" data-bk-room-idx="${ri}" aria-label="${escapeHtml(t(`rooms.${rm.type}`))} photo ${ri + 1}">
                    ${renderImageBox({ src: rp, alt: `${rm.type} photo ${ri + 1}`, fallbackIcon: 'hotel' })}
                  </button>
                `
                )
                .join('')}
            </div>
          `;
          bindBkRoomPhotos(rm);
        }
        const ci = modalWrap.querySelector('#bk-checkin').value;
        const co = modalWrap.querySelector('#bk-checkout').value;
        const g = Math.max(1, Number(modalWrap.querySelector('#bk-guests').value) || 1);
        const rawNights = calcNights(ci, co);
        const summaryEl = modalWrap.querySelector('#bk-summary-lines');
        if (rawNights < 1) {
          summaryEl.innerHTML = `<span style="color:var(--color-danger);font-size:0.86rem;">${t('hotels.errCheckOut')}</span>`;
          return;
        }
        const rNeeded = Math.max(1, Math.ceil(g / rm.maxGuests));
        const tot = rm.pricePerNight * rawNights * rNeeded;
        summaryEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;gap:0.5rem;">
            <span>${t(`rooms.${rm.type}`)} × ${rNeeded} (${rawNights} ${rawNights === 1 ? t('common.night') : t('common.nights')})</span>
            <strong style="color:var(--rm-teal);font-size:1.05rem;">${formatINR(tot)}</strong>
          </div>
        `;
      };

      ['#bk-room', '#bk-checkin', '#bk-checkout', '#bk-guests'].forEach((sel) => {
        modalWrap.querySelector(sel).addEventListener('change', updateSummary);
      });

      modalWrap.querySelector('#hm-back-details').addEventListener('click', () => {
        step = 'details';
        renderModal();
      });

      modalWrap.querySelector('#hm-booking-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const ci = modalWrap.querySelector('#bk-checkin').value;
        const co = modalWrap.querySelector('#bk-checkout').value;
        const g = Math.max(1, Number(modalWrap.querySelector('#bk-guests').value) || 1);
        const guestName = modalWrap.querySelector('#bk-name').value.trim();
        const guestEmail = modalWrap.querySelector('#bk-email').value.trim();
        const guestPhone = modalWrap.querySelector('#bk-phone').value.trim();
        const specialRequests = modalWrap.querySelector('#bk-notes').value.trim();

        const nightsVal = calcNights(ci, co);
        let valid = true;

        modalWrap.querySelectorAll('.form-error').forEach((el) => (el.textContent = ''));

        if (nightsVal < 1) {
          modalWrap.querySelector('#err-bk-checkout').textContent = t('hotels.errCheckOut');
          valid = false;
        }
        if (!guestName) {
          modalWrap.querySelector('#err-bk-name').textContent = t('auth.errRequired');
          valid = false;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
          modalWrap.querySelector('#err-bk-email').textContent = t('auth.errEmailInvalid');
          valid = false;
        }
        if (!/^\d{10}$/.test(guestPhone.replace(/[\s\-+]/g, '').slice(-10))) {
          modalWrap.querySelector('#err-bk-phone').textContent = t('hotels.errGuestPhone');
          valid = false;
        }
        if (!valid) return;

        const rm = getSelectedRoom();
        const roomsNeededVal = Math.max(1, Math.ceil(g / rm.maxGuests));
        const totalPriceInr = rm.pricePerNight * nightsVal * roomsNeededVal;

        confirmedBooking = tripService.createBooking(user.id, {
          tripId: trip?.id || null,
          hotelId: hotel.id,
          hotelName: hotel.name,
          hotelPhoto: gallery[0],
          destinationId: hotel.destinationId,
          location: hotel.location,
          roomType: rm.type,
          checkIn: ci,
          checkOut: co,
          nights: nightsVal,
          roomsBooked: roomsNeededVal,
          guests: g,
          guestName,
          guestEmail,
          guestPhone,
          specialRequests,
          totalPriceInr
        });

        if (onSelectForTrip) onSelectForTrip(hotel.id, rm.type);
        step = 'confirmed';
        showToast(`${t('hotels.bookingConfirmedTitle')} (${confirmedBooking.id})`, 'success');
        renderModal();
      });
    } else if (step === 'confirmed' && confirmedBooking) {
      modalWrap.innerHTML = `
        <div class="modal-dialog" style="max-width:540px;">
          <div class="modal-header">
            <h3>${t('hotels.bookingConfirmedTitle')}</h3>
            <button type="button" class="btn btn-ghost btn-icon" id="hm-close" aria-label="${t('common.close')}">
              ${icon('close', 20)}
            </button>
          </div>
          <div class="modal-body" style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:1rem;">
            ${renderImageBox({
              src: confirmedBooking.hotelPhoto || gallery[0],
              alt: confirmedBooking.hotelName,
              className: 'bk-confirm-hero-img rounded-md',
              fallbackIcon: 'hotel',
              label: confirmedBooking.hotelName
            })}
            <div style="width:52px;height:52px;border-radius:50%;background:var(--color-success-bg);color:var(--color-success);display:flex;align-items:center;justify-content:center;">
              ${icon('check', 28)}
            </div>
            <div>
              <span class="badge badge-teal" style="font-size:0.9rem;padding:0.4rem 0.9rem;">
                ${t('hotels.bookingIdLabel')}: ${confirmedBooking.id}
              </span>
              <h4 style="margin-top:0.75rem;font-size:1.2rem;">${confirmedBooking.hotelName}</h4>
              <p style="color:var(--text-secondary);font-size:0.92rem;margin-top:0.35rem;">
                ${t(`rooms.${confirmedBooking.roomType}`)} (${confirmedBooking.roomsBooked || 1}×) • ${formatDate(confirmedBooking.checkIn)} → ${formatDate(confirmedBooking.checkOut)} (${confirmedBooking.nights} ${confirmedBooking.nights === 1 ? t('common.night') : t('common.nights')})
              </p>
              <p style="font-size:1.25rem;font-weight:700;color:var(--rm-teal);margin-top:0.5rem;">
                ${formatINR(confirmedBooking.totalPriceInr)}
              </p>
              <p style="color:var(--text-muted);font-size:0.86rem;margin-top:0.35rem;">${t('hotels.bookingConfirmedDesc')}</p>
            </div>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;justify-content:center;width:100%;">
              <button type="button" class="btn btn-outline" id="hm-done-close">${t('common.close')}</button>
              <button type="button" class="btn btn-primary" id="hm-go-bookings">${t('hotels.viewMyBookings')}</button>
            </div>
          </div>
        </div>
      `;

      modalWrap.querySelector('#hm-done-close').addEventListener('click', closeModal);
      modalWrap.querySelector('#hm-go-bookings').addEventListener('click', () => {
        closeModal();
        if (onNavigateBookings) onNavigateBookings();
      });
    }

    const closeBtn = modalWrap.querySelector('#hm-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  }

  function openLightbox(photos, startIdx = 0, title = hotel.name) {
    const existingLb = document.getElementById('hm-lightbox');
    if (existingLb) existingLb.remove();

    let lbIdx = startIdx;
    const lb = document.createElement('div');
    lb.id = 'hm-lightbox';
    lb.className = 'hm-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', `${title} photo gallery`);

    const renderLb = () => {
      lb.innerHTML = `
        <div class="hm-lightbox-topbar">
          <div>
            <span class="hm-lightbox-title">${escapeHtml(title)}</span>
            <span class="hm-lightbox-counter" id="hm-lb-counter">${lbIdx + 1} / ${photos.length}</span>
          </div>
          <button type="button" class="hm-lightbox-close" id="hm-lb-close" aria-label="${t('common.close')}">
            ${icon('close', 20)}
          </button>
        </div>
        <div class="hm-lightbox-stage">
          <button type="button" class="hm-lightbox-nav hm-lightbox-prev" id="hm-lb-prev" aria-label="Previous photo">
            ${icon('chevronLeft', 24)}
          </button>
          ${renderImageBox({
            src: photos[lbIdx],
            alt: `${title} photo ${lbIdx + 1}`,
            className: 'hm-lightbox-img-box',
            fallbackIcon: 'hotel',
            label: title
          })}
          <button type="button" class="hm-lightbox-nav hm-lightbox-next" id="hm-lb-next" aria-label="Next photo">
            ${icon('chevronRight', 24)}
          </button>
        </div>
        <div class="hm-lightbox-thumbs" id="hm-lb-thumbs">
          ${photos
            .map(
              (p, i) => `
              <button type="button" class="gallery-thumb-btn ${i === lbIdx ? 'active' : ''}" data-lb-idx="${i}" aria-label="Photo ${i + 1}">
                ${renderImageBox({ src: p, alt: `${title} thumb ${i + 1}`, fallbackIcon: 'hotel' })}
              </button>
            `
            )
            .join('')}
        </div>
      `;

      const stepLb = (delta) => {
        lbIdx = (lbIdx + delta + photos.length) % photos.length;
        const box = lb.querySelector('.hm-lightbox-img-box');
        const img = box?.querySelector('img');
        if (box && img) {
          box.classList.remove('is-fallback');
          img.src = photos[lbIdx];
          img.alt = `${title} photo ${lbIdx + 1}`;
        }
        const ctr = lb.querySelector('#hm-lb-counter');
        if (ctr) ctr.textContent = `${lbIdx + 1} / ${photos.length}`;
        lb.querySelectorAll('[data-lb-idx]').forEach((b) => {
          const act = Number(b.getAttribute('data-lb-idx')) === lbIdx;
          b.classList.toggle('active', act);
          if (act) b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        });
      };

      lb.querySelector('#hm-lb-prev')?.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLb(-1);
      });
      lb.querySelector('#hm-lb-next')?.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLb(1);
      });
      lb.querySelector('#hm-lb-close')?.addEventListener('click', closeLb);
      lb.querySelectorAll('[data-lb-idx]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = Number(b.getAttribute('data-lb-idx'));
          stepLb(target - lbIdx);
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
        lb.querySelector('#hm-lb-prev')?.click();
      } else if (e.key === 'ArrowRight') {
        lb.querySelector('#hm-lb-next')?.click();
      }
    };

    function closeLb() {
      lb.remove();
      document.removeEventListener('keydown', onLbKey, true);
    }

    document.addEventListener('keydown', onLbKey, true);
    document.body.appendChild(lb);
    renderLb();
  }

  function closeModal() {
    document.getElementById('hm-lightbox')?.remove();
    modalWrap.remove();
    document.removeEventListener('keydown', onEsc);
  }

  function onEsc(e) {
    if (document.getElementById('hm-lightbox')) return;
    if (e.key === 'Escape') {
      closeModal();
    } else if (step === 'details' && e.key === 'ArrowLeft') {
      modalWrap.querySelector('#hm-gallery-prev')?.click();
    } else if (step === 'details' && e.key === 'ArrowRight') {
      modalWrap.querySelector('#hm-gallery-next')?.click();
    }
  }

  modalWrap.addEventListener('click', (e) => {
    if (e.target === modalWrap) closeModal();
  });
  document.addEventListener('keydown', onEsc);

  document.body.appendChild(modalWrap);
  renderModal();
}
