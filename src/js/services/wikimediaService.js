/**
 * Wikimedia Photo Service (No API key required)
 * --------------------------------------------------------------------------
 * Fetches verified, place-specific photographs directly from:
 *   1. The place's Wikipedia article (lead image + article images via origin=*)
 *   2. Wikimedia Commons search using "<place name> <city>" (via origin=*)
 *
 * Strictly filters out logos, maps, flags, icons, coats of arms, diagrams,
 * stubs, and non-photographic formats (including SVG).
 * Never pads galleries or substitutes generic/other-place filler photos.
 * Includes photo credit, license, and source link metadata.
 */

const CACHE_PREFIX = 'rm_wiki_photos_v2:';
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_CONCURRENT_REQUESTS = 4;

// Curated local photos (verified manually, exact files only — never padded or mixed with fallbacks).
// Metadata mirrors images/charminar/credits.json.
export const CHARMINAR_LOCAL_PHOTOS = Object.freeze([
  Object.freeze({
    url: 'images/charminar/1.jpg',
    title: 'Char Minar 1',
    credit: 'Rangan Datta Wiki',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Char_Minar_1.jpg',
    sourceLabel: 'Wikimedia Commons',
    description: ''
  }),
  Object.freeze({
    url: 'images/charminar/2.jpg',
    title: 'Charminar - Distant view of the main facade framed by bustling historic market streets',
    credit: 'iMahesh',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Charminar_-_Distant_view_of_the_main_facade_framed_by_bustling_historic_market_streets.jpg',
    sourceLabel: 'Wikimedia Commons',
    description: ''
  }),
  Object.freeze({
    url: 'images/charminar/3.jpg',
    title: 'A Rainy Morning, Charminar',
    credit: 'Kavurisgs',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:A_Rainy_Morning,_Charminar.jpg',
    sourceLabel: 'Wikimedia Commons',
    description: ''
  }),
  Object.freeze({
    url: 'images/charminar/4.jpg',
    title: 'Charminar (22 May 2016)',
    credit: 'Sbb1413',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Charminar_(22_May_2016).jpg',
    sourceLabel: 'Wikimedia Commons',
    description: ''
  })
]);

const CHARMINAR_MATCH_RX = /\bcharminar\b/i;

function getPinnedPlacePhotos({ wikiTitle = '', placeName = '' } = {}) {
  const w = String(wikiTitle || '').trim();
  const p = String(placeName || '').trim();
  if (CHARMINAR_MATCH_RX.test(w) || CHARMINAR_MATCH_RX.test(p)) {
    return {
      photos: CHARMINAR_LOCAL_PHOTOS.map((item) => ({ ...item })),
      articleUrl: 'https://en.wikipedia.org/wiki/Charminar',
      sourceUrl: 'https://commons.wikimedia.org/wiki/Category:Charminar',
      sourceLabel: 'Wikimedia Commons'
    };
  }
  return null;
}

function purgePinnedStorageCaches() {
  const stores = [];
  try {
    if (typeof localStorage !== 'undefined') stores.push(localStorage);
  } catch { /* ignore */ }
  try {
    if (typeof sessionStorage !== 'undefined') stores.push(sessionStorage);
  } catch { /* ignore */ }

  stores.forEach((store) => {
    try {
      const toRemove = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (!k) continue;
        if (/rm_wiki_photos|wiki_photos|place_photos/i.test(k) && CHARMINAR_MATCH_RX.test(k)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => store.removeItem(k));
    } catch { /* ignore */ }
  });
}

purgePinnedStorageCaches();

const memoryCache = new Map();
const inflightRequests = new Map();

// Concurrency queue so grids of cards don't flood Wikimedia APIs
let activeRequests = 0;
const requestQueue = [];

