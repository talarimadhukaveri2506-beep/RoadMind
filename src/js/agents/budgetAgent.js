/**
 * Budget Agent
 * Calculates comprehensive trip costs across 6 categories and compares against user budget.
 * Also provides live recalculateBudget(trip) for instant dashboard updates.
 */

const DAILY_FOOD_BY_STYLE = {
  Budget: 750,
  Comfort: 1350,
  Luxury: 2600
};

const DAILY_TRANSPORT_BY_STYLE = {
  Budget: 550,
  Comfort: 1200,
  Luxury: 2400
};

export function calculateTripBudget(trip) {
  const travellers = Math.max(1, Number(trip.travellers) || 1);
  const days = Math.max(1, Number(trip.daysCount) || 1);
  const nights = Math.max(1, days - 1);
  const style = trip.travelStyle || 'Comfort';

  const selectedFlight =
    (trip.flights || []).find((f) => f.id === trip.selectedFlightId) || (trip.flights || [])[0];
  const selectedHotel =
    (trip.hotels || []).find((h) => h.id === trip.selectedHotelId) || (trip.hotels || [])[0];

  // Round-trip flights for all travellers
  const flightsCost = selectedFlight ? selectedFlight.pricePerPerson * 2 * travellers : 0;

  // Hotel rooms needed (up to 2 guests per Standard/Deluxe or 3 per Suite)
  const roomObj =
    selectedHotel && selectedHotel.rooms
      ? selectedHotel.rooms.find((r) => r.type === trip.selectedRoomType) || selectedHotel.rooms[0]
      : null;
  const maxGuestsPerRoom = roomObj ? roomObj.maxGuests : 2;
  const roomsNeeded = Math.max(1, Math.ceil(travellers / maxGuestsPerRoom));
  const nightlyRate = roomObj ? roomObj.pricePerNight : selectedHotel ? selectedHotel.pricePerNight : 3000;
  const hotelCost = nightlyRate * nights * roomsNeeded;

  // Food & Local transport
  const foodCost = (DAILY_FOOD_BY_STYLE[style] || 1200) * travellers * days;
  const transportCost = (DAILY_TRANSPORT_BY_STYLE[style] || 1200) * days;

  // Activities & entry fees summed from current itinerary
  let activitiesCost = 0;
  (trip.itinerary || []).forEach((day) => {
    Object.values(day.slots || {}).forEach((slotItems) => {
      slotItems.forEach((item) => {
        if (item.kind === 'place' && item.entryFeeInr) {
          activitiesCost += Number(item.entryFeeInr) * travellers;
        }
      });
    });
  });

  const subTotal = flightsCost + hotelCost + foodCost + transportCost + activitiesCost;
  const miscCost = Math.round(subTotal * 0.05);
  const totalCost = subTotal + miscCost;

  const targetBudget = Number(trip.budgetInr) || 0;
  const remaining = targetBudget - totalCost;

  return {
    flightsCost,
    hotelCost,
    foodCost,
    transportCost,
    activitiesCost,
    miscCost,
    totalCost,
    perPerson: Math.round(totalCost / travellers),
    perDay: Math.round(totalCost / days),
    targetBudget,
    remaining,
    isOverBudget: remaining < 0,
    roomsNeeded,
    nights
  };
}

