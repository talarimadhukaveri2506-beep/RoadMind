/**
 * Hotel Service Layer
 * --------------------------------------------------------------------------
 * Abstracts hotel inventory, details, and availability behind async methods.
 * Currently backed by /data/hotelsData.js.
 * Swap this module to connect a real Hotel API (e.g., Amadeus Hotel Search /
 * Booking.com Partner API) without changing agents or UI components.
 */

import { HOTELS_BY_DESTINATION, ALL_HOTELS } from '../../data/hotelsData.js';

export const hotelService = {
  /**
   * Fetch all hotels for a destination.
   * @param {string} destinationId
   * @returns {Promise<Array>}
   */
  async getHotelsByDestination(destinationId) {
    const list = HOTELS_BY_DESTINATION[destinationId] || [];
    return list.map((h) => ({ ...h }));
  },

  /**
   * Fetch a single hotel by ID.
   * @param {string} hotelId
   * @returns {Promise<object|null>}
   */
  async getHotelById(hotelId) {
    return ALL_HOTELS.find((h) => h.id === hotelId) || null;
  }
};
