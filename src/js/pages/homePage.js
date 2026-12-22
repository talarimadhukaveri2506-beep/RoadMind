/**
 * Welcome Home & Trip Planner Page.
 * Displays personalized hero ("Welcome to RoamMind, <Full Name> (@username)"),
 * Trip Planner form with multi-select interest chips & travel style cards,
 * full validation, and clickable Destination cards.
 */

import { ORIGINS, DESTINATIONS, INTEREST_OPTIONS, TRAVEL_STYLES } from '../../data/destinations.js';
import { HOTELS_BY_DESTINATION } from '../../data/hotelsData.js';
import { PLACES_DATA } from '../../data/placesData.js';
import { t, pickLocalized, formatINR } from '../i18n.js';
import { state } from '../state.js';
import { icon, renderImageBox, escapeHtml } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { mountGlobeHero } from '../components/globeHero.js';
import { openPlaceDetailModal } from '../components/placeDetailModal.js';
import { getDestinationDetails } from '../../data/placeDetailsData.js';
import { mountLeafletMap, destroyLeafletMap, resolveCoords, buildGoogleMapsUrls } from '../components/mapView.js';
import {
  fetchPhotosForDestination,
  getCachedPlacePhotos,
  formatPhotoCredit,
  sanitizeHttpUrl
} from '../services/wikimediaService.js';

