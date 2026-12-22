/**
 * Flight Service Layer
 * --------------------------------------------------------------------------
 * Abstracts flight data access behind an async API-ready interface.
 * Currently backed by local sample schedules (/data/flightsData.js).
 * To integrate a live GDS/airline API (e.g., Amadeus Flight Offers Search),
 * replace the body of searchFlights() while preserving the returned Flight shape.
 */

import { getFlightsForRoute } from '../../data/flightsData.js';

export const flightService = {
  /**
   * Search flights for an origin -> destination route.
   * @param {{ fromCity: string, toCity: string, startDate?: string, travellers?: number }} query
   * @returns {Promise<Array>}
   */
  async searchFlights({ fromCity, toCity }) {
    const flights = getFlightsForRoute(fromCity, toCity);
    return flights.map((f) => ({ ...f }));
  }
};
