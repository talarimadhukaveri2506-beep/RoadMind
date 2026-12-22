/**
 * Shared Google-Maps-like Leaflet Map Component (No API Key Required).
 * - Lazy-loads Leaflet 1.9.4 and leaflet.markercluster 1.5.3 from cdnjs.
 * - Automatic tile-provider fallback: OpenStreetMap -> Esri World Street Map.
 * - Layer switcher: Map, Satellite (Esri World Imagery), Dark (OpenStreetMap with CSS filter on tiles only, auto-follows theme).
 * - Floating search box with instant app-data autocomplete + debounced/rate-limited Nominatim geocoder.
 * - My Location & Fullscreen controls, scale bar, smooth flyTo animations, marker clustering.
 * - LocalStorage-cached Nominatim coordinate resolution for opened places & hotels.
 */

import { icon, escapeHtml } from './icons.js';
import { t, pickLocalized } from '../i18n.js';
import { DESTINATIONS } from '../../data/destinations.js';
import { PLACES_DATA } from '../../data/placesData.js';
import { ALL_HOTELS } from '../../data/hotelsData.js';
import { getCachedPlacePhotos } from '../services/wikimediaService.js';

const LEAFLET_VERSION = '1.9.4';
const LEAFLET_CSS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet/${LEAFLET_VERSION}/leaflet.min.css`;
const LEAFLET_JS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet/${LEAFLET_VERSION}/leaflet.min.js`;

const CLUSTER_VERSION = '1.5.3';
const CLUSTER_CSS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/${CLUSTER_VERSION}/MarkerCluster.min.css`;
const CLUSTER_DEFAULT_CSS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/${CLUSTER_VERSION}/MarkerCluster.Default.min.css`;
const CLUSTER_JS = `https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/${CLUSTER_VERSION}/leaflet.markercluster.min.js`;

const GEOCODE_CACHE_KEY = 'rm_geocode_cache_v1';
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_MIN_INTERVAL_MS = 1050;
const SEARCH_DEBOUNCE_MS = 600;

const MAP_PROVIDERS = [
  {
    id: 'osm-standard',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors'
    }
  },
  {
    id: 'esri-street',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 18,
      attribution: 'Tiles &copy; Esri'
    }
  }
];

const SATELLITE_PROVIDER = {
  id: 'esri-satellite',
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  options: {
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri'
  }
};

const DARK_PROVIDERS = [...MAP_PROVIDERS];

let leafletLoadPromise = null;
let clusterLoadPromise = null;
let lastNominatimCall = 0;
let nominatimChain = Promise.resolve();

const mapInstances = new WeakMap();
const destById = new Map(DESTINATIONS.map((d) => [d.id, d]));