function renderDestCreditHtml(photo) {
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
             ${escapeHtml(sourceLabel)} ${icon('externalLink', 11)}
           </a>`
        : ''
    }
  `;
}

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function renderHomePage(container, { onPlanSubmit }) {
  const user = state.user;
  const draft = state.plannerDraft || {
    fromCity: 'hyderabad',
    toCity: 'goa',
    startDate: addDays(7),
    endDate: addDays(11),
    travellers: 2,
    budgetInr: 45000,
    interests: ['Beaches', 'Food', 'History'],
    travelStyle: 'Comfort'
  };
  state.plannerDraft = { ...draft };

  const displayName = (user.fullName && user.fullName.trim()) || user.username || 'Traveller';
  const firstName = displayName.split(/\s+/)[0] || 'Traveller';
  const heroHeadline = t('home.heroHeadline', { name: escapeHtml(firstName) });
  const todayStr = addDays(0);

  const indiaDestinations = DESTINATIONS.filter((d) => (d.region || 'india') === 'india');
  const intlDestinations = DESTINATIONS.filter((d) => d.region === 'international');
  let activeRegionTab = state.homeRegionTab || 'india';

  const renderDestCardsHtml = (list) =>
    list
      .map(
        (dest) => {
          const det = getDestinationDetails(dest);
          const avgRating = det?.averageRating || 4.7;
          const cached = getCachedPlacePhotos({
            wikiTitle: dest.wikiTitle || dest.nameEn,
            placeName: dest.nameEn,
            cityName: dest.stateEn || ''
          });
          const firstPhoto = cached?.photos?.[0] || null;
          const imgHtml = firstPhoto
            ? renderImageBox({
                src: firstPhoto.url,
                alt: firstPhoto.title || pickLocalized(dest),
                className: 'dest-card-img',
                fallbackIcon: 'camera',
                label: 'No photo available'
              })
            : `<div class="rm-img-box is-fallback dest-card-img">
                 <div class="rm-img-fallback">
                   ${icon('camera', 26)}
                   <span>${cached === null ? 'Loading photo…' : 'No photo available'}</span>
                 </div>
               </div>`;
          return `
          <article class="card card-hover dest-card" data-pick-dest="${dest.id}">
            <div style="position:relative;" data-dest-media-slot="${dest.id}">
              ${imgHtml}
              <div style="position:absolute;top:0.55rem;right:0.55rem;">
                <span class="badge" style="background:rgba(3,8,22,0.8);color:#FCD34D;border:1px solid rgba(252,211,77,0.35);">★ ${avgRating.toFixed(1)}</span>
              </div>
            </div>
            <div class="dest-card-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;">
                <h3 style="font-size:1.05rem;">${pickLocalized(dest)}</h3>
                <span class="badge ${dest.region === 'international' ? 'badge-orange' : 'badge-teal'}">${dest.code}</span>
              </div>
              <div class="photo-credit-bar photo-credit-card" data-dest-credit="${dest.id}" ${firstPhoto ? '' : 'hidden'}>
                ${firstPhoto ? renderDestCreditHtml(firstPhoto) : ''}
              </div>
              <p style="font-size:0.84rem;color:var(--text-secondary);flex:1;">
                ${pickLocalized(dest, 'descEn', 'descTe')}
              </p>
              ${
                dest.region === 'international'
                  ? `<div style="font-size:0.76rem;color:var(--text-muted);display:flex;flex-direction:column;gap:0.2rem;margin-top:0.25rem;padding-top:0.4rem;border-top:1px dashed var(--border-color);">
                      <div><strong>${t('home.bestTimeLabel')}:</strong> ${escapeHtml(pickLocalized(dest, 'bestTimeToVisitEn', 'bestTimeToVisitTe'))}</div>
                      <div><strong>${t('home.currencyLabel')}:</strong> ${escapeHtml(dest.currency || '')}</div>
                    </div>`
                  : ''
              }
              <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.35rem;align-items:center;justify-content:space-between;">
                <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">
                  ${dest.highlights
                    .slice(0, 2)
                    .map((h) => `<span class="badge badge-muted">${t(`interests.${h}`)}</span>`)
                    .join('')}
                </div>
                <span style="font-size:0.76rem;font-weight:600;color:var(--rm-teal-light);">Explore →</span>
              </div>
            </div>
          </article>
        `;
        }
      )
      .join('');

  const trendingIds = ['goa', 'santorini', 'kashmir', 'dubai', 'manali', 'tokyo', 'udaipur', 'paris', 'bali', 'andaman', 'rome', 'switzerland'];
  const trendingList = trendingIds
    .map((id) => DESTINATIONS.find((d) => d.id === id))
    .filter(Boolean);

  const renderMarqueeItems = (list) =>
    list
      .map((dest) => {
        const cached = getCachedPlacePhotos({
          wikiTitle: dest.wikiTitle || dest.nameEn,
          placeName: dest.nameEn,
          cityName: dest.stateEn || ''
        });
        const imgUrl = cached?.photos?.[0]?.url || '';
        return `
          <button type="button" class="trending-pill-card" data-marquee-dest="${dest.id}">
            ${
              imgUrl
                ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(pickLocalized(dest))}" loading="lazy" />`
                : `<span class="trending-pill-placeholder" aria-hidden="true">${icon('camera', 16)}</span>`
            }
            <div class="trending-pill-meta">
              <strong>${escapeHtml(pickLocalized(dest).split('(')[0].trim())}</strong>
              <span>${escapeHtml(pickLocalized(dest, 'stateEn', 'stateTe'))} • ${dest.code}</span>
            </div>
          </button>
        `;
      })
      .join('');

  container.innerHTML = `
    <section class="home-hero" id="home-3d-hero">
      <div class="container home-hero-grid">
        <div class="home-hero-content">
          <div class="hero-badge-row">
            <span class="hero-badge">
              ${icon('sparkles', 14)} <span data-i18n="home.globeBadge">${t('home.globeBadge')}</span>
            </span>
            <span class="hero-badge hero-badge-fallback" id="globe-mode-badge" style="display:none;"></span>
          </div>
          <h1>${heroHeadline}</h1>
          <div class="hero-typewriter-row" aria-live="polite">
            <span data-i18n="home.heroTypewriterLabel">${t('home.heroTypewriterLabel')}</span>
            <span class="hero-typewriter-text" id="hero-typewriter"></span>
            <span class="hero-typewriter-cursor" aria-hidden="true"></span>
          </div>
          <p class="home-hero-tagline" data-i18n="home.heroSubtitle">${t('home.heroSubtitle')}</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-surprise" id="surprise-me-btn">
              ${icon('compass', 18)} <span data-i18n="home.surpriseMe">${t('home.surpriseMe')}</span>
            </button>
            <div class="hero-view-switch" role="group" aria-label="View switch">
              <button type="button" class="hero-view-switch-btn active" id="hero-switch-globe">${t('map.switchGlobe')}</button>
              <button type="button" class="hero-view-switch-btn" id="hero-switch-map">${t('map.switchMap')}</button>
            </div>
            <span class="hero-drag-hint">
              ${icon('mapPin', 14)} <span data-i18n="home.dragHint">${t('home.dragHint')}</span>
            </span>
          </div>
        </div>

        <div class="globe-stage" id="globe-stage" aria-label="Interactive Earth globe">
          <div class="globe-tooltip" id="globe-tooltip" role="tooltip"></div>
        </div>
      </div>
    </section>

    <section class="container rm-world-map-section" id="home-world-map-section" aria-label="${escapeHtml(t('map.exploreWorldTitle'))}">
      <div class="section-header" style="flex-wrap:wrap;gap:0.5rem;margin-bottom:0.85rem;">
        <div>
          <h2 style="font-size:1.35rem;display:flex;align-items:center;gap:0.45rem;">
            ${icon('map', 20)} <span>${t('map.exploreWorldTitle')}</span>
          </h2>
          <p style="color:var(--text-muted);font-size:0.9rem;margin-top:0.2rem;">${t('map.exploreWorldSub')}</p>
        </div>
      </div>
      <div class="rm-map-panel rm-world-map-panel" id="home-world-map"></div>
    </section>

    <section class="trending-marquee-section" aria-label="Trending Destinations">
      <div class="container trending-marquee-label-row">
        <span class="trending-badge">${icon('sparkles', 13)} Trending Destinations</span>
        <span style="font-size:0.8rem;color:#94A3B8;">Click any place to explore photos, reviews & top things to do</span>
      </div>
      <div class="trending-marquee-track-wrap">
        <div class="trending-marquee-track">
          ${renderMarqueeItems(trendingList)}
          ${renderMarqueeItems(trendingList)}
        </div>
      </div>
    </section>

    <section class="container planner-wrapper">
      <div class="card planner-card">
        <div style="margin-bottom:1.25rem;">
          <h2 style="font-size:1.35rem;" data-i18n="home.plannerTitle">${t('home.plannerTitle')}</h2>
          <p style="color:var(--text-muted);font-size:0.92rem;margin-top:0.2rem;" data-i18n="home.plannerSubtitle">${t('home.plannerSubtitle')}</p>
        </div>

        <form id="trip-planner-form" novalidate style="display:flex;flex-direction:column;gap:1.2rem;">
          <div class="planner-grid">
            <div class="form-group">
              <label class="form-label" for="tp-from">${t('home.fromCity')}</label>
              <select id="tp-from" class="form-control">
                ${ORIGINS.map(
                  (o) => `<option value="${o.id}" ${o.id === draft.fromCity ? 'selected' : ''}>${pickLocalized(o)} (${o.code})</option>`
                ).join('')}
              </select>
              <span class="form-error" id="err-tp-from"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="tp-to">${t('home.toCity')}</label>
              <select id="tp-to" class="form-control">
                <optgroup label="${t('home.groupIndia')}">
                  ${indiaDestinations
                    .map(
                      (d) => `<option value="${d.id}" ${d.id === draft.toCity ? 'selected' : ''}>${pickLocalized(d)} (${d.code})</option>`
                    )
                    .join('')}
                </optgroup>
                <optgroup label="${t('home.groupInternational')}">
                  ${intlDestinations
                    .map(
                      (d) => `<option value="${d.id}" ${d.id === draft.toCity ? 'selected' : ''}>${pickLocalized(d)} (${d.code})</option>`
                    )
                    .join('')}
                </optgroup>
              </select>
              <span class="form-error" id="err-tp-to"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="tp-travellers">${t('home.travellersCount')}</label>
              <input id="tp-travellers" type="number" min="1" max="12" class="form-control" value="${draft.travellers}" />
              <span class="form-error" id="err-tp-travellers"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="tp-start">${t('home.startDate')}</label>
              <input id="tp-start" type="date" class="form-control" min="${todayStr}" value="${draft.startDate}" />
              <span class="form-error" id="err-tp-start"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="tp-end">${t('home.endDate')}</label>
              <input id="tp-end" type="date" class="form-control" min="${draft.startDate || todayStr}" value="${draft.endDate}" />
              <span class="form-error" id="err-tp-end"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="tp-budget">${t('home.totalBudget')}</label>
              <input id="tp-budget" type="number" min="3000" step="1000" class="form-control" value="${draft.budgetInr}" />
              <span class="form-error" id="err-tp-budget"></span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">${t('home.interests')}</label>
            <div class="chips-group" id="interests-chips">
              ${INTEREST_OPTIONS.map((item) => {
                const active = draft.interests.includes(item);
                return `
                  <button type="button" class="chip-btn ${active ? 'selected' : ''}" data-interest="${item}">
                    ${active ? icon('check', 14) : icon('plus', 14)}
                    <span>${t(`interests.${item}`)}</span>
                  </button>
                `;
              }).join('')}
            </div>
            <span class="form-error" id="err-tp-interests"></span>
          </div>

          <div class="form-group">
            <label class="form-label">${t('home.travelStyle')}</label>
            <div class="style-cards" id="travel-style-cards">
              ${TRAVEL_STYLES.map((st) => {
                const active = draft.travelStyle === st;
                return `
                  <button type="button" class="style-card-btn ${active ? 'selected' : ''}" data-style="${st}">
                    <div style="font-weight:700;font-size:0.98rem;">${t(`styles.${st}`)}</div>
                    <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.15rem;">${t(`styles.${st}Desc`)}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-accent btn-lg" id="plan-submit-btn">
              ${icon('sparkles', 19)} <span>${t('home.planBtn')}</span>
            </button>
          </div>
        </form>
      </div>
    </section>

    <section class="container" style="padding-bottom:3.5rem;">
      <div class="section-header" style="flex-wrap:wrap;">
        <div>
          <h2 style="font-size:1.35rem;" data-i18n="home.popularTitle">${t('home.popularTitle')}</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;margin-top:0.2rem;" data-i18n="home.popularSub">${t('home.popularSub')}</p>
        </div>
        <div class="dest-region-tabs" role="tablist">
          <button type="button" class="dest-region-tab ${activeRegionTab === 'india' ? 'active' : ''}" data-region-tab="india" role="tab" aria-selected="${activeRegionTab === 'india'}">
            ${t('home.tabIndia')} (${indiaDestinations.length})
          </button>
          <button type="button" class="dest-region-tab ${activeRegionTab === 'international' ? 'active' : ''}" data-region-tab="international" role="tab" aria-selected="${activeRegionTab === 'international'}">
            ${t('home.tabInternational')} (${intlDestinations.length})
          </button>
        </div>
      </div>

      <div class="dest-grid" id="dest-cards-grid">
        ${renderDestCardsHtml(activeRegionTab === 'international' ? intlDestinations : indiaDestinations)}
      </div>
    </section>
  `;

  // Persist draft fields on change
  const syncDraft = () => {
    state.plannerDraft.fromCity = container.querySelector('#tp-from').value;
    state.plannerDraft.toCity = container.querySelector('#tp-to').value;
    state.plannerDraft.startDate = container.querySelector('#tp-start').value;
    state.plannerDraft.endDate = container.querySelector('#tp-end').value;
    state.plannerDraft.travellers = Number(container.querySelector('#tp-travellers').value) || 1;
    state.plannerDraft.budgetInr = Number(container.querySelector('#tp-budget').value) || 0;
  };

  ['#tp-from', '#tp-to', '#tp-start', '#tp-end', '#tp-travellers', '#tp-budget'].forEach((sel) => {
    container.querySelector(sel).addEventListener('change', () => {
      syncDraft();
      if (sel === '#tp-start') {
        const endInput = container.querySelector('#tp-end');
        endInput.min = state.plannerDraft.startDate || todayStr;
      }
    });
  });

  // Interest chip toggles
  container.querySelectorAll('[data-interest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const interest = btn.getAttribute('data-interest');
      const idx = state.plannerDraft.interests.indexOf(interest);
      if (idx >= 0) {
        state.plannerDraft.interests.splice(idx, 1);
      } else {
        state.plannerDraft.interests.push(interest);
      }
      const isSelected = state.plannerDraft.interests.includes(interest);
      btn.classList.toggle('selected', isSelected);
      btn.innerHTML = `${isSelected ? icon('check', 14) : icon('plus', 14)}<span>${t(`interests.${interest}`)}</span>`;
      container.querySelector('#err-tp-interests').textContent = '';
    });
  });

  // Travel style cards
  container.querySelectorAll('[data-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.plannerDraft.travelStyle = btn.getAttribute('data-style');
      container.querySelectorAll('[data-style]').forEach((b) => {
        b.classList.toggle('selected', b.getAttribute('data-style') === state.plannerDraft.travelStyle);
      });
    });
  });

  // Open rich Place Detail Modal for any destination
  const openDestDetails = (destId) => {
    const dest = DESTINATIONS.find((d) => d.id === destId);
    if (!dest) return;
    openPlaceDetailModal({
      dest,
      onAddToItinerary: () => {
        const toSelect = container.querySelector('#tp-to');
        if (toSelect) {
          toSelect.value = dest.id;
          state.plannerDraft.toCity = dest.id;
        }
        showToast(`${pickLocalized(dest)} selected in your trip planner!`, 'success');
        const plannerEl = container.querySelector('.planner-wrapper');
        if (plannerEl) plannerEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      onFindHotels: () => {
        const toSelect = container.querySelector('#tp-to');
        if (toSelect) {
          toSelect.value = dest.id;
          state.plannerDraft.toCity = dest.id;
        }
        state.dashboardTab = 'hotels';
        syncDraft();
        const d = { ...state.plannerDraft };
        if (d.fromCity === d.toCity) {
          d.fromCity = ORIGINS.find((o) => o.id !== d.toCity)?.id || 'delhi';
        }
        if (!d.startDate) d.startDate = addDays(7);
        if (!d.endDate || d.endDate <= d.startDate) d.endDate = addDays(11);
        if (!d.interests || !d.interests.length) d.interests = ['Food', 'History'];
        if (!d.budgetInr || d.budgetInr < 3000) d.budgetInr = 45000;
        onPlanSubmit(d);
      }
    });
  };

  const hydrateDestCards = (list) => {
    list.forEach((dest) => {
      const cached = getCachedPlacePhotos({
        wikiTitle: dest.wikiTitle || dest.nameEn,
        placeName: dest.nameEn,
        cityName: dest.stateEn || ''
      });
      if (cached) return;
      fetchPhotosForDestination(dest, 6).then((res) => {
        if (!container.isConnected) return;
        const photos = Array.isArray(res?.photos) ? res.photos : [];
        const first = photos[0] || null;
        // Update destination card slot if visible
        const slot = container.querySelector(`[data-dest-media-slot="${dest.id}"]`);
        if (slot) {
          const imgBox = slot.querySelector('.dest-card-img');
          if (first && imgBox) {
            imgBox.classList.remove('is-fallback');
            imgBox.innerHTML = `
              <img src="${escapeHtml(first.url)}" alt="${escapeHtml(first.title || pickLocalized(dest))}" loading="lazy" onerror="this.parentElement.classList.add('is-fallback')" />
              <div class="rm-img-fallback">${icon('camera', 26)}<span>No photo available</span></div>
            `;
          } else if (imgBox) {
            const span = imgBox.querySelector('.rm-img-fallback span');
            if (span) span.textContent = 'No photo available';
          }
          const creditEl = container.querySelector(`[data-dest-credit="${dest.id}"]`);
          if (creditEl) {
            if (first) {
              creditEl.hidden = false;
              creditEl.innerHTML = renderDestCreditHtml(first);
            } else {
              creditEl.hidden = true;
            }
          }
        }
        // Update trending marquee pills if present
        if (first) {
          container.querySelectorAll(`[data-marquee-dest="${dest.id}"] .trending-pill-placeholder`).forEach((ph) => {
            const img = document.createElement('img');
            img.src = first.url;
            img.alt = pickLocalized(dest);
            img.loading = 'lazy';
            img.addEventListener('error', () => img.replaceWith(ph));
            ph.replaceWith(img);
          });
        }
      });
    });
  };

  // Bind destination card clicks -> open Place Detail Modal
  const bindDestCardClicks = () => {
    container.querySelectorAll('[data-pick-dest]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('a')) return;
        openDestDetails(card.getAttribute('data-pick-dest'));
      });
    });
  };
  bindDestCardClicks();
  hydrateDestCards(activeRegionTab === 'international' ? intlDestinations : indiaDestinations);
  // Also hydrate any trending destinations not in the active tab
  hydrateDestCards(trendingList);

  // Bind Trending Marquee card clicks -> open Place Detail Modal
  container.querySelectorAll('[data-marquee-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openDestDetails(btn.getAttribute('data-marquee-dest'));
    });
  });

  // India / International region tab switcher
  container.querySelectorAll('[data-region-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const region = tabBtn.getAttribute('data-region-tab');
      activeRegionTab = region;
      state.homeRegionTab = region;
      container.querySelectorAll('[data-region-tab]').forEach((b) => {
        const isActive = b.getAttribute('data-region-tab') === region;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });
      const grid = container.querySelector('#dest-cards-grid');
      if (grid) {
        const list = region === 'international' ? intlDestinations : indiaDestinations;
        grid.innerHTML = renderDestCardsHtml(list);
        bindDestCardClicks();
        hydrateDestCards(list);
      }
    });
  });

  // Mount interactive 3D Globe Hero (lazy-init WebGL with 2D fallback)
  const heroEl = container.querySelector('#home-3d-hero');
  const worldMapEl = container.querySelector('#home-world-map');
  const worldMapSection = container.querySelector('#home-world-map-section');

  const navigateToDestTab = (destId, tab) => {
    const toSelect = container.querySelector('#tp-to');
    if (toSelect) toSelect.value = destId;
    state.plannerDraft.toCity = destId;
    state.dashboardTab = tab;
    syncDraft();
    const d = { ...state.plannerDraft };
    if (d.fromCity === d.toCity) {
      d.fromCity = ORIGINS.find((o) => o.id !== d.toCity)?.id || 'delhi';
    }
    if (!d.startDate) d.startDate = addDays(7);
    if (!d.endDate || d.endDate <= d.startDate) d.endDate = addDays(11);
    if (!d.interests || !d.interests.length) d.interests = ['Food', 'History'];
    if (!d.budgetInr || d.budgetInr < 3000) d.budgetInr = 45000;
    onPlanSubmit(d);
  };

  // Hero Globe | Map quick switch
  const switchGlobeBtn = container.querySelector('#hero-switch-globe');
  const switchMapBtn = container.querySelector('#hero-switch-map');
  switchGlobeBtn?.addEventListener('click', () => {
    switchGlobeBtn.classList.add('active');
    switchMapBtn?.classList.remove('active');
    heroEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  switchMapBtn?.addEventListener('click', () => {
    switchMapBtn.classList.add('active');
    switchGlobeBtn?.classList.remove('active');
    worldMapSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Mount Home World Map with all 31 destinations + zoom-in place pins
  if (worldMapEl) {
    const destMapItems = DESTINATIONS.map((dest) => {
      const c = resolveCoords(dest);
      if (!c) return null;
      const destHotels = HOTELS_BY_DESTINATION[dest.id] || [];
      const minPrice = destHotels.length ? Math.min(...destHotels.map((h) => h.pricePerNight)) : 0;
      const priceLabel = minPrice > 0 ? t('map.startingFrom', { price: formatINR(minPrice) }) : '';
      const det = getDestinationDetails(dest);
      const ratingVal = det?.averageRating || 4.7;
      const urls = buildGoogleMapsUrls(c.lat, c.lng);
      const name = pickLocalized(dest);
      const customPopupHtml = `
        <div class="rm-map-popup">
          ${dest.image ? `<img class="rm-map-popup-img" src="${escapeHtml(dest.image)}" alt="${escapeHtml(name)}" loading="lazy" onerror="this.style.display='none'" />` : ''}
          <div class="rm-map-popup-body">
            <div class="rm-map-popup-head">
              <strong>${escapeHtml(name)}</strong>
              <span class="badge ${dest.region === 'international' ? 'badge-orange' : 'badge-teal'}" style="font-size:0.65rem;">${dest.code}</span>
            </div>
            <div class="rm-map-popup-rating">★ ${ratingVal.toFixed(1)}${priceLabel ? ` • ${escapeHtml(priceLabel)}` : ''}</div>
            <div class="rm-map-popup-sub">${escapeHtml(pickLocalized(dest, 'stateEn', 'stateTe'))}</div>
            <div class="rm-map-popup-actions">
              <button type="button" class="btn btn-outline btn-sm" data-wm-places="${escapeHtml(dest.id)}">${escapeHtml(t('map.viewPlaces'))}</button>
              <button type="button" class="btn btn-outline btn-sm" data-wm-hotels="${escapeHtml(dest.id)}">${escapeHtml(t('map.viewHotels'))}</button>
              <button type="button" class="btn btn-page btn-sm" data-wm-plan="${escapeHtml(dest.id)}">${escapeHtml(t('map.planTrip'))}</button>
              <a class="btn btn-outline btn-sm" href="${urls.searchUrl}" target="_blank" rel="noopener noreferrer">${icon('externalLink', 12)}</a>
            </div>
          </div>
        </div>
      `;
      return {
        id: dest.id,
        destId: dest.id,
        type: 'destination',
        region: dest.region || 'india',
        name,
        photo: dest.image || '',
        ratingLabel: `★ ${ratingVal.toFixed(1)}`,
        subtitle: priceLabel,
        lat: c.lat,
        lng: c.lng,
        customPopupHtml
      };
    }).filter(Boolean);

    mountLeafletMap(worldMapEl, {
      items: destMapItems,
      markerType: 'destination',
      cluster: true,
      showSearch: true,
      showLegend: true,
      enableWorldPlaces: true,
      initialView: { center: [22.5, 58], zoom: 3 },
      onPopupOpen: (popupEl, item) => {
        popupEl.querySelector('[data-wm-places]')?.addEventListener('click', () => navigateToDestTab(item.destId || item.id, 'places'), { once: true });
        popupEl.querySelector('[data-wm-hotels]')?.addEventListener('click', () => navigateToDestTab(item.destId || item.id, 'hotels'), { once: true });
        popupEl.querySelector('[data-wm-plan]')?.addEventListener('click', () => {
          const destId = item.destId || item.id;
          const toSelect = container.querySelector('#tp-to');
          if (toSelect) {
            toSelect.value = destId;
            state.plannerDraft.toCity = destId;
          }
          const destObj = DESTINATIONS.find((d) => d.id === destId);
          if (destObj) showToast(`${pickLocalized(destObj)} selected in your trip planner!`, 'success');
          container.querySelector('.planner-wrapper')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, { once: true });
      },
      onViewDetails: (id, item) => {
        if (item?.type === 'place') {
          const pl = PLACES_DATA.find((p) => p.id === id);
          const d = pl ? DESTINATIONS.find((x) => x.id === pl.destinationId) : null;
          if (pl) {
            openPlaceDetailModal({
              dest: d,
              place: pl,
              onAddToItinerary: () => navigateToDestTab(pl.destinationId, 'places'),
              onFindHotels: () => navigateToDestTab(pl.destinationId, 'hotels')
            });
            return;
          }
        }
        openDestDetails(item?.destId || id);
      },
      onAddToItinerary: (id, item) => {
        navigateToDestTab(item?.destId || id, 'places');
      }
    });
  }

  if (heroEl) {
    const heroController = mountGlobeHero(heroEl, {
      destinations: DESTINATIONS,
      origins: ORIGINS,
      getFromCity: () => state.plannerDraft.fromCity,
      onSelectDestination: (dest, source) => {
        const toSelect = container.querySelector('#tp-to');
        if (toSelect) {
          toSelect.value = dest.id;
          state.plannerDraft.toCity = dest.id;
          toSelect.classList.remove('dest-pulse');
          void toSelect.offsetWidth;
          toSelect.classList.add('dest-pulse');
        }
        const cityLabel = pickLocalized(dest);
        showToast(
          t(source === 'surprise' ? 'home.surpriseToast' : 'home.pinSelectedToast', { city: cityLabel }),
          'success'
        );
        if (source === 'pin') {
          openDestDetails(dest.id);
        }
      }
    });
    window.__rmHeroCleanup = () => {
      heroController.destroy();
      if (worldMapEl) destroyLeafletMap(worldMapEl);
    };
  }

  // Submit validation
  container.querySelector('#trip-planner-form').addEventListener('submit', (e) => {
    e.preventDefault();
    syncDraft();
    container.querySelectorAll('.form-error').forEach((el) => (el.textContent = ''));

    const d = state.plannerDraft;
    let valid = true;

    if (d.fromCity === d.toCity) {
      container.querySelector('#err-tp-to').textContent = t('home.errSameCity');
      valid = false;
    }
    if (!d.startDate) {
      container.querySelector('#err-tp-start').textContent = t('auth.errRequired');
      valid = false;
    }
    if (!d.endDate || (d.startDate && d.endDate <= d.startDate)) {
      container.querySelector('#err-tp-end').textContent = t('home.errEndDate');
      valid = false;
    }
    if (d.budgetInr < 3000) {
      container.querySelector('#err-tp-budget').textContent = t('home.errBudget');
      valid = false;
    }
    if (d.interests.length === 0) {
      container.querySelector('#err-tp-interests').textContent = t('home.errInterests');
      valid = false;
    }

    if (!valid) {
      showToast(t('home.errForm'), 'error');
      return;
    }

    onPlanSubmit({ ...d });
  });
}