function enqueueRequest(fn) {
  return new Promise((resolve, reject) => {
    const run = async () => {
      activeRequests++;
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      } finally {
        activeRequests--;
        const next = requestQueue.shift();
        if (next) next();
      }
    };
    if (activeRequests < MAX_CONCURRENT_REQUESTS) {
      run();
    } else {
      requestQueue.push(run);
    }
  });
}

// Strict filename / URL filter to skip non-photo assets (word/delimiter-bounded so words like "iconic", "narrow", "maple", "celebrating" aren't rejected)
export const BAD_WIKI_IMAGE_RX =
  /(?:^|[\s_\-./(,])(?:logo|icon|flag|map|locator|coat[_\s-]?of[_\s-]?arms|symbol|stub|seal|emblem|diagram|chart|graph|wiki(?:media|pedia)?[-_\s]?logo|commons[-_\s]?logo|blank|placeholder|signature|stamp|coin|banknote|poster|banner|wordmark|escudo|blason|arms|pictogram|ambox|padlock|question[_\s-]?book|edit[-_\s]?clear|disambig|infobox|silhouette|location[_\s-]?map|district[_\s-]?map|route[_\s-]?map|metro[_\s-]?map|floor[_\s-]?plan|plan[_\s-]?of|blueprint|crest|insignia|monogram|badge|button|arrow|compass[_\s-]?rose|red[_\s-]?pog|blue[_\s-]?pog|star[_\s-]?empty|star[_\s-]?full|rating|folder|speaker|audio|video|pdf|djvu|svg)(?:$|[\s_\-./),])/i;

const BAD_EXT_RX = /\.(?:svg|gif|tiff?|pdf|djvu|ogv|ogg|webm|mp4|wav|mp3|mid)(?:$|[?#])/i;

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'into', 'over', 'city', 'park',
  'walk', 'tour', 'trail', 'view', 'point', 'viewpoint', 'sunrise', 'sunset',
  'morning', 'evening', 'night', 'show', 'ride', 'cruise', 'safari', 'trek',
  'hike', 'visit', 'explore', 'famous', 'grand', 'old', 'new', 'royal', 'local',
  'india', 'indian', 'street', 'food', 'market', 'markets', 'shopping', 'mall',
  'cafe', 'cafes', 'dining', 'dinner', 'lunch', 'top', 'best', 'complex', 'area',
  'hub', 'zone', 'center', 'centre', 'beach', 'beaches', 'temple', 'temples',
  'fort', 'palace', 'museum', 'lake', 'hill', 'hills', 'valley', 'falls',
  'waterfall', 'waterfalls', 'island', 'islands', 'garden', 'gardens', 'tower',
  'bridge', 'gate', 'square', 'road', 'avenue', 'lane', 'bazaar', 'ghat', 'sanctuary'
]);

export function sanitizeHttpUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function sanitizeMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^images\/[a-zA-Z0-9_\-./]+$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