function injectStylesheet(href, attr) {
  if (document.querySelector(`link[${attr}]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.setAttribute(attr, '1');
  document.head.appendChild(link);
}

function loadScriptOnce(src, attr, checkFn, timeoutMs = 9000) {
  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector(`script[${attr}]`);
    if (existingScript && checkFn()) {
      resolve();
      return;
    }
    const script = existingScript || document.createElement('script');
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('timeout'));
    }, timeoutMs);

    const onLoad = () => {
      if (settled) return;
      clearTimeout(timer);
      settled = true;
      if (checkFn()) resolve();
      else reject(new Error('missing_export'));
    };

    const onError = () => {
      if (settled) return;
      clearTimeout(timer);
      settled = true;
      script.remove();
      reject(new Error('blocked'));
    };

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    if (!existingScript) {
      script.src = src;
      script.async = true;
      script.setAttribute(attr, '1');
      document.head.appendChild(script);
    }
  });
}

/**
 * Lazily injects Leaflet 1.9.4 + leaflet.markercluster 1.5.3 from cdnjs once.
 * MarkerCluster is best-effort so maps still work if only Leaflet loads.
 */
export async function loadLeaflet() {
  if (typeof window !== 'undefined' && window.L && typeof window.L.map === 'function') {
    if (typeof window.L.markerClusterGroup !== 'function' && !clusterLoadPromise) {
      injectStylesheet(CLUSTER_CSS, 'data-rm-cluster-css');
      injectStylesheet(CLUSTER_DEFAULT_CSS, 'data-rm-cluster-def-css');
      clusterLoadPromise = loadScriptOnce(
        CLUSTER_JS,
        'data-rm-cluster-js',
        () => typeof window.L?.markerClusterGroup === 'function',
        6000
      ).catch(() => null);
    }
    if (clusterLoadPromise) await clusterLoadPromise;
    return window.L;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('offline');
  }

  if (!leafletLoadPromise) {
    injectStylesheet(LEAFLET_CSS, 'data-rm-leaflet-css');
    leafletLoadPromise = loadScriptOnce(
      LEAFLET_JS,
      'data-rm-leaflet-js',
      () => window.L && typeof window.L.map === 'function',
      9000
    )
      .then(async () => {
        injectStylesheet(CLUSTER_CSS, 'data-rm-cluster-css');
        injectStylesheet(CLUSTER_DEFAULT_CSS, 'data-rm-cluster-def-css');
        if (!clusterLoadPromise) {
          clusterLoadPromise = loadScriptOnce(
            CLUSTER_JS,
            'data-rm-cluster-js',
            () => typeof window.L?.markerClusterGroup === 'function',
            6000
          ).catch(() => null);
        }
        await clusterLoadPromise;
        return window.L;
      })
      .catch((err) => {
        leafletLoadPromise = null;
        throw err;
      });
  }

  return leafletLoadPromise;
}

function hashString(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Resolves { lat, lng, approx } synchronously from stored coords or deterministic offset around dest.
 */
export function resolveCoords(item, dest = null) {
  const c = item?.coords;
  if (c && typeof c.lat === 'number' && !Number.isNaN(c.lat)) {
    const lon = typeof c.lng === 'number' ? c.lng : c.lon;
    if (typeof lon === 'number' && !Number.isNaN(lon)) {
      return { lat: c.lat, lng: lon, approx: false };
    }
  }

  const dc = dest?.coords;
  if (dc && typeof dc.lat === 'number' && !Number.isNaN(dc.lat)) {
    const dlon = typeof dc.lng === 'number' ? dc.lng : dc.lon;
    if (typeof dlon === 'number' && !Number.isNaN(dlon)) {
      const h = hashString(item?.id || item?.nameEn || item?.name || 'item');
      const angle = ((h % 360) * Math.PI) / 180;
      const distKm = typeof item?.distanceKm === 'number' && item.distanceKm > 0
        ? Math.min(8, Math.max(0.4, item.distanceKm))
        : 0.6 + ((h >> 4) % 28) / 10;
      const dLat = (distKm / 111) * Math.cos(angle);
      const cosLat = Math.max(0.2, Math.cos((dc.lat * Math.PI) / 180));
      const dLng = (distKm / (111 * cosLat)) * Math.sin(angle);
      return {
        lat: Number((dc.lat + dLat).toFixed(5)),
        lng: Number((dlon + dLng).toFixed(5)),
        approx: true
      };
    }
  }

  return null;
}

function readGeocodeCache() {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeGeocodeCache(cache) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 300) {
      keys
        .sort((a, b) => (cache[a]?.ts || 0) - (cache[b]?.ts || 0))
        .slice(0, keys.length - 250)
        .forEach((k) => delete cache[k]);
    }
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Rate-limited Nominatim search helper (max 1 request per second).
 */
export function queryNominatim(query, { limit = 5, signal = null } = {}) {
  const q = String(query || '').trim();
  if (!q) return Promise.resolve([]);

  const run = async () => {
    if (signal?.aborted) return [];
    const wait = Math.max(0, NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastNominatimCall));
    if (wait > 0) {
      await new Promise((r) => setTimeout(r, wait));
    }
    if (signal?.aborted) return [];
    lastNominatimCall = Date.now();
    const url = `${NOMINATIM_BASE}?format=json&limit=${encodeURIComponent(limit)}&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) throw new Error(`nominatim_${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  };

  const next = nominatimChain.then(run, run);
  nominatimChain = next.catch(() => {});
  return next;
}

/**
 * Resolves exact coordinates for a place or hotel via Nominatim (name + destination name),
 * caching results in localStorage and falling back to stored coordinates.
 */
export async function geocodeItemCoords(item, dest = null) {
  const fallback = resolveCoords(item, dest);
  const itemName = item?.nameEn || item?.name || '';
  const destName = dest?.nameEn || '';
  const query = [itemName, destName].filter(Boolean).join(' ').trim();
  if (!query) return fallback;

  const cacheKey = query.toLowerCase();
  const cache = readGeocodeCache();
  const cached = cache[cacheKey];
  if (cached && typeof cached.lat === 'number' && typeof cached.lng === 'number') {
    return { lat: cached.lat, lng: cached.lng, approx: false, cached: true };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return fallback;
  }

  try {
    const results = await queryNominatim(query, { limit: 1 });
    if (results.length) {
      const lat = Number(results[0].lat);
      const lng = Number(results[0].lon);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        cache[cacheKey] = { lat, lng, ts: Date.now() };
        writeGeocodeCache(cache);
        return { lat, lng, approx: false, geocoded: true };
      }
    }
  } catch {
    // gracefully fall back to stored coords
  }

  return fallback;
}

export function buildGoogleMapsUrls(lat, lng) {
  const q = `${lat},${lng}`;
  return {
    embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`,
    searchUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`
  };
}

function isDarkModeActive() {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function buildSearchIndex() {
  const list = [];

  DESTINATIONS.forEach((d) => {
    const c = resolveCoords(d);
    if (!c) return;
    list.push({
      id: d.id,
      type: 'destination',
      nameEn: d.nameEn,
      nameTe: d.nameTe || d.nameEn,
      destEn: d.stateEn || '',
      destTe: d.stateTe || d.stateEn || '',
      destId: d.id,
      photo: d.image || '',
      lat: c.lat,
      lng: c.lng,
      zoom: 12,
      ratingLabel: '',
      region: d.region || 'india'
    });
  });

  PLACES_DATA.forEach((p) => {
    const d = destById.get(p.destinationId);
    const c = resolveCoords(p, d);
    if (!c) return;
    const cachedPhoto = getCachedPlacePhotos({
      wikiTitle: p.wikiTitle || p.nameEn,
      placeName: p.nameEn,
      cityName: d?.nameEn || p.destinationId || ''
    });
    const photo = cachedPhoto?.photos?.[0]?.url || '';
    list.push({
      id: p.id,
      type: 'place',
      nameEn: p.nameEn,
      nameTe: p.nameTe || p.nameEn,
      destEn: d?.nameEn || p.destinationId,
      destTe: d?.nameTe || d?.nameEn || p.destinationId,
      destId: p.destinationId,
      photo,
      lat: c.lat,
      lng: c.lng,
      zoom: 16,
      ratingLabel: p.rating ? `★ ${Number(p.rating).toFixed(1)}` : ''
    });
  });

  ALL_HOTELS.forEach((h) => {
    const d = destById.get(h.destinationId);
    const c = resolveCoords(h, d);
    if (!c) return;
    const gallery = Array.isArray(h.images) && h.images.length ? h.images : h.photos || [];
    list.push({
      id: h.id,
      type: 'hotel',
      nameEn: h.name,
      nameTe: h.name,
      destEn: d?.nameEn || h.destinationId,
      destTe: d?.nameTe || d?.nameEn || h.destinationId,
      destId: h.destinationId,
      photo: gallery[0] || '',
      lat: c.lat,
      lng: c.lng,
      zoom: 16,
      ratingLabel: h.starRating ? `${h.starRating}★ • ★ ${Number(h.reviewScore || 4.5).toFixed(1)}` : ''
    });
  });

  return list;
}

let cachedSearchIndex = null;
function getSearchIndex() {
  if (!cachedSearchIndex) cachedSearchIndex = buildSearchIndex();
  return cachedSearchIndex;
}

function searchLocalData(query, limit = 7) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const idx = getSearchIndex();
  const scored = [];
  for (const item of idx) {
    const nEn = (item.nameEn || '').toLowerCase();
    const nTe = (item.nameTe || '').toLowerCase();
    const dEn = (item.destEn || '').toLowerCase();
    const dTe = (item.destTe || '').toLowerCase();
    let score = 0;
    if (nEn.startsWith(q) || nTe.startsWith(q)) score = 3;
    else if (nEn.includes(q) || nTe.includes(q)) score = 2;
    else if (dEn.includes(q) || dTe.includes(q)) score = 1;
    if (score > 0) {
      if (item.type === 'destination') score += 0.3;
      scored.push({ item, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.item);
}

function createPinIcon(L, { type = 'place', region = 'india', number = null, mini = false, highlighted = false } = {}) {
  let colorClass = 'rm-pin-place';
  if (type === 'hotel') colorClass = 'rm-pin-hotel';
  else if (type === 'destination') colorClass = region === 'international' ? 'rm-pin-intl' : 'rm-pin-india';
  else if (type === 'itinerary') colorClass = 'rm-pin-itinerary';
  else if (type === 'search') colorClass = 'rm-pin-search';

  const size = highlighted ? 38 : mini ? 18 : 30;
  const label = number !== null ? String(number) : mini ? '' : type === 'hotel' ? 'H' : type === 'destination' ? '●' : type === 'search' ? '★' : '●';

  return L.divIcon({
    className: 'rm-map-pin-wrap',
    html: `<span class="rm-map-pin ${colorClass} ${mini ? 'rm-map-pin-mini' : ''} ${highlighted ? 'rm-map-pin-highlight' : ''}">${label}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2) + 2]
  });
}

