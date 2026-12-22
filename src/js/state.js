/**
 * Central application state store for RoamMind.
 * Syncs theme, active trip, and view route across components cleanly.
 */

const THEME_KEY = 'roammind_theme';
const ACTIVE_TRIP_KEY = 'roammind_active_trip';

function loadInitialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

function loadActiveTrip() {
  try {
    const raw = localStorage.getItem(ACTIVE_TRIP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const state = {
  user: null,
  route: 'auth', // 'auth' | 'home' | 'planning' | 'dashboard' | 'bookings' | 'trips' | 'profile'
  dashboardTab: 'flights', // 'flights' | 'hotels' | 'places' | 'itinerary' | 'budget'
  theme: loadInitialTheme(),
  plannerDraft: null,
  activeTrip: loadActiveTrip()
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  listeners.forEach((fn) => fn(state));
}

export function setTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, state.theme);
  document.documentElement.setAttribute('data-theme', state.theme);
  notify();
}

export function toggleTheme() {
  setTheme(state.theme === 'dark' ? 'light' : 'dark');
}

export function applyInitialTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
}

export function setActiveTrip(trip) {
  state.activeTrip = trip;
  if (trip) {
    localStorage.setItem(ACTIVE_TRIP_KEY, JSON.stringify(trip));
  } else {
    localStorage.removeItem(ACTIVE_TRIP_KEY);
  }
  notify();
}

export function clearSessionState() {
  state.user = null;
  state.plannerDraft = null;
  state.pendingQuery = null;
  state.dashboardTab = 'flights';
  if (typeof window !== 'undefined') {
    delete window.__rmDashFilters;
  }
  setActiveTrip(null);
}
