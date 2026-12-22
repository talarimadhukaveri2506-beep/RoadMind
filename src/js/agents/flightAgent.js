/**
 * Flight Agent
 * Searches flights via flightService and scores/ranks them by price, duration, and stops.
 * Travel style adjusts how heavily price vs non-stop speed is weighted.
 */

import { flightService } from '../services/flightService.js';

export async function runFlightAgent(context) {
  const { query } = context;
  const rawFlights = await flightService.searchFlights({
    fromCity: query.fromCity,
    toCity: query.toCity,
    startDate: query.startDate,
    travellers: query.travellers
  });

  const minPrice = Math.min(...rawFlights.map((f) => f.pricePerPerson));
  const maxPrice = Math.max(...rawFlights.map((f) => f.pricePerPerson));
  const minDur = Math.min(...rawFlights.map((f) => f.durationMinutes));
  const maxDur = Math.max(...rawFlights.map((f) => f.durationMinutes));

  const weights =
    query.travelStyle === 'Budget'
      ? { price: 0.6, duration: 0.2, stops: 0.2 }
      : query.travelStyle === 'Luxury'
      ? { price: 0.2, duration: 0.45, stops: 0.35 }
      : { price: 0.4, duration: 0.35, stops: 0.25 };

  const scored = rawFlights
    .map((flight) => {
      const normPrice = maxPrice === minPrice ? 1 : 1 - (flight.pricePerPerson - minPrice) / (maxPrice - minPrice);
      const normDur = maxDur === minDur ? 1 : 1 - (flight.durationMinutes - minDur) / (maxDur - minDur);
      const stopScore = flight.stops === 0 ? 1 : 0.35;

      const score = Math.round((normPrice * weights.price + normDur * weights.duration + stopScore * weights.stops) * 100);
      return { ...flight, aiScore: score };
    })
    .sort((a, b) => b.aiScore - a.aiScore);

  const recommendedFlight = scored[0] || null;

  return {
    ...context,
    flights: scored,
    recommendedFlightId: recommendedFlight ? recommendedFlight.id : null
  };
}