function createClusterGroup(L) {
  if (typeof L.markerClusterGroup === 'function') {
    return L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      maxClusterRadius: 48,
      iconCreateFunction(cluster) {
        const count = cluster.getChildCount();
        const sizeClass = count >= 20 ? 'rm-cluster-lg' : count >= 8 ? 'rm-cluster-md' : 'rm-cluster-sm';
        return L.divIcon({
          html: `<div class="rm-map-cluster ${sizeClass}"><span>${count}</span></div>`,
          className: 'rm-map-cluster-wrap',
          iconSize: [40, 40]
        });
      }
    });
  }
  return L.featureGroup();
}

export function destroyLeafletMap(container) {
  if (!container) return;
  const entry = mapInstances.get(container);
  if (entry) {
    try {
      entry.cleanup?.();
      entry.map?.remove();
    } catch {
      // ignore teardown errors
    }
    mapInstances.delete(container);
  }
}

function renderFallback(container, title, desc, linksHtml = '') {
  container.innerHTML = `
    <div class="rm-map-fallback">
      <div class="rm-map-fallback-icon">${icon('map', 28)}</div>
      <h4>${escapeHtml(title)}</h4>
      <p>${escapeHtml(desc)}</p>
      ${linksHtml ? `<div class="rm-map-fallback-actions">${linksHtml}</div>` : ''}
    </div>
  `;
}

/**
 * Renders the shared interactive Leaflet map inside `container`.
 *
 * Options:
 * - items: [{ id, name, photo, ratingLabel, subtitle, lat, lng, type, region, destId, extraHtml }]
 * - markerType: 'place' | 'hotel' | 'destination' | 'itinerary'
 * - numbered: boolean (shows 1, 2, 3... pins)
 * - showRoute: boolean (draws dashed route polyline)
 * - routeColor: string
 * - cluster: boolean (default true unless showRoute is true)
 * - showSearch: boolean (default true)
 * - showLegend: boolean (default false)
 * - initialView: { center: [lat, lng], zoom: number } | null
 * - onViewDetails: (item) => void
 * - onAddToItinerary: (item) => void
 * - onSearchSelect: (result, { map, flyTo }) => boolean | void
 * - onPopupOpen: (popupEl, item) => void
 * - emptyText: string
 * - enableWorldPlaces: boolean (when true, zooming into a destination reveals its places)
 */
