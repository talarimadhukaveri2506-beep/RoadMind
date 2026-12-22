/**
 * RoamMind Main Application Controller
 * Initializes i18n, theme, authentication guard, router, and shell rendering.
 */

import { initI18n, applyTranslations, t } from './i18n.js';
import { state, applyInitialTheme, setActiveTrip, clearSessionState, subscribe } from './state.js';
import { authService } from './services/authService.js';
import { renderNavbar, bindNavbarEvents } from './components/navbar.js';
import { renderFooter, bindFooterEvents } from './components/footer.js';
import { showToast } from './components/toast.js';
import { mountRoami } from './components/roamiWidget.js';
import { renderAuthPage } from './pages/authPage.js';
import { renderHomePage } from './pages/homePage.js';
import { renderAgentsScreen } from './pages/agentsScreen.js';
import { renderDashboardPage } from './pages/dashboardPage.js';
import { renderBookingsPage } from './pages/bookingsPage.js';
import { renderTripsPage } from './pages/tripsPage.js';
import { renderProfilePage } from './pages/profilePage.js';
import { HOTELS_BY_DESTINATION } from '../data/hotelsData.js';
import { DESTINATIONS } from '../data/destinations.js';
import { PLACES_DATA } from '../data/placesData.js';

const appRoot = document.getElementById('app');

