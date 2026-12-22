/**
 * Realistic Indian domestic flight catalog & deterministic route schedule builder.
 * Generates 6–8 flights per (origin, destination) pair with realistic INR fares,
 * carrier codes, flight numbers, timings, stops, and durations.
 */

import { ORIGINS, DESTINATIONS } from './destinations.js';

export const AIRLINE_PHOTO_MAP = {
  '6E': { folder: 'indigo-a320neo', count: 4 },
  AI: { folder: 'air-india-b787', count: 2 },
  UK: { folder: 'vistara-a321neo', count: 3 },
  QP: { folder: 'akasa-air-b737-max', count: 1 },
  SG: { folder: 'spicejet-b737-800', count: 4 },
  IX: { folder: 'air-india-express-b737-800', count: 4 },
  EK: { folder: 'emirates-a380-800', count: 4 },
  SQ: { folder: 'singapore-airlines-a350-900', count: 4 },
  QR: { folder: 'qatar-airways-b777-300er', count: 4 },
  EY: { folder: 'etihad-airways-b787-10', count: 4 },
  TG: { folder: 'thai-airways-a350-900', count: 4 },
  MH: { folder: 'malaysia-airlines-a330-300', count: 4 },
  TK: { folder: 'turkish-airlines-b787-9', count: 4 },
  BA: { folder: 'british-airways-b777-200', count: 4 },
  AF: { folder: 'air-france-a350-900', count: 4 },
  LX: { folder: 'swiss-b777-300er', count: 4 },
  JL: { folder: 'japan-airlines-b787-8', count: 2 },
  QF: { folder: 'qantas-b787-9', count: 4 },
  FZ: { folder: 'flydubai-b737-max-8', count: 4 },
  AK: { folder: 'airasia-a320neo', count: 4 }
};

function getPrimaryAircraftImage(code) {
  const entry = AIRLINE_PHOTO_MAP[String(code || '').trim().toUpperCase()];
  return entry && entry.count > 0 ? `images/flights/${entry.folder}/1.jpg` : '';
}

let flightCreditsCache = null;
let flightCreditsPromise = null;

/**
 * Loads attribution metadata from images/flights/credits.json once.
 */
export async function loadFlightCredits() {
  if (flightCreditsCache) return flightCreditsCache;
  if (!flightCreditsPromise) {
    flightCreditsPromise = fetch('./images/flights/credits.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        const byFile = {};
        for (const item of list) {
          if (item && item.file) byFile[item.file] = item;
        }
        flightCreditsCache = byFile;
        return byFile;
      })
      .catch(() => {
        flightCreditsCache = {};
        return {};
      });
  }
  return flightCreditsPromise;
}

export function getFlightPhotoCredit(filePath) {
  if (!flightCreditsCache || !filePath) return null;
  return flightCreditsCache[filePath] || null;
}

export const AIRLINES = [
  {
    code: '6E',
    name: 'IndiGo',
    tier: 'Budget',
    color: '#1D4ED8',
    aircraftType: 'Airbus A320neo',
    aircraftImage: 'images/flights/indigo-a320neo/1.jpg',
    baggageCabin: '7 kg',
    baggageCheckIn: '15 kg'
  },
  {
    code: 'AI',
    name: 'Air India',
    tier: 'Full',
    color: '#DC2626',
    aircraftType: 'Boeing 787 Dreamliner',
    aircraftImage: 'images/flights/air-india-b787/1.jpg',
    baggageCabin: '7 kg',
    baggageCheckIn: '20 kg'
  },
  {
    code: 'UK',
    name: 'Vistara',
    tier: 'Premium',
    color: '#7C3AED',
    aircraftType: 'Airbus A321neo',
    aircraftImage: 'images/flights/vistara-a321neo/1.jpg',
    baggageCabin: '7 kg',
    baggageCheckIn: '20 kg'
  },
  {
    code: 'QP',
    name: 'Akasa Air',
    tier: 'Budget',
    color: '#EA580C',
    aircraftType: 'Boeing 737 MAX',
    aircraftImage: 'images/flights/akasa-air-b737-max/1.jpg',
    baggageCabin: '7 kg',
    baggageCheckIn: '15 kg'
  },
  {
    code: 'SG',
    name: 'SpiceJet',
    tier: 'Budget',
    color: '#E11D48',
    aircraftType: 'Boeing 737-800 NG',
    aircraftImage: 'images/flights/spicejet-b737-800/1.jpg',
    baggageCabin: '7 kg',
    baggageCheckIn: '15 kg'
  },
  {
    code: 'IX',
    name: 'Air India Express',
    tier: 'Budget',
    color: '#0F766E',
    aircraftType: 'Boeing 737-800',
    aircraftImage: 'images/flights/air-india-express-b737-800/1.jpg',
    baggageCabin: '7 kg',
    baggageCheckIn: '15 kg'
  }
];