export async function mountLeafletMap(
  container,
  {
    items = [],
    markerType = 'place',
    numbered = false,
    showRoute = false,
    routeColor = '#7C3AED',
    cluster = null,
    showSearch = true,
    showLegend = false,
    initialView = null,
    onViewDetails = null,
    onAddToItinerary = null,
    onSearchSelect = null,
    onPopupOpen = null,
    emptyText = '',
    enableWorldPlaces = false
  } = {}
) {
  if (!container) return null;
  destroyLeafletMap(container);

  const valid = items.filter(
    (it) => it && typeof it.lat === 'number' && typeof it.lng === 'number' && !Number.isNaN(it.lat) && !Number.isNaN(it.lng)
  );

  if (!valid.length && !initialView) {
    renderFallback(container, t('map.noCoordsTitle'), emptyText || t('map.noCoordsDesc'));
    return null;
  }

  container.innerHTML = `<div class="rm-map-loading">${t('map.loading')}</div>`;

  let L;
  try {
    L = await loadLeaflet();
  } catch {
    renderFallback(container, t('map.offlineTitle'), t('map.offlineDesc'));
    return null;
  }

  if (!container.isConnected) return null;

  const initialLayer = isDarkModeActive() ? 'dark' : 'map';

  container.innerHTML = `
    <div class="rm-map-shell">
      <div class="rm-map-canvas"></div>

      ${
        showSearch
          ? `<div class="rm-map-search-box" role="search">
               <div class="rm-map-search-input-wrap">
                 <span class="rm-map-search-icon">${icon('compass', 15)}</span>
                 <input type="text" class="rm-map-search-input" placeholder="${escapeHtml(t('map.searchPlaceholder'))}" autocomplete="off" aria-label="${escapeHtml(t('map.searchPlaceholder'))}" />
                 <button type="button" class="rm-map-search-clear" hidden aria-label="Clear">${icon('close', 14)}</button>
               </div>
               <div class="rm-map-search-dropdown" hidden></div>
             </div>`
          : ''
      }

      <div class="rm-map-layer-switcher" role="group" aria-label="Map layer">
        <button type="button" class="rm-map-layer-btn ${initialLayer === 'map' ? 'active' : ''}" data-rm-layer="map">${escapeHtml(t('map.layerMap'))}</button>
        <button type="button" class="rm-map-layer-btn ${initialLayer === 'satellite' ? 'active' : ''}" data-rm-layer="satellite">${escapeHtml(t('map.layerSatellite'))}</button>
        <button type="button" class="rm-map-layer-btn ${initialLayer === 'dark' ? 'active' : ''}" data-rm-layer="dark">${escapeHtml(t('map.layerDark'))}</button>
      </div>

      <div class="rm-map-utility-btns">
        <button type="button" class="rm-map-util-btn" data-rm-locate title="${escapeHtml(t('map.myLocation'))}" aria-label="${escapeHtml(t('map.myLocation'))}">
          ${icon('navigation', 16)}
        </button>
        <button type="button" class="rm-map-util-btn" data-rm-fullscreen title="${escapeHtml(t('map.fullscreen'))}" aria-label="${escapeHtml(t('map.fullscreen'))}">
          ${icon('maximize', 16)}
        </button>
      </div>

      ${
        showLegend
          ? `<div class="rm-map-legend">
               <span><i class="rm-legend-dot rm-pin-india"></i>${escapeHtml(t('map.legendIndia'))}</span>
               <span><i class="rm-legend-dot rm-pin-intl"></i>${escapeHtml(t('map.legendIntl'))}</span>
               <span><i class="rm-legend-dot rm-pin-place"></i>${escapeHtml(t('map.legendPlaces'))}</span>
             </div>`
          : ''
      }

      <div class="rm-map-tile-warn" hidden>${icon('alert', 14)} <span>${escapeHtml(t('map.tilesBlocked'))}</span></div>
    </div>
  `;

  const shell = container.querySelector('.rm-map-shell');
  const canvas = container.querySelector('.rm-map-canvas');
  const warnEl = container.querySelector('.rm-map-tile-warn');

  const map = L.map(canvas, {
    minZoom: 2,
    maxZoom: 18,
    scrollWheelZoom: true,
    doubleClickZoom: true,
    touchZoom: true,
    zoomControl: true,
    keyboard: true,
    worldCopyJump: true
  });

  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  // Tile provider management with automatic fallback
  let currentTileLayer = null;
  let currentMode = initialLayer;
  let providerIdx = 0;
  let tileLoads = 0;
  let tileErrors = 0;
  let userOverrodeLayer = false;

  const getProvidersForMode = (mode) => {
    if (mode === 'satellite') return [SATELLITE_PROVIDER, ...MAP_PROVIDERS];
    if (mode === 'dark') return DARK_PROVIDERS;
    return MAP_PROVIDERS;
  };

  const applyTileLayer = (mode, startIdx = 0) => {
    currentMode = mode;
    providerIdx = startIdx;
    tileLoads = 0;
    tileErrors = 0;
    if (warnEl) warnEl.hidden = true;

    const providers = getProvidersForMode(mode);
    const provider = providers[providerIdx] || MAP_PROVIDERS[0];

    if (currentTileLayer) {
      map.removeLayer(currentTileLayer);
      currentTileLayer = null;
    }

    const layer = L.tileLayer(provider.url, provider.options);
    currentTileLayer = layer;

    layer.on('tileload', () => {
      if (currentTileLayer !== layer) return;
      tileLoads++;
      if (warnEl) warnEl.hidden = true;
    });

    layer.on('tileerror', () => {
      if (currentTileLayer !== layer) return;
      tileErrors++;
      const shouldFallback = (tileErrors >= 4 && tileLoads === 0) || (tileErrors >= 8 && tileErrors > tileLoads * 3);
      if (shouldFallback) {
        if (providerIdx + 1 < providers.length) {
          applyTileLayer(mode, providerIdx + 1);
        } else if (tileLoads === 0 && warnEl) {
          warnEl.hidden = false;
        }
      }
    });

    layer.addTo(map);
    shell.classList.toggle('is-dark-tiles', mode === 'dark');

    shell.querySelectorAll('[data-rm-layer]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-rm-layer') === mode);
    });
  };

  applyTileLayer(initialLayer, 0);

  // Layer switcher clicks
  shell.querySelectorAll('[data-rm-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-rm-layer');
      userOverrodeLayer = true;
      applyTileLayer(mode, 0);
    });
  });

  // Auto-follow dark mode changes
  const themeObserver = new MutationObserver(() => {
    if (userOverrodeLayer && currentMode === 'satellite') return;
    const targetMode = isDarkModeActive() ? 'dark' : 'map';
    if (currentMode !== targetMode) {
      applyTileLayer(targetMode, 0);
    }
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Helper to build standard popup HTML
  const buildPopupHtml = (it, numLabel = null, { includeAddBtn = false } = {}) => {
    if (it.customPopupHtml) return it.customPopupHtml;
    const urls = buildGoogleMapsUrls(it.lat, it.lng);
    const hasDetails = Boolean(onViewDetails && it.id);
    const hasAdd = Boolean((onAddToItinerary || includeAddBtn) && onAddToItinerary && it.id);
    return `
      <div class="rm-map-popup">
        ${
          it.photo
            ? `<img class="rm-map-popup-img" src="${escapeHtml(it.photo)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.style.display='none'" />`
            : ''
        }
        <div class="rm-map-popup-body">
          <div class="rm-map-popup-head">
            ${numLabel !== null ? `<span class="rm-map-popup-num">${escapeHtml(String(numLabel))}</span>` : ''}
            <strong>${escapeHtml(it.name)}</strong>
          </div>
          ${it.ratingLabel ? `<div class="rm-map-popup-rating">${escapeHtml(it.ratingLabel)}</div>` : ''}
          ${it.subtitle ? `<div class="rm-map-popup-sub">${escapeHtml(it.subtitle)}</div>` : ''}
          ${it.extraHtml || ''}
          <div class="rm-map-popup-actions">
            ${
              hasDetails
                ? `<button type="button" class="btn btn-page btn-sm" data-map-detail="${escapeHtml(it.id)}">${escapeHtml(t('map.viewDetails'))}</button>`
                : ''
            }
            ${
              hasAdd
                ? `<button type="button" class="btn btn-outline btn-sm" data-map-add="${escapeHtml(it.id)}">${icon('plus', 13)} ${escapeHtml(t('map.addToItinerary'))}</button>`
                : ''
            }
            <a class="btn btn-outline btn-sm" href="${urls.directionsUrl}" target="_blank" rel="noopener noreferrer">
              ${icon('navigation', 13)} ${escapeHtml(t('map.getDirections'))}
            </a>
            <a class="btn btn-outline btn-sm" href="${urls.searchUrl}" target="_blank" rel="noopener noreferrer">
              ${icon('externalLink', 13)} ${escapeHtml(t('map.openGoogleMaps'))}
            </a>
          </div>
        </div>
      </div>
    `;
  };

  const bindPopupEvents = (marker, it) => {
    marker.on('popupopen', (e) => {
      const popupEl = e.popup.getElement();
      if (!popupEl) return;
      const detailBtn = popupEl.querySelector('[data-map-detail]');
      if (detailBtn && onViewDetails) {
        detailBtn.addEventListener('click', () => onViewDetails(it.id, it), { once: true });
      }
      const addBtn = popupEl.querySelector('[data-map-add]');
      if (addBtn && onAddToItinerary) {
        addBtn.addEventListener('click', () => onAddToItinerary(it.id, it), { once: true });
      }
      if (onPopupOpen) onPopupOpen(popupEl, it);
    });
  };

  const getPopupOptions = (maxWidth = 275, minWidth = 220) => ({
    maxWidth,
    minWidth,
    autoPan: true,
    autoPanPaddingTopLeft: [16, window.innerWidth <= 720 ? 112 : 84],
    autoPanPaddingBottomRight: [16, 60]
  });

  // Marker clustering
  const useCluster = cluster === null ? !showRoute : cluster;
  const markerGroup = useCluster ? createClusterGroup(L) : L.featureGroup();
  const latLngs = [];

  valid.forEach((it, idx) => {
    const num = numbered ? idx + 1 : null;
    const pos = [it.lat, it.lng];
    latLngs.push(pos);

    const mIcon = createPinIcon(L, {
      type: it.type || markerType,
      region: it.region || 'india',
      number: num
    });
    const marker = L.marker(pos, { icon: mIcon });
    marker.bindPopup(buildPopupHtml(it, num), getPopupOptions(275, 220));
    bindPopupEvents(marker, it);
    markerGroup.addLayer(marker);
  });

  markerGroup.addTo(map);

  if (showRoute && latLngs.length >= 2) {
    L.polyline(latLngs, {
      color: routeColor,
      weight: 4,
      opacity: 0.85,
      dashArray: '8, 8'
    }).addTo(map);
  }

  // Initial viewport
  if (initialView && Array.isArray(initialView.center)) {
    map.setView(initialView.center, initialView.zoom ?? 3);
  } else if (latLngs.length === 1) {
    map.setView(latLngs[0], 14);
  } else if (latLngs.length > 1) {
    map.fitBounds(L.latLngBounds(latLngs), { padding: [44, 44], maxZoom: 15 });
  }

  // World map: zooming into a destination reveals its places as small pins
  let worldPlacesLayer = null;
  let renderedPlaceDestIds = new Set();

  const updateWorldPlaces = () => {
    if (!enableWorldPlaces) return;
    if (!worldPlacesLayer) {
      worldPlacesLayer = L.layerGroup().addTo(map);
    }
    const z = map.getZoom();
    if (z < 7) {
      if (renderedPlaceDestIds.size > 0) {
        worldPlacesLayer.clearLayers();
        renderedPlaceDestIds.clear();
      }
      return;
    }

    const bounds = map.getBounds().pad(0.2);
    const visibleDests = DESTINATIONS.filter((d) => {
      const c = resolveCoords(d);
      return c && bounds.contains([c.lat, c.lng]);
    });

    const visibleIds = new Set(visibleDests.map((d) => d.id));
    let changed = visibleIds.size !== renderedPlaceDestIds.size;
    if (!changed) {
      for (const id of visibleIds) {
        if (!renderedPlaceDestIds.has(id)) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;

    worldPlacesLayer.clearLayers();
    renderedPlaceDestIds = visibleIds;

    visibleDests.slice(0, 5).forEach((dest) => {
      const destPlaces = PLACES_DATA.filter((p) => p.destinationId === dest.id);
      destPlaces.forEach((pl) => {
        const c = resolveCoords(pl, dest);
        if (!c) return;
        const cachedPl = getCachedPlacePhotos({
          wikiTitle: pl.wikiTitle || pl.nameEn,
          placeName: pl.nameEn,
          cityName: dest?.nameEn || pl.destinationId || ''
        });
        const photo = cachedPl?.photos?.[0]?.url || '';
        const item = {
          id: pl.id,
          type: 'place',
          name: pickLocalized(pl),
          photo,
          ratingLabel: pl.rating ? `★ ${Number(pl.rating).toFixed(1)}` : '',
          subtitle: `${pl.category || ''} • ${pickLocalized(dest)}`,
          lat: c.lat,
          lng: c.lng,
          destId: dest.id
        };
        const pm = L.marker([c.lat, c.lng], {
          icon: createPinIcon(L, { type: 'place', mini: true }),
          zIndexOffset: -50
        });
        pm.bindPopup(buildPopupHtml(item), getPopupOptions(265, 215));
        bindPopupEvents(pm, item);
        worldPlacesLayer.addLayer(pm);
      });
    });
  };

  if (enableWorldPlaces) {
    map.on('zoomend moveend', updateWorldPlaces);
  }

  // Highlighted pin from search
  let searchPin = null;
  const dropSearchPin = (item) => {
    if (searchPin) {
      map.removeLayer(searchPin);
      searchPin = null;
    }
    const z = item.zoom || 16;
    map.flyTo([item.lat, item.lng], Math.max(15, Math.min(17, z)), { duration: 1.1 });

    searchPin = L.marker([item.lat, item.lng], {
      icon: createPinIcon(L, { type: 'search', highlighted: true }),
      zIndexOffset: 500
    }).addTo(map);

    const popupData = {
      id: item.id,
      type: item.type || 'search',
      name: item.name,
      photo: item.photo || '',
      ratingLabel: item.ratingLabel || '',
      subtitle: item.subtitle || '',
      lat: item.lat,
      lng: item.lng,
      destId: item.destId || null
    };
    searchPin.bindPopup(
      buildPopupHtml(popupData, null, { includeAddBtn: Boolean(onAddToItinerary) }),
      getPopupOptions(280, 225)
    );
    bindPopupEvents(searchPin, popupData);
    setTimeout(() => searchPin?.openPopup(), 450);
  };

  // Search box autocomplete + Nominatim geocoding
  let debounceTimer = null;
  let activeAbort = null;
  if (showSearch) {
    const searchInput = shell.querySelector('.rm-map-search-input');
    const clearBtn = shell.querySelector('.rm-map-search-clear');
    const dropdown = shell.querySelector('.rm-map-search-dropdown');

    const closeDropdown = () => {
      dropdown.hidden = true;
      dropdown.innerHTML = '';
    };

    const renderDropdownResults = (localItems, remoteItems, { loading = false, errorMsg = '' } = {}) => {
      const hasLocal = localItems.length > 0;
      const hasRemote = remoteItems.length > 0;

      if (!hasLocal && !hasRemote && !loading && !errorMsg) {
        dropdown.innerHTML = `<div class="rm-search-status">${escapeHtml(t('map.searchNoResults'))}</div>`;
        dropdown.hidden = false;
        return;
      }

      let html = '';
      if (hasLocal) {
        html += `<div class="rm-search-group-label">${escapeHtml(t('map.searchLocalLabel'))}</div>`;
        localItems.forEach((it, idx) => {
          const name = pickLocalized({ nameEn: it.nameEn, nameTe: it.nameTe });
          const destLabel = pickLocalized({ nameEn: it.destEn, nameTe: it.destTe });
          const typeLabel = it.type === 'hotel' ? t('map.hotelLabel') : it.type === 'destination' ? t('map.destLabel') : t('map.placeLabel');
          html += `
            <button type="button" class="rm-search-option" data-search-kind="local" data-search-idx="${idx}">
              ${
                it.photo
                  ? `<img class="rm-search-thumb" src="${escapeHtml(it.photo)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" />`
                  : `<span class="rm-search-thumb rm-search-thumb-icon">${icon('mapPin', 14)}</span>`
              }
              <span class="rm-search-meta">
                <strong>${escapeHtml(name)}</strong>
                <small>${escapeHtml(destLabel)} • ${escapeHtml(typeLabel)}</small>
              </span>
            </button>
          `;
        });
      }

      if (loading) {
        html += `<div class="rm-search-status">${escapeHtml(t('map.loading'))}</div>`;
      } else if (errorMsg) {
        html += `<div class="rm-search-status rm-search-error">${escapeHtml(errorMsg)}</div>`;
      } else if (hasRemote) {
        html += `<div class="rm-search-group-label">${escapeHtml(t('map.searchExternalLabel'))}</div>`;
        remoteItems.forEach((r, idx) => {
          const parts = String(r.display_name || '').split(',');
          const title = parts[0]?.trim() || r.display_name;
          const sub = parts.slice(1, 4).join(',').trim();
          html += `
            <button type="button" class="rm-search-option" data-search-kind="remote" data-search-idx="${idx}">
              <span class="rm-search-thumb rm-search-thumb-icon">${icon('mapPin', 14)}</span>
              <span class="rm-search-meta">
                <strong>${escapeHtml(title)}</strong>
                <small>${escapeHtml(sub)}</small>
              </span>
            </button>
          `;
        });
      }

      dropdown.innerHTML = html;
      dropdown.hidden = false;

      dropdown.querySelectorAll('[data-search-kind]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const kind = btn.getAttribute('data-search-kind');
          const idx = Number(btn.getAttribute('data-search-idx'));
          let chosen = null;

          if (kind === 'local') {
            const it = localItems[idx];
            if (it) {
              chosen = {
                id: it.id,
                type: it.type,
                destId: it.destId,
                name: pickLocalized({ nameEn: it.nameEn, nameTe: it.nameTe }),
                subtitle: pickLocalized({ nameEn: it.destEn, nameTe: it.destTe }),
                photo: it.photo,
                ratingLabel: it.ratingLabel,
                lat: it.lat,
                lng: it.lng,
                zoom: it.zoom
              };
            }
          } else {
            const r = remoteItems[idx];
            if (r) {
              const parts = String(r.display_name || '').split(',');
              chosen = {
                id: `nom_${r.place_id || idx}`,
                type: 'search',
                name: parts[0]?.trim() || r.display_name,
                subtitle: parts.slice(1, 4).join(',').trim(),
                photo: '',
                ratingLabel: '',
                lat: Number(r.lat),
                lng: Number(r.lon),
                zoom: 16
              };
            }
          }

          if (!chosen || Number.isNaN(chosen.lat) || Number.isNaN(chosen.lng)) return;
          searchInput.value = chosen.name;
          closeDropdown();

          const handled = onSearchSelect ? onSearchSelect(chosen, { map, flyTo: dropSearchPin }) : false;
          if (!handled) {
            dropSearchPin(chosen);
          }
        });
      });
    };

    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim();
      clearBtn.hidden = !q;
      if (debounceTimer) clearTimeout(debounceTimer);
      if (activeAbort) {
        activeAbort.abort();
        activeAbort = null;
      }

      if (q.length < 2) {
        closeDropdown();
        return;
      }

      const localItems = searchLocalData(q, 7);
      renderDropdownResults(localItems, [], { loading: true });

      debounceTimer = setTimeout(async () => {
        const controller = new AbortController();
        activeAbort = controller;
        try {
          const remote = await queryNominatim(q, { limit: 5, signal: controller.signal });
          if (controller.signal.aborted) return;
          renderDropdownResults(localItems, remote, { loading: false });
        } catch (err) {
          if (err?.name === 'AbortError' || controller.signal.aborted) return;
          renderDropdownResults(localItems, [], {
            loading: false,
            errorMsg: t('map.searchGeocodeError')
          });
        }
      }, SEARCH_DEBOUNCE_MS);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDropdown();
    });

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.hidden = true;
      closeDropdown();
      if (searchPin) {
        map.removeLayer(searchPin);
        searchPin = null;
      }
      searchInput.focus();
    });
  }

  // My Location button
  let userLocationMarker = null;
  const locateBtn = shell.querySelector('[data-rm-locate]');
  locateBtn?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      if (warnEl) {
        warnEl.querySelector('span').textContent = t('map.locationDenied');
        warnEl.hidden = false;
      }
      return;
    }
    locateBtn.classList.add('is-busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        locateBtn.classList.remove('is-busy');
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (userLocationMarker) map.removeLayer(userLocationMarker);
        userLocationMarker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: 'rm-map-pin-wrap',
            html: '<span class="rm-user-loc-dot"></span>',
            iconSize: [20, 20],
            iconAnchor: [10, 10]
          })
        })
          .addTo(map)
          .bindPopup(`<strong>${escapeHtml(t('map.youAreHere'))}</strong>`);
        map.flyTo([lat, lng], 15, { duration: 1.0 });
        setTimeout(() => userLocationMarker?.openPopup(), 500);
      },
      () => {
        locateBtn.classList.remove('is-busy');
        if (warnEl) {
          warnEl.querySelector('span').textContent = t('map.locationDenied');
          warnEl.hidden = false;
          setTimeout(() => {
            if (tileLoads > 0) warnEl.hidden = true;
          }, 3500);
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

  // Fullscreen toggle
  const fsBtn = shell.querySelector('[data-rm-fullscreen]');
  const onFsChange = () => {
    const isFs = document.fullscreenElement === shell || shell.classList.contains('is-fullscreen');
    fsBtn?.setAttribute('title', isFs ? t('map.exitFullscreen') : t('map.fullscreen'));
    setTimeout(() => map.invalidateSize(), 150);
  };
  document.addEventListener('fullscreenchange', onFsChange);

  fsBtn?.addEventListener('click', async () => {
    const isNativeFs = document.fullscreenElement === shell;
    if (isNativeFs) {
      await document.exitFullscreen?.().catch(() => {});
      shell.classList.remove('is-fullscreen');
    } else if (shell.classList.contains('is-fullscreen')) {
      shell.classList.remove('is-fullscreen');
    } else if (shell.requestFullscreen) {
      try {
        await shell.requestFullscreen();
      } catch {
        shell.classList.add('is-fullscreen');
      }
    } else {
      shell.classList.add('is-fullscreen');
    }
    onFsChange();
  });

  // Handle outside resize
  setTimeout(() => {
    try {
      map.invalidateSize();
    } catch {
      // ignore if removed
    }
  }, 140);

  const cleanup = () => {
    themeObserver.disconnect();
    document.removeEventListener('fullscreenchange', onFsChange);
    if (debounceTimer) clearTimeout(debounceTimer);
    if (activeAbort) activeAbort.abort();
  };

  const controller = { map, markerGroup, cleanup, dropSearchPin };
  mapInstances.set(container, controller);
  return controller;
}

/**
 * Renders a "Location" section inside place/hotel detail modals with a lazy-loaded
 * Google Maps iframe, "Open in Google Maps" and "Get directions" buttons.
 */
export function mountLocationSection(container, { lat, lng, label = '', approx = false } = {}) {
  if (!container) return;
  if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
    container.innerHTML = '';
    return;
  }

  const urls = buildGoogleMapsUrls(lat, lng);
  const embedSrc = `https://www.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  container.innerHTML = `
    <div class="rm-location-section">
      <div class="rm-location-header">
        <h4 style="font-size:1rem;display:flex;align-items:center;gap:0.4rem;">
          ${icon('mapPin', 16)} ${escapeHtml(t('map.locationTitle'))}
        </h4>
        ${approx ? `<span class="badge badge-muted">${escapeHtml(t('map.approxLocation'))}</span>` : ''}
      </div>

      <div class="rm-location-map-slot" id="rm-loc-slot">
        ${
          isOffline
            ? `<div class="rm-map-fallback rm-map-fallback-sm">
                <div class="rm-map-fallback-icon">${icon('map', 22)}</div>
                <p>${escapeHtml(t('map.offlineDesc'))}</p>
              </div>`
            : `<iframe
                class="rm-location-iframe"
                src="${embedSrc}"
                title="${escapeHtml(label || t('map.locationTitle'))}"
                width="100%"
                height="300"
                loading="lazy"
                referrerpolicy="strict-origin-when-cross-origin"
                allowfullscreen
              ></iframe>`
        }
      </div>

      <div class="rm-location-actions">
        <a class="btn btn-outline btn-sm" href="${urls.searchUrl}" target="_blank" rel="noopener noreferrer">
          ${icon('externalLink', 14)} ${escapeHtml(t('map.openGoogleMaps'))}
        </a>
        <a class="btn btn-page btn-sm" href="${urls.directionsUrl}" target="_blank" rel="noopener noreferrer">
          ${icon('navigation', 14)} ${escapeHtml(t('map.getDirections'))}
        </a>
      </div>
    </div>
  `;

  const iframe = container.querySelector('#rm-loc-slot iframe');
  const slot = container.querySelector('#rm-loc-slot');
  if (iframe && slot) {
    iframe.addEventListener('error', () => {
      renderFallback(slot, t('map.offlineTitle'), t('map.offlineDesc'));
    });
  }
}
