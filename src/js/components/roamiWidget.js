/**
 * Roami AI Travel Assistant Floating Widget
 * Persists across all pages, tracks active page theme & dark mode,
 * saves chat history in localStorage, supports voice input (Web Speech API),
 * quick-reply chips, typing animation, and direct trip actions.
 */

import { state, setActiveTrip } from '../state.js';
import { t, getLang, pickLocalized, formatINR } from '../i18n.js';
import { icon, escapeHtml } from './icons.js';
import { showToast } from './toast.js';
import { calculateTripBudget } from '../agents/budgetAgent.js';
import { getRoamiReply, buildGreeting } from '../services/roamiEngine.js';
import { fetchPlacePhotos, formatPhotoCredit, CHARMINAR_LOCAL_PHOTOS } from '../services/wikimediaService.js';

const HISTORY_PREFIX = 'roammind_roami_history_';
const LAST_PLACE_PREFIX = 'roammind_roami_lastplace_';
const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

let widgetState = {
  isOpen: false,
  isExpanded: false,
  isTyping: false,
  isListening: false,
  messages: [],
  suggestions: [],
  lastPlace: null,
  userKey: null,
  lang: null
};

let recognitionInstance = null;
let mountEl = null;
let navCallback = null;

function getStorageKey() {
  return `${HISTORY_PREFIX}${state.user?.id || 'guest'}`;
}

function getLastPlaceKey() {
  return `${LAST_PLACE_PREFIX}${state.user?.id || 'guest'}`;
}

function sanitizeHttpUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function sanitizeMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^images\/[a-zA-Z0-9_\-./]+$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

function sanitizeCachedCharminarPhotos(msg) {
  if (!msg || typeof msg !== 'object') return msg;
  const charminarRx = /\bcharminar\b/i;

  if (msg.gallery && charminarRx.test(msg.gallery.title || '')) {
    msg.gallery.photos = CHARMINAR_LOCAL_PHOTOS.map((p) => p.url);
    msg.gallery.photoItems = CHARMINAR_LOCAL_PHOTOS.map((p) => ({ ...p }));
    msg.gallery.fallbackPhotos = [];
    msg.gallery.sourceUrl = 'https://commons.wikimedia.org/wiki/Category:Charminar';
    msg.gallery.sourceLabel = 'Wikimedia Commons';
  }

  if (msg.guideCard && (msg.guideCard.placeId === 'hyd_1' || charminarRx.test(msg.guideCard.title || ''))) {
    const first = CHARMINAR_LOCAL_PHOTOS[0];
    msg.guideCard.photoUrl = first.url;
    msg.guideCard.photoCredit = first.credit;
    msg.guideCard.photoLicense = first.license;
    msg.guideCard.photoSourceUrl = first.sourceUrl;
    msg.guideCard.photoSourceLabel = first.sourceLabel;
    msg.guideCard.fallbackPhotos = [];
  }

  if (Array.isArray(msg.placeCards)) {
    msg.placeCards = msg.placeCards.map((card) => {
      if (card && (card.placeId === 'hyd_1' || charminarRx.test(card.title || '') || charminarRx.test(card.placeName || ''))) {
        const first = CHARMINAR_LOCAL_PHOTOS[0];
        return {
          ...card,
          photoUrl: first.url,
          photoCredit: first.credit,
          photoLicense: first.license,
          photoSourceUrl: first.sourceUrl,
          photoSourceLabel: first.sourceLabel,
          fallbackPhotos: []
        };
      }
      return card;
    });
  }

  return msg;
}

function loadLastPlace() {
  try {
    const raw = localStorage.getItem(getLastPlaceKey());
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLastPlace() {
  try {
    if (widgetState.lastPlace) {
      localStorage.setItem(getLastPlaceKey(), JSON.stringify(widgetState.lastPlace));
    } else {
      localStorage.removeItem(getLastPlaceKey());
    }
  } catch {
    // ignore storage quota errors
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-60).map(sanitizeCachedCharminarPhotos) : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(widgetState.messages.slice(-60)));
  } catch {
    // ignore storage quota errors
  }
}

function defaultSuggestions() {
  if (state.activeTrip) {
    return [
      t('roami.chipBudgetCheck'),
      t('roami.chipDay2'),
      t('roami.chipPoolHotels'),
      t('roami.chipCheapestFlight'),
      t('roami.chipReduceBudget')
    ];
  }
  const isTelugu = getLang() === 'te';
  return isTelugu
    ? ['ఉత్తమ ప్రదేశాలు', 'బీచ్ ప్రదేశాలు', 'హిల్ స్టేషన్లు', '20000 లోపు ప్రదేశాలు', 'డిసెంబర్‌లో ప్రదేశాలు']
    : ['Best places', 'Beach places', 'Hill stations', 'Places under 20000', 'Places in December'];
}

function ensureInitialized() {
  const key = getStorageKey();
  const lang = getLang();

  if (widgetState.userKey !== key) {
    widgetState.userKey = key;
    widgetState.messages = loadHistory();
    widgetState.lastPlace = loadLastPlace();
    widgetState.lang = lang;
    widgetState.suggestions = defaultSuggestions();

    if (widgetState.messages.length === 0) {
      widgetState.messages.push({
        id: `rm_${Date.now()}`,
        role: 'assistant',
        text: buildGreeting({ user: state.user, activeTrip: state.activeTrip }),
        actions: []
      });
      saveHistory();
    }
  } else if (widgetState.lang !== lang) {
    widgetState.lang = lang;
    widgetState.suggestions = defaultSuggestions();
  }
}