export function getBudgetSavingTips(trip, budgetSummary) {
  const tips = [];
  const travellers = Math.max(1, Number(trip.travellers) || 1);
  const days = Math.max(1, Number(trip.daysCount) || 1);
  const nights = budgetSummary?.nights || Math.max(1, days - 1);
  const style = trip.travelStyle || 'Comfort';

  // 1. Cheaper flight option
  const flights = trip.flights || [];
  const currentFlight = flights.find((f) => f.id === trip.selectedFlightId) || flights[0];
  if (currentFlight && flights.length > 1) {
    const cheapestFlight = [...flights].sort((a, b) => a.pricePerPerson - b.pricePerPerson)[0];
    if (cheapestFlight && cheapestFlight.id !== currentFlight.id) {
      const save = (currentFlight.pricePerPerson - cheapestFlight.pricePerPerson) * 2 * travellers;
      if (save > 0) {
        tips.push({
          key: 'flight',
          targetTab: 'flights',
          savings: save,
          params: { airline: `${cheapestFlight.airline} ${cheapestFlight.flightNumber}` }
        });
      }
    }
  }

  // 2. Cheaper hotel or Standard room option
  const hotels = trip.hotels || [];
  const currentHotel = hotels.find((h) => h.id === trip.selectedHotelId) || hotels[0];
  if (currentHotel) {
    const currentRoom =
      (currentHotel.rooms || []).find((r) => r.type === trip.selectedRoomType) || currentHotel.rooms?.[0];
    const currentHotelTotal = budgetSummary?.hotelCost || 0;

    let bestAlt = null;
    let bestAltCost = currentHotelTotal;
    hotels.forEach((h) => {
      const stdRoom = (h.rooms || []).find((r) => r.type === 'Standard') || h.rooms?.[0];
      if (!stdRoom) return;
      const roomsNeeded = Math.max(1, Math.ceil(travellers / (stdRoom.maxGuests || 2)));
      const cost = stdRoom.pricePerNight * nights * roomsNeeded;
      if (cost < bestAltCost) {
        bestAltCost = cost;
        bestAlt = { hotel: h, room: stdRoom, cost };
      }
    });

    if (bestAlt && currentHotelTotal - bestAlt.cost >= 500) {
      tips.push({
        key: 'hotel',
        targetTab: 'hotels',
        savings: currentHotelTotal - bestAlt.cost,
        params: { hotel: bestAlt.hotel.name, room: bestAlt.room.type }
      });
    } else if (currentRoom && currentRoom.type !== 'Standard') {
      const stdRoom = (currentHotel.rooms || []).find((r) => r.type === 'Standard');
      if (stdRoom) {
        const curRooms = Math.max(1, Math.ceil(travellers / (currentRoom.maxGuests || 2)));
        const stdRooms = Math.max(1, Math.ceil(travellers / (stdRoom.maxGuests || 2)));
        const save = currentRoom.pricePerNight * nights * curRooms - stdRoom.pricePerNight * nights * stdRooms;
        if (save > 0) {
          tips.push({
            key: 'room',
            targetTab: 'hotels',
            savings: save,
            params: { hotel: currentHotel.name }
          });
        }
      }
    }
  }

  // 3. Lower travel style for food & local transport
  if (style === 'Luxury' || style === 'Comfort') {
    const nextStyle = style === 'Luxury' ? 'Comfort' : 'Budget';
    const foodSave = ((DAILY_FOOD_BY_STYLE[style] || 0) - (DAILY_FOOD_BY_STYLE[nextStyle] || 0)) * travellers * days;
    const transitSave = ((DAILY_TRANSPORT_BY_STYLE[style] || 0) - (DAILY_TRANSPORT_BY_STYLE[nextStyle] || 0)) * days;
    const totalSave = Math.max(0, foodSave + transitSave);
    if (totalSave > 0) {
      tips.push({
        key: 'style',
        targetTab: 'itinerary',
        savings: totalSave,
        params: { style: nextStyle }
      });
    }
  }

  // 4. Paid activities trimming tip
  if ((budgetSummary?.activitiesCost || 0) > 0) {
    tips.push({
      key: 'activities',
      targetTab: 'itinerary',
      savings: Math.round(budgetSummary.activitiesCost * 0.5),
      params: {}
    });
  }

  return tips.slice(0, 4);
}

export async function runBudgetAgent(context) {
  const { query, daysCount, flights, recommendedFlightId, hotels, recommendedHotelId, recommendedRoomType, itinerary } =
    context;

  const summary = calculateTripBudget({
    travellers: query.travellers,
    daysCount,
    travelStyle: query.travelStyle,
    budgetInr: query.budgetInr,
    flights,
    selectedFlightId: recommendedFlightId,
    hotels,
    selectedHotelId: recommendedHotelId,
    selectedRoomType: recommendedRoomType,
    itinerary
  });

  return {
    ...context,
    budgetSummary: summary
  };
}
