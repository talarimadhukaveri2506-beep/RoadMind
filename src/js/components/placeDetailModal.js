/**
 * Full Place & Destination Detail Modal with:
 * - Wikimedia photo gallery (exact place photos only, no filler/padding)
 * - Photo credit & source link below the active photo and in the lightbox
 * - "No photo available" placeholder if no matching photos exist
 * - About, Best Time to Visit, Entry Fee, Timings, How to Reach
 * - Top 3 things to do
 * - Average Rating + Google-style Reviews
 * - "Add to Itinerary" and "Find Hotels" action buttons
 */

import { icon, escapeHtml } from './icons.js';
import { t, pickLocalized } from '../i18n.js';
import { getDestinationDetails } from '../../data/placeDetailsData.js';
import { mountReviewsSection } from './reviewsSection.js';
import { getReviewSummary } from '../services/reviewService.js';
import { mountLocationSection, resolveCoords, geocodeItemCoords } from './mapView.js';
import {
  fetchPhotosForPlace,
  fetchPhotosForDestination,
  getCachedPlacePhotos,
  formatPhotoCredit,
  sanitizeHttpUrl
} from '../services/wikimediaService.js';

function renderCreditHtml(photo) {
  if (!photo) return '';
  const creditText = formatPhotoCredit(photo);
  const safeUrl = sanitizeHttpUrl(photo.sourceUrl);
  const sourceLabel = photo.sourceLabel || 'Wikimedia Commons';

  if (!creditText && !safeUrl) return '';
  return `
    <span class="photo-credit-text">${escapeHtml(creditText || 'Wikimedia')}</span>
    ${
      safeUrl
        ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="photo-credit-link">
             ${escapeHtml(sourceLabel)} ${icon('externalLink', 12)}
           </a>`
        : ''
    }
  `;
}

/**
 * Opens the rich Place / Destination Detail Modal.
 * Works for BOTH top-level DESTINATIONS and Dashboard attraction PLACES.
 */
export function openPlaceDetailModal({
  dest = null,
  place = null,
  onAddToItinerary = null,
  onFindHotels = null
}) {
  const existing = document.getElementById('rm-place-detail-modal');
  if (existing) existing.remove();

  const isDestination = Boolean(dest && !place);
  const title = isDestination ? pickLocalized(dest) : pickLocalized(place);
  const subtitle = isDestination
    ? `${pickLocalized(dest, 'stateEn', 'stateTe')} • ${dest.code}`
    : `${place.cluster || ''} • ${place.category || ''}`;
  const about = isDestination
    ? pickLocalized(dest, 'descEn', 'descTe')
    : pickLocalized(place, 'descEn', 'descTe');

  const destDetails = isDestination ? getDestinationDetails(dest) : null;

  const meta = isDestination
    ? {
        bestTime: destDetails.bestTime,
        entryFee: destDetails.entryFee,
        timings: destDetails.timings,
        howToReach: destDetails.howToReach
      }
    : {
        bestTime: place.bestTime || 'Morning / Evening',
        entryFee: place.entryFeeInr > 0 ? `₹${place.entryFeeInr}` : 'Free Entry',
        timings: `Recommended duration: ~${place.durationHours || 2} hrs`,
        howToReach: `Easily accessible by cab, auto, or local transit within ${place.cluster || 'the city'}.`
      };

  const topThingsToDo = isDestination
    ? destDetails.topThingsToDo
    : [
        `Explore the highlights & architecture of ${place.nameEn}`,
        `Capture golden-hour photography around ${place.cluster || 'the area'}`,
        `Pair your visit with nearby local cafés & cultural stops`
      ];

  const reviewItemType = 'place';
  const reviewItemId = isDestination ? `dest_${dest.id}` : place.id;
  const reviewItemLabel = isDestination ? dest.nameEn : place.nameEn;
  const initialSummary = getReviewSummary(reviewItemType, reviewItemId, reviewItemLabel);
  const averageRating = initialSummary.average;

  const cached = isDestination
    ? getCachedPlacePhotos({
        wikiTitle: dest.wikiTitle || dest.nameEn,
        placeName: dest.nameEn,
        cityName: dest.stateEn || ''
      })
    : getCachedPlacePhotos({
        wikiTitle: place.wikiTitle || place.nameEn,
        placeName: place.nameEn,
        cityName: dest?.nameEn || place.destinationId || ''
      });

  /** @type {Array<{url: string, title?: string, credit?: string, license?: string, sourceUrl?: string, sourceLabel?: string}>} */
  let gallery = cached ? cached.photos.slice() : [];
  let isLoadingGallery = !cached;
  let activePhotoIdx = 0;

  const modalWrap = document.createElement('div');
  modalWrap.id = 'rm-place-detail-modal';
  modalWrap.className = 'modal-backdrop';
  modalWrap.setAttribute('role', 'dialog');
  modalWrap.setAttribute('aria-modal', 'true');

  function openPlaceLightbox(photos, startIdx = 0) {
    if (!photos.length) return;
    const existingLb = document.getElementById('pd-lightbox');
    if (existingLb) existingLb.remove();

    let lbIdx = startIdx;
    const lb = document.createElement('div');
    lb.id = 'pd-lightbox';
    lb.className = 'hm-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', `${title} photo gallery`);

    const stepLb = (delta) => {
      lbIdx = (lbIdx + delta + photos.length) % photos.length;
      const photo = photos[lbIdx];
      const box = lb.querySelector('.hm-lightbox-img-box');
      const img = box?.querySelector('img');
      if (box && img && photo) {
        box.classList.remove('is-fallback');
        img.src = photo.url;
        img.alt = photo.title || `${title} photo ${lbIdx + 1}`;
      }
      const ctr = lb.querySelector('#pd-lb-counter');
      if (ctr) ctr.textContent = `${lbIdx + 1} / ${photos.length}`;
      const creditEl = lb.querySelector('#pd-lb-credit');
      if (creditEl) creditEl.innerHTML = renderCreditHtml(photo);
      lb.querySelectorAll('[data-pd-lb-idx]').forEach((b) => {
        const act = Number(b.getAttribute('data-pd-lb-idx')) === lbIdx;
        b.classList.toggle('active', act);
        if (act) b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      });
    };

    const closeLb = () => {
      lb.remove();
      document.removeEventListener('keydown', onLbKey, true);
    };

    const onLbKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeLb();
      } else if (e.key === 'ArrowLeft') {
        e.stopPropagation();
        stepLb(-1);
      } else if (e.key === 'ArrowRight') {
        e.stopPropagation();
        stepLb(1);
      }
    };

    const initialPhoto = photos[lbIdx];
    lb.innerHTML = `
      <div class="hm-lightbox-topbar">
        <div>
          <span class="hm-lightbox-title">${escapeHtml(title)}</span>
          <span class="hm-lightbox-counter" id="pd-lb-counter">${lbIdx + 1} / ${photos.length}</span>
        </div>
        <button type="button" class="hm-lightbox-close" id="pd-lb-close" aria-label="${t('common.close')}">
          ${icon('close', 20)}
        </button>
      </div>
      <div class="hm-lightbox-stage">
        ${
          photos.length > 1
            ? `<button type="button" class="hm-lightbox-nav hm-lightbox-prev" id="pd-lb-prev" aria-label="Previous photo">
                 ${icon('chevronLeft', 24)}
               </button>`
            : ''
        }
        <div class="rm-img-box hm-lightbox-img-box">
          <img src="${escapeHtml(initialPhoto.url)}" alt="${escapeHtml(initialPhoto.title || `${title} photo ${lbIdx + 1}`)}" loading="eager" onerror="this.parentElement.classList.add('is-fallback')" />
          <div class="rm-img-fallback">
            ${icon('camera', 28)}
            <span>No photo available</span>
          </div>
        </div>
        ${
          photos.length > 1
            ? `<button type="button" class="hm-lightbox-nav hm-lightbox-next" id="pd-lb-next" aria-label="Next photo">
                 ${icon('chevronRight', 24)}
               </button>`
            : ''
        }
      </div>
      <div class="photo-credit-bar pd-lb-credit" id="pd-lb-credit">${renderCreditHtml(initialPhoto)}</div>
      ${
        photos.length > 1
          ? `<div class="hm-lightbox-thumbs" id="pd-lb-thumbs">
               ${photos
                 .map(
                   (p, i) => `
                   <button type="button" class="gallery-thumb-btn ${i === lbIdx ? 'active' : ''}" data-pd-lb-idx="${i}" aria-label="Photo ${i + 1}">
                     <div class="rm-img-box">
                       <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.title || `${title} thumb ${i + 1}`)}" loading="lazy" onerror="this.parentElement.classList.add('is-fallback')" />
                       <div class="rm-img-fallback">${icon('mapPin', 16)}</div>
                     </div>
                   </button>
                 `
                 )
                 .join('')}
             </div>`
          : ''
      }
    `;

    lb.querySelector('#pd-lb-prev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepLb(-1);
    });
    lb.querySelector('#pd-lb-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepLb(1);
    });
    lb.querySelector('#pd-lb-close')?.addEventListener('click', closeLb);
    lb.querySelectorAll('[data-pd-lb-idx]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = Number(b.getAttribute('data-pd-lb-idx'));
        stepLb(target - lbIdx);
      });
    });
    lb.addEventListener('click', (e) => {
      if (e.target === lb) closeLb();
    });

    document.addEventListener('keydown', onLbKey, true);
    document.body.appendChild(lb);
    lb.querySelector(`[data-pd-lb-idx="${lbIdx}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function renderGallerySection() {
    const container = modalWrap.querySelector('#pd-gallery-wrapper');
    if (!container) return;

    if (isLoadingGallery) {
      container.innerHTML = `
        <div class="hm-gallery-stage pd-gallery-loading">
          <div class="photo-placeholder">
            ${icon('camera', 28)}
            <span>Loading photos from Wikimedia…</span>
          </div>
        </div>
      `;
      return;
    }

    if (!gallery.length) {
      container.innerHTML = `
        <div class="hm-gallery-stage">
          <div class="photo-placeholder">
            ${icon('camera', 32)}
            <span>No photo available</span>
          </div>
        </div>
      `;
      return;
    }

    if (activePhotoIdx >= gallery.length) activePhotoIdx = 0;
    const activePhoto = gallery[activePhotoIdx];

    container.innerHTML = `
      <div class="hm-gallery-stage" id="pd-gallery-stage">
        <div class="rm-img-box gallery-main pd-gallery-main">
          <img src="${escapeHtml(activePhoto.url)}" alt="${escapeHtml(activePhoto.title || `${title} view ${activePhotoIdx + 1}`)}" loading="eager" data-pd-main-img />
          <div class="rm-img-fallback">
            ${icon('camera', 28)}
            <span>No photo available</span>
          </div>
        </div>
        ${
          gallery.length > 1
            ? `
          <button type="button" class="hm-gallery-nav hm-gallery-prev" id="pd-gallery-prev" aria-label="Previous photo">
            ${icon('chevronLeft', 20)}
          </button>
          <button type="button" class="hm-gallery-nav hm-gallery-next" id="pd-gallery-next" aria-label="Next photo">
            ${icon('chevronRight', 20)}
          </button>
        `
            : ''
        }
        <span class="hm-gallery-counter" id="pd-gallery-counter">${activePhotoIdx + 1} / ${gallery.length}</span>
        <button type="button" class="hm-gallery-expand" id="pd-gallery-expand" aria-label="View fullscreen">
          ${icon('maximize', 16)}
        </button>
      </div>
      <div class="photo-credit-bar" id="pd-gallery-credit">${renderCreditHtml(activePhoto)}</div>
      ${
        gallery.length > 1
          ? `
        <div class="gallery-thumbs" id="pd-gallery-thumbs">
          ${gallery
            .map(
              (photo, i) => `
              <button type="button" class="gallery-thumb-btn ${i === activePhotoIdx ? 'active' : ''}" data-pd-photo="${i}" aria-label="Photo ${i + 1}">
                <div class="rm-img-box">
                  <img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.title || `${title} photo ${i + 1}`)}" loading="lazy" data-pd-thumb-idx="${i}" />
                  <div class="rm-img-fallback">${icon('mapPin', 16)}</div>
                </div>
              </button>
            `
            )
            .join('')}
        </div>
      `
          : ''
      }
    `;

    // If a photo fails to load at runtime, remove it cleanly (never substitute a different place!)
    const removeBrokenPhoto = (badUrl) => {
      const prevLen = gallery.length;
      gallery = gallery.filter((p) => p.url !== badUrl);
      if (gallery.length !== prevLen) {
        if (activePhotoIdx >= gallery.length) activePhotoIdx = Math.max(0, gallery.length - 1);
        renderGallerySection();
      }
    };

    const mainImg = container.querySelector('[data-pd-main-img]');
    if (mainImg) {
      mainImg.addEventListener('error', () => removeBrokenPhoto(activePhoto.url));
    }
    container.querySelectorAll('[data-pd-thumb-idx]').forEach((imgEl) => {
      const idx = Number(imgEl.getAttribute('data-pd-thumb-idx'));
      const photoObj = gallery[idx];
      if (photoObj) {
        imgEl.addEventListener('error', () => removeBrokenPhoto(photoObj.url));
      }
    });

    const updateMainGallery = (newIdx) => {
      const total = gallery.length;
      if (!total) return;
      activePhotoIdx = (newIdx + total) % total;
      const photo = gallery[activePhotoIdx];
      const stage = container.querySelector('#pd-gallery-stage');
      const box = stage?.querySelector('.pd-gallery-main');
      const img = box?.querySelector('img');
      if (box && img && photo) {
        box.classList.remove('is-fallback');
        img.src = photo.url;
        img.alt = photo.title || `${title} view ${activePhotoIdx + 1}`;
      }
      const counter = container.querySelector('#pd-gallery-counter');
      if (counter) counter.textContent = `${activePhotoIdx + 1} / ${total}`;
      const creditEl = container.querySelector('#pd-gallery-credit');
      if (creditEl) creditEl.innerHTML = renderCreditHtml(photo);
      container.querySelectorAll('#pd-gallery-thumbs [data-pd-photo]').forEach((btn) => {
        const isAct = Number(btn.getAttribute('data-pd-photo')) === activePhotoIdx;
        btn.classList.toggle('active', isAct);
        if (isAct) btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      });
    };

    container.querySelector('#pd-gallery-prev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      updateMainGallery(activePhotoIdx - 1);
    });
    container.querySelector('#pd-gallery-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      updateMainGallery(activePhotoIdx + 1);
    });
    container.querySelector('#pd-gallery-expand')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openPlaceLightbox(gallery, activePhotoIdx);
    });
    container.querySelector('#pd-gallery-stage .pd-gallery-main')?.addEventListener('click', () => {
      openPlaceLightbox(gallery, activePhotoIdx);
    });
    container.querySelectorAll('[data-pd-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateMainGallery(Number(btn.getAttribute('data-pd-photo')));
      });
    });
  }

  function closeModal() {
    document.getElementById('pd-lightbox')?.remove();
    modalWrap.remove();
    document.removeEventListener('keydown', onEsc);
  }

  function onEsc(e) {
    if (document.getElementById('pd-lightbox')) return;
    if (e.key === 'Escape') {
      closeModal();
    } else if (e.key === 'ArrowLeft') {
      modalWrap.querySelector('#pd-gallery-prev')?.click();
    } else if (e.key === 'ArrowRight') {
      modalWrap.querySelector('#pd-gallery-next')?.click();
    }
  }

  function render() {
    modalWrap.innerHTML = `
      <div class="modal-dialog place-detail-dialog">
        <div class="modal-header">
          <div>
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <h3 style="font-size:1.3rem;">${escapeHtml(title)}</h3>
              <span class="badge badge-teal" id="pd-rating-badge">★ ${averageRating.toFixed(1)} (${initialSummary.count})</span>
              ${dest?.region === 'international' ? `<span class="badge badge-orange">International</span>` : ''}
            </div>
            <p style="font-size:0.86rem;color:var(--text-muted);margin-top:0.15rem;">${escapeHtml(subtitle)}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-icon" id="pd-close" aria-label="${t('common.close')}">
            ${icon('close', 20)}
          </button>
        </div>

        <div class="modal-body" style="display:flex;flex-direction:column;gap:1.25rem;">
          <!-- Wikimedia Photo Gallery -->
          <div id="pd-gallery-wrapper"></div>

          <!-- About -->
          <div>
            <h4 style="font-size:1rem;margin-bottom:0.35rem;">About ${escapeHtml(title)}</h4>
            <p style="color:var(--text-secondary);font-size:0.95rem;line-height:1.6;">${escapeHtml(about)}</p>
          </div>

          <!-- Info Grid -->
          <div class="pd-info-grid">
            <div class="pd-info-card">
              <div class="pd-info-label">${icon('calendar', 14)} Best Time to Visit</div>
              <div class="pd-info-val">${escapeHtml(meta.bestTime)}</div>
            </div>
            <div class="pd-info-card">
              <div class="pd-info-label">${icon('wallet', 14)} Entry Fee</div>
              <div class="pd-info-val">${escapeHtml(meta.entryFee)}</div>
            </div>
            <div class="pd-info-card">
              <div class="pd-info-label">${icon('clock', 14)} Timings</div>
              <div class="pd-info-val">${escapeHtml(meta.timings)}</div>
            </div>
            <div class="pd-info-card">
              <div class="pd-info-label">${icon('plane', 14)} How to Reach</div>
              <div class="pd-info-val">${escapeHtml(meta.howToReach)}</div>
            </div>
          </div>

          <!-- Top 3 Things To Do -->
          <div class="pd-things-box">
            <h4 style="font-size:1rem;margin-bottom:0.65rem;">${icon('sparkles', 16)} Top 3 Things to Do</h4>
            <ol class="pd-things-list">
              ${topThingsToDo
                .slice(0, 3)
                .map((item, idx) => `<li><span class="pd-thing-num">${idx + 1}</span><span>${escapeHtml(item)}</span></li>`)
                .join('')}
            </ol>
          </div>

          <!-- Location -->
          <div id="pd-location-mount"></div>

          <!-- Reviews -->
          <div id="pd-reviews-mount"></div>

          <!-- Action Footer -->
          <div class="pd-action-footer">
            <button type="button" class="btn btn-outline" id="pd-find-hotels">
              ${icon('hotel', 17)} Find Hotels
            </button>
            <button type="button" class="btn btn-accent btn-lg" id="pd-add-itinerary">
              ${icon('plus', 17)} Add to Itinerary
            </button>
          </div>
        </div>
      </div>
    `;

    renderGallerySection();

    modalWrap.querySelector('#pd-close')?.addEventListener('click', closeModal);

    modalWrap.querySelector('#pd-add-itinerary')?.addEventListener('click', () => {
      closeModal();
      if (onAddToItinerary) onAddToItinerary({ dest, place });
    });

    modalWrap.querySelector('#pd-find-hotels')?.addEventListener('click', () => {
      closeModal();
      if (onFindHotels) onFindHotels({ dest, place });
    });

    const pdLocationMount = modalWrap.querySelector('#pd-location-mount');
    if (pdLocationMount) {
      const targetItem = isDestination ? dest : place;
      const locCoords = resolveCoords(targetItem, dest);
      if (locCoords) {
        mountLocationSection(pdLocationMount, {
          lat: locCoords.lat,
          lng: locCoords.lng,
          label: title,
          approx: locCoords.approx
        });
      }
      if (!isDestination && place) {
        geocodeItemCoords(place, dest).then((exact) => {
          if (!pdLocationMount.isConnected || !exact) return;
          if (!locCoords || exact.lat !== locCoords.lat || exact.lng !== locCoords.lng) {
            mountLocationSection(pdLocationMount, {
              lat: exact.lat,
              lng: exact.lng,
              label: title,
              approx: Boolean(exact.approx)
            });
          }
        });
      }
    }

    const pdReviewsMount = modalWrap.querySelector('#pd-reviews-mount');
    if (pdReviewsMount) {
      mountReviewsSection(pdReviewsMount, {
        type: reviewItemType,
        id: reviewItemId,
        label: reviewItemLabel,
        onStatsChange: ({ average, count }) => {
          const badge = modalWrap.querySelector('#pd-rating-badge');
          if (badge) badge.textContent = `★ ${average.toFixed(1)} (${count})`;
        }
      });
    }

    // Fetch live Wikimedia photos for the exact place if not cached
    if (isLoadingGallery) {
      const loader = isDestination
        ? fetchPhotosForDestination(dest, 12)
        : fetchPhotosForPlace(place, dest, 12);

      loader.then((res) => {
        if (!modalWrap.isConnected) return;
        gallery = Array.isArray(res?.photos) ? res.photos : [];
        isLoadingGallery = false;
        activePhotoIdx = 0;
        renderGallerySection();
      });
    }
  }

  modalWrap.addEventListener('click', (e) => {
    if (e.target === modalWrap) closeModal();
  });
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(modalWrap);
  render();
}
