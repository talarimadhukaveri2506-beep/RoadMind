# RoamMind

> **Your AI crew for every journey.**

RoamMind (TripMate AI) is an intelligent multi-agent travel planning and recommendation web application built with HTML5, CSS3, and modular vanilla JavaScript (ES Modules).

## Problems Solved
1. **Flight Search** — Finds and ranks 6+ realistic carrier options per route by fare, duration, and stops.
2. **Hotel Comparison & Booking** — Compares 6+ hotels per destination with photo galleries, room types (Standard/Deluxe/Suite), facility icons, and end-to-end room booking.
3. **Day-wise Itinerary** — Distributes top sights across Day 1 to the final day, clustering nearby attractions, adding meal buffers, arrival, and return departure.
4. **Live INR Budgeting** — Calculates Flights, Hotel, Food, Local Transport, Activities, and Miscellaneous costs with Chart.js visualizations and instant updates when selections change.
5. **Interest-Matched Places** — Ranks 8+ attractions per destination using your selected interests with a transparent **Match %** score.

---

## Folder Structure

```text
RoamMind/
├── index.html                  # SPA entry point, favicon, Google Fonts, Chart.js
├── README.md                   # Documentation
├── assets/
│   ├── favicon.svg             # RoamMind map-pin neural SVG symbol
│   ├── logo.svg                # Light-mode full logo lockup
│   └── logo-dark.svg           # Dark-mode full logo lockup
├── css/
│   ├── variables.css           # Light & dark theme design tokens
│   ├── base.css                # Reset, buttons, forms, modals, toasts, animations
│   ├── layout.css              # Split auth, sticky navbar, hero, dashboard, footer
│   └── components.css          # Agents runner, flights, hotels, places, itinerary, charts
├── data/
│   ├── i18n/
│   │   ├── en.json             # English translations
│   │   └── te.json             # Telugu (తెలుగు) translations
│   ├── destinations.js         # 8 Indian destinations & 6 origin hubs
│   ├── flightsData.js          # Domestic airline schedule generator
│   ├── hotelsData.js           # 48 hotels (6/destination) with galleries & room tiers
│   └── placesData.js           # 64 curated tourist places (8/destination, EN + TE)
└── js/
    ├── app.js                  # Auth guard, router, and app lifecycle
    ├── state.js                # State store & localStorage persistence
    ├── i18n.js                 # Translation engine, t(), EN/TE date & INR formatters
    ├── services/               # Swappable API-ready service layer
    │   ├── authService.js
    │   ├── flightService.js
    │   ├── hotelService.js
    │   ├── placesService.js
    │   └── tripService.js
    ├── agents/                 # Multi-agent engine
    │   ├── flightAgent.js
    │   ├── hotelAgent.js
    │   ├── placesAgent.js
    │   ├── itineraryAgent.js
    │   ├── budgetAgent.js
    │   └── orchestrator.js
    ├── components/
    │   ├── logo.js
    │   ├── icons.js
    │   ├── navbar.js
    │   ├── footer.js
    │   ├── toast.js
    │   └── hotelModal.js
    └── pages/
        ├── authPage.js
        ├── homePage.js
        ├── agentsScreen.js
        ├── dashboardPage.js
        ├── bookingsPage.js
        ├── tripsPage.js
        └── profilePage.js
```

---

## How the Multi-Agent Engine Works

`js/agents/orchestrator.js` runs five specialized agents sequentially, passing the enriched trip context forward and emitting live progress updates to `agentsScreen.js`:

1. **`flightAgent.js`**: Queries `flightService.searchFlights()`, normalizes price, duration, and non-stop status, and scores flights according to the user's `travelStyle` (`Budget` favors lowest fare; `Luxury` favors non-stop speed).
2. **`hotelAgent.js`**: Queries `hotelService.getHotelsByDestination()`, computes target nightly allocation (~38% of budget across rooms needed), and ranks properties by style match, nightly budget fit, facilities, and guest review score.
3. **`placesAgent.js`**: Queries `placesService.getPlacesByDestination()`, computes a `matchPercent` (`60%–99%`) from interest overlap + rating, and sorts top attractions first.
4. **`itineraryAgent.js`**: Groups ranked places by geographical `cluster`, schedules 3–4 activities per day across `Morning`, `Afternoon`, `Evening`, and `Night` slots, adds Day 1 arrival + hotel check-in, meal buffers, and final-day check-out + return departure.
5. **`budgetAgent.js`**: Aggregates round-trip flights, hotel stay (`roomsNeeded × nights × roomPrice`), style-adjusted food & local transport, activity entry fees, and 5% miscellaneous buffer. Exposes `calculateTripBudget(trip)` for real-time updates whenever the user switches flights, hotels, room types, or itinerary items.

---

## Plugging In Real APIs (Service Layer Pattern)

All data fetching is isolated behind `/js/services/`:
- **`js/services/flightService.js`**: Replace `searchFlights({ fromCity, toCity, startDate, travellers })` with a `fetch()` call to the **Amadeus Flight Offers Search API** (or Skyscanner/AviationStack) and map the response to RoamMind's `Flight` object shape.
- **`js/services/hotelService.js`**: Replace `getHotelsByDestination(destinationId)` and `getHotelById(hotelId)` with calls to the **Amadeus Hotel List / Offers API** or **Booking.com Partner API**.
- **`js/services/placesService.js`**: Replace `getPlacesByDestination(destinationId)` with **Google Places API** or **OpenTripMap API** while keeping `nameEn` / `nameTe` localization.

No changes are required in any agent or UI component when swapping the service layer.

---

## Running Locally

Because RoamMind uses ES Modules (`<script type="module">`) and `fetch()` for JSON i18n dictionaries, serve it over HTTP rather than `file://`:

```bash
# Using Python 3
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