export function stripHtml(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateCredit(text, maxLen = 60) {
  const clean = stripHtml(text);
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

function normalizeImageKey(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    // Strip thumb sizing suffix so the same Wikimedia file isn't added twice
    const path = parsed.pathname.toLowerCase().replace(/\/thumb\//, '/').replace(/\/\d+px-[^/]+$/, '');
    return `${parsed.origin}${path}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

function normalizeTitleKey(title) {
  return String(title || '')
    .replace(/^File:/i, '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
}

export function isUsableWikiImage(info, title = '') {
  if (!info || !info.url) return false;
  const thumbUrl = info.thumburl || info.url;
  const rawUrl = info.url;

  const mime = String(info.mime || '').toLowerCase();
  if (mime && !ALLOWED_MIMES.has(mime)) return false;

  if (BAD_EXT_RX.test(title) || BAD_EXT_RX.test(rawUrl) || BAD_EXT_RX.test(thumbUrl)) {
    return false;
  }

  const w = Number(info.thumbwidth || info.width || 0);
  const h = Number(info.thumbheight || info.height || 0);
  if ((w && w < 260) || (h && h < 180)) return false;

  const rawTitle = String(title || '').replace(/^File:/i, '');
  const urlFilename = rawUrl.split('/').pop() || '';
  if (BAD_WIKI_IMAGE_RX.test(rawTitle) || BAD_WIKI_IMAGE_RX.test(urlFilename)) {
    return false;
  }

  // Filter out extreme panoramic/banner aspect ratios that look like headers or lines
  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (ratio > 3.6 || ratio < 0.35) return false;
  }

  return true;
}

export function isUsableSummaryImageUrl(url) {
  if (!url) return false;
  const safe = sanitizeHttpUrl(url);
  if (!safe) return false;
  if (BAD_EXT_RX.test(safe)) return false;
  const filename = safe.split('/').pop() || '';
  if (BAD_WIKI_IMAGE_RX.test(filename)) return false;
  return true;
}

function extractPhotoObject(info, pageTitle = '', fallbackSourceUrl = '', fallbackSourceLabel = 'Wikimedia Commons') {
  const url = sanitizeHttpUrl(info.thumburl || info.url);
  if (!url) return null;

  const ext = info.extmetadata || {};
  const artist = truncateCredit(ext.Artist?.value || '', 55);
  const creditRaw = truncateCredit(ext.Credit?.value || '', 55);
  const license = truncateCredit(ext.LicenseShortName?.value || '', 30);

  let credit = artist || '';
  if (!credit && creditRaw && !/^own work$/i.test(creditRaw)) {
    credit = creditRaw;
  } else if (!credit && /^own work$/i.test(creditRaw)) {
    credit = 'Wikimedia contributor';
  }
  if (!credit) {
    credit = fallbackSourceLabel === 'Wikipedia' ? 'Wikipedia contributor' : 'Wikimedia Commons contributor';
  }

  const descUrl = sanitizeHttpUrl(info.descriptionurl || fallbackSourceUrl || '');
  const isCommons = /commons\.wikimedia\.org/i.test(descUrl) || /\/commons\//i.test(url);
  const sourceLabel = isCommons ? 'Wikimedia Commons' : fallbackSourceLabel;

  return {
    url,
    title: String(pageTitle || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim(),
    credit,
    license,
    sourceUrl: descUrl || sanitizeHttpUrl(fallbackSourceUrl),
    sourceLabel,
    description: stripHtml(ext.ImageDescription?.value || '').slice(0, 200)
  };
}

function extractKeywords(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function isCommonsResultRelevant(pageTitle, description, wikiTitle, placeName) {
  const targetKeywords = new Set([
    ...extractKeywords(wikiTitle),
    ...extractKeywords(placeName)
  ]);

  // If the place name only had generic words (rare), fall back to checking any word >= 3 chars
  if (targetKeywords.size === 0) {
    String(`${wikiTitle || ''} ${placeName || ''}`)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
      .forEach((w) => targetKeywords.add(w));
  }

  if (targetKeywords.size === 0) return true;

  const haystack = `${pageTitle || ''} ${description || ''}`.toLowerCase().replace(/_/g, ' ');
  for (const kw of targetKeywords) {
    if (haystack.includes(kw)) return true;
  }
  return false;
}

function readFromCache(key) {
  if (memoryCache.has(key)) {
    const entry = memoryCache.get(key);
    if (Date.now() - entry.ts < CACHE_TTL_MS) return entry.data;
    memoryCache.delete(key);
  }
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (entry && Date.now() - entry.ts < CACHE_TTL_MS && entry.data) {
      memoryCache.set(key, entry);
      return entry.data;
    }
    sessionStorage.removeItem(CACHE_PREFIX + key);
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeToCache(key, data) {
  const entry = { ts: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore quota errors
  }
}

function isTransientApiError(code) {
  return /cirrussearch-too-busy-error|maxlag|ratelimited|timeout|readonly|internal_api_error/i.test(String(code || ''));
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller?.signal
      });
      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
          continue;
        }
        return null;
      }
      const data = await res.json();
      if (data?.error) {
        if (isTransientApiError(data.error.code) && attempt < retries) {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
          continue;
        }
        return null;
      }
      return data;
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        continue;
      }
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

function buildCacheKey({ wikiTitle = '', placeName = '', cityName = '' }) {
  return `${String(wikiTitle || '').trim().toLowerCase()}|${String(placeName || '').trim().toLowerCase()}|${String(cityName || '').trim().toLowerCase()}`;
}

/**
 * Clean place name for Commons search (strip parenthetical notes & split compound names nicely).
 */
export function buildCommonsQuery(placeName, cityName, wikiTitle = '') {
  const cleanCity = String(cityName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\/.*$/, '')
    .trim();

  const baseName = String(wikiTitle || placeName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*&\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!baseName) return cleanCity;
  if (!cleanCity) return baseName;

  if (baseName.toLowerCase().includes(cleanCity.toLowerCase())) {
    return baseName;
  }
  return `${baseName} ${cleanCity}`;
}

/**
 * Returns cached Wikimedia result synchronously if available, else null.
 */
export function getCachedPlacePhotos({ wikiTitle = '', placeName = '', cityName = '' }) {
  const pinned = getPinnedPlacePhotos({ wikiTitle, placeName });
  if (pinned) return pinned;
  const key = buildCacheKey({ wikiTitle, placeName, cityName });
  return readFromCache(key);
}

/**
 * Fetches exact place photos from Wikimedia (NO API key, origin=*).
 *   1. Images from the place's Wikipedia article (explicit wikiTitle preferred).
 *   2. Wikimedia Commons search using "<place name> <city>".
 *
 * Returns:
 *   {
 *     photos: Array<{ url, title, credit, license, sourceUrl, sourceLabel }>,
 *     articleUrl: string,
 *     sourceUrl: string,
 *     sourceLabel: string
 *   }
 */
export async function fetchPlacePhotos({
  wikiTitle = '',
  placeName = '',
  cityName = '',
  maxPhotos = 12
} = {}) {
  const cleanWikiTitle = String(wikiTitle || placeName || '').trim();
  const cleanPlaceName = String(placeName || wikiTitle || '').trim();
  const cleanCity = String(cityName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\/.*$/, '')
    .trim();

  if (!cleanWikiTitle && !cleanPlaceName) {
    return { photos: [], articleUrl: '', sourceUrl: '', sourceLabel: '' };
  }

  const pinned = getPinnedPlacePhotos({ wikiTitle: cleanWikiTitle, placeName: cleanPlaceName });
  if (pinned) {
    return {
      ...pinned,
      photos: pinned.photos.slice(0, maxPhotos)
    };
  }

  const cacheKey = buildCacheKey({ wikiTitle: cleanWikiTitle, placeName: cleanPlaceName, cityName: cleanCity });
  const cached = readFromCache(cacheKey);
  if (cached) {
    return {
      ...cached,
      photos: cached.photos.slice(0, maxPhotos)
    };
  }

  if (inflightRequests.has(cacheKey)) {
    const res = await inflightRequests.get(cacheKey);
    return {
      ...res,
      photos: res.photos.slice(0, maxPhotos)
    };
  }

  const promise = enqueueRequest(async () => {
    const seenUrls = new Set();
    const seenTitles = new Set();
    const photos = [];
    let articleUrl = '';
    let resolvedWikiTitle = cleanWikiTitle;

    const pushPhoto = (photoObj, pageTitle = '') => {
      if (!photoObj || !photoObj.url) return false;
      const urlKey = normalizeImageKey(photoObj.url);
      const titleKey = pageTitle ? normalizeTitleKey(pageTitle) : '';
      if (urlKey && seenUrls.has(urlKey)) return false;
      if (titleKey && seenTitles.has(titleKey)) return false;
      if (urlKey) seenUrls.add(urlKey);
      if (titleKey) seenTitles.add(titleKey);
      photos.push(photoObj);
      return true;
    };

    // 1. Wikipedia article lead image + canonical title + redirects (via action=query & origin=*)
    if (cleanWikiTitle) {
      const leadApiUrl =
        `https://en.wikipedia.org/w/api.php?action=query&redirects=1&titles=${encodeURIComponent(cleanWikiTitle)}` +
        `&prop=pageimages|info&inprop=url&piprop=thumbnail|original|name&pithumbsize=900&format=json&origin=*`;
      const leadData = await fetchJsonWithTimeout(leadApiUrl, 8000);
      let leadFileName = '';
      let leadFallbackUrl = '';
      let isMissingPage = false;

      if (leadData?.query?.pages) {
        const pages = Object.values(leadData.query.pages);
        const page = pages.find((p) => p && !p.missing);
        if (page) {
          resolvedWikiTitle = page.title || resolvedWikiTitle;
          if (page.fullurl) articleUrl = sanitizeHttpUrl(page.fullurl);
          if (page.pageimage) {
            leadFileName = `File:${page.pageimage}`;
          }
          const rawLeadThumb = page.thumbnail?.source || page.original?.source || '';
          if (isUsableSummaryImageUrl(rawLeadThumb)) {
            leadFallbackUrl = sanitizeHttpUrl(rawLeadThumb);
          }
        } else {
          isMissingPage = true;
        }
      }

      if (!articleUrl && !isMissingPage && resolvedWikiTitle) {
        articleUrl = sanitizeHttpUrl(
          `https://en.wikipedia.org/wiki/${encodeURIComponent(resolvedWikiTitle.replace(/\s+/g, '_'))}`
        );
      }

      // 1a. Full metadata for the lead image if we got its filename
      let pushedLead = false;
      if (leadFileName) {
        const leadMetaUrl =
          `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(leadFileName)}` +
          `&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=900&format=json&origin=*`;
        const leadMetaData = await fetchJsonWithTimeout(leadMetaUrl, 8000);
        if (leadMetaData?.query?.pages) {
          const imgPage = Object.values(leadMetaData.query.pages)[0];
          const info = imgPage?.imageinfo?.[0];
          if (isUsableWikiImage(info, imgPage?.title || leadFileName)) {
            const photoObj = extractPhotoObject(info, imgPage?.title || leadFileName, articleUrl, 'Wikipedia');
            pushedLead = pushPhoto(photoObj, imgPage?.title || leadFileName);
          }
        }
      }

      // 1b. Keep Wikipedia's lead thumbnail as fallback if imageinfo metadata call failed or omitted size/mime
      if (!pushedLead && leadFallbackUrl) {
        const isCommons = /\/commons\//i.test(leadFallbackUrl);
        pushPhoto(
          {
            url: leadFallbackUrl,
            title: resolvedWikiTitle || cleanPlaceName,
            credit: isCommons ? 'Wikimedia Commons contributor' : 'Wikipedia contributor',
            license: '',
            sourceUrl: articleUrl,
            sourceLabel: isCommons ? 'Wikimedia Commons' : 'Wikipedia',
            description: ''
          },
          leadFileName
        );
      }

      // 1c. All images embedded in the Wikipedia article (generator=images)
      if (!isMissingPage) {
        const wikiImagesUrl =
          `https://en.wikipedia.org/w/api.php?action=query&redirects=1&titles=${encodeURIComponent(resolvedWikiTitle || cleanWikiTitle)}` +
          `&generator=images&gimlimit=30&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=900&format=json&origin=*`;
        const wikiImagesData = await fetchJsonWithTimeout(wikiImagesUrl, 8000);
        if (wikiImagesData?.query?.pages) {
          const imgPages = Object.values(wikiImagesData.query.pages);
          for (const imgPage of imgPages) {
            const info = imgPage?.imageinfo?.[0];
            const imgTitle = imgPage?.title || '';
            if (isUsableWikiImage(info, imgTitle)) {
              const photoObj = extractPhotoObject(info, imgTitle, articleUrl, 'Wikipedia');
              pushPhoto(photoObj, imgTitle);
            }
          }
        }
      }
    }

    // 2. Wikimedia Commons search using "<place name> <city>" (only to add more matching photos)
    const commonsQuery = buildCommonsQuery(cleanPlaceName, cleanCity, resolvedWikiTitle);
    const commonsSearchUrl = `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(commonsQuery)}&title=Special:MediaSearch&type=image`;

    if (photos.length < 12 && commonsQuery) {
      const commonsApiUrl =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
        `&gsrsearch=${encodeURIComponent(commonsQuery)}&gsrlimit=20` +
        `&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=900&format=json&origin=*`;
      const commonsData = await fetchJsonWithTimeout(commonsApiUrl, 8000);
      if (commonsData?.query?.pages) {
        const pages = Object.values(commonsData.query.pages).sort(
          (a, b) => (Number(a.index) || 999) - (Number(b.index) || 999)
        );
        for (const page of pages) {
          const info = page?.imageinfo?.[0];
          const imgTitle = page?.title || '';
          if (!isUsableWikiImage(info, imgTitle)) continue;
          const desc = stripHtml(info?.extmetadata?.ImageDescription?.value || '');
          if (!isCommonsResultRelevant(imgTitle, desc, resolvedWikiTitle, cleanPlaceName)) continue;
          const photoObj = extractPhotoObject(info, imgTitle, commonsSearchUrl, 'Wikimedia Commons');
          pushPhoto(photoObj, imgTitle);
        }
      }
    }

    const cappedPhotos = photos.slice(0, 12);
    const result = {
      photos: cappedPhotos,
      articleUrl,
      sourceUrl: articleUrl || (cappedPhotos.length > 0 ? cappedPhotos[0].sourceUrl || commonsSearchUrl : ''),
      sourceLabel: articleUrl ? 'Wikipedia' : cappedPhotos.length > 0 ? 'Wikimedia Commons' : ''
    };

    // Only cache non-empty results so transient network / API errors don't poison the cache for 12h
    if (cappedPhotos.length > 0) {
      writeToCache(cacheKey, result);
    }
    return result;
  });

  inflightRequests.set(cacheKey, promise);
  try {
    const res = await promise;
    return {
      ...res,
      photos: res.photos.slice(0, maxPhotos)
    };
  } finally {
    inflightRequests.delete(cacheKey);
  }
}