export const INTERNATIONAL_AIRLINES = [
  { code: 'EK', name: 'Emirates', tier: 'Premium', color: '#D71920', aircraftType: 'Airbus A380-800', aircraftImage: 'images/flights/emirates-a380-800/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '30 kg' },
  { code: 'SQ', name: 'Singapore Airlines', tier: 'Premium', color: '#1E3A8A', aircraftType: 'Airbus A350-900', aircraftImage: 'images/flights/singapore-airlines-a350-900/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '30 kg' },
  { code: 'QR', name: 'Qatar Airways', tier: 'Premium', color: '#5C0632', aircraftType: 'Boeing 777-300ER', aircraftImage: 'images/flights/qatar-airways-b777-300er/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '30 kg' },
  { code: 'EY', name: 'Etihad Airways', tier: 'Premium', color: '#B48E3C', aircraftType: 'Boeing 787-10', aircraftImage: 'images/flights/etihad-airways-b787-10/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '30 kg' },
  { code: 'AI', name: 'Air India', tier: 'Full', color: '#DC2626', aircraftType: 'Boeing 787 Dreamliner', aircraftImage: 'images/flights/air-india-b787/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '25 kg' },
  { code: '6E', name: 'IndiGo', tier: 'Budget', color: '#1D4ED8', aircraftType: 'Airbus A320neo', aircraftImage: 'images/flights/indigo-a320neo/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '20 kg' },
  { code: 'TG', name: 'Thai Airways', tier: 'Full', color: '#6D28D9', aircraftType: 'Airbus A350-900', aircraftImage: 'images/flights/thai-airways-a350-900/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '25 kg' },
  { code: 'MH', name: 'Malaysia Airlines', tier: 'Full', color: '#1D4ED8', aircraftType: 'Airbus A330-300', aircraftImage: 'images/flights/malaysia-airlines-a330-300/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '25 kg' },
  { code: 'TK', name: 'Turkish Airlines', tier: 'Premium', color: '#B91C1C', aircraftType: 'Boeing 787-9', aircraftImage: 'images/flights/turkish-airlines-b787-9/1.jpg', baggageCabin: '8 kg', baggageCheckIn: '30 kg' },
  { code: 'BA', name: 'British Airways', tier: 'Premium', color: '#0B2F6B', aircraftType: 'Boeing 777-200', aircraftImage: 'images/flights/british-airways-b777-200/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '23 kg' },
  { code: 'AF', name: 'Air France', tier: 'Premium', color: '#1E40AF', aircraftType: 'Airbus A350-900', aircraftImage: 'images/flights/air-france-a350-900/1.jpg', baggageCabin: '8 kg', baggageCheckIn: '23 kg' },
  { code: 'LX', name: 'SWISS', tier: 'Premium', color: '#E11D48', aircraftType: 'Boeing 777-300ER', aircraftImage: 'images/flights/swiss-b777-300er/1.jpg', baggageCabin: '8 kg', baggageCheckIn: '23 kg' },
  { code: 'JL', name: 'Japan Airlines', tier: 'Premium', color: '#DC2626', aircraftType: 'Boeing 787-8', aircraftImage: 'images/flights/japan-airlines-b787-8/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '23 kg' },
  { code: 'QF', name: 'Qantas', tier: 'Premium', color: '#E11D48', aircraftType: 'Boeing 787-9', aircraftImage: 'images/flights/qantas-b787-9/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '30 kg' },
  { code: 'FZ', name: 'flydubai', tier: 'Budget', color: '#0284C7', aircraftType: 'Boeing 737 MAX 8', aircraftImage: 'images/flights/flydubai-b737-max-8/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '20 kg' },
  { code: 'AK', name: 'AirAsia', tier: 'Budget', color: '#EF4444', aircraftType: 'Airbus A320neo', aircraftImage: 'images/flights/airasia-a320neo/1.jpg', baggageCabin: '7 kg', baggageCheckIn: '20 kg' }
];

const INTL_ROUTE_META = {
  dubai: { airlines: ['EK', '6E', 'AI', 'FZ', 'EY', 'QR', 'SQ', 'TG', 'BA'], layovers: ['DXB', 'AUH', 'DOH', 'MCT'], baseFare: 12500, directOk: true },
  singapore: { airlines: ['SQ', '6E', 'AI', 'AK', 'MH', 'TG', 'QR', 'EK', 'QF'], layovers: ['KUL', 'BKK', 'MAA', 'BLR'], baseFare: 14500, directOk: true },
  bali: { airlines: ['SQ', 'AK', 'MH', 'AI', '6E', 'TG', 'EK', 'QR', 'QF'], layovers: ['SIN', 'KUL', 'BKK', 'DMK'], baseFare: 19500, directOk: false },
  bangkok: { airlines: ['TG', '6E', 'AI', 'AK', 'SQ', 'MH', 'FZ', 'QR', 'EK'], layovers: ['KUL', 'SIN', 'CCU', 'MAA'], baseFare: 13500, directOk: true },
  maldives: { airlines: ['6E', 'AI', 'EK', 'QR', 'SQ', 'MH', 'EY', 'TG', 'BA'], layovers: ['BLR', 'COK', 'CMB', 'MAA'], baseFare: 15500, directOk: true },
  paris: { airlines: ['AF', 'AI', 'EK', 'QR', 'EY', 'TK', 'BA', 'LX', 'SQ'], layovers: ['DXB', 'DOH', 'AUH', 'IST'], baseFare: 36500, directOk: true },
  london: { airlines: ['BA', 'AI', 'EK', 'QR', 'EY', 'TK', 'AF', 'LX', '6E'], layovers: ['DXB', 'DOH', 'AUH', 'IST'], baseFare: 35000, directOk: true },
  switzerland: { airlines: ['LX', 'AI', 'EK', 'QR', 'EY', 'TK', 'AF', 'BA', 'SQ'], layovers: ['DXB', 'DOH', 'AUH', 'FRA'], baseFare: 38500, directOk: true },
  tokyo: { airlines: ['JL', 'AI', 'SQ', 'TG', 'MH', 'EK', 'QR', 'AK', '6E'], layovers: ['SIN', 'BKK', 'KUL', 'HKG'], baseFare: 34500, directOk: true },
  kuala_lumpur: { airlines: ['MH', 'AK', '6E', 'AI', 'SQ', 'TG', 'FZ', 'EK', 'QR'], layovers: ['MAA', 'SIN', 'BKK', 'BLR'], baseFare: 12000, directOk: true },
  istanbul: { airlines: ['TK', '6E', 'AI', 'EK', 'QR', 'EY', 'FZ', 'BA', 'LX'], layovers: ['DOH', 'DXB', 'AUH', 'DEL'], baseFare: 26500, directOk: true },
  sydney: { airlines: ['QF', 'AI', 'SQ', 'MH', 'TG', 'EK', 'QR', 'AK', '6E'], layovers: ['SIN', 'KUL', 'BKK', 'DXB'], baseFare: 44000, directOk: false },
  new_york: { airlines: ['AI', 'EK', 'QR', 'EY', 'BA', 'AF', 'LX', 'SQ', 'TK'], layovers: ['DXB', 'DOH', 'LHR', 'AUH'], baseFare: 54000, directOk: true },
  rome: { airlines: ['AI', 'EK', 'QR', 'EY', 'TK', 'AF', 'BA', 'LX', 'SQ'], layovers: ['DXB', 'DOH', 'IST', 'FRA'], baseFare: 37500, directOk: true },
  santorini: { airlines: ['EK', 'QR', 'TK', 'AF', 'BA', 'LX', 'AI', 'EY', 'SQ'], layovers: ['ATH', 'IST', 'DXB', 'DOH'], baseFare: 42000, directOk: false }
};

const HUB_COORDS = {
  hyderabad: { lat: 17.385, lon: 78.4867, code: 'HYD' },
  delhi: { lat: 28.6139, lon: 77.209, code: 'DEL' },
  mumbai: { lat: 19.076, lon: 72.8777, code: 'BOM' },
  bengaluru: { lat: 12.9716, lon: 77.5946, code: 'BLR' },
  chennai: { lat: 13.0827, lon: 80.2707, code: 'MAA' },
  kolkata: { lat: 22.5726, lon: 88.3639, code: 'CCU' }
};

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function formatClock(totalMinutes) {
  const mins = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Generates 7 deterministic flights for any supported origin -> destination route.
 */
export function getFlightsForRoute(fromCityId, toCityId) {
  const origin = ORIGINS.find((o) => o.id === fromCityId) || ORIGINS[0];
  const dest = DESTINATIONS.find((d) => d.id === toCityId) || DESTINATIONS[0];
  const oCoord = HUB_COORDS[origin.id] || HUB_COORDS.hyderabad;
  const dCoord = dest.coords;

  const distanceKm = Math.max(350, Math.round(haversineKm(oCoord, dCoord)));
  const isIntl = dest.region === 'international';
  const routeHash = (origin.code.charCodeAt(0) + dest.code.charCodeAt(1)) % 70;

  if (isIntl) {
    const meta = INTL_ROUTE_META[dest.id] || {
      airlines: ['EK', 'SQ', 'QR', 'AI', '6E', 'EY', 'TK', 'BA', 'TG'],
      layovers: ['DXB', 'DOH', 'SIN', 'KUL'],
      baseFare: 24000,
      directOk: true
    };
    const baseMinutes = Math.round(70 + (distanceKm / 810) * 60);
    const originAdj =
      origin.id === 'delhi' || origin.id === 'mumbai'
        ? 0.96
        : origin.id === 'chennai' || origin.id === 'bengaluru'
        ? 1.0
        : 1.04;
    const baseFare = Math.round((meta.baseFare * originAdj + distanceKm * 1.15) / 100) * 100;

    const intlTemplates = [
      { depMin: 115, durDelta: 0, stops: meta.directOk ? 0 : 1, priceMult: 1.02, cabin: 'Economy', numSeed: 202 },
      { depMin: 265, durDelta: 25, stops: meta.directOk ? 0 : 1, priceMult: 0.92, cabin: 'Saver', numSeed: 418 },
      { depMin: 430, durDelta: 10, stops: meta.directOk ? 0 : 1, priceMult: 1.15, cabin: 'Economy Flex', numSeed: 512 },
      { depMin: 615, durDelta: 155, stops: 1, priceMult: 0.86, cabin: 'Economy', numSeed: 704 },
      { depMin: 790, durDelta: 185, stops: 1, priceMult: 0.83, cabin: 'Value', numSeed: 831 },
      { depMin: 950, durDelta: 15, stops: meta.directOk ? 0 : 1, priceMult: 1.28, cabin: 'Premium Economy', numSeed: 345 },
      { depMin: 1110, durDelta: 210, stops: 1, priceMult: 0.89, cabin: 'Economy', numSeed: 619 },
      { depMin: 1245, durDelta: 140, stops: 1, priceMult: 0.95, cabin: 'Economy Flex', numSeed: 908 },
      { depMin: 1365, durDelta: 30, stops: meta.directOk ? 0 : 1, priceMult: 1.08, cabin: 'Economy', numSeed: 127 }
    ];

    return intlTemplates.map((tpl, idx) => {
      const code = meta.airlines[idx % meta.airlines.length];
      const carrier =
        INTERNATIONAL_AIRLINES.find((a) => a.code === code) ||
        AIRLINES.find((a) => a.code === code) ||
        INTERNATIONAL_AIRLINES[0];
      const durationMinutes = baseMinutes + tpl.durDelta + (idx % 3) * 15;
      const dep = tpl.depMin + ((routeHash * (idx + 1)) % 35);
      const arr = dep + durationMinutes;
      const pricePerPerson = Math.round((baseFare * tpl.priceMult) / 100) * 100;
      const stopCity = tpl.stops === 1 ? meta.layovers[(idx + routeHash) % meta.layovers.length] : null;

      return {
        id: `fl_${origin.id}_${dest.id}_${idx + 1}`,
        airline: carrier.name,
        airlineCode: carrier.code,
        airlineColor: carrier.color,
        flightNumber: `${carrier.code}-${tpl.numSeed + routeHash + idx}`,
        fromCity: origin.id,
        fromCode: origin.code,
        toCity: dest.id,
        toCode: dest.code,
        departureTime: formatClock(dep),
        arrivalTime: formatClock(arr),
        durationMinutes,
        stops: tpl.stops,
        stopCity,
        pricePerPerson,
        cabinClass: tpl.cabin,
        aircraftType: carrier.aircraftType || 'Boeing 787 Dreamliner',
        aircraftImage: carrier.aircraftImage || getPrimaryAircraftImage(carrier.code),
        baggageCabin: carrier.baggageCabin || '7 kg',
        baggageCheckIn: carrier.baggageCheckIn || '25 kg'
      };
    });
  }

  const baseMinutes = Math.round(55 + (distanceKm / 780) * 60);
  const baseFare = Math.round((2700 + distanceKm * 3.1) / 50) * 50;

  // Deterministic stop city different from origin and dest
  const stopHub = ORIGINS.find((o) => o.id !== origin.id && o.id !== dest.id) || ORIGINS[2];

  const templates = [
    { airlineIdx: 0, depMin: 375, durDelta: 0, stops: 0, priceMult: 0.94, cabin: 'Economy', numSeed: 412 },
    { airlineIdx: 3, depMin: 510, durDelta: 10, stops: 0, priceMult: 0.89, cabin: 'Saver', numSeed: 1304 },
    { airlineIdx: 1, depMin: 645, durDelta: 15, stops: 0, priceMult: 1.12, cabin: 'Economy Flex', numSeed: 541 },
    { airlineIdx: 2, depMin: 810, durDelta: 5, stops: 0, priceMult: 1.24, cabin: 'Premium Economy', numSeed: 835 },
    { airlineIdx: 4, depMin: 940, durDelta: 95, stops: 1, priceMult: 0.83, cabin: 'Economy', numSeed: 271 },
    { airlineIdx: 5, depMin: 1115, durDelta: 80, stops: 1, priceMult: 0.87, cabin: 'Value', numSeed: 918 },
    { airlineIdx: 0, depMin: 1265, durDelta: 5, stops: 0, priceMult: 1.02, cabin: 'Economy', numSeed: 689 }
  ];

  return templates.map((tpl, idx) => {
    const carrier = AIRLINES[tpl.airlineIdx];
    const durationMinutes = baseMinutes + tpl.durDelta;
    const dep = tpl.depMin + ((routeHash * (idx + 1)) % 25);
    const arr = dep + durationMinutes;
    const pricePerPerson = Math.round((baseFare * tpl.priceMult) / 50) * 50;

    return {
      id: `fl_${origin.id}_${dest.id}_${idx + 1}`,
      airline: carrier.name,
      airlineCode: carrier.code,
      airlineColor: carrier.color,
      flightNumber: `${carrier.code}-${tpl.numSeed + routeHash + idx}`,
      fromCity: origin.id,
      fromCode: origin.code,
      toCity: dest.id,
      toCode: dest.code,
      departureTime: formatClock(dep),
      arrivalTime: formatClock(arr),
      durationMinutes,
      stops: tpl.stops,
      stopCity: tpl.stops === 1 ? stopHub.code : null,
      pricePerPerson,
      cabinClass: tpl.cabin,
      aircraftType: carrier.aircraftType || 'Airbus A320neo',
      aircraftImage: carrier.aircraftImage || getPrimaryAircraftImage(carrier.code),
      baggageCabin: carrier.baggageCabin || '7 kg',
      baggageCheckIn: carrier.baggageCheckIn || '15 kg'
    };
  });
}

const ALL_AIRLINE_BRANDS = [...AIRLINES, ...INTERNATIONAL_AIRLINES];

/**
 * Resolves the verified local aircraft photo path for a flight,
 * ensuring even previously saved trips never show stale Unsplash or place URLs.
 */
export function getFlightAircraftImage(flight) {
  const code = String(flight?.airlineCode || '').trim().toUpperCase();
  const byCode = getPrimaryAircraftImage(code);
  if (byCode) return byCode;
  const match = ALL_AIRLINE_BRANDS.find(
    (a) => a.name.toLowerCase() === String(flight?.airline || '').toLowerCase()
  );
  return match?.aircraftImage || '';
}

/**
 * Returns airline badge initials + brand color (no external logos).
 */
export function getAirlineBadgeMeta(flight) {
  const code = String(flight?.airlineCode || '').trim().toUpperCase();
  const match = ALL_AIRLINE_BRANDS.find(
    (a) => a.code === code || a.name.toLowerCase() === String(flight?.airline || '').toLowerCase()
  );
  const name = flight?.airline || match?.name || 'Airline';
  const initials =
    code ||
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join('')
      .toUpperCase() ||
    'FL';
  return {
    initials: initials.slice(0, 2),
    color: flight?.airlineColor || match?.color || '#0F766E',
    name
  };
}

/**
 * Builds the flight gallery using ONLY verified local aircraft photos matching
 * the flight's airline and aircraft type. Never includes place photos or filler images.
 */
export function buildFlightGallery(flight) {
  const code = String(flight?.airlineCode || '').trim().toUpperCase();
  const match = ALL_AIRLINE_BRANDS.find(
    (a) => a.code === code || a.name.toLowerCase() === String(flight?.airline || '').toLowerCase()
  );
  const resolvedCode = match?.code || code;
  const mapEntry = AIRLINE_PHOTO_MAP[resolvedCode];
  if (!mapEntry || !mapEntry.count) return [];

  const airlineName = flight?.airline || match?.name || 'Airline';
  const aircraftName = flight?.aircraftType || match?.aircraftType || 'Aircraft';
  const items = [];

  for (let i = 1; i <= mapEntry.count; i++) {
    const filePath = `images/flights/${mapEntry.folder}/${i}.jpg`;
    const credit = getFlightPhotoCredit(filePath);
    items.push({
      url: filePath,
      category: 'Aircraft',
      caption: `${airlineName} ${aircraftName}${credit?.title ? ` — ${credit.title}` : ''}`,
      author: credit?.author || '',
      license: credit?.license || '',
      licenseUrl: credit?.licenseUrl || '',
      sourceUrl: credit?.sourceUrl || '',
      sourceLabel: credit?.sourceLabel || 'Wikimedia Commons',
      representative: Boolean(credit?.representative)
    });
  }

  return items;
}
