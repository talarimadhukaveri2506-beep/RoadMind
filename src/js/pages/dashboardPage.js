/**
 * Trip Plan Dashboard Page
 * Houses the 5 core interactive tabs: Flights, Hotels, Places, My Itinerary, and Budget.
 * Every selection (flight, hotel, room, itinerary change) recalculates the trip budget live.
 */

import { state, setActiveTrip } from '../state.js';
import { t, formatINR, formatDate, pickLocalized } from '../i18n.js';
import { icon, facilityIcon, renderImageBox, escapeHtml } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { placesService } from '../services/placesService.js';
import { flightService } from '../services/flightService.js';
import { hotelService } from '../services/hotelService.js';
import { tripService } from '../services/tripService.js';
import { runFlightAgent } from '../agents/flightAgent.js';
import { runHotelAgent } from '../agents/hotelAgent.js';
import { runPlacesAgent } from '../agents/placesAgent.js';
import { runItineraryAgent } from '../agents/itineraryAgent.js';
import { runBudgetAgent, calculateTripBudget, getBudgetSavingTips } from '../agents/budgetAgent.js';
import { openHotelModal } from '../components/hotelModal.js';
import { openPlaceDetailModal } from '../components/placeDetailModal.js';
import { openFlightModal } from '../components/flightModal.js';
import { getAirlineBadgeMeta, buildFlightGallery, getFlightAircraftImage, loadFlightCredits } from '../../data/flightsData.js';
import { getReviewSummary } from '../services/reviewService.js';
import { mountLeafletMap, destroyLeafletMap, resolveCoords } from '../components/mapView.js';
import {
  fetchPhotosForPlace,
  getCachedPlacePhotos,
  formatPhotoCredit,
  sanitizeHttpUrl
} from '../services/wikimediaService.js';

