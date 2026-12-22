/**
 * Hotel Agent
 * Recommends hotels by nightly budget allocation, travel style, star rating, and facilities.
 */

import { hotelService } from '../services/hotelService.js';

export async function runHotelAgent(context) {
  const { query, nights } = context;
  const hotels = await hotelService.getHotelsByDestination(query.toCity);

  // Allocate ~38% of total trip budget for accommodation across nights & rooms needed
  const roomsNeeded = Math.max(1, Math.ceil(query.travellers / 2));
  const targetNightlyPerRoom = (query.budgetInr * 0.38) / Math.max(1, nights * roomsNeeded);

  const preferredRoomType =
    query.travelStyle === 'Luxury' ? 'Suite' : query.travelStyle === 'Comfort' ? 'Deluxe' : 'Standard';

  const scored = hotels
    .map((hotel) => {
      const styleMatch = hotel.styleTag === query.travelStyle ? 35 : 12;
      const budgetDiffRatio = Math.abs(hotel.pricePerNight - targetNightlyPerRoom) / Math.max(1500, targetNightlyPerRoom);
      const budgetScore = Math.max(0, 35 - budgetDiffRatio * 28);
      const facilityScore = Math.min(20, hotel.facilities.length * 1.8);
      const ratingScore = (hotel.reviewScore / 5) * 10;

      const aiScore = Math.round(styleMatch + budgetScore + facilityScore + ratingScore);
      return { ...hotel, aiScore };
    })
    .sort((a, b) => b.aiScore - a.aiScore);

  const topHotel = scored[0] || null;

  return {
    ...context,
    hotels: scored,
    recommendedHotelId: topHotel ? topHotel.id : null,
    recommendedRoomType: preferredRoomType
  };
}