/**
 * Convenience helper for fetching photos of a place object from PLACES_DATA.
 */
export function fetchPhotosForPlace(place, dest = null, maxPhotos = 12) {
  if (!place) return Promise.resolve({ photos: [], articleUrl: '', sourceUrl: '', sourceLabel: '' });
  const cityName = dest?.nameEn || place.destinationId || '';
  return fetchPlacePhotos({
    wikiTitle: place.wikiTitle || place.nameEn,
    placeName: place.nameEn,
    cityName,
    maxPhotos
  });
}

/**
 * Convenience helper for fetching photos of a destination object from DESTINATIONS.
 */
export function fetchPhotosForDestination(dest, maxPhotos = 12) {
  if (!dest) return Promise.resolve({ photos: [], articleUrl: '', sourceUrl: '', sourceLabel: '' });
  return fetchPlacePhotos({
    wikiTitle: dest.wikiTitle || dest.nameEn,
    placeName: dest.nameEn,
    cityName: dest.stateEn || '',
    maxPhotos
  });
}

/**
 * Format a compact credit string for display (e.g. "Photo by John Doe · CC BY-SA 4.0").
 */
export function formatPhotoCredit(photo) {
  if (!photo) return '';
  const parts = [];
  if (photo.credit) parts.push(`Photo: ${photo.credit}`);
  if (photo.license) parts.push(photo.license);
  return parts.join(' · ');
}