function renderCardCreditHtml(photo) {
  if (!photo) return '';
  const creditText = formatPhotoCredit(photo);
  const safeUrl = sanitizeHttpUrl(photo.sourceUrl);
  const sourceLabel = photo.sourceLabel || 'Wikimedia Commons';
  if (!creditText && !safeUrl) return '';
  return `
    <span class="photo-credit-text">${escapeHtml(creditText || 'Wikimedia')}</span>
    ${
      safeUrl
        ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="photo-credit-link" data-credit-link="1">
             ${escapeHtml(sourceLabel)} ${icon('externalLink', 11)}
           </a>`
        : ''
    }
  `;
}

if (typeof window !== 'undefined' && !window.__rmReviewsBadgeListener) {
  window.__rmReviewsBadgeListener = true;
  window.addEventListener('rm:reviews-updated', (e) => {
    const { key, average, count } = e.detail || {};
    if (!key) return;
    document.querySelectorAll(`[data-rating-badge="${key}"]`).forEach((el) => {
      const prefix = el.getAttribute('data-rating-prefix') || '';
      el.textContent = `${prefix}★ ${Number(average).toFixed(1)} (${count})`;
    });
  });
}

let donutChartInstance = null;
let barChartInstance = null;

function normText(val) {
  return String(val || '').trim().toLowerCase();
}

function getBigrams(str) {
  const s = normText(str).replace(/\s+/g, ' ');
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function stringSimilarity(a, b) {
  const s1 = normText(a);
  const s2 = normText(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s2.includes(s1) || s1.includes(s2)) {
    return Math.min(0.95, 0.6 + Math.min(s1.length, s2.length) / Math.max(s1.length, s2.length) * 0.35);
  }
  const b1 = getBigrams(s1);
  const b2 = getBigrams(s2);
  if (!b1.size || !b2.size) return 0;
  let hits = 0;
  b1.forEach((bg) => {
    if (b2.has(bg)) hits++;
  });
  return (2 * hits) / (b1.size + b2.size);
}

function getCategoryLabel(cat) {
  const translated = t(`categories.${cat}`);
  return translated === `categories.${cat}` ? (cat || '') : translated;
}

function scorePlaceMatch(place, dest, query) {
  const q = normText(query);
  if (!q) return 0;
  const tokens = q.split(/\s+/).filter(Boolean);
  const nameEn = normText(place.nameEn);
  const nameTe = normText(place.nameTe);
  const cluster = normText(place.cluster);
  const cat = normText(place.category);
  const catLocal = normText(getCategoryLabel(place.category));
  const destNameEn = normText(dest?.nameEn);
  const destNameTe = normText(dest?.nameTe);
  const destStateEn = normText(dest?.stateEn);
  const destStateTe = normText(dest?.stateTe);
  const haystack = `${nameEn} ${nameTe} ${cluster} ${cat} ${catLocal} ${destNameEn} ${destNameTe} ${destStateEn} ${destStateTe}`;

  let score = 0;
  if (nameEn.startsWith(q) || nameTe.startsWith(q)) score += 120;
  else if (nameEn.includes(q) || nameTe.includes(q)) score += 90;
  if (destNameEn.startsWith(q) || destNameTe.startsWith(q)) score += 75;
  else if (destNameEn.includes(q) || destNameTe.includes(q)) score += 55;
  if (cluster.includes(q)) score += 60;
  if (cat.includes(q) || catLocal.includes(q)) score += 50;
  if (destStateEn.includes(q) || destStateTe.includes(q)) score += 30;

  if (tokens.length > 1 && tokens.every((tok) => haystack.includes(tok))) {
    score += 70;
  } else if (tokens.length > 1) {
    const matchedTokens = tokens.filter((tok) => haystack.includes(tok)).length;
    if (matchedTokens > 0) score += matchedTokens * 18;
  }

  return score;
}

function findSimilarPlaces(query, pool, destMap, limit = 6) {
  const q = normText(query);
  return pool
    .map((p) => {
      const d = destMap.get(p.destinationId) || null;
      const sim = Math.max(
        stringSimilarity(q, p.nameEn),
        stringSimilarity(q, p.nameTe),
        stringSimilarity(q, p.cluster),
        stringSimilarity(q, p.category),
        stringSimilarity(q, getCategoryLabel(p.category)),
        stringSimilarity(q, d?.nameEn),
        stringSimilarity(q, d?.nameTe)
      );
      return { place: p, dest: d, sim };
    })
    .sort((a, b) => b.sim - a.sim || (b.place.rating || 0) - (a.place.rating || 0))
    .slice(0, limit);
}

if (typeof window !== 'undefined') {
  window.__rmBrowseAudit = async function () {
    const dests = placesService.getDestinations();
    const rows = [];
    for (const d of dests) {
      const places = await placesService.getPlacesByDestination(d.id);
      rows.push({
        id: d.id,
        destination: d.nameEn,
        region: d.region || 'india',
        placesCount: places.length,
        status: places.length > 0 ? 'OK' : 'EMPTY'
      });
    }
    console.table(rows);
    return rows;
  };
}

function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function addDaysIso(baseIso, offset) {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function todayIso(offset = 0) {
  const dt = new Date();
  dt.setDate(dt.getDate() + offset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function ensureTripItinerary(targetTrip) {
  if (!targetTrip) return [];
  const baseDate = targetTrip.startDate || todayIso(7);
  const emptySlots = () => ({ morning: [], afternoon: [], evening: [], night: [] });
  if (!Array.isArray(targetTrip.itinerary) || targetTrip.itinerary.length === 0) {
    targetTrip.itinerary = Array.from({ length: 5 }, (_, i) => ({
      dayNumber: i + 1,
      date: addDaysIso(baseDate, i),
      slots: emptySlots()
    }));
    return targetTrip.itinerary;
  }
  targetTrip.itinerary = targetTrip.itinerary.map((day, idx) => {
    const safeDay = day && typeof day === 'object' ? day : {};
    const rawSlots = safeDay.slots && typeof safeDay.slots === 'object' ? safeDay.slots : {};
    return {
      ...safeDay,
      dayNumber: Number(safeDay.dayNumber) > 0 ? Number(safeDay.dayNumber) : idx + 1,
      date: safeDay.date || addDaysIso(baseDate, idx),
      slots: {
        morning: Array.isArray(rawSlots.morning) ? rawSlots.morning : [],
        afternoon: Array.isArray(rawSlots.afternoon) ? rawSlots.afternoon : [],
        evening: Array.isArray(rawSlots.evening) ? rawSlots.evening : [],
        night: Array.isArray(rawSlots.night) ? rawSlots.night : []
      }
    };
  });
  return targetTrip.itinerary;
}

function getBrowseState() {
  if (!window.__rmBrowseState) {
    window.__rmBrowseState = {
      region: 'india',
      search: '',
      destId: 'goa',
      fromCity: 'hyderabad',
      toCity: 'goa',
      startDate: todayIso(7)
    };
  }
  return window.__rmBrowseState;
}

async function createDraftTrip({ fromCity, toCity, startDate }) {
  const safeStart = startDate || todayIso(7);
  const safeEnd = addDaysIso(safeStart, 3);
  const safeFrom = fromCity === toCity
    ? (placesService.getOrigins().find((o) => o.id !== toCity)?.id || 'delhi')
    : fromCity;
  const query = {
    fromCity: safeFrom,
    toCity,
    startDate: safeStart,
    endDate: safeEnd,
    travellers: 2,
    budgetInr: 45000,
    interests: ['Food', 'History', 'Nature'],
    travelStyle: 'Comfort'
  };
  let ctx = { query, daysCount: 4, nights: 3 };
  ctx = await runFlightAgent(ctx);
  ctx = await runHotelAgent(ctx);
  ctx = await runPlacesAgent(ctx);
  ctx = await runItineraryAgent(ctx);
  ctx = await runBudgetAgent(ctx);

  return {
    id: `trip_${Date.now()}`,
    userId: state.user?.id || null,
    isDraft: true,
    ...query,
    daysCount: 4,
    flights: ctx.flights,
    selectedFlightId: ctx.recommendedFlightId,
    hotels: ctx.hotels,
    selectedHotelId: ctx.recommendedHotelId,
    selectedRoomType: ctx.recommendedRoomType,
    places: ctx.places,
    itinerary: ctx.itinerary,
    budgetSummary: ctx.budgetSummary,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function renderDashboardPage(container, { onTabChange, onGoHome, onGoBookings }) {
  let trip = state.activeTrip;
  const browseState = getBrowseState();

  // Ensure budget is always synchronized when a trip is active
  if (trip) {
    trip.budgetSummary = calculateTripBudget(trip);
  }

  // Local filter state per render cycle (persisted on window for smooth re-renders)
  const filterState = (window.__rmDashFilters = window.__rmDashFilters || {
    flightMaxPrice: '',
    flightStops: 'all',
    flightAirline: 'all',
    flightSort: 'recommended',
    hotelMaxPrice: '',
    hotelMinStars: '0',
    hotelFacility: 'all',
    hotelSort: 'recommended',
    hotelViewMode: 'list',
    placeCategory: 'all',
    placeSearch: '',
    placeDestId: null,
    placeViewMode: 'list',
    itinMapOpen: false,
    itinMapDay: 1
  });

  function updateTripAndRefresh(rerenderBody = true) {
    if (!trip) return;
    trip.budgetSummary = calculateTripBudget(trip);
    trip.updatedAt = new Date().toISOString();
    setActiveTrip(trip);
    if (rerenderBody) render();
  }

  function renderTabsBar(tab) {
    return `
      <div class="dash-tabs-bar" role="tablist">
        <button type="button" class="dash-tab-btn ${tab === 'flights' ? 'active' : ''}" data-dash-tab="flights">
          ${icon('plane', 16)} <span>${t('nav.flights')}</span>
        </button>
        <button type="button" class="dash-tab-btn ${tab === 'hotels' ? 'active' : ''}" data-dash-tab="hotels">
          ${icon('hotel', 16)} <span>${t('nav.hotels')}</span>
        </button>
        <button type="button" class="dash-tab-btn ${tab === 'places' ? 'active' : ''}" data-dash-tab="places">
          ${icon('mapPin', 16)} <span>${t('nav.places')}</span>
        </button>
        <button type="button" class="dash-tab-btn ${tab === 'itinerary' ? 'active' : ''}" data-dash-tab="itinerary">
          ${icon('calendar', 16)} <span>${t('nav.itinerary')}</span>
        </button>
        <button type="button" class="dash-tab-btn ${tab === 'budget' ? 'active' : ''}" data-dash-tab="budget">
          ${icon('wallet', 16)} <span>${t('nav.budget')}</span>
        </button>
      </div>
    `;
  }

  function render() {
    const tab = state.dashboardTab || 'flights';

    if (!trip) {
      container.innerHTML = `
        <section class="dash-header">
          <div class="container">
            <div class="browse-banner">
              <span class="browse-banner-text">${icon('compass', 16)} ${t('dashboard.browseBanner')}</span>
              <button type="button" class="btn btn-accent btn-sm" id="dash-browse-plan">${t('dashboard.goHomeBtn')}</button>
            </div>
            ${renderTabsBar(tab)}
          </div>
        </section>
        <section class="container dash-content" id="dash-tab-body"></section>
      `;

      container.querySelector('#dash-browse-plan').addEventListener('click', onGoHome);
      container.querySelectorAll('[data-dash-tab]').forEach((btn) => {
        btn.addEventListener('click', () => onTabChange(btn.getAttribute('data-dash-tab')));
      });

      const body = container.querySelector('#dash-tab-body');
      if (tab === 'flights') renderBrowseFlightsTab(body);
      else if (tab === 'hotels') renderBrowseHotelsTab(body);
      else if (tab === 'places') renderBrowsePlacesTab(body);
      else {
        body.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">${icon('compass', 28)}</div>
            <h2 style="margin-bottom:0.5rem;">${t('dashboard.noActiveTripTitle')}</h2>
            <p style="color:var(--text-muted);max-width:440px;margin:0 auto 1.25rem;">${t('dashboard.noActiveTripDesc')}</p>
            <button type="button" class="btn btn-accent" id="dash-empty-home">${t('dashboard.goHomeBtn')}</button>
          </div>
        `;
        body.querySelector('#dash-empty-home').addEventListener('click', onGoHome);
      }
      return;
    }

    const fromObj = placesService.getOriginById(trip.fromCity);
    const toObj = placesService.getDestinationById(trip.toCity);
    const fromName = fromObj ? pickLocalized(fromObj) : trip.fromCity;
    const toName = toObj ? pickLocalized(toObj) : trip.toCity;
    const b = trip.budgetSummary;

    container.innerHTML = `
      <section class="dash-header">
        <div class="container">
          <div class="dash-summary-row">
            <div>
              <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
                <h1 style="font-size:1.5rem;">${fromName} → ${toName}</h1>
                <span class="badge badge-orange">${t(`styles.${trip.travelStyle}`)}</span>
                <span class="badge ${b.isOverBudget ? 'badge-danger' : 'badge-success'}">
                  ${formatINR(b.totalCost)} / ${formatINR(b.targetBudget)}
                </span>
              </div>
              <p style="color:var(--text-muted);font-size:0.9rem;margin-top:0.25rem;">
                ${formatDate(trip.startDate)} → ${formatDate(trip.endDate)} (${trip.daysCount} ${t('common.days')}) • ${trip.travellers} ${t('common.travellers')}
              </p>
              ${
                toObj && toObj.region === 'international'
                  ? `<p style="color:var(--text-secondary);font-size:0.8rem;margin-top:0.35rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
                      <span><strong>${t('home.bestTimeLabel')}:</strong> ${escapeHtml(pickLocalized(toObj, 'bestTimeToVisitEn', 'bestTimeToVisitTe'))}</span>
                      <span><strong>${t('home.currencyLabel')}:</strong> ${escapeHtml(toObj.currency || '')}</span>
                      <span><strong>${t('home.visaNoteLabel')}:</strong> ${escapeHtml(pickLocalized(toObj, 'visaNoteEn', 'visaNoteTe'))}</span>
                    </p>`
                  : ''
              }
            </div>

            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;" class="no-print">
              <button type="button" class="btn btn-outline btn-sm" id="dash-new-plan">
                ${icon('plus', 15)} ${t('dashboard.newPlanBtn')}
              </button>
              <button type="button" class="btn btn-primary btn-sm" id="dash-save-trip">
                ${icon('bookmark', 15)} ${t('dashboard.saveTripBtn')}
              </button>
            </div>
          </div>

          ${renderTabsBar(tab)}
        </div>
      </section>

      <section class="container dash-content" id="dash-tab-body"></section>
    `;

    container.querySelector('#dash-new-plan').addEventListener('click', onGoHome);
    container.querySelector('#dash-save-trip').addEventListener('click', () => {
      const saved = tripService.saveTrip(state.user.id, trip);
      setActiveTrip(saved);
      showToast(t('dashboard.savedTripToast'), 'success');
    });

    container.querySelectorAll('[data-dash-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-dash-tab');
        onTabChange(nextTab);
      });
    });

    const body = container.querySelector('#dash-tab-body');
    if (tab === 'flights') renderFlightsTab(body);
    else if (tab === 'hotels') renderHotelsTab(body);
    else if (tab === 'places') renderPlacesTab(body);
    else if (tab === 'itinerary') renderItineraryTab(body);
    else if (tab === 'budget') renderBudgetTab(body);
  }

  // =========================================================================
  // TAB A: FLIGHTS
  // =========================================================================
  function renderFlightsTab(body, opts = {}) {
    const viewTrip = opts.viewTrip || trip;
    const isBrowsing = Boolean(opts.isBrowsing);
    const airlines = [...new Set(viewTrip.flights.map((f) => f.airline))];
    const originObj = placesService.getOriginById(viewTrip.fromCity);
    const destObj = placesService.getDestinationById(viewTrip.toCity);
    const destName = destObj ? pickLocalized(destObj) : viewTrip.toCity;
    const selectedFlight =
      viewTrip.flights.find((f) => f.id === viewTrip.selectedFlightId) || viewTrip.flights[0] || null;
    const passengerName = state.user?.fullName || 'Guest Traveller';

    const selectFlightById = async (fid) => {
      if (isBrowsing && opts.onPickFlight) {
        await opts.onPickFlight(fid);
        return;
      }
      const chosen = trip.flights.find((x) => x.id === fid);
      trip.selectedFlightId = fid;

      // Keep Day 1 arrival card synchronized with selected flight
      const day1 = trip.itinerary?.[0];
      const hotel = trip.hotels?.find((h) => h.id === trip.selectedHotelId) || trip.hotels?.[0];
      if (day1 && chosen) {
        const arrivalAct = Object.values(day1.slots || {}).flat().find((a) => a.kind === 'flight');
        if (arrivalAct) {
          arrivalAct.titleEn = `Arrival via ${chosen.airline} (${chosen.flightNumber})`;
          arrivalAct.titleTe = `${chosen.airline} (${chosen.flightNumber}) ద్వారా రాక`;
          arrivalAct.descEn = `Land at ${chosen.toCode} (${chosen.arrivalTime}) & transfer to ${hotel ? hotel.name : 'hotel'}.`;
          arrivalAct.descTe = `${chosen.toCode} వద్ద దిగి (${chosen.arrivalTime}) ${hotel ? hotel.name : 'హోటల్'} లో చెక్-ఇన్.`;
        }
      }

      updateTripAndRefresh(true);
      showToast(t('flights.selectedToast', { num: chosen ? chosen.flightNumber : '' }), 'success');
    };

    const selectedMeta = selectedFlight ? getAirlineBadgeMeta(selectedFlight) : null;
    const pnrCode = selectedFlight
      ? `RM${String(selectedFlight.flightNumber).replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase()}`
      : 'RM0000';
    const seatNo = selectedFlight
      ? `${10 + ((selectedFlight.durationMinutes || 0) % 18)}${['A', 'C', 'D', 'F'][(selectedFlight.pricePerPerson || 0) % 4]}`
      : '12A';
    const gateNo = selectedFlight ? `G${1 + ((selectedFlight.durationMinutes || 0) % 12)}` : 'G4';

    const selectedAircraftImg = selectedFlight ? getFlightAircraftImage(selectedFlight) : '';
    const selectedGallery = selectedFlight ? buildFlightGallery(selectedFlight) : [];
    const selectedPhotoCount = selectedGallery.length;
    const selectedHeroCredit = selectedGallery[0] || null;
    const selectedHeroCreditLine =
      selectedHeroCredit && (selectedHeroCredit.author || selectedHeroCredit.license || selectedHeroCredit.sourceUrl)
        ? [
            selectedHeroCredit.author ? `Photo: ${escapeHtml(selectedHeroCredit.author)}` : '',
            selectedHeroCredit.license
              ? selectedHeroCredit.licenseUrl
                ? `<a href="${escapeHtml(selectedHeroCredit.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(selectedHeroCredit.license)}</a>`
                : escapeHtml(selectedHeroCredit.license)
              : '',
            selectedHeroCredit.sourceUrl
              ? `<a href="${escapeHtml(selectedHeroCredit.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(selectedHeroCredit.sourceLabel || 'Wikimedia Commons')}</a>`
              : ''
          ]
            .filter(Boolean)
            .join(' • ')
        : '';

    body.innerHTML = `
      <div class="section-header">
        <div>
          <h2 style="font-size:1.3rem;">${t('flights.title')}</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;">${t('flights.subtitle')}</p>
        </div>
      </div>

      ${
        selectedFlight
          ? `
      <div class="flight-overview-grid">
        <!-- Selected Flight Summary -->
        <article class="card flight-selected-summary">
          <div class="flight-summary-hero">
            ${renderImageBox({
              src: selectedAircraftImg,
              alt: `${selectedMeta.name} ${selectedFlight.aircraftType || ''}`.trim(),
              className: 'flight-summary-hero-img',
              fallbackIcon: 'plane',
              label: selectedFlight.aircraftType || selectedMeta.name
            })}
            <span class="badge badge-orange flight-summary-tag">${icon('check', 12)} Selected Flight</span>
            ${selectedHeroCredit?.representative ? `<span class="flight-rep-badge">Representative image</span>` : ''}
          </div>
          <div class="flight-summary-body">
            ${selectedHeroCreditLine ? `<p class="flight-photo-credit" style="margin:0;">${selectedHeroCreditLine}</p>` : ''}
            <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
              <span class="airline-logo-circle" style="background:${selectedMeta.color};">${escapeHtml(selectedMeta.initials)}</span>
              <div style="min-width:0;flex:1;">
                <strong style="font-size:1rem;display:block;">${escapeHtml(selectedMeta.name)} • ${escapeHtml(selectedFlight.flightNumber)}</strong>
                <span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(selectedFlight.cabinClass)} • ${escapeHtml(selectedFlight.aircraftType || 'Jetliner')}</span>
              </div>
              <strong style="font-size:1.15rem;color:var(--page-accent-text);">${formatINR(selectedFlight.pricePerPerson)}</strong>
            </div>
            <div class="flight-route-viz" style="margin:0.35rem 0;">
              <div>
                <div style="font-size:1.15rem;font-weight:700;">${escapeHtml(selectedFlight.departureTime)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(selectedFlight.fromCode)}</div>
              </div>
              <div class="flight-line">
                <span style="font-size:0.74rem;color:var(--text-muted);">${formatDuration(selectedFlight.durationMinutes)}</span>
                <div class="flight-line-bar"></div>
                <span style="font-size:0.74rem;font-weight:600;color:${selectedFlight.stops === 0 ? 'var(--color-success)' : 'var(--rm-orange)'};">
                  ${selectedFlight.stops === 0 ? t('flights.stopsCount0') : t('flights.stopsCount1', { city: selectedFlight.stopCity })}
                </span>
              </div>
              <div style="text-align:right;">
                <div style="font-size:1.15rem;font-weight:700;">${escapeHtml(selectedFlight.arrivalTime)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(selectedFlight.toCode)}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
              <span class="badge badge-muted">${icon('camera', 12)} ${selectedPhotoCount} ${selectedPhotoCount === 1 ? 'photo' : 'photos'}</span>
              <button type="button" class="btn btn-page btn-sm" id="fl-summary-details">
                View Details &amp; Gallery
              </button>
            </div>
          </div>
        </article>

        <!-- Boarding Pass -->
        <article class="card flight-boarding-pass">
          <div class="bp-hero">
            ${renderImageBox({
              src: selectedAircraftImg,
              alt: `${selectedMeta.name} ${selectedFlight.aircraftType || ''} boarding pass`.trim(),
              className: 'bp-hero-img',
              fallbackIcon: 'plane',
              label: selectedFlight.aircraftType || selectedMeta.name
            })}
            <div class="bp-hero-overlay">
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <span class="airline-logo-circle" style="background:${selectedMeta.color};width:32px;height:32px;font-size:0.72rem;">${escapeHtml(selectedMeta.initials)}</span>
                <div>
                  <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.08em;opacity:0.9;">Boarding Pass</div>
                  <strong style="font-size:0.92rem;">${escapeHtml(selectedMeta.name)}</strong>
                </div>
              </div>
              <span class="bp-pnr">PNR ${escapeHtml(pnrCode)}</span>
            </div>
          </div>
          <div class="bp-body">
            <div class="bp-route">
              <div>
                <div class="bp-code">${escapeHtml(selectedFlight.fromCode)}</div>
                <div class="bp-time">${escapeHtml(selectedFlight.departureTime)}</div>
              </div>
              <div class="bp-plane">${icon('plane', 18)}</div>
              <div style="text-align:right;">
                <div class="bp-code">${escapeHtml(selectedFlight.toCode)}</div>
                <div class="bp-time">${escapeHtml(selectedFlight.arrivalTime)}</div>
              </div>
            </div>
            <div class="bp-grid">
              <div><span>Passenger</span><strong>${escapeHtml(passengerName)}</strong></div>
              <div><span>Flight</span><strong>${escapeHtml(selectedFlight.flightNumber)}</strong></div>
              <div><span>Date</span><strong>${escapeHtml(formatDate(viewTrip.startDate))}</strong></div>
              <div><span>Gate</span><strong>${escapeHtml(gateNo)}</strong></div>
              <div><span>Seat</span><strong>${escapeHtml(seatNo)}</strong></div>
              <div><span>Class</span><strong>${escapeHtml(selectedFlight.cabinClass)}</strong></div>
            </div>
            <div class="bp-barcode" aria-hidden="true"></div>
          </div>
        </article>
      </div>
      `
          : ''
      }

      <div class="filter-bar">
        <div class="filter-item">
          <label class="form-label" for="fl-max-price">${t('flights.maxPrice')}</label>
          <input id="fl-max-price" type="number" class="form-control" placeholder="e.g. 7000" value="${escapeHtml(filterState.flightMaxPrice)}" />
        </div>
        <div class="filter-item">
          <label class="form-label" for="fl-stops">${t('flights.stopsFilter')}</label>
          <select id="fl-stops" class="form-control">
            <option value="all" ${filterState.flightStops === 'all' ? 'selected' : ''}>${t('common.all')}</option>
            <option value="0" ${filterState.flightStops === '0' ? 'selected' : ''}>${t('flights.nonStop')}</option>
            <option value="1" ${filterState.flightStops === '1' ? 'selected' : ''}>${t('flights.oneStop')}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="form-label" for="fl-airline">${t('flights.airlineFilter')}</label>
          <select id="fl-airline" class="form-control">
            <option value="all">${t('common.all')}</option>
            ${airlines.map((a) => `<option value="${escapeHtml(a)}" ${filterState.flightAirline === a ? 'selected' : ''}>${escapeHtml(a)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-item">
          <label class="form-label" for="fl-sort">${t('flights.sortBy')}</label>
          <select id="fl-sort" class="form-control">
            <option value="recommended" ${filterState.flightSort === 'recommended' ? 'selected' : ''}>${t('flights.sortRecommended')}</option>
            <option value="cheapest" ${filterState.flightSort === 'cheapest' ? 'selected' : ''}>${t('flights.sortCheapest')}</option>
            <option value="fastest" ${filterState.flightSort === 'fastest' ? 'selected' : ''}>${t('flights.sortFastest')}</option>
          </select>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="fl-reset">${t('common.reset')}</button>
      </div>

      <div id="fl-results-wrap"></div>
    `;

    body.querySelector('#fl-summary-details')?.addEventListener('click', () => {
      if (!selectedFlight) return;
      openFlightModal({
        flight: selectedFlight,
        dest: destObj,
        origin: originObj,
        trip: viewTrip,
        onSelectFlight: selectFlightById
      });
    });

    const resultsWrap = body.querySelector('#fl-results-wrap');

    const renderFlightResults = () => {
      let list = [...viewTrip.flights];
      if (filterState.flightMaxPrice) {
        const maxP = Number(filterState.flightMaxPrice);
        if (maxP > 0) list = list.filter((f) => f.pricePerPerson <= maxP);
      }
      if (filterState.flightStops !== 'all') {
        list = list.filter((f) => String(f.stops) === filterState.flightStops);
      }
      if (filterState.flightAirline !== 'all') {
        list = list.filter((f) => f.airline === filterState.flightAirline);
      }

      if (filterState.flightSort === 'cheapest') {
        list.sort((a, b) => a.pricePerPerson - b.pricePerPerson);
      } else if (filterState.flightSort === 'fastest') {
        list.sort((a, b) => a.durationMinutes - b.durationMinutes);
      } else {
        list.sort((a, b) => (b.aiScore || 0) - (a.aiScore || 0));
      }

      resultsWrap.innerHTML =
        list.length === 0
          ? `<div class="empty-state"><p style="color:var(--text-muted);">${t('common.noResults')}</p></div>`
          : `
        <div class="flights-list">
          ${list
            .map((fl) => {
              const isSelected = !isBrowsing && fl.id === viewTrip.selectedFlightId;
              const isAiPick = fl.id === viewTrip.flights[0]?.id;
              const badge = getAirlineBadgeMeta(fl);
              return `
                <article class="card flight-card ${isSelected ? 'selected' : ''}">
                  <div class="flight-carrier-col">
                    <div class="flight-dest-thumb">
                      ${renderImageBox({
                        src: getFlightAircraftImage(fl),
                        alt: `${badge.name} ${fl.aircraftType || 'aircraft'}`.trim(),
                        className: 'flight-dest-hero-box',
                        fallbackIcon: 'plane',
                        label: fl.aircraftType || badge.name
                      })}
                      <span class="flight-aircraft-label">${escapeHtml(fl.aircraftType || badge.name)}</span>
                    </div>
                    <div class="flight-carrier-info">
                      <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                        <span class="airline-logo-circle" style="background:${badge.color};">${escapeHtml(badge.initials)}</span>
                        <div>
                          <strong style="font-size:0.98rem;display:block;line-height:1.15;">${escapeHtml(badge.name)}</strong>
                          <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(fl.flightNumber)} • ${escapeHtml(fl.cabinClass)}</span>
                        </div>
                      </div>
                      <div class="flight-meta-pills">
                        <span class="badge badge-muted">${icon('plane', 12)} ${escapeHtml(fl.aircraftType || 'Airbus A320')}</span>
                        <span class="badge badge-muted">🧳 ${escapeHtml(fl.baggageCabin || '7 kg')} • ${escapeHtml(fl.baggageCheckIn || '15 kg')}</span>
                        ${isAiPick ? `<span class="badge badge-orange">${icon('sparkles', 12)} ${t('common.recommended')}</span>` : ''}
                      </div>
                    </div>
                  </div>

                  <div class="flight-route-viz">
                    <div>
                      <div style="font-size:1.25rem;font-weight:700;">${fl.departureTime}</div>
                      <div style="font-size:0.82rem;color:var(--text-muted);">${fl.fromCode}</div>
                    </div>
                    <div class="flight-line">
                      <span style="font-size:0.78rem;color:var(--text-muted);">${formatDuration(fl.durationMinutes)}</span>
                      <div class="flight-line-bar"></div>
                      <span style="font-size:0.78rem;font-weight:600;color:${fl.stops === 0 ? 'var(--color-success)' : 'var(--rm-orange)'};">
                        ${fl.stops === 0 ? t('flights.stopsCount0') : t('flights.stopsCount1', { city: fl.stopCity })}
                      </span>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-size:1.25rem;font-weight:700;">${fl.arrivalTime}</div>
                      <div style="font-size:0.82rem;color:var(--text-muted);">${fl.toCode}</div>
                    </div>
                  </div>

                  <div class="flight-price-col">
                    <div style="font-size:1.3rem;font-weight:700;color:var(--page-accent-text);">${formatINR(fl.pricePerPerson)}</div>
                    <div style="font-size:0.75rem;color:var(--text-muted);">${t('flights.roundTripNote', { n: viewTrip.travellers })}</div>
                    <div style="display:flex;gap:0.4rem;flex-wrap:wrap;justify-content:flex-end;">
                      <button type="button" class="btn btn-outline btn-sm" data-flight-details="${fl.id}">
                        ${icon('camera', 13)} Details
                      </button>
                      <button type="button" class="btn ${isSelected ? 'btn-page' : 'btn-outline'} btn-sm" data-select-flight="${fl.id}">
                        ${isSelected ? `${icon('check', 15)} ${t('common.selected')}` : t('common.select')}
                      </button>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;

      resultsWrap.querySelectorAll('[data-flight-details]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fid = btn.getAttribute('data-flight-details');
          const fl = viewTrip.flights.find((x) => x.id === fid);
          if (!fl) return;
          openFlightModal({
            flight: fl,
            dest: destObj,
            origin: originObj,
            trip: viewTrip,
            onSelectFlight: selectFlightById
          });
        });
      });

      resultsWrap.querySelectorAll('[data-select-flight]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectFlightById(btn.getAttribute('data-select-flight'));
        });
      });
    };

    renderFlightResults();

    loadFlightCredits().then(() => {
      if (!selectedFlight || !body.isConnected) return;
      const g = buildFlightGallery(selectedFlight);
      const first = g[0];
      if (!first) return;
      const line = [
        first.author ? `Photo: ${escapeHtml(first.author)}` : '',
        first.license
          ? first.licenseUrl
            ? `<a href="${escapeHtml(first.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.license)}</a>`
            : escapeHtml(first.license)
          : '',
        first.sourceUrl
          ? `<a href="${escapeHtml(first.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.sourceLabel || 'Wikimedia Commons')}</a>`
          : ''
      ]
        .filter(Boolean)
        .join(' • ');
      if (line && !body.querySelector('.flight-summary-body .flight-photo-credit')) {
        const p = document.createElement('p');
        p.className = 'flight-photo-credit';
        p.style.margin = '0';
        p.innerHTML = line;
        body.querySelector('.flight-summary-body')?.prepend(p);
      }
    });

    body.querySelector('#fl-max-price').addEventListener('input', (e) => {
      filterState.flightMaxPrice = e.target.value;
      renderFlightResults();

    loadFlightCredits().then(() => {
      if (!selectedFlight || !body.isConnected) return;
      const g = buildFlightGallery(selectedFlight);
      const first = g[0];
      if (!first) return;
      const line = [
        first.author ? `Photo: ${escapeHtml(first.author)}` : '',
        first.license
          ? first.licenseUrl
            ? `<a href="${escapeHtml(first.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.license)}</a>`
            : escapeHtml(first.license)
          : '',
        first.sourceUrl
          ? `<a href="${escapeHtml(first.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.sourceLabel || 'Wikimedia Commons')}</a>`
          : ''
      ]
        .filter(Boolean)
        .join(' • ');
      if (line && !body.querySelector('.flight-summary-body .flight-photo-credit')) {
        const p = document.createElement('p');
        p.className = 'flight-photo-credit';
        p.style.margin = '0';
        p.innerHTML = line;
        body.querySelector('.flight-summary-body')?.prepend(p);
      }
    });
    });
    body.querySelector('#fl-stops').addEventListener('change', (e) => {
      filterState.flightStops = e.target.value;
      renderFlightResults();

    loadFlightCredits().then(() => {
      if (!selectedFlight || !body.isConnected) return;
      const g = buildFlightGallery(selectedFlight);
      const first = g[0];
      if (!first) return;
      const line = [
        first.author ? `Photo: ${escapeHtml(first.author)}` : '',
        first.license
          ? first.licenseUrl
            ? `<a href="${escapeHtml(first.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.license)}</a>`
            : escapeHtml(first.license)
          : '',
        first.sourceUrl
          ? `<a href="${escapeHtml(first.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.sourceLabel || 'Wikimedia Commons')}</a>`
          : ''
      ]
        .filter(Boolean)
        .join(' • ');
      if (line && !body.querySelector('.flight-summary-body .flight-photo-credit')) {
        const p = document.createElement('p');
        p.className = 'flight-photo-credit';
        p.style.margin = '0';
        p.innerHTML = line;
        body.querySelector('.flight-summary-body')?.prepend(p);
      }
    });
    });
    body.querySelector('#fl-airline').addEventListener('change', (e) => {
      filterState.flightAirline = e.target.value;
      renderFlightResults();

    loadFlightCredits().then(() => {
      if (!selectedFlight || !body.isConnected) return;
      const g = buildFlightGallery(selectedFlight);
      const first = g[0];
      if (!first) return;
      const line = [
        first.author ? `Photo: ${escapeHtml(first.author)}` : '',
        first.license
          ? first.licenseUrl
            ? `<a href="${escapeHtml(first.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.license)}</a>`
            : escapeHtml(first.license)
          : '',
        first.sourceUrl
          ? `<a href="${escapeHtml(first.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.sourceLabel || 'Wikimedia Commons')}</a>`
          : ''
      ]
        .filter(Boolean)
        .join(' • ');
      if (line && !body.querySelector('.flight-summary-body .flight-photo-credit')) {
        const p = document.createElement('p');
        p.className = 'flight-photo-credit';
        p.style.margin = '0';
        p.innerHTML = line;
        body.querySelector('.flight-summary-body')?.prepend(p);
      }
    });
    });
    body.querySelector('#fl-sort').addEventListener('change', (e) => {
      filterState.flightSort = e.target.value;
      renderFlightResults();

    loadFlightCredits().then(() => {
      if (!selectedFlight || !body.isConnected) return;
      const g = buildFlightGallery(selectedFlight);
      const first = g[0];
      if (!first) return;
      const line = [
        first.author ? `Photo: ${escapeHtml(first.author)}` : '',
        first.license
          ? first.licenseUrl
            ? `<a href="${escapeHtml(first.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.license)}</a>`
            : escapeHtml(first.license)
          : '',
        first.sourceUrl
          ? `<a href="${escapeHtml(first.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(first.sourceLabel || 'Wikimedia Commons')}</a>`
          : ''
      ]
        .filter(Boolean)
        .join(' • ');
      if (line && !body.querySelector('.flight-summary-body .flight-photo-credit')) {
        const p = document.createElement('p');
        p.className = 'flight-photo-credit';
        p.style.margin = '0';
        p.innerHTML = line;
        body.querySelector('.flight-summary-body')?.prepend(p);
      }
    });
    });
    body.querySelector('#fl-reset').addEventListener('click', () => {
      filterState.flightMaxPrice = '';
      filterState.flightStops = 'all';
      filterState.flightAirline = 'all';
      filterState.flightSort = 'recommended';
      renderFlightsTab(body, opts);
    });
  }

  // =========================================================================
  // TAB B: HOTELS
  // =========================================================================
  function renderHotelsTab(body, opts = {}) {
    const viewTrip = opts.viewTrip || trip;
    const isBrowsing = Boolean(opts.isBrowsing);
    const allFacilities = [...new Set(viewTrip.hotels.flatMap((h) => h.facilities))];

    body.innerHTML = `
      <div class="section-header" style="flex-wrap:wrap;gap:0.75rem;">
        <div>
          <h2 style="font-size:1.3rem;">${t('hotels.title')}</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;">${t('hotels.subtitle')}</p>
        </div>
        <div class="rm-view-toggle" role="group" aria-label="View mode">
          <button type="button" class="rm-view-toggle-btn ${filterState.hotelViewMode !== 'map' ? 'active' : ''}" data-ht-view="list">
            ${icon('list', 15)} <span>${t('map.listView')}</span>
          </button>
          <button type="button" class="rm-view-toggle-btn ${filterState.hotelViewMode === 'map' ? 'active' : ''}" data-ht-view="map">
            ${icon('map', 15)} <span>${t('map.mapView')}</span>
          </button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-item">
          <label class="form-label" for="ht-max-price">${t('hotels.maxNightPrice')}</label>
          <input id="ht-max-price" type="number" class="form-control" placeholder="e.g. 6000" value="${escapeHtml(filterState.hotelMaxPrice)}" />
        </div>
        <div class="filter-item">
          <label class="form-label" for="ht-stars">${t('hotels.minRating')}</label>
          <select id="ht-stars" class="form-control">
            <option value="0" ${filterState.hotelMinStars === '0' ? 'selected' : ''}>${t('hotels.anyRating')}</option>
            <option value="3" ${filterState.hotelMinStars === '3' ? 'selected' : ''}>${t('hotels.starsPlus', { n: 3 })}</option>
            <option value="4" ${filterState.hotelMinStars === '4' ? 'selected' : ''}>${t('hotels.starsPlus', { n: 4 })}</option>
            <option value="5" ${filterState.hotelMinStars === '5' ? 'selected' : ''}>${t('hotels.starsPlus', { n: 5 })}</option>
          </select>
        </div>
        <div class="filter-item">
          <label class="form-label" for="ht-fac">${t('hotels.facilityFilter')}</label>
          <select id="ht-fac" class="form-control">
            <option value="all">${t('common.all')}</option>
            ${allFacilities
              .map((fac) => `<option value="${fac}" ${filterState.hotelFacility === fac ? 'selected' : ''}>${t(`facilities.${fac}`)}</option>`)
              .join('')}
          </select>
        </div>
        <div class="filter-item">
          <label class="form-label" for="ht-sort">${t('hotels.sortBy')}</label>
          <select id="ht-sort" class="form-control">
            <option value="recommended" ${filterState.hotelSort === 'recommended' ? 'selected' : ''}>${t('hotels.sortRecommended')}</option>
            <option value="priceLow" ${filterState.hotelSort === 'priceLow' ? 'selected' : ''}>${t('hotels.sortPriceLow')}</option>
            <option value="priceHigh" ${filterState.hotelSort === 'priceHigh' ? 'selected' : ''}>${t('hotels.sortPriceHigh')}</option>
            <option value="rating" ${filterState.hotelSort === 'rating' ? 'selected' : ''}>${t('hotels.sortRating')}</option>
          </select>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="ht-reset">${t('common.reset')}</button>
      </div>

      <div id="ht-results-wrap"></div>
    `;

    const resultsWrap = body.querySelector('#ht-results-wrap');

    const selectHotel = async (hotelId, roomType) => {
      if (isBrowsing && opts.onPickHotel) {
        await opts.onPickHotel(hotelId, roomType);
        return;
      }
      const h = trip.hotels.find((x) => x.id === hotelId);
      trip.selectedHotelId = hotelId;
      trip.selectedRoomType = roomType || trip.selectedRoomType || 'Deluxe';

      // Keep Day 1 arrival & nightly dinner/stay hotel references synchronized
      const day1 = trip.itinerary?.[0];
      const fl = trip.flights?.find((f) => f.id === trip.selectedFlightId) || trip.flights?.[0];
      if (day1 && h) {
        const arrivalAct = Object.values(day1.slots || {}).flat().find((a) => a.kind === 'flight');
        if (arrivalAct && fl) {
          arrivalAct.descEn = `Land at ${fl.toCode} (${fl.arrivalTime}) & transfer to ${h.name}.`;
          arrivalAct.descTe = `${fl.toCode} వద్ద దిగి (${fl.arrivalTime}) ${h.name} లో చెక్-ఇన్.`;
        }
      }
      if (h && trip.itinerary) {
        trip.itinerary.forEach((day) => {
          Object.values(day.slots || {}).forEach((slotArr) => {
            slotArr.forEach((act) => {
              if (act.kind === 'meal' && act.titleEn === 'Dinner & Overnight Stay') {
                act.descEn = `Relaxed dinner and rest at ${h.name}.`;
                act.descTe = `${h.name} వద్ద రాత్రి భోజనం & విశ్రాంతి.`;
              }
            });
          });
        });
      }

      updateTripAndRefresh(true);
      showToast(t('hotels.selectedToast', { hotel: h?.name || '', room: t(`rooms.${trip.selectedRoomType}`) }), 'success');
    };

    const renderHotelResults = () => {
      let list = [...viewTrip.hotels];
      if (filterState.hotelMaxPrice) {
        const mp = Number(filterState.hotelMaxPrice);
        if (mp > 0) list = list.filter((h) => h.pricePerNight <= mp);
      }
      if (Number(filterState.hotelMinStars) > 0) {
        list = list.filter((h) => h.starRating >= Number(filterState.hotelMinStars));
      }
      if (filterState.hotelFacility !== 'all') {
        list = list.filter((h) => h.facilities.includes(filterState.hotelFacility));
      }

      if (filterState.hotelSort === 'priceLow') {
        list.sort((a, b) => a.pricePerNight - b.pricePerNight);
      } else if (filterState.hotelSort === 'priceHigh') {
        list.sort((a, b) => b.pricePerNight - a.pricePerNight);
      } else if (filterState.hotelSort === 'rating') {
        list.sort((a, b) => b.reviewScore - a.reviewScore || b.starRating - a.starRating);
      } else {
        list.sort((a, b) => (b.aiScore || 0) - (a.aiScore || 0));
      }

      const openHotelDetailById = (hid) => {
        const h = viewTrip.hotels.find((x) => x.id === hid);
        if (!h) return;
        openHotelModal({
          hotel: h,
          trip: viewTrip,
          initialRoomType: viewTrip.selectedHotelId === h.id ? viewTrip.selectedRoomType : 'Deluxe',
          onSelectForTrip: selectHotel,
          onNavigateBookings: onGoBookings
        });
      };

      if (filterState.hotelViewMode === 'map') {
        if (list.length === 0) {
          resultsWrap.innerHTML = `<div class="empty-state"><p style="color:var(--text-muted);">${t('common.noResults')}</p></div>`;
          return;
        }
        resultsWrap.innerHTML = `<div class="rm-map-panel" id="ht-map-panel"></div>`;
        const mapPanel = resultsWrap.querySelector('#ht-map-panel');
        const destObj = placesService.getDestinationById(viewTrip.toCity);
        const mapItems = list
          .map((htl) => {
            const c = resolveCoords(htl, destObj);
            if (!c) return null;
            const gallery = Array.isArray(htl.images) && htl.images.length ? htl.images : htl.photos || [];
            const rv = getReviewSummary('hotel', htl.id, htl.name);
            return {
              id: htl.id,
              name: htl.name,
              photo: gallery[0] || '',
              ratingLabel: `${htl.starRating}★ • ★ ${rv.average.toFixed(1)} (${rv.count})`,
              subtitle: `${formatINR(htl.pricePerNight)} ${t('common.perNight')}`,
              lat: c.lat,
              lng: c.lng
            };
          })
          .filter(Boolean);
        mountLeafletMap(mapPanel, {
          items: mapItems,
          markerType: 'hotel',
          cluster: true,
          showSearch: true,
          onViewDetails: openHotelDetailById,
          onAddToItinerary: (hid) => openHotelDetailById(hid)
        });
        return;
      }

      const prevHtMap = resultsWrap.querySelector('#ht-map-panel');
      if (prevHtMap) destroyLeafletMap(prevHtMap);

      resultsWrap.innerHTML =
        list.length === 0
          ? `<div class="empty-state"><p style="color:var(--text-muted);">${t('common.noResults')}</p></div>`
          : `
        <div class="hotels-grid">
          ${list
            .map((htl) => {
              const isSelected = !isBrowsing && htl.id === viewTrip.selectedHotelId;
              const isAiPick = htl.id === viewTrip.hotels[0]?.id;
              const hotelGallery = Array.isArray(htl.images) && htl.images.length ? htl.images : htl.photos || [];
              const rvSummary = getReviewSummary('hotel', htl.id, htl.name);
              return `
                <article class="card card-hover hotel-card ${isSelected ? 'selected' : ''}">
                  <div style="position:relative;">
                    ${renderImageBox({
                      src: hotelGallery[0],
                      alt: htl.name,
                      className: 'hotel-card-img',
                      fallbackIcon: 'hotel',
                      label: htl.name
                    })}
                    <div style="position:absolute;top:0.65rem;left:0.65rem;display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <span class="badge" style="background:rgba(15,23,42,0.78);color:#FFF;" data-rating-badge="hotel:${htl.id}" data-rating-prefix="${htl.starRating}★ • ">${htl.starRating}★ • ★ ${rvSummary.average.toFixed(1)} (${rvSummary.count})</span>
                      ${isAiPick ? `<span class="badge badge-orange">${t('common.recommended')}</span>` : ''}
                    </div>
                    <span class="hotel-photo-count-badge" title="${hotelGallery.length} photos">
                      ${icon('camera', 12)} ${hotelGallery.length}
                    </span>
                  </div>
                  <div class="hotel-card-body">
                    <h3 style="font-size:1.05rem;">${htl.name}</h3>
                    <p style="font-size:0.82rem;color:var(--text-muted);">
                      ${htl.location} • ${t('common.kmFromCenter', { km: htl.distanceKm })}
                    </p>
                    <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.2rem;">
                      ${htl.facilities
                        .slice(0, 4)
                        .map(
                          (f) =>
                            `<span class="badge badge-muted">${facilityIcon(f)} ${t(`facilities.${f}`)}</span>`
                        )
                        .join('')}
                    </div>
                    <div class="hotel-card-footer">
                      <div>
                        <strong style="font-size:1.12rem;color:var(--page-accent-text);">${formatINR(htl.pricePerNight)}</strong>
                        <span style="font-size:0.78rem;color:var(--text-muted);">${t('common.perNight')}</span>
                      </div>
                      <div style="display:flex;gap:0.4rem;">
                        <button type="button" class="btn btn-outline btn-sm" data-hotel-select="${htl.id}">
                          ${isSelected ? t('common.selected') : t('common.select')}
                        </button>
                        <button type="button" class="btn btn-page btn-sm" data-hotel-details="${htl.id}">
                          ${t('hotels.viewDetails')}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;

      resultsWrap.querySelectorAll('[data-hotel-select]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectHotel(btn.getAttribute('data-hotel-select'), viewTrip.selectedRoomType || 'Deluxe');
        });
      });

      resultsWrap.querySelectorAll('[data-hotel-details]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openHotelDetailById(btn.getAttribute('data-hotel-details'));
        });
      });
    };

    renderHotelResults();

    body.querySelectorAll('[data-ht-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-ht-view');
        if (filterState.hotelViewMode === mode) return;
        filterState.hotelViewMode = mode;
        body.querySelectorAll('[data-ht-view]').forEach((b) =>
          b.classList.toggle('active', b.getAttribute('data-ht-view') === mode)
        );
        renderHotelResults();
      });
    });

    body.querySelector('#ht-max-price').addEventListener('input', (e) => {
      filterState.hotelMaxPrice = e.target.value;
      renderHotelResults();
    });
    body.querySelector('#ht-stars').addEventListener('change', (e) => {
      filterState.hotelMinStars = e.target.value;
      renderHotelResults();
    });
    body.querySelector('#ht-fac').addEventListener('change', (e) => {
      filterState.hotelFacility = e.target.value;
      renderHotelResults();
    });
    body.querySelector('#ht-sort').addEventListener('change', (e) => {
      filterState.hotelSort = e.target.value;
      renderHotelResults();
    });
    body.querySelector('#ht-reset').addEventListener('click', () => {
      filterState.hotelMaxPrice = '';
      filterState.hotelMinStars = '0';
      filterState.hotelFacility = 'all';
      filterState.hotelSort = 'recommended';
      renderHotelsTab(body, opts);
    });
  }

  function renderGlobalPlaceSearch(target, { onSelectPlace } = {}) {
    if (!target) return;
    const allDests = placesService.getDestinations();
    const destMap = new Map(allDests.map((d) => [d.id, d]));
    const allPlaces = placesService.getAllPlaces();
    const isTe = state.lang === 'te';

    target.innerHTML = `
      <div class="global-place-search">
        <div class="gps-input-wrap">
          <span class="gps-icon">${icon('search', 16)}</span>
          <input
            type="search"
            id="pl-global-search"
            class="form-control gps-input"
            autocomplete="off"
            aria-autocomplete="list"
            aria-expanded="false"
            aria-controls="pl-global-dropdown"
            placeholder="${isTe ? 'అన్ని 31 గమ్యస్థానాల్లో ప్రదేశం, ప్రాంతం, వర్గం లేదా నగరం వెతకండి...' : 'Search all 31 destinations by place, area, category or destination...'}"
          />
        </div>
        <div class="gps-dropdown" id="pl-global-dropdown" role="listbox" hidden></div>
      </div>
    `;

    const input = target.querySelector('#pl-global-search');
    const dropdown = target.querySelector('#pl-global-dropdown');
    let activeIdx = -1;
    let currentItems = [];

    const closeDropdown = () => {
      dropdown.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      activeIdx = -1;
    };

    const pickItem = (idx) => {
      const item = currentItems[idx];
      if (!item) return;
      closeDropdown();
      input.value = pickLocalized(item.place);
      if (onSelectPlace) onSelectPlace(item.place, item.dest);
    };

    const renderSuggestions = (rawQuery) => {
      const q = normText(rawQuery);
      if (!q) {
        closeDropdown();
        currentItems = [];
        return;
      }

      const exact = allPlaces
        .map((p) => {
          const dest = destMap.get(p.destinationId) || null;
          return { place: p, dest, score: scorePlaceMatch(p, dest, q) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || (b.place.rating || 0) - (a.place.rating || 0))
        .slice(0, 10);

      const isSimilar = exact.length === 0;
      currentItems = isSimilar
        ? findSimilarPlaces(q, allPlaces, destMap, 6)
        : exact;
      activeIdx = -1;

      const headerHtml = isSimilar
        ? `<div class="gps-similar-header">${isTe ? 'ఖచ్చితమైన ఫలితాలు లేవు — ఇలాంటి ప్రదేశాలు:' : 'No exact match — similar places you might like:'}</div>`
        : '';

      dropdown.innerHTML =
        headerHtml +
        currentItems
          .map((item, idx) => {
            const cached = getCachedPlacePhotos({
              wikiTitle: item.place.wikiTitle || item.place.nameEn,
              placeName: item.place.nameEn,
              cityName: item.dest?.nameEn || item.place.destinationId || ''
            });
            const thumb = cached?.photos?.[0]?.url || '';
            const placeName = pickLocalized(item.place);
            const destName = item.dest ? pickLocalized(item.dest) : item.place.destinationId;
            const catLabel = getCategoryLabel(item.place.category);
            return `
              <button type="button" class="gps-item" role="option" data-gps-idx="${idx}" data-gps-place-id="${escapeHtml(item.place.id)}" aria-selected="false">
                ${
                  thumb
                    ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(placeName)}" class="gps-thumb" loading="lazy" />`
                    : `<span class="gps-thumb gps-thumb-placeholder" aria-hidden="true">${icon('camera', 16)}</span>`
                }
                <div class="gps-meta">
                  <div class="gps-name">${escapeHtml(placeName)}</div>
                  <div class="gps-sub">${escapeHtml(item.place.cluster || '')}${catLabel ? ` • ${escapeHtml(catLabel)}` : ''}</div>
                </div>
                <span class="badge badge-muted gps-dest-badge">${escapeHtml(destName)}</span>
              </button>
            `;
          })
          .join('');

      // Hydrate search dropdown thumbnails from Wikimedia for uncached items
      currentItems.slice(0, 8).forEach((item) => {
        const cached = getCachedPlacePhotos({
          wikiTitle: item.place.wikiTitle || item.place.nameEn,
          placeName: item.place.nameEn,
          cityName: item.dest?.nameEn || item.place.destinationId || ''
        });
        if (cached) return;
        fetchPhotosForPlace(item.place, item.dest, 1).then((res) => {
          const url = res?.photos?.[0]?.url;
          if (!url || !dropdown.isConnected) return;
          const btn = dropdown.querySelector(`[data-gps-place-id="${item.place.id}"]`);
          const ph = btn?.querySelector('.gps-thumb-placeholder');
          if (ph) {
            const img = document.createElement('img');
            img.src = url;
            img.alt = pickLocalized(item.place);
            img.className = 'gps-thumb';
            img.loading = 'lazy';
            img.addEventListener('error', () => {
              img.replaceWith(ph);
            });
            ph.replaceWith(img);
          }
        });
      });

      dropdown.hidden = false;
      input.setAttribute('aria-expanded', 'true');

      dropdown.querySelectorAll('[data-gps-idx]').forEach((btn) => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          pickItem(Number(btn.getAttribute('data-gps-idx')));
        });
      });
    };

    const updateActive = () => {
      dropdown.querySelectorAll('[data-gps-idx]').forEach((btn, i) => {
        const isAct = i === activeIdx;
        btn.classList.toggle('is-active', isAct);
        btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        if (isAct) btn.scrollIntoView({ block: 'nearest' });
      });
    };

    input.addEventListener('input', (e) => renderSuggestions(e.target.value));
    input.addEventListener('focus', () => {
      if (input.value.trim()) renderSuggestions(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (dropdown.hidden || !currentItems.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % currentItems.length;
        updateActive();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
        updateActive();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        pickItem(activeIdx >= 0 ? activeIdx : 0);
      } else if (e.key === 'Escape') {
        closeDropdown();
      }
    });
    input.addEventListener('blur', () => {
      setTimeout(closeDropdown, 120);
    });
  }

  // =========================================================================
  // TAB C: TOURIST PLACES
  // =========================================================================
  function renderPlacesTab(body, opts = {}) {
    const viewTrip = opts.viewTrip || trip;
    const viewDest = placesService.getDestinationById(viewTrip.toCity);
    const isBrowsing = Boolean(opts.isBrowsing);
    const hasInterests = Array.isArray(viewTrip.interests) && viewTrip.interests.length > 0;
    const categories = [...new Set(viewTrip.places.map((p) => p.category))];

    // Reset Search and Category when destination changes
    const currentDestId = viewTrip.toCity || '';
    if (filterState.placeDestId !== currentDestId) {
      filterState.placeDestId = currentDestId;
      filterState.placeSearch = '';
      filterState.placeCategory = 'all';
    }

    // Prevent stale category filters from another destination silently hiding all places
    if (filterState.placeCategory !== 'all' && !categories.includes(filterState.placeCategory)) {
      filterState.placeCategory = 'all';
    }

    const getScheduledDayMap = () => {
      const map = new Map();
      (Array.isArray(viewTrip.itinerary) ? viewTrip.itinerary : []).forEach((day) => {
        Object.values(day?.slots || {}).forEach((items) => {
          (Array.isArray(items) ? items : []).forEach((item) => {
            if (item?.placeId && !map.has(item.placeId)) {
              map.set(item.placeId, day.dayNumber);
            }
          });
        });
      });
      return map;
    };

    body.innerHTML = `
      ${!isBrowsing ? `<div id="pl-global-search-wrap" style="margin-bottom:1rem;"></div>` : ''}
      <div class="section-header" style="flex-wrap:wrap;">
        <div>
          <h2 style="font-size:1.3rem;">${t('places.title')}</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;">${t('places.subtitle')}</p>
        </div>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:flex-end;">
          <div class="filter-item" style="min-width:200px;">
            <label class="form-label" for="pl-search">${t('common.search')}</label>
            <input id="pl-search" name="places-filter-search" type="search" class="form-control" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="${t('places.searchPlaceholder')}" value="${escapeHtml(filterState.placeSearch || '')}" />
          </div>
          <div class="filter-item" style="min-width:170px;">
            <label class="form-label" for="pl-cat">${t('places.categoryFilter')}</label>
            <select id="pl-cat" class="form-control">
              <option value="all">${t('common.all')}</option>
              ${categories
                .map((c) => {
                  const catLabel = getCategoryLabel(c);
                  return `<option value="${c}" ${filterState.placeCategory === c ? 'selected' : ''}>${catLabel}</option>`;
                })
                .join('')}
            </select>
          </div>
          <div class="rm-view-toggle" role="group" aria-label="View mode">
            <button type="button" class="rm-view-toggle-btn ${filterState.placeViewMode !== 'map' ? 'active' : ''}" data-pl-view="list">
              ${icon('list', 15)} <span>${t('map.listView')}</span>
            </button>
            <button type="button" class="rm-view-toggle-btn ${filterState.placeViewMode === 'map' ? 'active' : ''}" data-pl-view="map">
              ${icon('map', 15)} <span>${t('map.mapView')}</span>
            </button>
          </div>
        </div>
      </div>

      <div id="pl-results-wrap"></div>
    `;

    if (!isBrowsing) {
      renderGlobalPlaceSearch(body.querySelector('#pl-global-search-wrap'), {
        onSelectPlace: (place, dest) => {
          openPlaceDetailModal({
            dest: dest || placesService.getDestinationById(place.destinationId),
            place,
            onAddToItinerary: () => openAddPlaceModal(place),
            onFindHotels: () => onTabChange('hotels')
          });
        }
      });
    }

    const resultsWrap = body.querySelector('#pl-results-wrap');

    const renderPlaceResults = () => {
      const scheduledDays = getScheduledDayMap();
      const q = normText(filterState.placeSearch);

      let list = [...viewTrip.places];
      if (filterState.placeCategory !== 'all') {
        list = list.filter((p) => p.category === filterState.placeCategory);
      }
      if (q) {
        list = list.filter(
          (p) =>
            normText(p.nameEn).includes(q) ||
            normText(p.nameTe).includes(q) ||
            normText(p.cluster).includes(q) ||
            normText(p.category).includes(q) ||
            normText(getCategoryLabel(p.category)).includes(q) ||
            normText(p.descEn).includes(q) ||
            normText(p.descTe).includes(q)
        );
      }

      const renderEmptyState = () => {
        resultsWrap.innerHTML = `
          <div class="empty-state">
            <p style="color:var(--text-muted);margin-bottom:0.85rem;">No places found</p>
            <button type="button" class="btn btn-outline btn-sm" id="pl-clear-filters">Clear filters</button>
          </div>
        `;
        resultsWrap.querySelector('#pl-clear-filters')?.addEventListener('click', () => {
          filterState.placeSearch = '';
          filterState.placeCategory = 'all';
          const searchInput = body.querySelector('#pl-search');
          const catSelect = body.querySelector('#pl-cat');
          if (searchInput) searchInput.value = '';
          if (catSelect) catSelect.value = 'all';
          renderPlaceResults();
        });
      };

      const openPlaceDetailById = (pid) => {
        const place = viewTrip.places.find((p) => p.id === pid);
        const destObj = placesService.getDestinationById(viewTrip.toCity);
        if (!place) return;
        openPlaceDetailModal({
          dest: destObj,
          place,
          onAddToItinerary: () => (isBrowsing && opts.onPickPlace ? opts.onPickPlace(place) : openAddPlaceModal(place)),
          onFindHotels: () => onTabChange('hotels')
        });
      };

      if (filterState.placeViewMode === 'map') {
        if (list.length === 0) {
          const prevPlMap = resultsWrap.querySelector('#pl-map-panel');
          if (prevPlMap) destroyLeafletMap(prevPlMap);
          renderEmptyState();
          return;
        }
        resultsWrap.innerHTML = `<div class="rm-map-panel" id="pl-map-panel"></div>`;
        const mapPanel = resultsWrap.querySelector('#pl-map-panel');
        const destObj = placesService.getDestinationById(viewTrip.toCity);
        const mapItems = list
          .map((pl) => {
            const c = resolveCoords(pl, destObj);
            if (!c) return null;
            const gallery = Array.isArray(pl.images) && pl.images.length ? pl.images : [pl.imageUrl].filter(Boolean);
            const rv = getReviewSummary('place', pl.id, pl.nameEn);
            return {
              id: pl.id,
              name: pickLocalized(pl),
              photo: gallery[0] || pl.imageUrl || '',
              ratingLabel: `★ ${rv.average.toFixed(1)} (${rv.count})`,
              subtitle: getCategoryLabel(pl.category),
              lat: c.lat,
              lng: c.lng
            };
          })
          .filter(Boolean);
        mountLeafletMap(mapPanel, {
          items: mapItems,
          markerType: 'place',
          cluster: true,
          showSearch: true,
          onViewDetails: openPlaceDetailById,
          onAddToItinerary: (pid) => {
            const pl = viewTrip.places.find((p) => p.id === pid);
            if (!pl) return;
            if (isBrowsing && opts.onPickPlace) opts.onPickPlace(pl);
            else openAddPlaceModal(pl);
          }
        });
        return;
      }

      const prevPlMap = resultsWrap.querySelector('#pl-map-panel');
      if (prevPlMap) destroyLeafletMap(prevPlMap);

      if (list.length === 0) {
        renderEmptyState();
        return;
      }

      resultsWrap.innerHTML = `
      <div class="places-grid">
        ${list
          .map((pl) => {
            const catLabel = getCategoryLabel(pl.category);
            const timeKey = (pl.bestTime || '').toLowerCase();
            const bestTimeLabel = t(`itinerary.${timeKey}`) === `itinerary.${timeKey}` ? pl.bestTime : t(`itinerary.${timeKey}`);
            const scheduledDay = scheduledDays.get(pl.id);
            const cachedPhotos = getCachedPlacePhotos({
              wikiTitle: pl.wikiTitle || pl.nameEn,
              placeName: pl.nameEn,
              cityName: viewDest?.nameEn || pl.destinationId || ''
            });
            const placePhotos = cachedPhotos ? cachedPhotos.photos : null;
            const firstPhoto = placePhotos?.[0] || null;
            const photoCount = placePhotos ? placePhotos.length : 0;
            const rvSummary = getReviewSummary('place', pl.id, pl.nameEn);
            const showMatch = hasInterests && typeof pl.matchPercent === 'number';
            const mediaHtml = firstPhoto
              ? renderImageBox({
                  src: firstPhoto.url,
                  alt: firstPhoto.title || pickLocalized(pl),
                  className: 'place-card-img',
                  fallbackIcon: 'camera',
                  label: 'No photo available'
                })
              : `<div class="rm-img-box is-fallback place-card-img">
                   <div class="rm-img-fallback">
                     ${icon('camera', 26)}
                     <span>${placePhotos === null ? 'Loading photo…' : 'No photo available'}</span>
                   </div>
                 </div>`;

            return `
          <article class="card card-hover place-card" data-place-card-id="${escapeHtml(pl.id)}">
            <div style="position:relative;" data-place-media-slot="${escapeHtml(pl.id)}">
              ${mediaHtml}
              <div style="position:absolute;top:0.65rem;left:0.65rem;display:flex;gap:0.35rem;flex-wrap:wrap;">
                ${showMatch ? `<span class="badge" style="background:#EA580C;color:#FFFFFF;">${t('places.matchLabel', { pct: pl.matchPercent })}</span>` : ''}
                <span class="badge" style="background:rgba(15,23,42,0.82);color:#FFF;" data-rating-badge="place:${pl.id}">★ ${rvSummary.average.toFixed(1)} (${rvSummary.count})</span>
                ${scheduledDay ? `<span class="badge" style="background:#059669;color:#FFF;">${icon('check', 12)} ${t('places.inItinerary', { day: scheduledDay })}</span>` : ''}
              </div>
              ${
                photoCount > 0
                  ? `<span class="hotel-photo-count-badge" data-place-count-badge="${escapeHtml(pl.id)}" title="${photoCount} photos">
                       ${icon('camera', 12)} ${photoCount}
                     </span>`
                  : `<span class="hotel-photo-count-badge" data-place-count-badge="${escapeHtml(pl.id)}" hidden></span>`
              }
            </div>
            <div class="place-card-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;">
                <h3 style="font-size:1.03rem;">${pickLocalized(pl)}</h3>
                <span class="badge badge-page">${catLabel}</span>
              </div>
              <div class="photo-credit-bar photo-credit-card" data-place-credit="${escapeHtml(pl.id)}" ${firstPhoto ? '' : 'hidden'}>
                ${firstPhoto ? renderCardCreditHtml(firstPhoto) : ''}
              </div>
              <p style="font-size:0.85rem;color:var(--text-secondary);flex:1;">
                ${pickLocalized(pl, 'descEn', 'descTe')}
              </p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.35rem;font-size:0.8rem;color:var(--text-muted);margin-top:0.25rem;">
                <span>${t('places.bestTime')}: <strong>${bestTimeLabel}</strong></span>
                <span>${t('places.duration')}: <strong>${pl.durationHours} ${t('common.hrs')}</strong></span>
                <span>${t('places.entryFee')}: <strong>${pl.entryFeeInr > 0 ? formatINR(pl.entryFeeInr) : t('common.free')}</strong></span>
                <span>${pl.cluster}</span>
              </div>
              <div class="place-card-footer" style="gap:0.45rem;">
                <button type="button" class="btn btn-outline btn-sm" style="flex:1;" data-place-details="${pl.id}">
                  View Details
                </button>
                <button type="button" class="btn btn-page btn-sm" style="flex:1.25;" data-add-place="${pl.id}">
                  ${icon('plus', 15)} ${t('places.addToItinerary')}
                </button>
              </div>
            </div>
          </article>
        `;
          })
          .join('')}
      </div>
    `;

      resultsWrap.querySelectorAll('[data-place-details]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openPlaceDetailById(btn.getAttribute('data-place-details'));
        });
      });

      resultsWrap.querySelectorAll('.place-card').forEach((card) => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', (e) => {
          if (e.target.closest('button') || e.target.closest('a')) return;
          const btn = card.querySelector('[data-place-details]');
          btn?.click();
        });
      });

      // Hydrate uncached place cards with exact Wikimedia photos
      list.forEach((pl) => {
        const cached = getCachedPlacePhotos({
          wikiTitle: pl.wikiTitle || pl.nameEn,
          placeName: pl.nameEn,
          cityName: viewDest?.nameEn || pl.destinationId || ''
        });
        if (cached) return;
        fetchPhotosForPlace(pl, viewDest, 12).then((res) => {
          if (!resultsWrap.isConnected) return;
          const slot = resultsWrap.querySelector(`[data-place-media-slot="${pl.id}"]`);
          if (!slot) return;
          const imgBox = slot.querySelector('.place-card-img');
          const badge = slot.querySelector(`[data-place-count-badge="${pl.id}"]`);
          const creditEl = resultsWrap.querySelector(`[data-place-credit="${pl.id}"]`);
          const photos = Array.isArray(res?.photos) ? res.photos : [];
          if (photos.length > 0) {
            const first = photos[0];
            if (imgBox) {
              imgBox.classList.remove('is-fallback');
              imgBox.innerHTML = `
                <img src="${escapeHtml(first.url)}" alt="${escapeHtml(first.title || pickLocalized(pl))}" loading="lazy" onerror="this.parentElement.classList.add('is-fallback')" />
                <div class="rm-img-fallback">${icon('camera', 26)}<span>No photo available</span></div>
              `;
            }
            if (badge) {
              badge.hidden = false;
              badge.title = `${photos.length} photos`;
              badge.innerHTML = `${icon('camera', 12)} ${photos.length}`;
            }
            if (creditEl) {
              creditEl.hidden = false;
              creditEl.innerHTML = renderCardCreditHtml(first);
            }
          } else {
            if (imgBox) {
              const span = imgBox.querySelector('.rm-img-fallback span');
              if (span) span.textContent = 'No photo available';
            }
            if (badge) badge.hidden = true;
            if (creditEl) creditEl.hidden = true;
          }
        });
      });

      resultsWrap.querySelectorAll('[data-add-place]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = btn.getAttribute('data-add-place');
          const place = viewTrip.places.find((p) => p.id === pid);
          if (!place) return;
          if (isBrowsing && opts.onPickPlace) opts.onPickPlace(place);
          else openAddPlaceModal(place);
        });
      });
    };

    renderPlaceResults();

    body.querySelector('#pl-search').addEventListener('input', (e) => {
      filterState.placeSearch = e.target.value;
      renderPlaceResults();
    });

    body.querySelector('#pl-cat').addEventListener('change', (e) => {
      filterState.placeCategory = e.target.value;
      renderPlaceResults();
    });

    body.querySelectorAll('[data-pl-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-pl-view');
        if (filterState.placeViewMode === mode) return;
        filterState.placeViewMode = mode;
        body.querySelectorAll('[data-pl-view]').forEach((b) =>
          b.classList.toggle('active', b.getAttribute('data-pl-view') === mode)
        );
        renderPlaceResults();
      });
    });
  }

  function openAddPlaceModal(place) {
    const existing = document.getElementById('rm-add-place-modal');
    if (existing) existing.remove();

    ensureTripItinerary(trip);

    const defaultSlot = ['morning', 'afternoon', 'evening', 'night'].includes((place.bestTime || '').toLowerCase())
      ? place.bestTime.toLowerCase()
      : 'afternoon';

    const modal = document.createElement('div');
    modal.id = 'rm-add-place-modal';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="modal-dialog" style="max-width:440px;">
        <div class="modal-header">
          <h3 style="font-size:1.1rem;">${pickLocalized(place)}</h3>
          <button type="button" class="btn btn-ghost btn-icon" id="ap-close" aria-label="${t('common.close')}">${icon('close', 18)}</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:0.9rem;">
          <div class="form-group">
            <label class="form-label" for="ap-day">${t('places.chooseDayPrompt')}</label>
            <select id="ap-day" class="form-control">
              ${trip.itinerary
                .map((d) => `<option value="${d.dayNumber}">${t('itinerary.dayHeading', { n: d.dayNumber })} (${formatDate(d.date)})</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="ap-slot">${t('places.slotLabel')}</label>
            <select id="ap-slot" class="form-control">
              <option value="morning" ${defaultSlot === 'morning' ? 'selected' : ''}>${t('itinerary.morning')}</option>
              <option value="afternoon" ${defaultSlot === 'afternoon' ? 'selected' : ''}>${t('itinerary.afternoon')}</option>
              <option value="evening" ${defaultSlot === 'evening' ? 'selected' : ''}>${t('itinerary.evening')}</option>
              <option value="night" ${defaultSlot === 'night' ? 'selected' : ''}>${t('itinerary.night')}</option>
            </select>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:0.6rem;margin-top:0.4rem;">
            <button type="button" class="btn btn-outline" id="ap-cancel">${t('common.cancel')}</button>
            <button type="button" class="btn btn-accent" id="ap-confirm">${t('places.addToItinerary')}</button>
          </div>
        </div>
      </div>
    `;

    const close = () => modal.remove();
    modal.querySelector('#ap-close').addEventListener('click', close);
    modal.querySelector('#ap-cancel').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });

    modal.querySelector('#ap-confirm').addEventListener('click', () => {
      const dayNum = Number(modal.querySelector('#ap-day').value);
      const slotName = modal.querySelector('#ap-slot').value;
      const dayObj = trip.itinerary.find((d) => d.dayNumber === dayNum) || trip.itinerary[0];
      if (dayObj) {
        dayObj.slots = dayObj.slots || { morning: [], afternoon: [], evening: [], night: [] };
        if (!Array.isArray(dayObj.slots[slotName])) dayObj.slots[slotName] = [];
        dayObj.slots[slotName].push({
          id: `act_${Math.random().toString(36).slice(2, 9)}`,
          kind: 'place',
          placeId: place.id,
          titleEn: place.nameEn,
          titleTe: place.nameTe,
          descEn: `${place.cluster} • ~${place.durationHours}h`,
          descTe: `${place.cluster} • ~${place.durationHours} గం.`,
          durationHours: place.durationHours,
          entryFeeInr: place.entryFeeInr,
          cluster: place.cluster
        });
        updateTripAndRefresh(true);
        showToast(t('places.addedToDay', { day: dayNum }), 'success');
      }
      close();
    });

    document.body.appendChild(modal);
  }

  function openCustomActivityModal() {
    const existing = document.getElementById('rm-custom-act-modal');
    if (existing) existing.remove();

    ensureTripItinerary(trip);

    const modal = document.createElement('div');
    modal.id = 'rm-custom-act-modal';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="modal-dialog" style="max-width:460px;">
        <div class="modal-header">
          <h3 style="font-size:1.1rem;">${t('itinerary.addCustomBtn')}</h3>
          <button type="button" class="btn btn-ghost btn-icon" id="ca-close" aria-label="${t('common.close')}">${icon('close', 18)}</button>
        </div>
        <form id="ca-form" novalidate class="modal-body" style="display:flex;flex-direction:column;gap:0.9rem;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
            <div class="form-group">
              <label class="form-label" for="ca-day">${t('places.chooseDayPrompt')}</label>
              <select id="ca-day" class="form-control">
                ${trip.itinerary
                  .map((d) => `<option value="${d.dayNumber}">${t('itinerary.dayHeading', { n: d.dayNumber })}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="ca-slot">${t('places.slotLabel')}</label>
              <select id="ca-slot" class="form-control">
                <option value="morning">${t('itinerary.morning')}</option>
                <option value="afternoon" selected>${t('itinerary.afternoon')}</option>
                <option value="evening">${t('itinerary.evening')}</option>
                <option value="night">${t('itinerary.night')}</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="ca-title">${t('itinerary.customTitle')}</label>
            <input id="ca-title" type="text" class="form-control" placeholder="${t('itinerary.customTitlePlaceholder')}" />
            <span class="form-error" id="err-ca-title"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="ca-notes">${t('itinerary.customNotes')}</label>
            <input id="ca-notes" type="text" class="form-control" />
          </div>
          <div class="form-group">
            <label class="form-label" for="ca-fee">${t('itinerary.customFee')}</label>
            <input id="ca-fee" type="number" min="0" step="50" class="form-control" value="0" />
          </div>
          <div style="display:flex;justify-content:flex-end;gap:0.6rem;margin-top:0.25rem;">
            <button type="button" class="btn btn-outline" id="ca-cancel">${t('common.cancel')}</button>
            <button type="submit" class="btn btn-accent">${icon('plus', 15)} ${t('itinerary.addCustomBtn')}</button>
          </div>
        </form>
      </div>
    `;

    const close = () => modal.remove();
    modal.querySelector('#ca-close').addEventListener('click', close);
    modal.querySelector('#ca-cancel').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });

    modal.querySelector('#ca-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = modal.querySelector('#ca-title').value.trim();
      const notes = modal.querySelector('#ca-notes').value.trim();
      const fee = Math.max(0, Number(modal.querySelector('#ca-fee').value) || 0);
      const dayNum = Number(modal.querySelector('#ca-day').value);
      const slotName = modal.querySelector('#ca-slot').value;

      if (!title) {
        modal.querySelector('#err-ca-title').textContent = t('itinerary.errTitleRequired');
        return;
      }

      const dayObj = trip.itinerary.find((d) => d.dayNumber === dayNum) || trip.itinerary[0];
      if (dayObj) {
        dayObj.slots = dayObj.slots || { morning: [], afternoon: [], evening: [], night: [] };
        if (!Array.isArray(dayObj.slots[slotName])) dayObj.slots[slotName] = [];
        dayObj.slots[slotName].push({
          id: `act_${Math.random().toString(36).slice(2, 9)}`,
          kind: 'place',
          placeId: null,
          titleEn: title,
          titleTe: title,
          descEn: notes || 'Custom activity',
          descTe: notes || 'కస్టమ్ కార్యక్రమం',
          durationHours: 1.5,
          entryFeeInr: fee,
          cluster: ''
        });
        updateTripAndRefresh(true);
        showToast(t('places.addedToDay', { day: dayNum }), 'success');
      }
      close();
    });

    document.body.appendChild(modal);
  }

  // =========================================================================
  // TAB D: DAY-WISE ITINERARY
  // =========================================================================
  function renderItineraryTab(body) {
    ensureTripItinerary(trip);
    const destObj = placesService.getDestinationById(trip.toCity);
    const hasAnyActivity = trip.itinerary.some((d) =>
      Object.values(d.slots || {}).some((arr) => Array.isArray(arr) && arr.length > 0)
    );
    const slotMeta = [
      { key: 'morning', label: t('itinerary.morning'), iconName: 'sun' },
      { key: 'afternoon', label: t('itinerary.afternoon'), iconName: 'compass' },
      { key: 'evening', label: t('itinerary.evening'), iconName: 'sparkles' },
      { key: 'night', label: t('itinerary.night'), iconName: 'moon' }
    ];

    body.innerHTML = `
      <div class="section-header">
        <div>
          <h2 style="font-size:1.3rem;">${t('itinerary.title')}</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;">${t('itinerary.subtitle')}</p>
        </div>
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;" class="no-print">
          <button type="button" class="btn btn-outline btn-sm" id="itin-add-place-btn">
            ${icon('mapPin', 15)} ${t('itinerary.addPlaceBtn')}
          </button>
          <button type="button" class="btn btn-outline btn-sm" id="itin-add-custom-btn">
            ${icon('plus', 15)} ${t('itinerary.addCustomBtn')}
          </button>
          <button type="button" class="btn btn-page btn-sm" id="itin-print-btn">
            ${icon('printer', 15)} ${t('itinerary.printBtn')}
          </button>
        </div>
      </div>

      <div class="card rm-itin-map-card no-print">
        <div class="rm-itin-map-head">
          <strong style="display:inline-flex;align-items:center;gap:0.4rem;font-size:0.98rem;">
            ${icon('map', 16)} ${escapeHtml(t('map.routeMapTitle'))}
          </strong>
          <div class="rm-itin-map-controls">
            <select id="itin-map-day" class="form-control" style="width:auto;min-width:130px;padding:0.35rem 0.65rem;">
              ${trip.itinerary
                .map((d) => `<option value="${d.dayNumber}" ${Number(filterState.itinMapDay) === d.dayNumber ? 'selected' : ''}>${t('itinerary.dayHeading', { n: d.dayNumber })}</option>`)
                .join('')}
            </select>
            <button type="button" class="btn ${filterState.itinMapOpen ? 'btn-page' : 'btn-outline'} btn-sm" id="itin-map-toggle">
              ${icon('map', 14)} ${filterState.itinMapOpen ? t('map.hideMap') : t('map.showMap')}
            </button>
          </div>
        </div>
        <div class="rm-map-panel rm-map-panel-sm" id="itin-map-panel" ${filterState.itinMapOpen ? '' : 'hidden'}></div>
      </div>

      ${
        !hasAnyActivity
          ? `
        <div class="card no-print" style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;padding:1rem 1.25rem;margin-bottom:1rem;">
          <div>
            <strong style="font-size:0.98rem;">Your itinerary is empty</strong>
            <p style="font-size:0.86rem;color:var(--text-muted);margin-top:0.15rem;">Start by adding places to Day 1 – Day ${trip.itinerary.length}.</p>
          </div>
          <button type="button" class="btn btn-accent btn-sm" id="itin-empty-add-places">
            ${icon('plus', 15)} Add places
          </button>
        </div>
      `
          : ''
      }

      <div class="itinerary-days">
        ${trip.itinerary
          .map(
            (day, dIdx) => `
          <article class="card day-card">
            <div class="day-header">
              <div style="display:flex;align-items:center;gap:0.6rem;">
                <span class="badge badge-violet" style="font-size:0.85rem;padding:0.35rem 0.75rem;">
                  ${t('itinerary.dayHeading', { n: day.dayNumber })}
                </span>
                <strong>${formatDate(day.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
              </div>
              <span style="font-size:0.82rem;color:var(--text-muted);">
                ${t('itinerary.activitiesCount', { n: Object.values(day.slots).flat().length })}
              </span>
            </div>

            <div class="slots-grid">
              ${slotMeta
                .map((sl) => {
                  const items = day.slots[sl.key] || [];
                  return `
                  <div class="slot-box" data-drop-day="${dIdx}" data-drop-slot="${sl.key}">
                    <div class="slot-title">${icon(sl.iconName, 15)} ${sl.label}</div>
                    ${
                      items.length === 0
                        ? `<p style="font-size:0.82rem;color:var(--text-muted);padding:0.35rem 0;">${t('itinerary.emptySlot')}</p>`
                        : items
                            .map((item, iIdx) => {
                              const linkedPlace = item.placeId ? (trip.places || []).find((p) => p.id === item.placeId) : null;
                              const cachedItin = linkedPlace
                                ? getCachedPlacePhotos({
                                    wikiTitle: linkedPlace.wikiTitle || linkedPlace.nameEn,
                                    placeName: linkedPlace.nameEn,
                                    cityName: destObj?.nameEn || linkedPlace.destinationId || ''
                                  })
                                : null;
                              const heroSrc = cachedItin?.photos?.[0]?.url || '';
                              const itemTitle = pickLocalized(item, 'titleEn', 'titleTe');
                              return `
                          <div class="itinerary-item" draggable="true" data-drag-day="${dIdx}" data-drag-slot="${sl.key}" data-drag-idx="${iIdx}">
                            ${
                              heroSrc
                                ? renderImageBox({
                                    src: heroSrc,
                                    alt: itemTitle,
                                    className: 'itinerary-item-thumb',
                                    fallbackIcon: 'mapPin',
                                    label: itemTitle
                                  })
                                : ''
                            }
                            <div style="flex:1;min-width:0;">
                              <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
                                <strong style="font-size:0.9rem;">${escapeHtml(itemTitle)}</strong>
                                ${item.entryFeeInr > 0 ? `<span class="badge badge-orange">${formatINR(item.entryFeeInr)}</span>` : ''}
                              </div>
                              <p style="font-size:0.79rem;color:var(--text-muted);margin-top:0.15rem;">
                                ${escapeHtml(pickLocalized(item, 'descEn', 'descTe'))}
                              </p>
                            </div>
                            <div class="itinerary-item-actions no-print">
                              <button type="button" class="btn btn-ghost btn-icon" data-move-up="${dIdx}:${sl.key}:${iIdx}" title="${t('itinerary.moveUp')}" ${iIdx === 0 ? 'disabled' : ''}>
                                ${icon('arrowUp', 14)}
                              </button>
                              <button type="button" class="btn btn-ghost btn-icon" data-move-down="${dIdx}:${sl.key}:${iIdx}" title="${t('itinerary.moveDown')}" ${iIdx === items.length - 1 ? 'disabled' : ''}>
                                ${icon('arrowDown', 14)}
                              </button>
                              <button type="button" class="btn btn-ghost btn-icon" style="color:var(--color-danger);" data-remove-act="${dIdx}:${sl.key}:${iIdx}" title="${t('itinerary.remove')}">
                                ${icon('trash', 14)}
                              </button>
                            </div>
                          </div>
                        `;
                            })
                            .join('')
                    }
                  </div>
                `;
                })
                .join('')}
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;

    body.querySelector('#itin-print-btn').addEventListener('click', () => window.print());
    body.querySelector('#itin-add-place-btn').addEventListener('click', () => onTabChange('places'));
    body.querySelector('#itin-empty-add-places')?.addEventListener('click', () => onTabChange('places'));
    body.querySelector('#itin-add-custom-btn').addEventListener('click', () => openCustomActivityModal());

    const itinMapPanel = body.querySelector('#itin-map-panel');
    const itinMapSelect = body.querySelector('#itin-map-day');
    const itinMapToggle = body.querySelector('#itin-map-toggle');

    const renderItineraryMap = () => {
      if (!itinMapPanel) return;
      if (!filterState.itinMapOpen) {
        destroyLeafletMap(itinMapPanel);
        itinMapPanel.hidden = true;
        return;
      }
      itinMapPanel.hidden = false;
      const dayNum = Number(filterState.itinMapDay) || trip.itinerary[0]?.dayNumber || 1;
      const dayObj = trip.itinerary.find((d) => d.dayNumber === dayNum) || trip.itinerary[0];
      const destObj = placesService.getDestinationById(trip.toCity);
      const slotOrder = ['morning', 'afternoon', 'evening', 'night'];
      const stops = [];
      if (dayObj && dayObj.slots) {
        slotOrder.forEach((slotKey) => {
          (dayObj.slots[slotKey] || []).forEach((act) => {
            if (!act.placeId) return;
            const pl = (trip.places || []).find((p) => p.id === act.placeId);
            if (!pl) return;
            const c = resolveCoords(pl, destObj);
            if (!c) return;
            const rv = getReviewSummary('place', pl.id, pl.nameEn);
            const gallery = Array.isArray(pl.images) && pl.images.length ? pl.images : [pl.imageUrl].filter(Boolean);
            stops.push({
              id: pl.id,
              name: pickLocalized(pl),
              photo: gallery[0] || pl.imageUrl || '',
              ratingLabel: `★ ${rv.average.toFixed(1)} (${rv.count})`,
              subtitle: t(`itinerary.${slotKey}`),
              lat: c.lat,
              lng: c.lng
            });
          });
        });
      }
      mountLeafletMap(itinMapPanel, {
        items: stops,
        markerType: 'itinerary',
        numbered: true,
        showRoute: true,
        routeColor: '#7C3AED',
        cluster: false,
        showSearch: true,
        onViewDetails: (pid) => {
          const pl = (trip.places || []).find((p) => p.id === pid);
          if (!pl) return;
          openPlaceDetailModal({
            dest: destObj,
            place: pl,
            onAddToItinerary: () => openAddPlaceModal(pl),
            onFindHotels: () => onTabChange('hotels')
          });
        },
        onAddToItinerary: (pid) => {
          const pl = (trip.places || []).find((p) => p.id === pid);
          if (pl) openAddPlaceModal(pl);
        }
      });
    };

    if (filterState.itinMapOpen) {
      renderItineraryMap();
    }

    itinMapToggle?.addEventListener('click', () => {
      filterState.itinMapOpen = !filterState.itinMapOpen;
      itinMapToggle.classList.toggle('btn-page', filterState.itinMapOpen);
      itinMapToggle.classList.toggle('btn-outline', !filterState.itinMapOpen);
      itinMapToggle.innerHTML = `${icon('map', 14)} ${filterState.itinMapOpen ? t('map.hideMap') : t('map.showMap')}`;
      renderItineraryMap();
    });

    itinMapSelect?.addEventListener('change', (e) => {
      filterState.itinMapDay = Number(e.target.value) || 1;
      if (filterState.itinMapOpen) renderItineraryMap();
    });

    const moveItem = (dIdx, slot, iIdx, delta) => {
      const arr = trip.itinerary[dIdx].slots[slot];
      const target = iIdx + delta;
      if (target < 0 || target >= arr.length) return;
      [arr[iIdx], arr[target]] = [arr[target], arr[iIdx]];
      updateTripAndRefresh(true);
      showToast(t('itinerary.updatedToast'), 'info');
    };

    body.querySelectorAll('[data-move-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [d, s, i] = btn.getAttribute('data-move-up').split(':');
        moveItem(Number(d), s, Number(i), -1);
      });
    });

    body.querySelectorAll('[data-move-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [d, s, i] = btn.getAttribute('data-move-down').split(':');
        moveItem(Number(d), s, Number(i), 1);
      });
    });

    body.querySelectorAll('[data-remove-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [d, s, i] = btn.getAttribute('data-remove-act').split(':');
        trip.itinerary[Number(d)].slots[s].splice(Number(i), 1);
        updateTripAndRefresh(true);
        showToast(t('itinerary.updatedToast'), 'info');
      });
    });

    // HTML5 Drag & Drop across slots and days
    let dragPayload = null;
    body.querySelectorAll('.itinerary-item').forEach((el) => {
      el.addEventListener('dragstart', () => {
        dragPayload = {
          day: Number(el.getAttribute('data-drag-day')),
          slot: el.getAttribute('data-drag-slot'),
          idx: Number(el.getAttribute('data-drag-idx'))
        };
        el.classList.add('dragging');
      });
      el.addEventListener('dragend', () => {
        el.classList.remove('dragging');
        body.querySelectorAll('.slot-box.drag-over').forEach((b) => b.classList.remove('drag-over'));
      });
    });

    body.querySelectorAll('.slot-box').forEach((box) => {
      box.addEventListener('dragover', (e) => {
        e.preventDefault();
        box.classList.add('drag-over');
      });
      box.addEventListener('dragleave', (e) => {
        if (!box.contains(e.relatedTarget)) {
          box.classList.remove('drag-over');
        }
      });
      box.addEventListener('drop', (e) => {
        e.preventDefault();
        box.classList.remove('drag-over');
        if (!dragPayload) return;
        const targetDay = Number(box.getAttribute('data-drop-day'));
        const targetSlot = box.getAttribute('data-drop-slot');
        const [moved] = trip.itinerary[dragPayload.day].slots[dragPayload.slot].splice(dragPayload.idx, 1);
        if (moved) {
          trip.itinerary[targetDay].slots[targetSlot].push(moved);
          updateTripAndRefresh(true);
          showToast(t('itinerary.updatedToast'), 'info');
        }
        dragPayload = null;
      });
    });
  }

  // =========================================================================
  // TAB E: BUDGET & CHARTS
  // =========================================================================
  function renderBudgetTab(body) {
    const b = trip.budgetSummary;
    const rows = [
      { key: 'catFlights', amount: b.flightsCost, color: '#0F766E' },
      { key: 'catHotel', amount: b.hotelCost, color: '#14B8A6' },
      { key: 'catFood', amount: b.foodCost, color: '#F97316' },
      { key: 'catTransport', amount: b.transportCost, color: '#F59E0B' },
      { key: 'catActivities', amount: b.activitiesCost, color: '#6366F1' },
      { key: 'catMisc', amount: b.miscCost, color: '#64748B' }
    ];

    const diffAbs = formatINR(Math.abs(b.remaining));
    const targetStr = formatINR(b.targetBudget);
    const overPct = b.targetBudget > 0 ? Math.round((Math.abs(b.remaining) / b.targetBudget) * 100) : 0;
    const progressPct = b.targetBudget > 0 ? Math.min(100, Math.round((b.totalCost / b.targetBudget) * 100)) : 100;
    const savingTips = b.isOverBudget ? getBudgetSavingTips(trip, b) : [];

    body.innerHTML = `
      <div class="section-header">
        <div>
          <h2 style="font-size:1.3rem;">${t('budget.title')}</h2>
          <p style="color:var(--text-muted);font-size:0.9rem;">${t('budget.subtitle')}</p>
        </div>
      </div>

      <div class="card budget-alert-card ${b.isOverBudget ? '' : 'is-ok'}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.85rem;flex-wrap:wrap;">
          <div style="display:flex;align-items:flex-start;gap:0.75rem;flex:1;min-width:240px;">
            <span style="color:${b.isOverBudget ? 'var(--color-danger)' : 'var(--color-success)'};margin-top:2px;flex-shrink:0;">
              ${icon(b.isOverBudget ? 'alert' : 'check', 22)}
            </span>
            <div>
              <strong style="font-size:1.02rem;color:${b.isOverBudget ? 'var(--color-danger)' : 'var(--color-success)'};">
                ${b.isOverBudget ? t('budget.overTitle', { diff: diffAbs, pct: overPct }) : t('budget.withinTitle')}
              </strong>
              <p style="font-size:0.88rem;color:var(--text-secondary);margin-top:0.2rem;">
                ${b.isOverBudget ? t('budget.overWarning', { target: targetStr, diff: diffAbs }) : t('budget.withinBanner', { target: targetStr, diff: diffAbs })}
              </p>
            </div>
          </div>
          ${b.isOverBudget ? `<span class="badge badge-danger" style="font-size:0.82rem;padding:0.35rem 0.7rem;">+${diffAbs} (${overPct}%)</span>` : ''}
        </div>

        ${
          b.isOverBudget
            ? `
          <div class="budget-progress-track" aria-label="Budget usage">
            <div class="budget-progress-fill" style="width:${progressPct}%;"></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-muted);">
            <span>${t('budget.plannedLabel')}: <strong>${formatINR(b.totalCost)}</strong></span>
            <span>${t('budget.targetLabel')}: <strong>${targetStr}</strong></span>
          </div>

          <div class="budget-tips-list">
            <div style="display:flex;align-items:center;gap:0.4rem;font-size:0.86rem;font-weight:700;color:var(--text-primary);margin-top:0.25rem;">
              ${icon('sparkles', 16)} <span>${t('budget.aiTipsTitle')}</span>
            </div>
            ${
              savingTips.length > 0
                ? savingTips
                    .map(
                      (tip) => `
                  <div class="budget-tip-row">
                    <span>${t(`budget.tip_${tip.key}`, {
                      ...(tip.params || {}),
                      amount: formatINR(tip.savings)
                    })}</span>
                    <button type="button" class="btn btn-outline btn-sm" data-tip-nav="${tip.targetTab}">
                      ${t(`budget.tipAction_${tip.targetTab}`)}
                    </button>
                  </div>
                `
                    )
                    .join('')
                : `<div class="budget-tip-row"><span>${t('budget.tip_general')}</span></div>`
            }
          </div>
        `
            : ''
        }
      </div>

      <div class="budget-kpis">
        <div class="card kpi-card">
          <div class="kpi-label">${t('budget.totalCost')}</div>
          <div class="kpi-value" style="color:var(--page-accent-text);">${formatINR(b.totalCost)}</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">${t('budget.perPerson')}</div>
          <div class="kpi-value">${formatINR(b.perPerson)}</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">${t('budget.perDay')}</div>
          <div class="kpi-value">${formatINR(b.perDay)}</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">${b.isOverBudget ? t('budget.overBy') : t('budget.remaining')}</div>
          <div class="kpi-value" style="color:${b.isOverBudget ? 'var(--color-danger)' : 'var(--color-success)'};">${diffAbs}</div>
        </div>
      </div>

      <div class="charts-grid">
        <div class="card chart-card">
          <h3 style="font-size:1.05rem;margin-bottom:0.85rem;">${t('budget.donutTitle')}</h3>
          <div class="chart-canvas-wrap">
            <canvas id="budget-donut-canvas"></canvas>
          </div>
        </div>
        <div class="card chart-card">
          <h3 style="font-size:1.05rem;margin-bottom:0.85rem;">${t('budget.barTitle')}</h3>
          <div class="chart-canvas-wrap">
            <canvas id="budget-bar-canvas"></canvas>
          </div>
        </div>
      </div>

      <div class="card" style="overflow:hidden;">
        <table class="budget-breakdown-table">
          <thead>
            <tr>
              <th>${t('budget.category')}</th>
              <th>${t('budget.amount')}</th>
              <th>${t('budget.share')}</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((r) => {
                const pct = b.totalCost > 0 ? Math.round((r.amount / b.totalCost) * 100) : 0;
                return `
                <tr>
                  <td>
                    <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${r.color};margin-right:0.5rem;"></span>
                    ${t(`budget.${r.key}`)}
                  </td>
                  <td><strong>${formatINR(r.amount)}</strong></td>
                  <td>${pct}%</td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    body.querySelectorAll('[data-tip-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onTabChange(btn.getAttribute('data-tip-nav'));
      });
    });

    // Render Chart.js visualizations
    if (typeof window.Chart !== 'undefined') {
      if (donutChartInstance) donutChartInstance.destroy();
      if (barChartInstance) barChartInstance.destroy();

      const textColor = state.theme === 'dark' ? '#CBD5E1' : '#334155';
      const gridColor = state.theme === 'dark' ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)';

      const donutCtx = body.querySelector('#budget-donut-canvas').getContext('2d');
      donutChartInstance = new window.Chart(donutCtx, {
        type: 'doughnut',
        data: {
          labels: rows.map((r) => t(`budget.${r.key}`)),
          datasets: [
            {
              data: rows.map((r) => r.amount),
              backgroundColor: rows.map((r) => r.color),
              borderWidth: 2,
              borderColor: state.theme === 'dark' ? '#111827' : '#FFFFFF'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: textColor, boxWidth: 12, padding: 12 }
            }
          }
        }
      });

      const barCtx = body.querySelector('#budget-bar-canvas').getContext('2d');
      barChartInstance = new window.Chart(barCtx, {
        type: 'bar',
        data: {
          labels: [t('budget.targetLabel'), t('budget.plannedLabel')],
          datasets: [
            {
              label: 'INR',
              data: [b.targetBudget, b.totalCost],
              backgroundColor: ['#0F766E', b.isOverBudget ? '#EF4444' : '#F97316'],
              borderRadius: 8,
              barThickness: 56
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: {
                color: textColor,
                callback: (val) => `₹${Number(val).toLocaleString('en-IN')}`
              },
              grid: { color: gridColor }
            }
          }
        }
      });
    }
  }

  // =========================================================================
  // BROWSE MODE (no active trip)
  // =========================================================================
  function renderBrowseDestBar(target, onSelectDest) {
    const allDests = placesService.getDestinations();
    const indiaCount = allDests.filter((d) => d.region !== 'international').length;
    const intlCount = allDests.filter((d) => d.region === 'international').length;

    target.innerHTML = `
      <div class="browse-dest-bar">
        <div class="browse-dest-controls">
          <div class="dest-region-tabs" role="tablist">
            <button type="button" class="dest-region-tab ${browseState.region === 'india' ? 'active' : ''}" data-br-region="india">
              ${t('home.tabIndia')} (${indiaCount})
            </button>
            <button type="button" class="dest-region-tab ${browseState.region === 'international' ? 'active' : ''}" data-br-region="international">
              ${t('home.tabInternational')} (${intlCount})
            </button>
          </div>
          <input type="search" id="br-dest-search" class="form-control" style="max-width:260px;"
            placeholder="${t('dashboard.browseSearchDest')}" value="${escapeHtml(browseState.search)}" />
        </div>
        <div class="browse-dest-chips" id="br-dest-chips"></div>
      </div>
    `;

    const chipsWrap = target.querySelector('#br-dest-chips');
    const drawChips = () => {
      const q = normText(browseState.search);
      const filtered = allDests.filter((d) => {
        if (!q) {
          const isIntl = d.region === 'international';
          return browseState.region === 'international' ? isIntl : !isIntl;
        }
        return (
          normText(d.nameEn).includes(q) ||
          normText(d.nameTe).includes(q) ||
          normText(d.stateEn).includes(q) ||
          normText(d.stateTe).includes(q) ||
          normText(d.id).includes(q)
        );
      });
      chipsWrap.innerHTML = filtered.length
        ? filtered
            .map(
              (d) => `<button type="button" class="browse-dest-chip ${browseState.destId === d.id ? 'active' : ''}" data-br-dest="${d.id}">${escapeHtml(pickLocalized(d))}</button>`
            )
            .join('')
        : `<span style="font-size:0.84rem;color:var(--text-muted);">${t('common.noResults')}</span>`;

      chipsWrap.querySelectorAll('[data-br-dest]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pickedId = btn.getAttribute('data-br-dest');
          const picked = allDests.find((d) => d.id === pickedId);
          browseState.destId = pickedId;
          browseState.toCity = pickedId;
          if (picked) {
            browseState.region = picked.region === 'international' ? 'international' : 'india';
            target.querySelectorAll('[data-br-region]').forEach((b) =>
              b.classList.toggle('active', b.getAttribute('data-br-region') === browseState.region)
            );
          }
          drawChips();
          onSelectDest(browseState.destId);
        });
      });
    };

    target.querySelectorAll('[data-br-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        browseState.region = btn.getAttribute('data-br-region');
        target.querySelectorAll('[data-br-region]').forEach((b) =>
          b.classList.toggle('active', b.getAttribute('data-br-region') === browseState.region)
        );
        const first = allDests.find((d) =>
          browseState.region === 'international' ? d.region === 'international' : d.region !== 'international'
        );
        if (first) {
          browseState.destId = first.id;
          browseState.toCity = first.id;
          onSelectDest(first.id);
        }
        drawChips();
      });
    });

    target.querySelector('#br-dest-search').addEventListener('input', (e) => {
      browseState.search = e.target.value;
      drawChips();
    });

    drawChips();
  }

  function renderBrowseFlightsTab(body) {
    const origins = placesService.getOrigins();
    const dests = placesService.getDestinations();
    const indiaDests = dests.filter((d) => d.region !== 'international');
    const intlDests = dests.filter((d) => d.region === 'international');

    body.innerHTML = `
      <div class="filter-bar" style="margin-bottom:1.15rem;">
        <div class="filter-item">
          <label class="form-label" for="br-from">${t('dashboard.browseFrom')}</label>
          <select id="br-from" class="form-control">
            ${origins.map((o) => `<option value="${o.id}" ${browseState.fromCity === o.id ? 'selected' : ''}>${escapeHtml(pickLocalized(o))}</option>`).join('')}
          </select>
        </div>
        <div class="filter-item">
          <label class="form-label" for="br-to">${t('dashboard.browseTo')}</label>
          <select id="br-to" class="form-control">
            <optgroup label="${t('home.tabIndia')}">
              ${indiaDests.map((d) => `<option value="${d.id}" ${browseState.toCity === d.id ? 'selected' : ''}>${escapeHtml(pickLocalized(d))}</option>`).join('')}
            </optgroup>
            <optgroup label="${t('home.tabInternational')}">
              ${intlDests.map((d) => `<option value="${d.id}" ${browseState.toCity === d.id ? 'selected' : ''}>${escapeHtml(pickLocalized(d))}</option>`).join('')}
            </optgroup>
          </select>
        </div>
        <div class="filter-item">
          <label class="form-label" for="br-date">${t('dashboard.browseDate')}</label>
          <input id="br-date" type="date" class="form-control" min="${todayIso(0)}" value="${escapeHtml(browseState.startDate)}" />
        </div>
      </div>
      <div id="br-flights-inner"></div>
    `;

    const inner = body.querySelector('#br-flights-inner');
    const loadFlights = async () => {
      const fromCity = browseState.fromCity;
      const toCity = browseState.toCity;
      const startDate = browseState.startDate || todayIso(7);
      const flights = await flightService.searchFlights({ fromCity, toCity, startDate });
      const viewTrip = {
        fromCity,
        toCity,
        startDate,
        endDate: addDaysIso(startDate, 3),
        daysCount: 4,
        travellers: 2,
        travelStyle: 'Comfort',
        flights,
        selectedFlightId: null
      };
      renderFlightsTab(inner, {
        viewTrip,
        isBrowsing: true,
        onPickFlight: async (fid) => {
          const draft = await createDraftTrip({ fromCity, toCity, startDate });
          draft.selectedFlightId = fid;
          draft.budgetSummary = calculateTripBudget(draft);
          trip = draft;
          setActiveTrip(draft);
          const destObj = placesService.getDestinationById(toCity);
          showToast(t('dashboard.browseDraftCreated', { dest: destObj ? pickLocalized(destObj) : toCity }), 'success');
          render();
        }
      });
    };

    body.querySelector('#br-from').addEventListener('change', (e) => {
      browseState.fromCity = e.target.value;
      loadFlights();
    });
    body.querySelector('#br-to').addEventListener('change', (e) => {
      browseState.toCity = e.target.value;
      browseState.destId = e.target.value;
      loadFlights();
    });
    body.querySelector('#br-date').addEventListener('change', (e) => {
      browseState.startDate = e.target.value;
      loadFlights();
    });

    loadFlights();
  }

  function renderBrowseHotelsTab(body) {
    body.innerHTML = `<div id="br-dest-wrap"></div><div id="br-hotels-inner"></div>`;
    const inner = body.querySelector('#br-hotels-inner');

    const loadHotels = async (destId) => {
      const hotels = await hotelService.getHotelsByDestination(destId);
      const scored = hotels.map((h) => ({ ...h, aiScore: h.aiScore || Math.round((h.reviewScore || 4) * 20) }));
      const viewTrip = {
        fromCity: browseState.fromCity,
        toCity: destId,
        startDate: browseState.startDate || todayIso(7),
        endDate: addDaysIso(browseState.startDate || todayIso(7), 3),
        daysCount: 4,
        travellers: 2,
        travelStyle: 'Comfort',
        hotels: scored,
        selectedHotelId: null,
        selectedRoomType: 'Deluxe'
      };
      renderHotelsTab(inner, {
        viewTrip,
        isBrowsing: true,
        onPickHotel: async (hotelId, roomType) => {
          const draft = await createDraftTrip({
            fromCity: browseState.fromCity,
            toCity: destId,
            startDate: browseState.startDate
          });
          draft.selectedHotelId = hotelId;
          draft.selectedRoomType = roomType || 'Deluxe';
          draft.budgetSummary = calculateTripBudget(draft);
          trip = draft;
          setActiveTrip(draft);
          const destObj = placesService.getDestinationById(destId);
          showToast(t('dashboard.browseDraftCreated', { dest: destObj ? pickLocalized(destObj) : destId }), 'success');
          render();
        }
      });
    };

    renderBrowseDestBar(body.querySelector('#br-dest-wrap'), loadHotels);
    loadHotels(browseState.destId);
  }

  function renderBrowsePlacesTab(body) {
    body.innerHTML = `<div id="br-global-search-wrap" style="margin-bottom:0.9rem;"></div><div id="br-dest-wrap"></div><div id="br-places-inner"></div>`;
    const inner = body.querySelector('#br-places-inner');
    const destWrap = body.querySelector('#br-dest-wrap');
    let lastLoadedDestId = null;

    const loadPlaces = async (destId) => {
      if (lastLoadedDestId !== destId) {
        filterState.placeCategory = 'all';
        filterState.placeSearch = '';
        lastLoadedDestId = destId;
      }
      const places = await placesService.getPlacesByDestination(destId);
      const viewTrip = {
        fromCity: browseState.fromCity,
        toCity: destId,
        startDate: browseState.startDate || todayIso(7),
        endDate: addDaysIso(browseState.startDate || todayIso(7), 3),
        daysCount: 4,
        travellers: 2,
        travelStyle: 'Comfort',
        interests: [],
        places,
        itinerary: []
      };
      renderPlacesTab(inner, {
        viewTrip,
        isBrowsing: true,
        onPickPlace: async (place) => {
          const draft = await createDraftTrip({
            fromCity: browseState.fromCity,
            toCity: destId,
            startDate: browseState.startDate
          });
          trip = draft;
          setActiveTrip(draft);
          const destObj = placesService.getDestinationById(destId);
          showToast(t('dashboard.browseDraftCreated', { dest: destObj ? pickLocalized(destObj) : destId }), 'success');
          render();
          openAddPlaceModal(place);
        }
      });
    };

    const pickPlaceGlobal = async (place, dest) => {
      const targetDestId = place.destinationId;
      browseState.destId = targetDestId;
      browseState.toCity = targetDestId;
      if (dest) {
        browseState.region = dest.region === 'international' ? 'international' : 'india';
      }
      browseState.search = '';
      renderBrowseDestBar(destWrap, loadPlaces);
      await loadPlaces(targetDestId);
      openPlaceDetailModal({
        dest: dest || placesService.getDestinationById(targetDestId),
        place,
        onAddToItinerary: async () => {
          const draft = await createDraftTrip({
            fromCity: browseState.fromCity,
            toCity: targetDestId,
            startDate: browseState.startDate
          });
          trip = draft;
          setActiveTrip(draft);
          const destObj = placesService.getDestinationById(targetDestId);
          showToast(t('dashboard.browseDraftCreated', { dest: destObj ? pickLocalized(destObj) : targetDestId }), 'success');
          render();
          openAddPlaceModal(place);
        },
        onFindHotels: () => onTabChange('hotels')
      });
    };

    renderGlobalPlaceSearch(body.querySelector('#br-global-search-wrap'), {
      onSelectPlace: pickPlaceGlobal
    });
    renderBrowseDestBar(destWrap, loadPlaces);
    loadPlaces(browseState.destId);
  }

  render();
}