function navigate(route, tab = null, { push = true, resetScroll = true } = {}) {
  const prevRoute = state.route;
  const prevTab = state.dashboardTab;

  if (!state.user && route !== 'auth') {
    state.route = 'auth';
  } else {
    state.route = route;
    if (tab) state.dashboardTab = tab;
  }
  const hash = state.route === 'dashboard' ? `#dashboard/${state.dashboardTab}` : `#${state.route}`;
  if (window.location.hash !== hash) {
    if (push) {
      window.history.pushState(null, '', hash);
    } else {
      window.history.replaceState(null, '', hash);
    }
  }
  renderApp();
  if (resetScroll && (prevRoute !== state.route || prevTab !== state.dashboardTab)) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function handleLogout() {
  authService.logout();
  clearSessionState();
  state.route = 'auth';
  showToast(t('auth.logoutSuccess'), 'info');
  navigate('auth', null, { push: false });
}

function renderApp() {
  if (typeof window.__rmHeroCleanup === 'function') {
    try {
      window.__rmHeroCleanup();
    } catch {
      // ignore cleanup errors
    }
    window.__rmHeroCleanup = null;
  }

  // Auth guard: redirect every page to login if not logged in
  if (!state.user) {
    state.route = 'auth';
    renderAuthPage(appRoot, {
      onSuccess: (user) => {
        state.user = user;
        if (state.activeTrip && state.activeTrip.userId && state.activeTrip.userId !== user.id) {
          setActiveTrip(null);
        }
        window.__rmDashFilters = undefined;
        navigate('home');
      },
      onRerender: () => renderApp()
    });
    applyTranslations(appRoot);
    mountRoami({ onNavigate: navigate });
    return;
  }

  const activeThemeKey = state.route === 'dashboard' ? (state.dashboardTab || 'flights') : state.route;

  appRoot.innerHTML = `
    <div class="app-shell" data-page-theme="${activeThemeKey}">
      <div id="navbar-mount"></div>
      <main class="app-main" id="page-mount"></main>
      <div id="footer-mount"></div>
    </div>
  `;

  const navMount = document.getElementById('navbar-mount');
  const pageMount = document.getElementById('page-mount');
  const footerMount = document.getElementById('footer-mount');

  navMount.innerHTML = renderNavbar({
    onNavigate: navigate,
    onLogout: handleLogout,
    onLangChange: () => renderApp()
  });
  bindNavbarEvents(navMount, {
    onNavigate: navigate,
    onLogout: handleLogout,
    onLangChange: () => renderApp()
  });

  footerMount.innerHTML = renderFooter();
  bindFooterEvents(footerMount, navigate);

  if (state.route === 'home') {
    renderHomePage(pageMount, {
      onPlanSubmit: (query) => {
        state.pendingQuery = query;
        navigate('planning');
      }
    });
  } else if (state.route === 'planning') {
    if (!state.pendingQuery) {
      navigate('home', null, { push: false });
      return;
    }
    renderAgentsScreen(pageMount, state.pendingQuery, {
      onComplete: (trip) => {
        const ownedTrip = { ...trip, userId: state.user.id };
        window.__rmDashFilters = undefined;
        setActiveTrip(ownedTrip);
        state.dashboardTab = 'flights';
        navigate('dashboard', 'flights');
      }
    });
  } else if (state.route === 'dashboard') {
    renderDashboardPage(pageMount, {
      onTabChange: (tab) => navigate('dashboard', tab),
      onGoHome: () => navigate('home'),
      onGoBookings: () => navigate('bookings')
    });
  } else if (state.route === 'bookings') {
    renderBookingsPage(pageMount, {
      onExploreHotels: () => (state.activeTrip ? navigate('dashboard', 'hotels') : navigate('home'))
    });
  } else if (state.route === 'trips') {
    renderTripsPage(pageMount, {
      onOpenTrip: (trip) => {
        window.__rmDashFilters = undefined;
        setActiveTrip(trip);
        navigate('dashboard', 'flights');
      },
      onGoHome: () => navigate('home')
    });
  } else if (state.route === 'profile') {
    renderProfilePage(pageMount, {
      onProfileUpdated: () => renderApp()
    });
  } else {
    navigate('home', null, { push: false });
  }

  applyTranslations(appRoot);
  mountRoami({ onNavigate: navigate });
}

function parseHashRoute() {
  const rawHash = window.location.hash.replace('#', '');
  if (rawHash.startsWith('dashboard/')) {
    return { route: 'dashboard', tab: rawHash.split('/')[1] || 'flights' };
  }
  if (['home', 'dashboard', 'bookings', 'trips', 'profile'].includes(rawHash)) {
    return { route: rawHash, tab: null };
  }
  return { route: 'home', tab: null };
}

async function bootstrap() {
  try {
    applyInitialTheme();
    await initI18n();

    // Check active session
    const sessionUser = authService.getSessionUser();
    state.user = sessionUser;

    // Ensure activeTrip belongs to the current user
    if (sessionUser && state.activeTrip && state.activeTrip.userId && state.activeTrip.userId !== sessionUser.id) {
      setActiveTrip(null);
    }

    // Respect URL hash only when authenticated; otherwise always start at auth
    if (sessionUser) {
      const parsed = parseHashRoute();
      state.route = parsed.route;
      if (parsed.tab) state.dashboardTab = parsed.tab;
    } else {
      state.route = 'auth';
    }

    window.addEventListener('hashchange', () => {
      if (!state.user) return;
      const parsed = parseHashRoute();
      navigate(parsed.route, parsed.tab, { push: false });
    });

    // Re-render when theme changes
    let lastTheme = state.theme;
    subscribe((s) => {
      if (s.theme !== lastTheme) {
        lastTheme = s.theme;
        renderApp();
      }
    });

    renderApp();
  } catch (err) {
    console.error('RoamMind failed to initialize:', err);
    if (appRoot) {
      appRoot.innerHTML = `
        <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Inter,system-ui,sans-serif;background:#0b1220;color:#e2e8f0;">
          <div style="max-width:520px;background:#111827;border:1px solid #ef4444;border-radius:16px;padding:28px;">
            <h1 style="margin:0 0 10px;font-size:1.25rem;color:#fca5a5;">Failed to load RoamMind</h1>
            <p style="margin:0;line-height:1.5;color:#cbd5e1;">${String(err?.message || err)}</p>
          </div>
        </div>
      `;
    }
  }
}

bootstrap();

window.__rmHotelAudit = function () {
  const rows = Object.entries(HOTELS_BY_DESTINATION).map(([destination, list]) => {
    const minPhotos = list.length
      ? Math.min(...list.map((h) => (Array.isArray(h.images) ? h.images.length : Array.isArray(h.photos) ? h.photos.length : 0)))
      : 0;
    return {
      destination,
      hotels: list.length,
      minPhotos
    };
  });
  console.table(rows);
  return rows;
};

window.__rmPlaceAudit = function () {
  const rows = DESTINATIONS.map((d) => {
    const list = PLACES_DATA.filter((p) => p.destinationId === d.id);
    const minPhotos = list.length
      ? Math.min(...list.map((p) => (Array.isArray(p.images) ? p.images.length : 0)))
      : 0;
    return {
      destination: d.id,
      places: list.length,
      minPhotos
    };
  });
  console.table(rows);
  return rows;
};
