/**
 * Places & Destinations Service Layer
 * --------------------------------------------------------------------------
 * Abstracts destination and attraction lookups behind async methods.
 * Currently backed by /data/destinations.js and /data/placesData.js.
 */

import { ORIGINS, DESTINATIONS } from '../../data/destinations.js';
import { PLACES_DATA } from '../../data/placesData.js';

export const placesService = {
  getOrigins() {
    return ORIGINS;
  },

  getDestinations() {
    return DESTINATIONS;
  },

  getDestinationById(id) {
    return DESTINATIONS.find((d) => d.id === id) || null;
  },

  getOriginById(id) {
    return ORIGINS.find((o) => o.id === id) || null;
  },

  async getPlacesByDestination(destinationId) {
    return PLACES_DATA.filter((p) => p.destinationId === destinationId).map((p) => ({ ...p }));
  },

  getAllPlaces() {
    return PLACES_DATA.map((p) => ({ ...p }));
  }
};