function addDaysIsoLocal(baseIso, offset) {
  const parts = String(baseIso || '').split('-').map(Number);
  const dt =
    parts.length === 3 && parts.every(Number.isFinite)
      ? new Date(parts[0], parts[1] - 1, parts[2] + offset)
      : new Date(Date.now() + offset * 86400000);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function ensureTripItinerary(trip) {
  if (!trip) return [];
  const baseDate = trip.startDate || addDaysIsoLocal('', 7);
  const emptySlots = () => ({ morning: [], afternoon: [], evening: [], night: [] });
  if (!Array.isArray(trip.itinerary) || trip.itinerary.length === 0) {
    trip.itinerary = Array.from({ length: 5 }, (_, i) => ({
      dayNumber: i + 1,
      date: addDaysIsoLocal(baseDate, i),
      slots: emptySlots()
    }));
    return trip.itinerary;
  }
  trip.itinerary = trip.itinerary.map((day, idx) => {
    const safeDay = day && typeof day === 'object' ? day : {};
    const rawSlots = safeDay.slots && typeof safeDay.slots === 'object' ? safeDay.slots : {};
    return {
      ...safeDay,
      dayNumber: Number(safeDay.dayNumber) > 0 ? Number(safeDay.dayNumber) : idx + 1,
      date: safeDay.date || addDaysIsoLocal(baseDate, idx),
      slots: {
        morning: Array.isArray(rawSlots.morning) ? rawSlots.morning : [],
        afternoon: Array.isArray(rawSlots.afternoon) ? rawSlots.afternoon : [],
        evening: Array.isArray(rawSlots.evening) ? rawSlots.evening : [],
        night: Array.isArray(rawSlots.night) ? rawSlots.night : []
      }
    };
  });
  return trip.itinerary;
}

function executeAction(action) {
  if (!action || !action.type) return;

  const { type, payload = {} } = action;
  const navigate = navCallback || (() => {});

  if (type === 'navigate') {
    const page = payload.page;
    if (['flights', 'hotels', 'places', 'itinerary', 'budget'].includes(page)) {
      if (state.activeTrip) {
        navigate('dashboard', page);
      } else {
        navigate('home');
      }
    } else if (['home', 'bookings', 'trips', 'profile'].includes(page)) {
      navigate(page);
    }
    showToast(t('roami.toastNavigated', { page: t(`roami.pageNames.${page}`) }), 'info');
    return;
  }

  if (type === 'select_flight' && state.activeTrip && payload.flightId) {
    const trip = state.activeTrip;
    const fl = (trip.flights || []).find((f) => f.id === payload.flightId);
    if (!fl) return;
    trip.selectedFlightId = fl.id;
    trip.budgetSummary = calculateTripBudget(trip);
    trip.updatedAt = new Date().toISOString();
    setActiveTrip(trip);
    showToast(
      t('roami.toastFlightSelected', { flight: `${fl.airline} ${fl.flightNumber} (${formatINR(fl.pricePerPerson)})` }),
      'success'
    );
    navigate('dashboard', 'flights', { resetScroll: false });
    return;
  }

  if (type === 'filter_hotels' && state.activeTrip) {
    const existing = window.__rmDashFilters || {};
    window.__rmDashFilters = {
      flightMaxPrice: '',
      flightStops: 'all',
      flightAirline: 'all',
      flightSort: 'recommended',
      hotelMaxPrice: '',
      hotelMinStars: '0',
      hotelFacility: 'all',
      hotelSort: 'recommended',
      placeCategory: 'all',
      placeSearch: '',
      ...existing,
      ...payload
    };
    showToast(t('roami.toastHotelFiltered'), 'success');
    navigate('dashboard', 'hotels');
    return;
  }

  if (type === 'open_url' && payload.url) {
    const safeUrl = sanitizeHttpUrl(payload.url);
    if (safeUrl) {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  if (type === 'view_on_map') {
    const destId = payload.destId || null;
    if (destId && state.activeTrip && state.activeTrip.toCity === destId) {
      const existing = window.__rmDashFilters || {};
      window.__rmDashFilters = {
        flightMaxPrice: '',
        flightStops: 'all',
        flightAirline: 'all',
        flightSort: 'recommended',
        hotelMaxPrice: '',
        hotelMinStars: '0',
        hotelFacility: 'all',
        hotelSort: 'recommended',
        placeCategory: 'all',
        placeSearch: '',
        ...existing,
        placeViewMode: 'map'
      };
      showToast(t('roami.toastNavigated', { page: t('roami.pageNames.places') }), 'info');
      navigate('dashboard', 'places');
      return;
    }
    const coords = payload.coords;
    const query =
      coords && Number.isFinite(Number(coords.lat)) && Number.isFinite(Number(coords.lon ?? coords.lng))
        ? `${coords.lat},${coords.lon ?? coords.lng}`
        : payload.title || '';
    if (query) {
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
      window.open(mapsUrl, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  if (type === 'hotels_here') {
    const destId = payload.destId || null;
    if (destId && state.activeTrip && state.activeTrip.toCity === destId) {
      navigate('dashboard', 'hotels');
      showToast(t('roami.toastNavigated', { page: t('roami.pageNames.hotels') }), 'info');
      return;
    }
    const queryName = payload.title || '';
    if (queryName) {
      handleSendMessage(
        getLang() === 'te' ? `${queryName} లో హోటళ్లు` : `hotels in ${queryName}`
      );
    }
    return;
  }

  if (type === 'add_card_to_itinerary') {
    if (!state.activeTrip) {
      showToast(t('roami.toastPlanTripFirst'), 'info');
      navigate('home');
      return;
    }
    const trip = state.activeTrip;
    ensureTripItinerary(trip);
    const targetDayNum = Math.min(Math.max(1, trip.itinerary.length), Math.max(1, Number(payload.day) || 1));
    const dayObj =
      trip.itinerary.find((d) => Number(d.dayNumber) === targetDayNum) ||
      trip.itinerary[0];
    if (!dayObj) return;

    dayObj.slots = dayObj.slots || { morning: [], afternoon: [], evening: [], night: [] };
    dayObj.slots.afternoon = Array.isArray(dayObj.slots.afternoon) ? dayObj.slots.afternoon : [];

    if (payload.placeData) {
      const p = payload.placeData;
      const already = trip.itinerary.some((d) =>
        Object.values(d.slots || {}).some((arr) => Array.isArray(arr) && arr.some((item) => item.placeId === p.id))
      );
      if (!already) {
        dayObj.slots.afternoon.push({
          id: `act_${Math.random().toString(36).slice(2, 9)}`,
          kind: 'place',
          placeId: p.id,
          titleEn: p.nameEn,
          titleTe: p.nameTe,
          descEn: p.descEn || '',
          descTe: p.descTe || '',
          durationHours: p.durationHours || 2,
          entryFeeInr: p.entryFeeInr || 0,
          cluster: p.cluster || ''
        });
        trip.budgetSummary = calculateTripBudget(trip);
        trip.updatedAt = new Date().toISOString();
        setActiveTrip(trip);
      }
      showToast(
        t('roami.toastPlaceAdded', { place: pickLocalized(p), day: dayObj.dayNumber || targetDayNum }),
        'success'
      );
      navigate('dashboard', 'itinerary', { resetScroll: false });
      return;
    }

    const customTitle = String(payload.title || '').trim();
    if (!customTitle) return;
    const customId = `wiki_${customTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 32)}`;
    const already = trip.itinerary.some((d) =>
      Object.values(d.slots || {}).some((arr) => Array.isArray(arr) && arr.some((item) => item.placeId === customId))
    );
    if (!already) {
      dayObj.slots.afternoon.push({
        id: `act_${Math.random().toString(36).slice(2, 9)}`,
        kind: 'custom',
        placeId: customId,
        titleEn: customTitle,
        titleTe: customTitle,
        descEn: String(payload.summary || ''),
        descTe: String(payload.summary || ''),
        durationHours: 2,
        entryFeeInr: 0,
        cluster: ''
      });
      trip.budgetSummary = calculateTripBudget(trip);
      trip.updatedAt = new Date().toISOString();
      setActiveTrip(trip);
    }
    showToast(
      t('roami.toastPlaceAdded', { place: customTitle, day: dayObj.dayNumber || targetDayNum }),
      'success'
    );
    navigate('dashboard', 'itinerary', { resetScroll: false });
    return;
  }

  if (type === 'add_place' && state.activeTrip && payload.place) {
    const trip = state.activeTrip;
    ensureTripItinerary(trip);
    const p = payload.place;
    const targetDayNum = Math.min(Math.max(1, trip.itinerary.length), Math.max(1, Number(payload.day) || 1));
    const slotKey = ['morning', 'afternoon', 'evening', 'night'].includes(payload.slot)
      ? payload.slot
      : 'afternoon';

    const dayObj =
      trip.itinerary.find((d) => Number(d.dayNumber) === targetDayNum) ||
      trip.itinerary[0];
    if (!dayObj) return;

    dayObj.slots = dayObj.slots || { morning: [], afternoon: [], evening: [], night: [] };
    dayObj.slots[slotKey] = Array.isArray(dayObj.slots[slotKey]) ? dayObj.slots[slotKey] : [];

    const already = trip.itinerary.some((d) =>
      Object.values(d.slots || {}).some((arr) => Array.isArray(arr) && arr.some((item) => item.placeId === p.id))
    );
    if (!already) {
      dayObj.slots[slotKey].push({
        id: `act_${Math.random().toString(36).slice(2, 9)}`,
        kind: 'place',
        placeId: p.id,
        titleEn: p.nameEn,
        titleTe: p.nameTe,
        descEn: p.descEn || '',
        descTe: p.descTe || '',
        durationHours: p.durationHours || 2,
        entryFeeInr: p.entryFeeInr || 0,
        cluster: p.cluster || ''
      });
      trip.budgetSummary = calculateTripBudget(trip);
      trip.updatedAt = new Date().toISOString();
      setActiveTrip(trip);
    }

    showToast(
      t('roami.toastPlaceAdded', { place: pickLocalized(p), day: dayObj.dayNumber || targetDayNum }),
      'success'
    );
    navigate('dashboard', 'itinerary', { resetScroll: false });
  }
}

async function handleSendMessage(rawText) {
  const text = String(rawText || '').trim();
  if (!text || widgetState.isTyping) return;

  widgetState.messages.push({
    id: `u_${Date.now()}`,
    role: 'user',
    text,
    actions: []
  });
  widgetState.isTyping = true;
  saveHistory();
  renderWidget();
  scrollToBottom();

  const delay = 260;
  const [reply] = await Promise.all([
    getRoamiReply(text, {
      user: state.user,
      activeTrip: state.activeTrip,
      history: widgetState.messages,
      lastPlace: widgetState.lastPlace
    }),
    new Promise((resolve) => setTimeout(resolve, delay))
  ]);

  widgetState.isTyping = false;
  if (reply.lastPlace) {
    widgetState.lastPlace = reply.lastPlace;
    saveLastPlace();
  }
  widgetState.messages.push({
    id: `a_${Date.now()}`,
    role: 'assistant',
    text: reply.text || '',
    guideCard: reply.guideCard || null,
    placeCards: Array.isArray(reply.placeCards) && reply.placeCards.length > 0 ? reply.placeCards : null,
    gallery: reply.gallery || null,
    actions: reply.actions || []
  });
  if (Array.isArray(reply.suggestions) && reply.suggestions.length > 0) {
    widgetState.suggestions = reply.suggestions;
  }
  saveHistory();
  renderWidget();
  scrollToBottom();

  // Execute auto-run actions (e.g., direct navigation, explicit "select cheapest flight", "add X to Day 2")
  (reply.actions || []).forEach((act) => {
    if (act.autoExecute) {
      executeAction(act);
    }
  });
}

function handleClearChat() {
  widgetState.messages = [
    {
      id: `rm_${Date.now()}`,
      role: 'assistant',
      text: buildGreeting({ user: state.user, activeTrip: state.activeTrip }),
      actions: []
    }
  ];
  widgetState.lastPlace = null;
  widgetState.suggestions = defaultSuggestions();
  saveLastPlace();
  saveHistory();
  showToast(t('roami.clearedToast'), 'info');
  renderWidget();
}

function toggleVoiceInput() {
  if (!SpeechRecognition) return;

  if (widgetState.isListening && recognitionInstance) {
    recognitionInstance.stop();
    return;
  }

  try {
    recognitionInstance = new SpeechRecognition();
    recognitionInstance.lang = getLang() === 'te' ? 'te-IN' : 'en-IN';
    recognitionInstance.interimResults = false;
    recognitionInstance.maxAlternatives = 1;

    recognitionInstance.onstart = () => {
      widgetState.isListening = true;
      renderWidget();
    };

    recognitionInstance.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      widgetState.isListening = false;
      renderWidget();
      if (transcript.trim()) {
        handleSendMessage(transcript.trim());
      }
    };

    recognitionInstance.onerror = () => {
      widgetState.isListening = false;
      showToast(t('roami.voiceError'), 'warning');
      renderWidget();
    };

    recognitionInstance.onend = () => {
      widgetState.isListening = false;
      renderWidget();
    };

    recognitionInstance.start();
  } catch {
    widgetState.isListening = false;
    showToast(t('roami.voiceError'), 'warning');
    renderWidget();
  }
}

function scrollToBottom() {
  if (!mountEl) return;
  const list = mountEl.querySelector('.roami-messages');
  if (list) {
    requestAnimationFrame(() => {
      list.scrollTop = list.scrollHeight;
    });
  }
}

function normalizeImgKey(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function createGalleryCardElement(gallery, msgId) {
  const card = document.createElement('div');
  card.className = 'roami-gallery-card';
  card.setAttribute('data-gallery-msg-id', msgId);

  const rawItems = Array.isArray(gallery.photoItems) && gallery.photoItems.length
    ? gallery.photoItems
    : (Array.isArray(gallery.photos) ? gallery.photos : []).map((u) => ({ url: u }));

  const validItems = rawItems
    .map((item) => ({
      ...item,
      url: sanitizeMediaUrl(typeof item === 'string' ? item : item?.url),
      sourceUrl: sanitizeHttpUrl(item?.sourceUrl || '')
    }))
    .filter((item) => item.url)
    .slice(0, 4);

  const grid = document.createElement('div');
  grid.className = `roami-gallery-grid count-${Math.min(4, Math.max(1, validItems.length))}`;

  const emptyNote = document.createElement('div');
  emptyNote.className = 'roami-gallery-empty';
  emptyNote.textContent = getLang() === 'te'
    ? 'ఫోటో అందుబాటులో లేదు.'
    : 'No photo available';
  emptyNote.hidden = validItems.length > 0;

  const creditsWrap = document.createElement('div');
  creditsWrap.className = 'roami-gallery-credits';

  const renderCredits = (items) => {
    creditsWrap.innerHTML = '';
    const uniqueCredits = [];
    const seenCreditKeys = new Set();
    items.forEach((it, idx) => {
      const text = formatPhotoCredit(it) || '';
      const srcUrl = sanitizeHttpUrl(it.sourceUrl || '');
      const key = `${text}|${srcUrl}`;
      if ((!text && !srcUrl) || seenCreditKeys.has(key)) return;
      seenCreditKeys.add(key);
      uniqueCredits.push({ idx, text, srcUrl, label: it.sourceLabel || 'Wikimedia' });
    });
    if (!uniqueCredits.length) {
      creditsWrap.hidden = true;
      return;
    }
    creditsWrap.hidden = false;
    uniqueCredits.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'roami-credit-line';
      if (c.text) {
        const span = document.createElement('span');
        span.textContent = `${c.text} `;
        row.appendChild(span);
      }
      if (c.srcUrl) {
        const a = document.createElement('a');
        a.href = c.srcUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = 'photo-credit-link';
        a.textContent = c.label;
        row.appendChild(a);
      }
      creditsWrap.appendChild(row);
    });
  };

  let activeItems = validItems.slice();

  const updateGridState = () => {
    const remaining = grid.querySelectorAll('.roami-gallery-tile').length;
    if (remaining === 0) {
      grid.hidden = true;
      emptyNote.hidden = false;
      creditsWrap.hidden = true;
    } else {
      grid.className = `roami-gallery-grid count-${Math.min(4, Math.max(1, remaining))}`;
      renderCredits(activeItems);
    }
  };

  validItems.forEach((item, idx) => {
    const tile = document.createElement('a');
    tile.className = 'roami-gallery-tile';
    tile.href = item.sourceUrl || item.url;
    tile.target = '_blank';
    tile.rel = 'noopener noreferrer';
    const creditText = formatPhotoCredit(item);
    tile.title = [item.title || gallery.title || '', creditText].filter(Boolean).join(' — ');

    const img = document.createElement('img');
    img.className = 'roami-gallery-img';
    img.src = item.url;
    img.alt = item.title || (gallery.title ? `${gallery.title} photo ${idx + 1}` : `Photo ${idx + 1}`);
    img.loading = 'lazy';
    img.decoding = 'async';

    img.addEventListener('error', () => {
      activeItems = activeItems.filter((it) => it.url !== item.url);
      tile.remove();
      updateGridState();
    });

    tile.appendChild(img);
    grid.appendChild(tile);
  });

  card.appendChild(grid);
  card.appendChild(emptyNote);
  renderCredits(activeItems);
  card.appendChild(creditsWrap);

  const safeSource = sanitizeHttpUrl(gallery.sourceUrl);
  if (safeSource) {
    const srcWrap = document.createElement('div');
    srcWrap.className = 'roami-guide-source roami-gallery-source';
    const srcLink = document.createElement('a');
    srcLink.href = safeSource;
    srcLink.target = '_blank';
    srcLink.rel = 'noopener noreferrer';
    srcLink.textContent = gallery.sourceLabel || t('roami.sourceWikipedia');
    const extIcon = document.createElement('span');
    extIcon.className = 'roami-guide-source-icon';
    extIcon.innerHTML = icon('externalLink', 12);
    srcLink.appendChild(extIcon);
    srcWrap.appendChild(srcLink);
    card.appendChild(srcWrap);
  }

  return card;
}

function createPlaceCardsElement(cards, msgId) {
  const grid = document.createElement('div');
  grid.className = 'roami-places-grid';
  grid.setAttribute('data-places-msg-id', msgId);

  (cards || []).forEach((card) => {
    const item = document.createElement('article');
    item.className = `roami-place-card ${card.kind === 'attraction' ? 'is-attraction' : 'is-destination'}`;

    // Photo header with fallback queue; switches to clean icon placeholder if all fail (never broken)
    const media = document.createElement('div');
    media.className = 'roami-place-media';

    const fallback = document.createElement('div');
    fallback.className = 'roami-place-fallback';
    fallback.innerHTML = icon('camera', 20);
    const fbLabel = document.createElement('span');
    fbLabel.textContent = getLang() === 'te' ? 'ఫోటో అందుబాటులో లేదు' : 'No photo available';
    fallback.appendChild(fbLabel);

    const creditBar = document.createElement('div');
    creditBar.className = 'photo-credit-bar photo-credit-card';
    creditBar.hidden = true;

    const applyPhoto = (photoObj) => {
      const url = sanitizeMediaUrl(photoObj?.url || '');
      if (!url) {
        media.classList.add('is-fallback');
        creditBar.hidden = true;
        return;
      }
      media.querySelector('img.roami-place-img')?.remove();
      const img = document.createElement('img');
      img.className = 'roami-place-img';
      img.src = url;
      img.alt = photoObj.title || card.title || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        img.remove();
        media.classList.add('is-fallback');
        creditBar.hidden = true;
      });
      media.classList.remove('is-fallback');
      media.insertBefore(img, media.firstChild);

      const creditText = formatPhotoCredit(photoObj);
      const srcUrl = sanitizeHttpUrl(photoObj.sourceUrl || '');
      creditBar.innerHTML = '';
      if (creditText || srcUrl) {
        if (creditText) {
          const sp = document.createElement('span');
          sp.className = 'photo-credit-text';
          sp.textContent = creditText;
          creditBar.appendChild(sp);
        }
        if (srcUrl) {
          const a = document.createElement('a');
          a.href = srcUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'photo-credit-link';
          a.textContent = photoObj.sourceLabel || 'Wikimedia';
          creditBar.appendChild(a);
        }
        creditBar.hidden = false;
      }
    };

    const safePhoto = sanitizeMediaUrl(card.photoUrl);
    if (safePhoto) {
      applyPhoto({
        url: safePhoto,
        title: card.title,
        credit: card.photoCredit || '',
        license: card.photoLicense || '',
        sourceUrl: card.photoSourceUrl || '',
        sourceLabel: card.photoSourceLabel || ''
      });
    } else {
      media.classList.add('is-fallback');
      if (card.wikiTitle || card.placeName) {
        fbLabel.textContent = getLang() === 'te' ? 'ఫోటో లోడ్ అవుతోంది…' : 'Loading photo…';
        fetchPlacePhotos({
          wikiTitle: card.wikiTitle || card.placeName,
          placeName: card.placeName || card.title,
          cityName: card.cityName || '',
          maxPhotos: 1
        }).then((res) => {
          const first = res?.photos?.[0];
          if (first) {
            applyPhoto(first);
          } else {
            fbLabel.textContent = getLang() === 'te' ? 'ఫోటో అందుబాటులో లేదు' : 'No photo available';
          }
        });
      }
    }
    media.appendChild(fallback);

    if (card.badge) {
      const badge = document.createElement('span');
      badge.className = 'roami-place-badge';
      badge.textContent = card.badge;
      media.appendChild(badge);
    }

    item.appendChild(media);

    // Body
    const body = document.createElement('div');
    body.className = 'roami-place-body';

    const titleEl = document.createElement('h4');
    titleEl.className = 'roami-place-title';
    titleEl.textContent = card.title || '';
    body.appendChild(titleEl);
    body.appendChild(creditBar);

    if (card.subtitle) {
      const subEl = document.createElement('div');
      subEl.className = 'roami-place-subtitle';
      subEl.textContent = card.subtitle;
      body.appendChild(subEl);
    }

    if (card.description) {
      const descEl = document.createElement('p');
      descEl.className = 'roami-place-desc';
      descEl.textContent = card.description;
      body.appendChild(descEl);
    }

    if (card.bestTime) {
      const btEl = document.createElement('div');
      btEl.className = 'roami-place-besttime';
      btEl.innerHTML = icon('calendar', 12);
      const btText = document.createElement('span');
      btText.textContent = `${t('roami.cardBestTime')}: ${card.bestTime}`;
      btEl.appendChild(btText);
      body.appendChild(btEl);
    }

    if (card.tellMeMoreQuery) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roami-place-more-btn';
      const label = document.createElement('span');
      label.textContent = t('roami.tellMeMore');
      btn.appendChild(label);
      const arrow = document.createElement('span');
      arrow.className = 'roami-place-more-icon';
      arrow.innerHTML = icon('arrowRight', 12);
      btn.appendChild(arrow);
      btn.addEventListener('click', () => {
        handleSendMessage(card.tellMeMoreQuery);
      });
      body.appendChild(btn);
    }

    item.appendChild(body);
    grid.appendChild(item);
  });

  return grid;
}

function createGuideCardElement(card, msgId) {
  const article = document.createElement('article');
  article.className = 'roami-guide-card';
  article.setAttribute('data-card-msg-id', msgId);

  // Responsive photo header with replacement fallback queue before hiding
  const media = document.createElement('div');
  media.className = 'roami-guide-media';

  const fallback = document.createElement('div');
  fallback.className = 'roami-guide-fallback';
  fallback.innerHTML = icon('mapPin', 24);
  const fallbackLabel = document.createElement('span');
  fallbackLabel.textContent = card.title || '';
  fallback.appendChild(fallbackLabel);

  const safePhoto = sanitizeMediaUrl(card.photoUrl);
  const guideBackups = (Array.isArray(card.fallbackPhotos) ? card.fallbackPhotos : [])
    .map((u) => sanitizeMediaUrl(u))
    .filter(Boolean);
  const usedGuideKeys = new Set(safePhoto ? [normalizeImgKey(safePhoto)] : []);

  if (safePhoto) {
    const img = document.createElement('img');
    img.className = 'roami-guide-img';
    img.src = safePhoto;
    img.alt = card.title || '';
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      while (guideBackups.length > 0) {
        const nextUrl = guideBackups.shift();
        const key = normalizeImgKey(nextUrl);
        if (key && !usedGuideKeys.has(key)) {
          usedGuideKeys.add(key);
          img.src = nextUrl;
          return;
        }
      }
      img.remove();
      media.classList.add('is-fallback');
    });
    media.appendChild(img);
  } else {
    media.classList.add('is-fallback');
  }
  media.appendChild(fallback);
  article.appendChild(media);

  // Body (all text inserted via textContent — never innerHTML)
  const body = document.createElement('div');
  body.className = 'roami-guide-body';

  if (safePhoto && (card.photoCredit || card.photoLicense || card.photoSourceUrl)) {
    const creditBar = document.createElement('div');
    creditBar.className = 'photo-credit-bar photo-credit-card';
    const creditText = formatPhotoCredit({
      credit: card.photoCredit || '',
      license: card.photoLicense || ''
    });
    if (creditText) {
      const sp = document.createElement('span');
      sp.className = 'photo-credit-text';
      sp.textContent = creditText;
      creditBar.appendChild(sp);
    }
    const safeCreditUrl = sanitizeHttpUrl(card.photoSourceUrl || card.sourceUrl || '');
    if (safeCreditUrl) {
      const a = document.createElement('a');
      a.href = safeCreditUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'photo-credit-link';
      a.textContent = card.photoSourceLabel || card.sourceLabel || 'Wikimedia Commons';
      creditBar.appendChild(a);
    }
    body.appendChild(creditBar);
  }

  const heading = document.createElement('div');
  heading.className = 'roami-guide-heading';
  const titleEl = document.createElement('h4');
  titleEl.className = 'roami-guide-title';
  titleEl.textContent = card.title || '';
  heading.appendChild(titleEl);
  if (card.subtitle) {
    const subEl = document.createElement('div');
    subEl.className = 'roami-guide-subtitle';
    subEl.textContent = card.subtitle;
    heading.appendChild(subEl);
  }
  body.appendChild(heading);

  if (card.summary) {
    const summaryEl = document.createElement('p');
    summaryEl.className = 'roami-guide-summary';
    summaryEl.textContent = card.summary;
    body.appendChild(summaryEl);
  }

  const metaRows = [];
  if (card.bestTime) {
    metaRows.push({ iconName: 'calendar', label: t('roami.cardBestTime'), value: card.bestTime });
  }
  if (Array.isArray(card.topPlaces) && card.topPlaces.length > 0) {
    metaRows.push({ iconName: 'compass', label: t('roami.cardTopPlaces'), value: card.topPlaces.join(' • ') });
  }
  if (Array.isArray(card.food) && card.food.length > 0) {
    metaRows.push({ iconName: 'utensils', label: t('roami.cardFood'), value: card.food.join(', ') });
  }
  if (card.tips) {
    metaRows.push({ iconName: 'sparkles', label: t('roami.cardTips'), value: card.tips });
  }

  if (metaRows.length > 0) {
    const metaList = document.createElement('div');
    metaList.className = 'roami-guide-meta';
    metaRows.forEach((row) => {
      const item = document.createElement('div');
      item.className = 'roami-guide-meta-row';

      const labelWrap = document.createElement('span');
      labelWrap.className = 'roami-guide-meta-label';
      labelWrap.innerHTML = icon(row.iconName, 13);
      const labelText = document.createElement('span');
      labelText.textContent = row.label;
      labelWrap.appendChild(labelText);

      const valueEl = document.createElement('span');
      valueEl.className = 'roami-guide-meta-value';
      valueEl.textContent = row.value;

      item.appendChild(labelWrap);
      item.appendChild(valueEl);
      metaList.appendChild(item);
    });
    body.appendChild(metaList);
  }

  const safeSource = sanitizeHttpUrl(card.sourceUrl);
  if (safeSource) {
    const srcWrap = document.createElement('div');
    srcWrap.className = 'roami-guide-source';
    const srcLink = document.createElement('a');
    srcLink.href = safeSource;
    srcLink.target = '_blank';
    srcLink.rel = 'noopener noreferrer';
    srcLink.textContent = card.sourceLabel || t('roami.sourceWikipedia');
    const extIcon = document.createElement('span');
    extIcon.className = 'roami-guide-source-icon';
    extIcon.innerHTML = icon('externalLink', 12);
    srcLink.appendChild(extIcon);
    srcWrap.appendChild(srcLink);
    body.appendChild(srcWrap);
  }

  // Action buttons: View on map, Add to itinerary, Hotels here
  const btnBar = document.createElement('div');
  btnBar.className = 'roami-guide-actions';

  const makeCardBtn = (iconName, labelText, onClick, isPrimary = false) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `roami-guide-btn ${isPrimary ? 'is-primary' : ''}`;
    btn.innerHTML = icon(iconName, 13);
    const span = document.createElement('span');
    span.textContent = labelText;
    btn.appendChild(span);
    btn.addEventListener('click', onClick);
    return btn;
  };

  btnBar.appendChild(
    makeCardBtn('mapPin', t('roami.cardViewOnMap'), () => {
      executeAction({
        type: 'view_on_map',
        payload: { destId: card.destId, coords: card.coords, title: card.title }
      });
    })
  );

  btnBar.appendChild(
    makeCardBtn(
      'plus',
      t('roami.cardAddToItinerary'),
      () => {
        executeAction({
          type: 'add_card_to_itinerary',
          payload: {
            destId: card.destId,
            placeData: card.placeData || null,
            title: card.title,
            summary: card.summary || '',
            day: state.activeTrip && (state.activeTrip.daysCount || 1) >= 2 ? 2 : 1
          }
        });
      },
      true
    )
  );

  btnBar.appendChild(
    makeCardBtn('hotel', t('roami.cardHotelsHere'), () => {
      executeAction({
        type: 'hotels_here',
        payload: { destId: card.destId, title: card.title }
      });
    })
  );

  body.appendChild(btnBar);
  article.appendChild(body);
  return article;
}

