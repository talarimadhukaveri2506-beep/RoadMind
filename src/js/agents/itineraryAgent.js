/**
 * Itinerary Agent
 * Spreads top-ranked places across Day 1..N (3–4 activities/day), groups nearby clusters
 * on the same day, adds meals and travel time, places arrival/flight on Day 1 and
 * check-out/departure on the final day.
 */

function addDaysIso(startIso, offset) {
  const [y, m, day] = startIso.split('-').map(Number);
  const d = new Date(y, m - 1, day + offset);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function makeActivity(overrides) {
  return {
    id: `act_${Math.random().toString(36).slice(2, 9)}`,
    kind: 'place', // 'flight' | 'meal' | 'place' | 'transit'
    placeId: null,
    titleEn: '',
    titleTe: '',
    descEn: '',
    descTe: '',
    durationHours: 1.5,
    entryFeeInr: 0,
    cluster: '',
    ...overrides
  };
}

function slotForBestTime(bestTime) {
  const map = {
    Morning: 'morning',
    Afternoon: 'afternoon',
    Evening: 'evening',
    Night: 'night'
  };
  return map[bestTime] || 'afternoon';
}

export async function runItineraryAgent(context) {
  const { query, daysCount, places, flights, recommendedFlightId, hotels, recommendedHotelId } = context;

  const flight = flights.find((f) => f.id === recommendedFlightId) || flights[0];
  const hotel = hotels.find((h) => h.id === recommendedHotelId) || hotels[0];

  // Group places by geographical cluster while preserving interest Match % order
  const clusterOrder = [];
  const byCluster = new Map();
  places.forEach((p) => {
    if (!byCluster.has(p.cluster)) {
      byCluster.set(p.cluster, []);
      clusterOrder.push(p.cluster);
    }
    byCluster.get(p.cluster).push(p);
  });

  // Flatten cluster-grouped queue so nearby sights fall consecutively onto the same days
  const orderedQueue = clusterOrder.flatMap((c) => byCluster.get(c));

  // Distribute unique sights proportionally across days without repeating places
  const totalSights = orderedQueue.length;
  const targetByDay = Array.from({ length: daysCount }, (_, idx) => {
    if (daysCount === 2) return 2;
    if (idx === 0 || idx === daysCount - 1) return 1;
    return 2;
  });
  let allocated = targetByDay.reduce((sum, n) => sum + n, 0);
  // Top up middle days first, then arrival/departure days (max 4 middle, max 2 travel days)
  while (allocated < totalSights) {
    let added = false;
    for (let i = 1; i < daysCount - 1 && allocated < totalSights; i++) {
      if (targetByDay[i] < 4) {
        targetByDay[i] += 1;
        allocated += 1;
        added = true;
      }
    }
    if (!added && daysCount >= 1 && targetByDay[0] < 2 && allocated < totalSights) {
      targetByDay[0] += 1;
      allocated += 1;
      added = true;
    }
    if (!added && daysCount >= 2 && targetByDay[daysCount - 1] < 2 && allocated < totalSights) {
      targetByDay[daysCount - 1] += 1;
      allocated += 1;
      added = true;
    }
    if (!added) break;
  }

  const leisureIdeas = [
    {
      titleEn: 'Local Market & Souvenir Walk',
      titleTe: 'స్థానిక మార్కెట్ & షాపింగ్ విహారం',
      descEn: 'Explore artisan crafts, spices, and regional keepsakes at leisure.',
      descTe: 'స్థానిక హస్తకళలు మరియు జ్ఞాపికలను ప్రశాంతంగా అన్వేషించండి.',
      slot: 'evening'
    },
    {
      titleEn: 'Regional Café & Street Food Trail',
      titleTe: 'స్థానిక కేఫ్ & రుచుల యాత్ర',
      descEn: 'Relax at popular local cafés and sample authentic regional snacks.',
      descTe: 'ప్రసిద్ధ స్థానిక కేఫ్‌లలో విశ్రాంతి తీసుకుంటూ రుచికరమైన వంటకాలను ఆస్వాదించండి.',
      slot: 'afternoon'
    },
    {
      titleEn: 'Sunset Stroll & Wellness Time',
      titleTe: 'సూర్యాస్తమయ నడక & విశ్రాంతి',
      descEn: 'Unwind by a scenic promenade or enjoy spa & hotel amenities.',
      descTe: 'సుందరమైన తీరంలో నడుస్తూ లేదా హోటల్ సౌకర్యాలతో విశ్రాంతి తీసుకోండి.',
      slot: 'evening'
    }
  ];

  const itinerary = [];
  let cursor = 0;
  let leisureCursor = 0;

  for (let i = 0; i < daysCount; i++) {
    const dayNum = i + 1;
    const isFirst = dayNum === 1;
    const isLast = dayNum === daysCount;

    const slots = {
      morning: [],
      afternoon: [],
      evening: [],
      night: []
    };

    // Day 1 arrival & check-in
    if (isFirst) {
      slots.morning.push(
        makeActivity({
          kind: 'flight',
          titleEn: `Arrival via ${flight ? `${flight.airline} (${flight.flightNumber})` : 'Flight'}`,
          titleTe: `${flight ? `${flight.airline} (${flight.flightNumber})` : 'విమానం'} ద్వారా రాక`,
          descEn: `Land at ${flight ? flight.toCode : ''} (${flight ? flight.arrivalTime : ''}) & transfer to ${hotel ? hotel.name : 'hotel'}.`,
          descTe: `${flight ? flight.toCode : ''} వద్ద దిగి (${flight ? flight.arrivalTime : ''}) ${hotel ? hotel.name : 'హోటల్'} లో చెక్-ఇన్.`,
          durationHours: 2.0
        })
      );
    } else {
      slots.morning.push(
        makeActivity({
          kind: 'meal',
          titleEn: 'Breakfast at Hotel / Local Café',
          titleTe: 'హోటల్ / స్థానిక కేఫ్‌లో అల్పాహారం',
          descEn: 'Fuel up with regional specialties before sightseeing.',
          descTe: 'పర్యటనకు ముందు స్థానిక అల్పాహారంతో ఉల్లాసంగా ప్రారంభించండి.',
          durationHours: 0.75
        })
      );
    }

    const targetCount = targetByDay[i] || 0;
    let assigned = 0;

    while (assigned < targetCount && cursor < orderedQueue.length) {
      const place = orderedQueue[cursor];
      cursor++;

      let targetSlot = slotForBestTime(place.bestTime);
      if (isFirst && targetSlot === 'morning') targetSlot = 'afternoon';
      if (isLast && (targetSlot === 'evening' || targetSlot === 'night')) targetSlot = 'morning';

      // Balance slot density (max 2 places per slot)
      if (slots[targetSlot].filter((x) => x.kind === 'place').length >= 2) {
        targetSlot = ['morning', 'afternoon', 'evening', 'night'].find(
          (s) => !(isLast && s === 'night') && !(isFirst && s === 'morning') && slots[s].filter((x) => x.kind === 'place').length < 2
        ) || targetSlot;
      }

      slots[targetSlot].push(
        makeActivity({
          kind: 'place',
          placeId: place.id,
          titleEn: place.nameEn,
          titleTe: place.nameTe,
          descEn: `${place.cluster} • ~${place.durationHours}h • Local transit 20m`,
          descTe: `${place.cluster} • ~${place.durationHours} గం. • స్థానిక ప్రయాణం 20 ని.`,
          durationHours: place.durationHours,
          entryFeeInr: place.entryFeeInr,
          cluster: place.cluster
        })
      );
      assigned++;
    }

    // For longer trips (e.g. 6-10 days) once all 8 places are scheduled, add gentle leisure exploration
    if (assigned === 0 && !isLast) {
      const idea = leisureIdeas[leisureCursor % leisureIdeas.length];
      leisureCursor++;
      const slotKey = isFirst && idea.slot === 'morning' ? 'afternoon' : idea.slot;
      slots[slotKey].push(
        makeActivity({
          kind: 'leisure',
          titleEn: idea.titleEn,
          titleTe: idea.titleTe,
          descEn: idea.descEn,
          descTe: idea.descTe,
          durationHours: 2.0
        })
      );
    }

    // Add Lunch & Dinner buffers
    if (!isLast) {
      slots.afternoon.push(
        makeActivity({
          kind: 'meal',
          titleEn: 'Lunch & Local Travel Buffer',
          titleTe: 'మధ్యాహ్న భోజనం & ప్రయాణ విరామం',
          descEn: 'Enjoy regional cuisine near your afternoon cluster.',
          descTe: 'సమీప రెస్టారెంట్‌లో ప్రాంతీయ వంటకాలను ఆస్వాదించండి.',
          durationHours: 1.0
        })
      );
      slots.night.push(
        makeActivity({
          kind: 'meal',
          titleEn: 'Dinner & Overnight Stay',
          titleTe: 'రాత్రి భోజనం & హోటల్ బస',
          descEn: `Relaxed dinner and rest at ${hotel ? hotel.name : 'your hotel'}.`,
          descTe: `${hotel ? hotel.name : 'హోటల్'} వద్ద రాత్రి భోజనం & విశ్రాంతి.`,
          durationHours: 1.5
        })
      );
    }

    // Final day departure
    if (isLast) {
      slots.evening.push(
        makeActivity({
          kind: 'flight',
          titleEn: 'Hotel Check-out & Return Flight',
          titleTe: 'హోటల్ చెక్-అవుట్ & తిరుగు విమానం',
          descEn: `Transfer to ${flight ? flight.toCode : 'airport'} for your return journey home.`,
          descTe: `తిరుగు ప్రయాణం కోసం ${flight ? flight.toCode : 'విమానాశ్రయం'} కు బదిలీ.`,
          durationHours: 2.0
        })
      );
    }

    itinerary.push({
      dayNumber: dayNum,
      date: addDaysIso(query.startDate, i),
      slots
    });
  }

  return {
    ...context,
    itinerary
  };
}
