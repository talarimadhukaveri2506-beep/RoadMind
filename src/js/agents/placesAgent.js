/**
 * Places Agent
 * Ranks tourist places for the destination using user interests and calculates Match % (62% - 99%).
 */

import { placesService } from '../services/placesService.js';

export async function runPlacesAgent(context) {
  const { query } = context;
  const rawPlaces = await placesService.getPlacesByDestination(query.toCity);
  const selectedInterests = query.interests || [];

  const scored = rawPlaces
    .map((place) => {
      const overlap = place.interests.filter((tag) => selectedInterests.includes(tag)).length;
      const denominator = Math.max(1, Math.min(selectedInterests.length, place.interests.length));
      const interestRatio = overlap / denominator;
      const ratingBonus = ((place.rating - 4.0) / 1.0) * 14;
      const rawMatch = 60 + interestRatio * 30 + ratingBonus;
      const matchPercent = Math.min(99, Math.max(60, Math.round(rawMatch)));

      return { ...place, matchPercent };
    })
    .sort((a, b) => b.matchPercent - a.matchPercent || b.rating - a.rating);

  return {
    ...context,
    places: scored
  };
}