function renderWidget() {
  if (!mountEl) return;
  const activeThemeKey = state.route === 'dashboard' ? (state.dashboardTab || 'flights') : state.route;
  const subtitle = t('roami.subtitle');
  const prevInputVal = mountEl.querySelector('.roami-input')?.value || '';

  const messagesHtml = widgetState.messages
    .map((m) => {
      const actionsHtml =
        m.role === 'assistant' && Array.isArray(m.actions) && m.actions.length > 0
          ? `<div class="roami-actions">
              ${m.actions
                .map(
                  (a, idx) =>
                    `<button type="button" class="roami-action-btn" data-msg-id="${escapeHtml(m.id)}" data-action-idx="${idx}">${escapeHtml(a.label)} ${icon('arrowRight', 12)}</button>`
                )
                .join('')}
            </div>`
          : '';
      const hasCard = m.role === 'assistant' && m.guideCard;
      const hasPlaceCards = m.role === 'assistant' && Array.isArray(m.placeCards) && m.placeCards.length > 0;
      const hasGallery = m.role === 'assistant' && m.gallery;
      const bubbleHtml = m.text ? `<div class="roami-bubble">${escapeHtml(m.text)}</div>` : '';
      const cardSlotHtml = hasCard ? `<div class="roami-guide-slot" data-guide-msg-id="${escapeHtml(m.id)}"></div>` : '';
      const placesSlotHtml = hasPlaceCards ? `<div class="roami-places-slot" data-places-msg-id="${escapeHtml(m.id)}"></div>` : '';
      const gallerySlotHtml = hasGallery ? `<div class="roami-gallery-slot" data-gallery-msg-id="${escapeHtml(m.id)}"></div>` : '';
      return `
        <div class="roami-msg ${m.role === 'user' ? 'user' : 'assistant'} ${(hasCard || hasPlaceCards || hasGallery) ? 'has-card' : ''}">
          ${bubbleHtml}
          ${cardSlotHtml}
          ${placesSlotHtml}
          ${gallerySlotHtml}
          ${actionsHtml}
        </div>
      `;
    })
    .join('');

  const typingHtml = widgetState.isTyping
    ? `<div class="roami-typing" aria-label="${escapeHtml(t('roami.typing'))}">
        <span class="roami-typing-dot"></span>
        <span class="roami-typing-dot"></span>
        <span class="roami-typing-dot"></span>
      </div>`
    : '';

  const chipsHtml = widgetState.suggestions
    .map(
      (chip) =>
        `<button type="button" class="roami-chip" data-chip="${escapeHtml(chip)}">${escapeHtml(chip)}</button>`
    )
    .join('');

  const voiceBtnHtml = SpeechRecognition
    ? `<button type="button" class="roami-voice-btn ${widgetState.isListening ? 'is-listening' : ''}" id="roami-voice-btn" title="${escapeHtml(
        widgetState.isListening ? t('roami.voiceStop') : t('roami.voiceStart')
      )}" aria-label="${escapeHtml(
        widgetState.isListening ? t('roami.voiceStop') : t('roami.voiceStart')
      )}">${icon(widgetState.isListening ? 'micOff' : 'mic', 17)}</button>`
    : '';

  const expandLabel = widgetState.isExpanded ? t('roami.collapseLabel') : t('roami.expandLabel');

  mountEl.innerHTML = `
    <div class="roami-root ${widgetState.isOpen ? 'is-open' : ''} ${widgetState.isExpanded ? 'is-expanded' : ''}" data-page-theme="${escapeHtml(activeThemeKey)}">
      <section class="roami-panel" role="dialog" aria-label="${escapeHtml(t('roami.title'))}">
        <header class="roami-header">
          <div class="roami-header-info">
            <span class="roami-avatar">${icon('sparkles', 18)}</span>
            <div style="min-width:0;">
              <div class="roami-title">${escapeHtml(t('roami.title'))}</div>
              <div class="roami-subtitle">${escapeHtml(subtitle)}</div>
            </div>
          </div>
          <div class="roami-header-actions">
            <button type="button" class="roami-icon-btn" id="roami-expand-btn" title="${escapeHtml(expandLabel)}" aria-label="${escapeHtml(expandLabel)}">
              ${icon(widgetState.isExpanded ? 'minimize' : 'maximize', 14)}
            </button>
            <button type="button" class="roami-icon-btn" id="roami-clear-btn" title="${escapeHtml(t('roami.clearChat'))}">
              ${icon('trash', 13)} <span>${escapeHtml(t('roami.clearChat'))}</span>
            </button>
            <button type="button" class="roami-icon-btn" id="roami-close-btn" aria-label="${escapeHtml(t('roami.closeLabel'))}">
              ${icon('close', 16)}
            </button>
          </div>
        </header>

        <div class="roami-messages" id="roami-messages">
          ${messagesHtml}
          ${typingHtml}
        </div>

        <div class="roami-chips">
          ${chipsHtml}
        </div>

        <form class="roami-input-bar" id="roami-form">
          <input
            type="text"
            class="roami-input"
            id="roami-input"
            placeholder="${escapeHtml(widgetState.isListening ? t('roami.voiceListening') : t('roami.placeholder'))}"
            autocomplete="off"
            value="${escapeHtml(prevInputVal)}"
          />
          ${voiceBtnHtml}
          <button type="submit" class="roami-send-btn" id="roami-send-btn" ${widgetState.isTyping ? 'disabled' : ''} aria-label="${escapeHtml(t('roami.sendLabel'))}">
            ${icon('send', 16)}
          </button>
        </form>
      </section>

      <button type="button" class="roami-fab" id="roami-fab" aria-label="${escapeHtml(
        widgetState.isOpen ? t('roami.closeLabel') : t('roami.fabLabel')
      )}">
        ${icon(widgetState.isOpen ? 'close' : 'chat', 20)}
        <span class="roami-fab-label">${escapeHtml(t('roami.fabLabel'))}</span>
        <span class="roami-fab-dot" aria-hidden="true"></span>
      </button>
    </div>
  `;

  // Populate guide card slots using safe DOM APIs (plain text only)
  mountEl.querySelectorAll('.roami-guide-slot').forEach((slot) => {
    const msgId = slot.getAttribute('data-guide-msg-id');
    const msg = widgetState.messages.find((m) => m.id === msgId);
    if (msg?.guideCard) {
      slot.appendChild(createGuideCardElement(msg.guideCard, msg.id));
    }
  });

  // Populate destination/attraction card grids using safe DOM APIs
  mountEl.querySelectorAll('.roami-places-slot').forEach((slot) => {
    const msgId = slot.getAttribute('data-places-msg-id');
    const msg = widgetState.messages.find((m) => m.id === msgId);
    if (Array.isArray(msg?.placeCards) && msg.placeCards.length > 0) {
      slot.appendChild(createPlaceCardsElement(msg.placeCards, msg.id));
    }
  });

  // Populate photo gallery slots using safe DOM APIs
  mountEl.querySelectorAll('.roami-gallery-slot').forEach((slot) => {
    const msgId = slot.getAttribute('data-gallery-msg-id');
    const msg = widgetState.messages.find((m) => m.id === msgId);
    if (msg?.gallery) {
      slot.appendChild(createGalleryCardElement(msg.gallery, msg.id));
    }
  });

  // Bind events
  mountEl.querySelector('#roami-fab').addEventListener('click', () => {
    widgetState.isOpen = !widgetState.isOpen;
    renderWidget();
    if (widgetState.isOpen) {
      scrollToBottom();
      setTimeout(() => mountEl.querySelector('#roami-input')?.focus(), 120);
    }
  });

  mountEl.querySelector('#roami-expand-btn').addEventListener('click', () => {
    widgetState.isExpanded = !widgetState.isExpanded;
    renderWidget();
    scrollToBottom();
  });

  mountEl.querySelector('#roami-close-btn').addEventListener('click', () => {
    widgetState.isOpen = false;
    renderWidget();
  });

  mountEl.querySelector('#roami-clear-btn').addEventListener('click', handleClearChat);

  const form = mountEl.querySelector('#roami-form');
  const input = mountEl.querySelector('#roami-input');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    input.value = '';
    handleSendMessage(val);
  });

  const voiceBtn = mountEl.querySelector('#roami-voice-btn');
  if (voiceBtn) {
    voiceBtn.addEventListener('click', toggleVoiceInput);
  }

  mountEl.querySelectorAll('.roami-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      handleSendMessage(chip.getAttribute('data-chip'));
    });
  });

  mountEl.querySelectorAll('.roami-action-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const msgId = btn.getAttribute('data-msg-id');
      const idx = Number(btn.getAttribute('data-action-idx'));
      const msg = widgetState.messages.find((m) => m.id === msgId);
      const action = msg?.actions?.[idx];
      if (action) executeAction(action);
    });
  });
}

/**
 * Mounts or refreshes Roami outside #app so open state and animations stay smooth
 * across route transitions, while still syncing theme, language, and user history.
 */
export function mountRoami({ onNavigate }) {
  navCallback = onNavigate;
  if (!mountEl) {
    mountEl = document.getElementById('roami-mount');
    if (!mountEl) {
      mountEl = document.createElement('div');
      mountEl.id = 'roami-mount';
      document.body.appendChild(mountEl);
    }
  }
  ensureInitialized();
  renderWidget();
}
