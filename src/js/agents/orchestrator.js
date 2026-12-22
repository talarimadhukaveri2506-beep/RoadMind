/**
 * Multi-Agent Orchestrator
 * Executes the 5 specialized RoamMind agents in sequence, passing enriched context
 * forward and reporting progress events for the "AI agents at work" experience.
 */

import { runFlightAgent } from './flightAgent.js';
import { runHotelAgent } from './hotelAgent.js';
import { runPlacesAgent } from './placesAgent.js';
import { runItineraryAgent } from './itineraryAgent.js';
import { runBudgetAgent } from './budgetAgent.js';
import { formatINR } from '../i18n.js';

function computeDaysCount(startDate, endDate) {
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(2, Math.min(10, diffDays));
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs all 5 agents sequentially and builds the complete Trip object.
 * @param {object} query - User trip planner inputs
 * @param {function} onProgress - Callback({ stepIndex, state: 'running'|'done', resultTextArgs })
 */
export async function orchestrateTripPlan(query, onProgress = () => {}) {
  const daysCount = computeDaysCount(query.startDate, query.endDate);
  const nights = Math.max(1, daysCount - 1);

  let context = {
    query,
    daysCount,
    nights
  };

  // 1. Flight Agent
  onProgress({ step: 'flight', status: 'running' });
  await pause(480);
  context = await runFlightAgent(context);
  const bestFlight = context.flights.find((f) => f.id === context.recommendedFlightId);
  onProgress({
    step: 'flight',
    status: 'done',
    args: {
      count: context.flights.length,
      best: bestFlight ? `${bestFlight.airline} ${bestFlight.flightNumber}` : ''
    }
  });

  // 2. Hotel Agent
  onProgress({ step: 'hotel', status: 'running' });
  await pause(480);
  context = await runHotelAgent(context);
  const bestHotel = context.hotels.find((h) => h.id === context.recommendedHotelId);
  onProgress({
    step: 'hotel',
    status: 'done',
    args: {
      count: context.hotels.length,
      best: bestHotel ? bestHotel.name : ''
    }
  });

  // 3. Places Agent
  onProgress({ step: 'places', status: 'running' });
  await pause(460);
  context = await runPlacesAgent(context);
  const topMatch = context.places[0] ? context.places[0].matchPercent : 95;
  onProgress({
    step: 'places',
    status: 'done',
    args: {
      count: context.places.length,
      topMatch
    }
  });

  // 4. Itinerary Agent
  onProgress({ step: 'itinerary', status: 'running' });
  await pause(520);
  context = await runItineraryAgent(context);
  onProgress({
    step: 'itinerary',
    status: 'done',
    args: { days: daysCount }
  });

  // 5. Budget Agent
  onProgress({ step: 'budget', status: 'running' });
  await pause(460);
  context = await runBudgetAgent(context);
  onProgress({
    step: 'budget',
    status: 'done',
    args: { total: formatINR(context.budgetSummary.totalCost) }
  });

  await pause(420);

  return {
    id: `trip_${Date.now()}`,
    fromCity: query.fromCity,
    toCity: query.toCity,
    startDate: query.startDate,
    endDate: query.endDate,
    daysCount,
    travellers: Number(query.travellers),
    budgetInr: Number(query.budgetInr),
    interests: [...query.interests],
    travelStyle: query.travelStyle,
    flights: context.flights,
    selectedFlightId: context.recommendedFlightId,
    hotels: context.hotels,
    selectedHotelId: context.recommendedHotelId,
    selectedRoomType: context.recommendedRoomType,
    places: context.places,
    itinerary: context.itinerary,
    budgetSummary: context.budgetSummary,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
