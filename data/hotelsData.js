/**
 * Realistic Indian & International Hotels catalog for RoamMind (6 hotels per destination).
 * Every hotel has an `images` (and `photos` alias) array of 20 unique gallery photos built
 * programmatically from category pools (exterior, lobby, rooms, bathroom, pool, restaurant,
 * spa, gym, lounge, view) plus destination-specific photos using a seeded shuffle per hotel id.
 * Each of the 3 room types (Standard, Deluxe, Suite) has 5 unique photos of its own.
 */

const UNSPLASH_PARAMS = '?auto=format&fit=crop&w=900&q=80';
const u = (id) => `https://images.unsplash.com/photo-${id}${UNSPLASH_PARAMS}`;

// Style-matched hero / exterior photos (slot 0 of each hotel gallery)
const HOTEL_GALLERY_SETS = {
  beachResort: [
    u('1566073771259-6a8506099945'),
    u('1571896349842-33c89424de2d'),
    u('1540541338287-41700207dee6'),
    u('1520250497591-112f2f40a3f4'),
    u('1584132967334-10e028bd69f7'),
    u('1602002418816-5c0aeef426aa')
  ],
  heritagePalace: [
    u('1542314831-068cd1dbfeeb'),
    u('1551882547-ff40c63fe5fa'),
    u('1564501049412-61c2a3083791'),
    u('1519167758481-83f550bb49b3'),
    u('1549294413-26f195200c16'),
    u('1455587734955-081b22074882')
  ],
  mountainLodge: [
    u('1445019980597-93fa8acb246c'),
    u('1470770841072-f978cf4d019e'),
    u('1506744038136-46273834b3fb'),
    u('1464822759023-fed622ff2c3b'),
    u('1647255601854-1ba2fe1c6b9f'),
    u('1519681393784-d120267933ba')
  ],
  urbanBoutique: [
    u('1618773928121-c32242e63f39'),
    u('1566665797739-1674de7a421a'),
    u('1596394516093-501ba68a0ba6'),
    u('1568495248636-6432b97bd949'),
    u('1558442069-3213d209b19f'),
    u('1611892440504-42a792e24d32')
  ],
  skylineLuxury: [
    u('1522708323590-d24dbb6b0267'),
    u('1502672260266-1c1ef2d93688'),
    u('1560448204-e02f11c3d0e2'),
    u('1560185007-cde436f6a4d0'),
    u('1560185127-6ed189bf02f4'),
    u('1613977257363-707ba9348227')
  ],
  tropicalVilla: [
    u('1573052905904-34ad8c27f0cc'),
    u('1571003123894-1f0594d2b5d9'),
    u('1582719508461-905c673771fd'),
    u('1510414842594-a61c69b5ae57'),
    u('1499793983690-e29da59ef1c2'),
    u('1558005530-a7958896ec60')
  ],
  europeanBoutique: [
    u('1595576508898-0ad5c879a061'),
    u('1505691938895-1758d7feb511'),
    u('1507652313519-d4e9174996dd'),
    u('1496417263034-38ec4f0b665a'),
    u('1512918728675-ed5a9ecdebfd'),
    u('1519710164239-da123dc03ef4')
  ],
  alpineChalet: [
    u('1542718610-a1d656d1884c'),
    u('1518733057094-95b53143d2a7'),
    u('1587061949409-02df41d5e562'),
    u('1449158743715-0a90ebb6d2d8'),
    u('1527668752968-14dc70a27c95'),
    u('1530122037265-a5f1f91d3b99')
  ]
};

// Categorized pools of working Unsplash URLs covering exterior, lobby, rooms, bathroom,
// pool, restaurant, spa, gym, lounge, and view.
const CATEGORY_POOLS = {
  exterior: [
    u('1566073771259-6a8506099945'),
    u('1542314831-068cd1dbfeeb'),
    u('1551882547-ff40c63fe5fa'),
    u('1564501049412-61c2a3083791'),
    u('1571896349842-33c89424de2d'),
    u('1549294413-26f195200c16'),
    u('1455587734955-081b22074882'),
    u('1542718610-a1d656d1884c'),
    u('1518733057094-95b53143d2a7')
  ],
  lobby: [
    u('1572116469696-31de0f17cc34'),
    u('1586023492125-27b2c045efd7'),
    u('1519167758481-83f550bb49b3'),
    u('1549294413-26f195200c16'),
    u('1564501049412-61c2a3083791'),
    u('1551882547-ff40c63fe5fa'),
    u('1542314831-068cd1dbfeeb'),
    u('1455587734955-081b22074882'),
    u('1519710164239-da123dc03ef4')
  ],
  rooms: [
    u('1631049307264-da0ec9d70304'),
    u('1590490360182-c33d57733427'),
    u('1582719478250-c89cae4dc85b'),
    u('1578683010236-d716f9a3f461'),
    u('1591088398332-8a7791972843'),
    u('1505693416388-ac5ce068fe85'),
    u('1566665797739-1674de7a421a'),
    u('1618773928121-c32242e63f39'),
    u('1596394516093-501ba68a0ba6'),
    u('1568495248636-6432b97bd949'),
    u('1595576508898-0ad5c879a061'),
    u('1505691938895-1758d7feb511'),
    u('1512918728675-ed5a9ecdebfd'),
    u('1496417263034-38ec4f0b665a'),
    u('1558442069-3213d209b19f'),
    u('1699701081010-6397b0a6533e'),
    u('1663174729156-1d2641bf83d2'),
    u('1611892440504-42a792e24d32')
  ],
  bathroom: [
    u('1507652313519-d4e9174996dd'),
    u('1584622650111-993a426fbf0a'),
    u('1552321554-5fefe8c9ef14'),
    u('1620626011761-996317b8d101'),
    u('1600566752355-35792bedcfea')
  ],
  pool: [
    u('1602002418816-5c0aeef426aa'),
    u('1558005530-a7958896ec60'),
    u('1566073771259-6a8506099945'),
    u('1571896349842-33c89424de2d'),
    u('1540541338287-41700207dee6'),
    u('1520250497591-112f2f40a3f4'),
    u('1584132967334-10e028bd69f7'),
    u('1573052905904-34ad8c27f0cc'),
    u('1571003123894-1f0594d2b5d9'),
    u('1582719508461-905c673771fd')
  ],
  restaurant: [
    u('1517248135467-4c7edcad34c4'),
    u('1552566626-52f8b828add9'),
    u('1537047902294-62a40c20a6ae'),
    u('1414235077428-338989a2e8c0'),
    u('1555396273-367ea4eb4db5'),
    u('1533089860892-a7c6f0a88666'),
    u('1495474472287-4d71bcdd2085'),
    u('1525351484163-7529414344d8'),
    u('1504674900247-0877df9cc836'),
    u('1504754524776-8f4f37790ca0'),
    u('1514933651103-005eec06c04b'),
    u('1543007630-9710e4a00a20')
  ],
  spa: [
    u('1544161515-4ab6ce6db874'),
    u('1540555700478-4be289fbecef'),
    u('1570172619644-dfd03ed5d881'),
    u('1519823551278-64ac92734fb1'),
    u('1600334089648-b0d9d3028eb2')
  ],
  gym: [
    u('1517838277536-f5f99be501cd'),
    u('1534438327276-14e5300c3a48'),
    u('1540497077202-7c8a3999166f'),
    u('1571902943202-507ec2618e8f'),
    u('1576678927484-cc907957088c')
  ],
  lounge: [
    u('1522708323590-d24dbb6b0267'),
    u('1502672260266-1c1ef2d93688'),
    u('1560448204-e02f11c3d0e2'),
    u('1560185007-cde436f6a4d0'),
    u('1560185127-6ed189bf02f4'),
    u('1578763363228-6e8428de69b2'),
    u('1585320806297-9794b3e4eeae'),
    u('1555400038-63f5ba517a47')
  ],
  view: [
    u('1510414842594-a61c69b5ae57'),
    u('1499793983690-e29da59ef1c2'),
    u('1514282401047-d79a71a590e8'),
    u('1573843981267-be1999ff37cd'),
    u('1519046904884-53103b34b206'),
    u('1507525428034-b723cf961d3e'),
    u('1470770841072-f978cf4d019e'),
    u('1506744038136-46273834b3fb'),
    u('1464822759023-fed622ff2c3b'),
    u('1519681393784-d120267933ba')
  ]
};

// Destination-specific photo pools (using verified Unsplash IDs from RoamMind data)
const DESTINATION_PHOTO_POOLS = {
  goa: [u('1512343879784-a960bf40e7f2'), u('1519046904884-53103b34b206'), u('1507525428034-b723cf961d3e')],
  jaipur: [u('1477587458883-47145ed94245'), u('1599661046289-e31897846e41'), u('1602643163983-ed0babc39797')],
  manali: [u('1626621341517-bbf3d9990a23'), u('1464822759023-fed622ff2c3b'), u('1506905925346-21bda4d32df4')],
  kerala: [u('1602216056096-3b40cc0c9944'), u('1593693397690-362cb9666fc2'), u('1593693411515-c20261bcad6e')],
  hyderabad: [u('1609947017136-9daf32a5eb16'), u('1548013146-72479768bada'), u('1564507592333-c60657eea523')],
  delhi: [u('1587474260584-136574528ed5'), u('1548013146-72479768bada'), u('1564507592333-c60657eea523')],
  varanasi: [u('1627894483216-2138af692e32'), u('1548013146-72479768bada'), u('1602643163983-ed0babc39797')],
  ooty: [u('1470770841072-f978cf4d019e'), u('1501785888041-af3ef285b470'), u('1476514525535-07fb3b4ae5f1')],
  dubai: [u('1512453979798-5ea266f8880c'), u('1518684079-3c830dcef090'), u('1546412414-e1885259563a')],
  singapore: [u('1496939376851-89342e90adcd'), u('1565967511849-76a60a516170'), u('1525625293386-3f8f99389edd')],
  bali: [u('1537996194471-e657df975ab4'), u('1537953773345-d172ccf13cf1'), u('1544644181-1484b3fdfc62')],
  bangkok: [u('1559128010-7c1ad6e1b6a5'), u('1518509562904-e7ef99cdcc86'), u('1516690561799-46d8f74f9abf')],
  maldives: [u('1514282401047-d79a71a590e8'), u('1573843981267-be1999ff37cd'), u('1516815231560-8f41ec531527')],
  paris: [u('1499856871958-5b9627545d1a'), u('1502602898657-3e91760cbb34'), u('1519710164239-da123dc03ef4')],
  london: [u('1513635269975-59663e0ac1ad'), u('1519710164239-da123dc03ef4'), u('1505691938895-1758d7feb511')],
  switzerland: [u('1527668752968-14dc70a27c95'), u('1530122037265-a5f1f91d3b99'), u('1506905925346-21bda4d32df4')],
  tokyo: [u('1540959733332-eab4deabeeaf'), u('1525625293386-3f8f99389edd'), u('1518684079-3c830dcef090')],
  kuala_lumpur: [u('1565967511849-76a60a516170'), u('1496939376851-89342e90adcd'), u('1546412414-e1885259563a')],
  istanbul: [u('1524231757912-21f4fe3a7200'), u('1552832230-c0197dd311b5'), u('1564501049412-61c2a3083791')],
  sydney: [u('1506973035872-a4ec16b8e8d9'), u('1507525428034-b723cf961d3e'), u('1519046904884-53103b34b206')],
  darjeeling: [u('1501785888041-af3ef285b470'), u('1464822759023-fed622ff2c3b'), u('1476514525535-07fb3b4ae5f1')],
  udaipur: [u('1603262110263-fb0112e7cc33'), u('1615836245337-f5b9b2303f10'), u('1599661046289-e31897846e41')],
  hampi: [u('1602643163983-ed0babc39797'), u('1548013146-72479768bada'), u('1477587458883-47145ed94245')],
  rishikesh: [u('1476514525535-07fb3b4ae5f1'), u('1506744038136-46273834b3fb'), u('1519681393784-d120267933ba')],
  andaman: [u('1559128010-7c1ad6e1b6a5'), u('1518509562904-e7ef99cdcc86'), u('1516690561799-46d8f74f9abf')],
  kashmir: [u('1506905925346-21bda4d32df4'), u('1470770841072-f978cf4d019e'), u('1527668752968-14dc70a27c95')],
  agra: [u('1564507592333-c60657eea523'), u('1548013146-72479768bada'), u('1603262110263-fb0112e7cc33')],
  mysore: [u('1615836245337-f5b9b2303f10'), u('1599661046289-e31897846e41'), u('1542314831-068cd1dbfeeb')],
  new_york: [u('1512453979798-5ea266f8880c'), u('1513635269975-59663e0ac1ad'), u('1546412414-e1885259563a')],
  rome: [u('1552832230-c0197dd311b5'), u('1524231757912-21f4fe3a7200'), u('1499856871958-5b9627545d1a')],
  santorini: [u('1570077188670-e3a8d69ac5ff'), u('1514282401047-d79a71a590e8'), u('1516815231560-8f41ec531527')]
};

// Master fallback pool of distinct verified Unsplash photo IDs
const ALL_HOTEL_PHOTO_POOL = [
  ...new Set([
    ...HOTEL_GALLERY_SETS.beachResort,
    ...HOTEL_GALLERY_SETS.heritagePalace,
    ...HOTEL_GALLERY_SETS.mountainLodge,
    ...HOTEL_GALLERY_SETS.urbanBoutique,
    ...HOTEL_GALLERY_SETS.skylineLuxury,
    ...HOTEL_GALLERY_SETS.tropicalVilla,
    ...HOTEL_GALLERY_SETS.europeanBoutique,
    ...HOTEL_GALLERY_SETS.alpineChalet,
    ...Object.values(CATEGORY_POOLS).flat(),
    ...Object.values(DESTINATION_PHOTO_POOLS).flat()
  ])
];

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function takeUnique(pool, used, rng) {
  const shuffled = seededShuffle(pool, rng);
  for (const candidate of shuffled) {
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const fallback = seededShuffle(ALL_HOTEL_PHOTO_POOL, rng);
  for (const candidate of fallback) {
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return ALL_HOTEL_PHOTO_POOL[0];
}

function takeManyUnique(pool, count, used, rng) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(takeUnique(pool, used, rng));
  }
  return out;
}

function buildRooms(basePrice, styleTag, seed) {
  const deluxeMult = styleTag === 'Luxury' ? 1.38 : 1.32;
  const suiteMult = styleTag === 'Luxury' ? 1.85 : 1.75;
  const roomUsed = new Set();
  const rng = mulberry32(seed ^ 0x9e3779b9);

  // Each room type (Standard, Deluxe, Suite) gets 5 unique photos of its own
  const stdPhotos = [
    ...takeManyUnique(CATEGORY_POOLS.rooms, 3, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.bathroom, 1, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.lounge, 1, roomUsed, rng)
  ];
  const dlxPhotos = [
    ...takeManyUnique(CATEGORY_POOLS.rooms, 2, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.bathroom, 1, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.lounge, 1, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.view, 1, roomUsed, rng)
  ];
  const stePhotos = [
    ...takeManyUnique(CATEGORY_POOLS.rooms, 2, roomUsed, rng),
    ...takeManyUnique(HOTEL_GALLERY_SETS.skylineLuxury, 1, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.bathroom, 1, roomUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.pool, 1, roomUsed, rng)
  ];

  return [
    {
      id: 'std',
      type: 'Standard',
      pricePerNight: basePrice,
      maxGuests: 2,
      bedType: 'Queen Bed',
      sizeSqFt: styleTag === 'Budget' ? 230 : 280,
      photos: stdPhotos,
      amenities: ['Free WiFi', 'AC', 'TV', 'Hot Water']
    },
    {
      id: 'dlx',
      type: 'Deluxe',
      pricePerNight: Math.round((basePrice * deluxeMult) / 50) * 50,
      maxGuests: 3,
      bedType: 'King Bed',
      sizeSqFt: styleTag === 'Luxury' ? 420 : 360,
      photos: dlxPhotos,
      amenities: ['Free WiFi', 'AC', 'Breakfast', 'Balcony', 'TV', 'Hot Water']
    },
    {
      id: 'ste',
      type: 'Suite',
      pricePerNight: Math.round((basePrice * suiteMult) / 50) * 50,
      maxGuests: 4,
      bedType: 'King Bed + Living Lounge',
      sizeSqFt: styleTag === 'Luxury' ? 680 : 540,
      photos: stePhotos,
      amenities: ['Free WiFi', 'AC', 'Breakfast', 'Balcony', 'Room Service', 'TV', 'Hot Water']
    }
  ];
}

function makeHotel(destId, idx, cfg) {
  const hotelId = `htl_${destId}_${idx + 1}`;
  const seed = hashSeed(hotelId);
  const rng = mulberry32(seed);
  const hotelUsed = new Set();
  const styleGallery = HOTEL_GALLERY_SETS[cfg.galleryKey] || HOTEL_GALLERY_SETS.urbanBoutique;
  const destPool = DESTINATION_PHOTO_POOLS[destId] || CATEGORY_POOLS.view;

  // Build exactly 20 unique photos per hotel using seeded shuffle across all categories:
  // hero exterior (1) + exterior (1) + lobby (2) + rooms (3) + bathroom (2) + pool (2)
  // + restaurant (2) + spa (1) + gym (1) + lounge (1) + view (2) + destination (2) = 20
  const images = [
    takeUnique(styleGallery, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.exterior, 1, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.lobby, 2, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.rooms, 3, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.bathroom, 2, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.pool, 2, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.restaurant, 2, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.spa, 1, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.gym, 1, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.lounge, 1, hotelUsed, rng),
    ...takeManyUnique(CATEGORY_POOLS.view, 2, hotelUsed, rng),
    ...takeManyUnique(destPool, 2, hotelUsed, rng)
  ];

  return {
    id: hotelId,
    destinationId: destId,
    name: cfg.name,
    starRating: cfg.stars,
    reviewScore: cfg.score,
    reviewCount: cfg.reviews,
    location: cfg.location,
    distanceKm: cfg.distanceKm,
    pricePerNight: cfg.price,
    styleTag: cfg.style,
    images,
    photos: images,
    facilities: cfg.facilities,
    description: cfg.desc,
    rooms: buildRooms(cfg.price, cfg.style, seed)
  };
}

const RAW_HOTELS = {
  goa: [
    { name: 'Palm Breeze Beach Stay', stars: 3, score: 4.3, reviews: 312, location: 'Calangute, North Goa', distanceKm: 1.8, price: 2400, style: 'Budget', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Parking', 'Hot Water', 'TV', 'Balcony'], desc: 'Breezy coastal rooms just a 5-minute walk from Calangute shoreline and beach shacks.' },
    { name: 'Casa Azul Heritage Inn', stars: 3, score: 4.4, reviews: 245, location: 'Fontainhas, Panaji', distanceKm: 0.9, price: 2950, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Room Service'], desc: 'Colorful Portuguese-style guesthouse tucked in Panaji’s historic Latin Quarter.' },
    { name: 'Candolim Palms Resort', stars: 4, score: 4.6, reviews: 580, location: 'Candolim Beach Road', distanceKm: 3.1, price: 4800, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'TV', 'Hot Water', 'Restaurant', 'Balcony'], desc: 'Lush courtyard resort featuring a lagoon pool, poolside grill, and airy balconies.' },
    { name: 'Anjuna Cliff Boutique Hotel', stars: 4, score: 4.5, reviews: 410, location: 'Vagator-Anjuna Strip', distanceKm: 4.4, price: 5400, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'TV', 'Hot Water', 'Room Service', 'Sea View'], desc: 'Sunset-facing rooms overlooking red laterite cliffs and Anjuna’s lively coastline.' },
    { name: 'Taj Aguada Horizon Resort', stars: 5, score: 4.9, reviews: 920, location: 'Sinquerim, Fort Aguada', distanceKm: 5.2, price: 11500, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Balcony', 'Sea View', 'Airport Shuttle'], desc: 'Iconic five-star beachfront sanctuary beside historic Fort Aguada with infinity pool & spa.' },
    { name: 'Palolem Serenity Villas', stars: 5, score: 4.8, reviews: 505, location: 'Palolem, South Goa', distanceKm: 6.5, price: 9600, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'TV', 'Hot Water', 'Room Service', 'Sea View'], desc: 'Private tropical villas surrounded by coconut groves and calm South Goa waters.' }
  ],
  jaipur: [
    { name: 'Pink City Haveli Stay', stars: 3, score: 4.3, reviews: 289, location: 'MI Road, Central Jaipur', distanceKm: 1.2, price: 2100, style: 'Budget', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Parking', 'TV', 'Hot Water'], desc: 'Warm Rajasthani hospitality near Johari Bazaar and metro connectivity.' },
    { name: 'Bani Park Courtyard Inn', stars: 3, score: 4.2, reviews: 198, location: 'Bani Park', distanceKm: 2.3, price: 2550, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Parking', 'TV', 'Hot Water', 'Restaurant'], desc: 'Peaceful residential mansion with carved sandstone arches and rooftop dining.' },
    { name: 'Amer Heritage Retreat', stars: 4, score: 4.6, reviews: 465, location: 'Amer Road', distanceKm: 3.8, price: 4600, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'TV', 'Hot Water', 'Room Service', 'Restaurant'], desc: 'Traditional jharokha architecture with courtyard pool and Aravalli hill views.' },
    { name: 'Jaipur Royal Palms', stars: 4, score: 4.5, reviews: 530, location: 'C-Scheme', distanceKm: 1.9, price: 5200, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'TV', 'Hot Water', 'Balcony'], desc: 'Contemporary boutique stay close to City Palace, cafés, and designer boutiques.' },
    { name: 'Rambagh Crown Palace', stars: 5, score: 4.9, reviews: 870, location: 'Bhawani Singh Road', distanceKm: 2.5, price: 12800, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Balcony', 'Airport Shuttle'], desc: 'Regal marble suites, manicured Mughal gardens, and world-class Royal Ayurvedic spa.' },
    { name: 'Nahargarh Crest Resort', stars: 5, score: 4.8, reviews: 412, location: 'Kukas Aravalli Foothills', distanceKm: 7.4, price: 10200, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Mountain View'], desc: 'Fortress-inspired luxury resort nestled beneath the Aravalli ridge.' }
  ],
  manali: [
    { name: 'Old Manali Pine Hostel & Rooms', stars: 3, score: 4.4, reviews: 340, location: 'Old Manali', distanceKm: 1.6, price: 1950, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Bonfire'], desc: 'Cozy wooden rooms overlooking apple orchards and the Manalsu stream.' },
    { name: 'Beas Riverside Lodge', stars: 3, score: 4.2, reviews: 215, location: 'Aleo, Mall Road', distanceKm: 1.1, price: 2500, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Mountain View'], desc: 'Easy walk to Mall Road with crisp mountain air and riverside terraces.' },
    { name: 'Deodar Cedar Crest Hotel', stars: 4, score: 4.6, reviews: 488, location: 'Log Huts Area', distanceKm: 2.0, price: 4500, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Room Service', 'Balcony', 'Mountain View', 'Bonfire'], desc: 'Timber-clad rooms framed by towering cedar pines and snow peaks.' },
    { name: 'Solang Valley Alpine Retreat', stars: 4, score: 4.7, reviews: 392, location: 'Solang Nallah Road', distanceKm: 6.2, price: 5400, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Gym', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Adventure-ready lodge right on the route to Solang slopes and Atal Tunnel.' },
    { name: 'Himalayan Crown Spa Resort', stars: 5, score: 4.9, reviews: 640, location: 'Naggar Road, Prini', distanceKm: 3.9, price: 9800, style: 'Luxury', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Hot Water', 'Room Service', 'Balcony', 'Mountain View'], desc: 'Heated indoor pool, cedarwood spa, and panoramic Dhauladhar vistas.' },
    { name: 'Snowcap Chalets & Villas', stars: 5, score: 4.8, reviews: 310, location: 'Vashisht Hills', distanceKm: 3.4, price: 8900, style: 'Luxury', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Parking', 'Hot Water', 'TV', 'Room Service', 'Balcony', 'Mountain View', 'Bonfire'], desc: 'Private boutique chalets with fireplaces and valley-facing glass balconies.' }
  ],
  kerala: [
    { name: 'Fort Kochi Spice Inn', stars: 3, score: 4.4, reviews: 276, location: 'Fort Kochi', distanceKm: 1.0, price: 2300, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Hot Water', 'TV', 'Parking'], desc: 'Heritage colonial home steps from Chinese Fishing Nets and art cafés.' },
    { name: 'Munnar Tea Mist Cottage', stars: 3, score: 4.3, reviews: 295, location: 'Chithirapuram, Munnar', distanceKm: 4.5, price: 2700, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Mountain View'], desc: 'Surrounded by emerald tea gardens with misty sunrise verandas.' },
    { name: 'Emerald Backwater Resort', stars: 4, score: 4.7, reviews: 540, location: 'Marine Drive / Vembanad', distanceKm: 2.7, price: 5100, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'TV', 'Hot Water', 'Room Service', 'Restaurant'], desc: 'Waterfront rooms with sunset boat jetty and authentic Malabar cuisine.' },
    { name: 'Cardamom Hills Eco Retreat', stars: 4, score: 4.6, reviews: 420, location: 'Pallivasal, Munnar', distanceKm: 5.1, price: 4900, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Mountain View', 'Bonfire'], desc: 'Spice-scented valley retreat offering nature walks and Ayurvedic massages.' },
    { name: 'Malabar Lagoon Grand', stars: 5, score: 4.9, reviews: 780, location: 'Willingdon Island, Kochi', distanceKm: 3.3, price: 11200, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Sea View', 'Airport Shuttle'], desc: 'Harbor-facing luxury landmark with infinity pool and heritage Kathakali evenings.' },
    { name: 'Cloud9 Munnar Luxury Suites', stars: 5, score: 4.8, reviews: 460, location: 'Devikulam, Munnar', distanceKm: 6.8, price: 9800, style: 'Luxury', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Hot Water', 'Room Service', 'Balcony', 'Mountain View'], desc: 'Perched above rolling tea valleys with heated pool and private deck suites.' }
  ],
  hyderabad: [
    { name: 'Pearl City Comfort Inn', stars: 3, score: 4.2, reviews: 310, location: 'Banjara Hills Road No. 1', distanceKm: 2.1, price: 2200, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Parking', 'TV', 'Hot Water'], desc: 'Clean, central business and family hotel with quick access to Tank Bund.' },
    { name: 'Charminar Heritage Residency', stars: 3, score: 4.1, reviews: 220, location: 'Abids / Nampally', distanceKm: 1.4, price: 2050, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Parking', 'TV', 'Hot Water', 'Room Service'], desc: 'Convenient hub near Salar Jung Museum, Laad Bazaar, and metro stations.' },
    { name: 'Hussain Sagar Waterfront Hotel', stars: 4, score: 4.5, reviews: 515, location: 'Necklace Road', distanceKm: 1.8, price: 4600, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'TV', 'Hot Water', 'Restaurant'], desc: 'Lake-facing rooms overlooking Hussain Sagar and Buddha statue.' },
    { name: 'HITEC Executive Suites', stars: 4, score: 4.6, reviews: 610, location: 'Madhapur / HITEC City', distanceKm: 8.5, price: 5100, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'Parking', 'TV', 'Hot Water', 'Room Service', 'Airport Shuttle'], desc: 'Spacious contemporary rooms near Shilparamam and culinary hotspots.' },
    { name: 'Falaknuma Grand Palace', stars: 5, score: 4.9, reviews: 890, location: 'Jubilee Hills Crest', distanceKm: 4.2, price: 11900, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Balcony', 'Airport Shuttle'], desc: 'Nizami-inspired luxury hotel with ornate chandeliers, fine dining & thermal spa.' },
    { name: 'Deccan Regency & Spa', stars: 5, score: 4.8, reviews: 540, location: 'Somajiguda', distanceKm: 2.6, price: 9400, style: 'Luxury', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'TV', 'Room Service'], desc: 'Refined luxury hospitality in the heart of Hyderabad with rooftop lounge.' }
  ],
  delhi: [
    { name: 'Connaught Place Urban Stay', stars: 3, score: 4.2, reviews: 405, location: 'Connaught Place', distanceKm: 0.8, price: 2450, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Walkable central Delhi stay near Metro, Janpath, and India Gate.' },
    { name: 'Karol Bagh Heritage Inn', stars: 3, score: 4.1, reviews: 260, location: 'Karol Bagh', distanceKm: 3.1, price: 2100, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Parking', 'TV', 'Hot Water', 'Room Service'], desc: 'Value-packed family rooms connected directly via Blue Line Metro.' },
    { name: 'Lutyens Garden Boutique', stars: 4, score: 4.6, reviews: 520, location: 'Lodhi Colony', distanceKm: 2.9, price: 5300, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'Parking', 'TV', 'Hot Water', 'Balcony', 'Restaurant'], desc: 'Art-filled boutique stay steps from Lodhi Gardens and Humayun’s Tomb.' },
    { name: 'Hauz Khas Courtyard Hotel', stars: 4, score: 4.5, reviews: 390, location: 'Hauz Khas Enclave', distanceKm: 6.2, price: 4950, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Parking', 'TV', 'Hot Water', 'Room Service', 'Balcony'], desc: 'Chic South Delhi address close to Qutub Minar and Deer Park.' },
    { name: 'The Imperial Capital Palace', stars: 5, score: 4.9, reviews: 980, location: 'Janpath, New Delhi', distanceKm: 1.1, price: 13200, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Airport Shuttle'], desc: 'Colonial-era five-star icon with palm-lined lawns and museum-grade art.' },
    { name: 'Chanakyapuri Diplomatic Suites', stars: 5, score: 4.8, reviews: 615, location: 'Chanakyapuri', distanceKm: 3.6, price: 10800, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Balcony'], desc: 'Serene diplomatic enclave retreat with award-winning North Indian dining.' }
  ],
  varanasi: [
    { name: 'Kashi Ghat Heritage Guest House', stars: 3, score: 4.4, reviews: 350, location: 'Dashashwamedh Road', distanceKm: 0.5, price: 1900, style: 'Budget', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Hot Water', 'TV', 'Balcony'], desc: 'Peaceful rooms just a short stroll from the sacred Dashashwamedh Ganga Aarti.' },
    { name: 'Assi Ghat Sunrise Residency', stars: 3, score: 4.3, reviews: 280, location: 'Assi Ghat', distanceKm: 2.2, price: 2250, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Parking', 'Hot Water', 'TV', 'Restaurant'], desc: 'Quiet riverside neighborhood with morning yoga terraces and boat rides.' },
    { name: 'Ganga Darshan Palace Hotel', stars: 4, score: 4.6, reviews: 470, location: 'Shivala Ghat', distanceKm: 1.4, price: 4500, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Parking', 'TV', 'Hot Water', 'Room Service', 'Balcony', 'Restaurant'], desc: 'Restored riverside mansion with rooftop views of wooden boats on the Ganga.' },
    { name: 'Sarnath Lotus Retreat', stars: 4, score: 4.5, reviews: 315, location: 'Cantonment / Mall Road', distanceKm: 3.7, price: 4300, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'TV', 'Hot Water'], desc: 'Tranquil landscaped property bridging Sarnath stupas and central Varanasi.' },
    { name: 'BrijRama Riverfront Sanctuary', stars: 5, score: 4.9, reviews: 690, location: 'Darbhanga Ghat', distanceKm: 0.7, price: 11400, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Room Service', 'Balcony', 'Airport Shuttle', 'Restaurant'], desc: '200-year-old sandstone palace overlooking the sacred river with classical live music.' },
    { name: 'Nadesar Royal Pavilion', stars: 5, score: 4.8, reviews: 430, location: 'Nadesar Palace Grounds', distanceKm: 4.0, price: 10200, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Airport Shuttle'], desc: 'Regal garden estate surrounded by mango orchards and timeless Varanasi grace.' }
  ],
  ooty: [
    { name: 'Nilgiri Mist Cottage', stars: 3, score: 4.3, reviews: 265, location: 'Charing Cross', distanceKm: 0.9, price: 2150, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Mountain View'], desc: 'Cozy stone cottage near Botanical Gardens and Ooty’s heritage chocolate shops.' },
    { name: 'Botanical View Homestay', stars: 3, score: 4.2, reviews: 195, location: 'Vannarapettai', distanceKm: 1.5, price: 2400, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Bonfire'], desc: 'Warm hillside stay with eucalyptus views and evening bonfire gatherings.' },
    { name: 'Ooty Lakefront Colonial Inn', stars: 4, score: 4.6, reviews: 495, location: 'Ooty Lake Road', distanceKm: 1.7, price: 4700, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Room Service', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Victorian-style rooms overlooking Ooty Lake boathouse and lush pine hills.' },
    { name: 'Doddabetta Tea Estate Lodge', stars: 4, score: 4.7, reviews: 380, location: 'Doddabetta Ridge', distanceKm: 4.2, price: 5200, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Gym', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Mountain View', 'Bonfire'], desc: 'Panoramic tea-plantation estate near the highest peak of the Nilgiris.' },
    { name: 'Savoy Heritage Mountain Estate', stars: 5, score: 4.9, reviews: 640, location: 'Sylks Road', distanceKm: 1.4, price: 10500, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Gym', 'Parking', 'Hot Water', 'Room Service', 'Balcony', 'Mountain View', 'Bonfire'], desc: '1829 colonial heritage estate with manicured rose gardens and fine Nilgiri tea lounges.' },
    { name: 'Fernhill Royal Palace Resort', stars: 5, score: 4.8, reviews: 510, location: 'Fernhill', distanceKm: 2.3, price: 9600, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Hot Water', 'Room Service', 'Mountain View'], desc: 'Former summer palace of Mysore Maharajas set amidst 50 acres of cedar forest.' }
  ],

  // ================= DUBAI =================
  dubai: [
    { name: 'Al Fahidi Creek Inn', stars: 3, score: 4.3, reviews: 412, location: 'Bur Dubai Creek', distanceKm: 2.1, price: 5800, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Modern value stay near metro stations, Gold Souk and Old Dubai heritage lanes.' },
    { name: 'Rove Downtown City Hotel', stars: 3, score: 4.5, reviews: 690, location: 'Al Wasl / Downtown', distanceKm: 1.4, price: 7200, style: 'Budget', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Swimming Pool', 'Gym', 'TV', 'Restaurant'], desc: 'Trendy lifestyle hotel just minutes from Burj Khalifa and The Dubai Mall.' },
    { name: 'Marina Horizon Suites', stars: 4, score: 4.6, reviews: 540, location: 'Dubai Marina Walk', distanceKm: 6.2, price: 12400, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Spacious canal-view apartments overlooking yachts and JBR beach promenade.' },
    { name: 'Business Bay Oasis Hotel', stars: 4, score: 4.5, reviews: 485, location: 'Business Bay', distanceKm: 2.6, price: 11200, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service'], desc: 'Sleek rooftop-pool property with direct canal views and quick mall shuttles.' },
    { name: 'Palm Atlantis Royal Sanctuary', stars: 5, score: 4.9, reviews: 1120, location: 'Palm Jumeirah Crescent', distanceKm: 9.8, price: 28500, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Sea View', 'Airport Shuttle'], desc: 'Iconic waterfront resort with private beach, fine dining and Arabian Gulf views.' },
    { name: 'Downtown Sky Palace Hotel', stars: 5, score: 4.8, reviews: 860, location: 'Downtown Boulevard', distanceKm: 0.5, price: 24200, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Restaurant', 'Airport Shuttle'], desc: 'Five-star elegance offering uninterrupted Burj Khalifa fountain terrace views.' }
  ],

  // ================= SINGAPORE =================
  singapore: [
    { name: 'Little India Heritage Stay', stars: 3, score: 4.3, reviews: 380, location: 'Serangoon Road', distanceKm: 2.0, price: 6500, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Restaurant'], desc: 'Clean, compact boutique rooms steps from MRT links, temples and Indian dining.' },
    { name: 'Chinatown Lantern Hotel', stars: 3, score: 4.4, reviews: 510, location: 'Pagoda Street', distanceKm: 1.5, price: 7800, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Room Service'], desc: 'Charming restored shophouse close to hawker centres and Maxwell Food Court.' },
    { name: 'Orchard Park Grand Hotel', stars: 4, score: 4.6, reviews: 740, location: 'Orchard Road', distanceKm: 1.8, price: 14500, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'Restaurant', 'Room Service'], desc: 'Contemporary city retreat surrounded by flagship malls and lush gardens.' },
    { name: 'Clarke Quay Riverside Inn', stars: 4, score: 4.5, reviews: 625, location: 'Singapore River', distanceKm: 0.9, price: 13200, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'TV', 'Balcony', 'Restaurant'], desc: 'Lively waterfront stay near river cruises, rooftop bars and cultural quays.' },
    { name: 'Marina Bay Horizon Tower', stars: 5, score: 4.9, reviews: 1450, location: 'Marina Bay Waterfront', distanceKm: 0.4, price: 31500, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'World-famous skyline icon featuring infinity pool overlooking the bay gardens.' },
    { name: 'Sentosa Cove Sanctuary Resort', stars: 5, score: 4.8, reviews: 815, location: 'Sentosa Island', distanceKm: 5.5, price: 25800, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Balcony', 'Sea View', 'Parking', 'Airport Shuttle'], desc: 'Tropical resort escape beside sandy beaches, yacht marinas and theme parks.' }
  ],

  // ================= BALI =================
  bali: [
    { name: 'Kuta Surf & Sun Inn', stars: 3, score: 4.3, reviews: 420, location: 'Kuta Beach Road', distanceKm: 1.2, price: 3100, style: 'Budget', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'TV', 'Balcony'], desc: 'Laid-back surfer retreat minutes from sunset sands and night markets.' },
    { name: 'Ubud Lotus Ricefield Stay', stars: 3, score: 4.5, reviews: 390, location: 'Central Ubud', distanceKm: 1.6, price: 3600, style: 'Budget', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'Balcony', 'Hot Water'], desc: 'Peaceful Balinese garden bungalows framed by lush emerald paddies.' },
    { name: 'Seminyak Courtyard Retreat', stars: 4, score: 4.6, reviews: 615, location: 'Seminyak Square', distanceKm: 2.3, price: 6800, style: 'Comfort', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Restaurant'], desc: 'Stylish tropical sanctuary steps from designer cafés and beach clubs.' },
    { name: 'Ubud Canopy Jungle Resort', stars: 4, score: 4.7, reviews: 530, location: 'Sayan Ridge, Ubud', distanceKm: 3.1, price: 7900, style: 'Comfort', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Open-air villas suspended over rainforest ravines with morning yoga decks.' },
    { name: 'Uluwatu Cliffside Private Villas', stars: 5, score: 4.9, reviews: 870, location: 'Bukit Peninsula', distanceKm: 7.4, price: 18500, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Room Service', 'Balcony', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'Dramatic oceanfront infinity villas perched high above turquoise surf breaks.' },
    { name: 'Nusa Dua Lagoon Palace', stars: 5, score: 4.8, reviews: 740, location: 'Nusa Dua Beach', distanceKm: 6.8, price: 15800, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Sea View', 'Airport Shuttle'], desc: 'Expansive beachfront estate with calm coral lagoons and holistic Balinese spa.' }
  ],

  // ================= BANGKOK / PHUKET =================
  bangkok: [
    { name: 'Sukhumvit Urban Lodge', stars: 3, score: 4.3, reviews: 510, location: 'Sukhumvit Soi 11', distanceKm: 1.8, price: 3200, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Restaurant'], desc: 'Well-connected city hotel steps from BTS Skytrain and lively night bites.' },
    { name: 'Old Town Riverside Hostel & Inn', stars: 3, score: 4.4, reviews: 365, location: 'Phra Nakhon', distanceKm: 0.9, price: 2900, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Balcony', 'Airport Shuttle'], desc: 'Charming boutique base walking distance to Grand Palace and Wat Arun ferry.' },
    { name: 'Chao Phraya Grand Suites', stars: 4, score: 4.6, reviews: 680, location: 'Charoen Krung Riverfront', distanceKm: 2.1, price: 6900, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Room Service', 'Restaurant', 'Parking'], desc: 'Modern riverside comfort with evening shuttle boat to Asiatique Night Market.' },
    { name: 'Kata Bay Andaman Resort', stars: 4, score: 4.6, reviews: 590, location: 'Kata Beach, Phuket', distanceKm: 3.4, price: 7400, style: 'Comfort', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Sun-drenched hillside resort overlooking soft golden Andaman bays in Phuket.' },
    { name: 'Siam Sky Penthouse Hotel', stars: 5, score: 4.9, reviews: 940, location: 'Ratchaprasong, Bangkok', distanceKm: 0.7, price: 15900, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Airport Shuttle', 'Restaurant'], desc: 'Five-star cosmopolitan icon with rooftop skybar and world-class Thai spa.' },
    { name: 'Patong Cliffside Cove Resort', stars: 5, score: 4.8, reviews: 760, location: 'Kalim Bay, Phuket', distanceKm: 4.1, price: 14800, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Balcony', 'Sea View', 'Room Service', 'Airport Shuttle'], desc: 'Secluded ocean-facing pool villas crafted for sunset views and island excursions.' }
  ],

  // ================= MALDIVES =================
  maldives: [
    { name: 'Hulhumalé Breeze Beach Inn', stars: 3, score: 4.3, reviews: 295, location: 'Hulhumalé Beachfront', distanceKm: 1.5, price: 6200, style: 'Budget', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Bright beachfront guesthouse conveniently located 15 minutes from Male Airport.' },
    { name: 'Maafushi Coral Cove Stay', stars: 3, score: 4.5, reviews: 440, location: 'Maafushi Island', distanceKm: 2.2, price: 7800, style: 'Budget', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Vibrant island hotel arranging daily snorkeling, sandbank and dolphin trips.' },
    { name: 'Atoll Horizon Lagoon Resort', stars: 4, score: 4.7, reviews: 560, location: 'North Male Atoll', distanceKm: 3.8, price: 16500, style: 'Comfort', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Beach-facing bungalows steps from a house reef teeming with coral life.' },
    { name: 'Sunburst Reef Water Villas', stars: 4, score: 4.6, reviews: 495, location: 'South Male Atoll', distanceKm: 4.5, price: 19200, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Room Service', 'Sea View', 'Airport Shuttle'], desc: 'Serene lagoon retreat with wooden jetty decks and sunset dhoni excursions.' },
    { name: 'Turquoise Mirage Overwater Sanctuary', stars: 5, score: 4.9, reviews: 880, location: 'Baa Atoll Reserve', distanceKm: 6.0, price: 38500, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Room Service', 'Balcony', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'Glass-floor overwater suites with private infinity plunge pools and butler service.' },
    { name: 'Emerald Pearl Private Island', stars: 5, score: 4.9, reviews: 720, location: 'Noonu Atoll', distanceKm: 7.2, price: 34200, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'All-inclusive coral paradise featuring underwater dining and pristine white sands.' }
  ],

  // ================= PARIS =================
  paris: [
    { name: 'Montmartre Petite Hotel', stars: 3, score: 4.3, reviews: 480, location: '18th Arr., Montmartre', distanceKm: 2.8, price: 8900, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'Breakfast', 'TV', 'Hot Water', 'Room Service'], desc: 'Cozy Parisian rooms tucked near Sacré-Cœur steps and artisan bakeries.' },
    { name: 'Latin Quarter Café Inn', stars: 3, score: 4.4, reviews: 525, location: '5th Arr., Left Bank', distanceKm: 1.4, price: 9800, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Balcony'], desc: 'Walkable historic charm moments from Luxembourg Gardens and Notre-Dame.' },
    { name: 'Le Marais Courtyard Boutique', stars: 4, score: 4.6, reviews: 640, location: '3rd Arr., Le Marais', distanceKm: 1.2, price: 16800, style: 'Comfort', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'TV', 'Room Service', 'Restaurant'], desc: 'Elegant limestone facade housing sunlit suites amid galleries and boutiques.' },
    { name: 'Seine Terrace Hotel', stars: 4, score: 4.6, reviews: 575, location: '7th Arr., Eiffel District', distanceKm: 1.6, price: 18500, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Balcony', 'TV', 'Hot Water', 'Room Service', 'Airport Shuttle'], desc: 'Refined Parisian stay offering quick evening walks to the Eiffel Tower lawn.' },
    { name: 'Palace Royale Champs-Élysées', stars: 5, score: 4.9, reviews: 980, location: '8th Arr., Golden Triangle', distanceKm: 0.9, price: 36500, style: 'Luxury', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Airport Shuttle', 'Restaurant'], desc: 'Haussmann grandeur featuring Michelin-starred dining and marble courtyard spa.' },
    { name: 'Lumière Eiffel Signature Suites', stars: 5, score: 4.8, reviews: 810, location: '16th Arr., Trocadéro', distanceKm: 1.1, price: 32800, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Gym', 'Balcony', 'Room Service', 'Parking', 'Restaurant'], desc: 'Panoramic private balconies framing the sparkling Eiffel Tower at midnight.' }
  ],

  // ================= LONDON =================
  london: [
    { name: 'Bloomsbury Reading Townhouse', stars: 3, score: 4.3, reviews: 460, location: 'Russell Square', distanceKm: 1.3, price: 9200, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'Breakfast', 'TV', 'Hot Water', 'Restaurant'], desc: 'Classic Georgian townhouse steps from The British Museum and Piccadilly tube.' },
    { name: 'Paddington Express Inn', stars: 3, score: 4.2, reviews: 590, location: 'Paddington / Hyde Park', distanceKm: 2.9, price: 8600, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Smart central stay with fast Heathrow rail links and walks to Hyde Park.' },
    { name: 'Covent Garden Theatre Hotel', stars: 4, score: 4.6, reviews: 715, location: 'West End', distanceKm: 0.6, price: 17900, style: 'Comfort', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'Room Service', 'Restaurant', 'TV'], desc: 'Boutique sanctuary amid London’s iconic musicals, pubs and piazza dining.' },
    { name: 'South Bank Riverside Suites', stars: 4, score: 4.6, reviews: 650, location: 'Waterloo / Thames', distanceKm: 0.9, price: 16800, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Room Service', 'Restaurant'], desc: 'Airy Thames-side rooms walking distance to London Eye and Borough Market.' },
    { name: 'Mayfair Crown Grand Hotel', stars: 5, score: 4.9, reviews: 1090, location: 'Mayfair / Park Lane', distanceKm: 0.8, price: 35800, style: 'Luxury', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Gym', 'Room Service', 'Parking', 'Airport Shuttle', 'Restaurant'], desc: 'Timeless British elegance near Buckingham Palace with traditional afternoon tea.' },
    { name: 'Tower Bridge Skyline Residence', stars: 5, score: 4.8, reviews: 780, location: 'Shad Thames', distanceKm: 1.5, price: 29900, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Balcony', 'Room Service', 'Restaurant'], desc: 'Floor-to-ceiling windows overlooking the River Thames and Tower Bridge lights.' }
  ],

  // ================= SWITZERLAND =================
  switzerland: [
    { name: 'Lucerne Old Town Guesthouse', stars: 3, score: 4.4, reviews: 390, location: 'Altstadt, Lucerne', distanceKm: 0.7, price: 11500, style: 'Budget', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Breakfast', 'TV', 'Hot Water', 'Balcony'], desc: 'Traditional painted timber inn minutes from Chapel Bridge and ferry pier.' },
    { name: 'Interlaken Alpine Lodge', stars: 3, score: 4.5, reviews: 450, location: 'Interlaken West', distanceKm: 1.2, price: 12400, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'Mountain View', 'Balcony'], desc: 'Welcoming mountain lodge with direct train access to Jungfraujoch region.' },
    { name: 'Zurich Lakeview Boutique Hotel', stars: 4, score: 4.6, reviews: 560, location: 'Seefeld, Zurich', distanceKm: 1.1, price: 19800, style: 'Comfort', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'Breakfast', 'Gym', 'Parking', 'TV', 'Hot Water', 'Restaurant'], desc: 'Minimalist Swiss design steps from Lake Zurich promenade and Bahnhofstrasse.' },
    { name: 'Grindelwald Glacier Chalet', stars: 4, score: 4.8, reviews: 615, location: 'Grindelwald Valley', distanceKm: 2.4, price: 21500, style: 'Comfort', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Parking', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Warm cedar balconies facing the dramatic snow-draped Eiger north wall.' },
    { name: 'Zermatt Matterhorn Peak Resort', stars: 5, score: 4.9, reviews: 890, location: 'Car-free Zermatt Village', distanceKm: 0.8, price: 39500, style: 'Luxury', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Iconic alpine sanctuary with heated outdoor pool facing the Matterhorn.' },
    { name: 'Lake Lucerne Palace & Spa', stars: 5, score: 4.9, reviews: 740, location: 'Lucerne Waterfront', distanceKm: 0.5, price: 36200, style: 'Luxury', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Airport Shuttle', 'Restaurant'], desc: 'Belle Époque lakeside palace blending alpine serenity and Swiss culinary finesse.' }
  ],

  // ================= TOKYO =================
  tokyo: [
    { name: 'Asakusa Lantern Stay', stars: 3, score: 4.4, reviews: 520, location: 'Asakusa', distanceKm: 1.9, price: 6800, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water'], desc: 'Clean minimalist stay walking distance to Senso-ji Temple and Sumida River.' },
    { name: 'Ueno Park Express Hotel', stars: 3, score: 4.3, reviews: 485, location: 'Ueno Station', distanceKm: 1.6, price: 6200, style: 'Budget', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Restaurant'], desc: 'Convenient hub with direct Narita rail access near museums and cherry blossoms.' },
    { name: 'Shinjuku Neon Boutique Hotel', stars: 4, score: 4.6, reviews: 760, location: 'Shinjuku', distanceKm: 0.9, price: 13800, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'TV', 'Hot Water', 'Restaurant'], desc: 'Sleek high-rise stay steps from Shinjuku Gyoen gardens and ramen alleys.' },
    { name: 'Ginza Silk Courtyard Hotel', stars: 4, score: 4.7, reviews: 640, location: 'Ginza', distanceKm: 0.7, price: 15200, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Room Service', 'Restaurant', 'TV'], desc: 'Refined Japanese hospitality close to Tsukiji Market and flagship boutiques.' },
    { name: 'Shibuya Horizon Luxury Tower', stars: 5, score: 4.9, reviews: 980, location: 'Shibuya Crossing', distanceKm: 0.4, price: 29500, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Airport Shuttle', 'Restaurant'], desc: 'Panoramic glass suites soaring above Shibuya with clear Mt. Fuji horizon views.' },
    { name: 'Imperial Garden Sanctuary Tokyo', stars: 5, score: 4.9, reviews: 840, location: 'Marunouchi', distanceKm: 0.5, price: 32400, style: 'Luxury', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Parking', 'Restaurant'], desc: 'Serene five-star retreat overlooking the Imperial Palace moat and evergreens.' }
  ],

  // ================= KUALA LUMPUR =================
  kuala_lumpur: [
    { name: 'Chinatown Heritage Loft', stars: 3, score: 4.3, reviews: 410, location: 'Petaling Street', distanceKm: 1.4, price: 2600, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Restaurant'], desc: 'Stylish restored terrace near Central Market, LRT lines and street food.' },
    { name: 'Bukit Bintang Corner Inn', stars: 3, score: 4.4, reviews: 530, location: 'Jalan Alor', distanceKm: 0.9, price: 2950, style: 'Budget', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Gym'], desc: 'Unbeatable value location right beside KL’s famous night food strip.' },
    { name: 'KLCC Parkside Suites', stars: 4, score: 4.6, reviews: 675, location: 'KLCC District', distanceKm: 0.6, price: 5800, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'Balcony', 'Restaurant'], desc: 'Rooftop infinity pool suites framed by stunning Petronas Twin Towers views.' },
    { name: 'Pavilion Boulevard Hotel', stars: 4, score: 4.5, reviews: 590, location: 'Bukit Bintang', distanceKm: 0.8, price: 5400, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service'], desc: 'Connected to luxury malls and cafés with warm Malaysian service.' },
    { name: 'Twin Towers Grand Residence', stars: 5, score: 4.9, reviews: 880, location: 'KLCC Park', distanceKm: 0.3, price: 12900, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Airport Shuttle', 'Restaurant'], desc: 'Five-star city landmark featuring landscaped sky lounges and fine dining.' },
    { name: 'Batu Highlands Sanctuary Resort', stars: 5, score: 4.8, reviews: 540, location: 'Genting Foothills', distanceKm: 6.5, price: 11800, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Mountain View', 'Balcony'], desc: 'Misty rainforest escape offering tranquil villas away from city bustle.' }
  ],

  // ================= ISTANBUL =================
  istanbul: [
    { name: 'Sultanahmet Ottoman Inn', stars: 3, score: 4.4, reviews: 465, location: 'Sultanahmet Old City', distanceKm: 0.6, price: 4800, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Balcony'], desc: 'Warm family-run terrace hotel steps from Blue Mosque and Hagia Sophia.' },
    { name: 'Galata Cobblestone Boutique', stars: 3, score: 4.5, reviews: 410, location: 'Beyoğlu', distanceKm: 1.5, price: 5200, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Historic stone townhouse beside Galata Tower and bustling Istiklal cafés.' },
    { name: 'Bosphorus Terrace Hotel', stars: 4, score: 4.7, reviews: 590, location: 'Karaköy Waterfront', distanceKm: 1.2, price: 9600, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Room Service', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Panoramic rooftop breakfast deck overlooking ferries crossing the strait.' },
    { name: 'Grand Bazaar Heritage Suites', stars: 4, score: 4.6, reviews: 520, location: 'Beyazıt', distanceKm: 0.9, price: 8900, style: 'Comfort', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Gym', 'TV', 'Hot Water', 'Room Service'], desc: 'Restored 19th-century mansion featuring traditional Turkish hammam.' },
    { name: 'Imperial Bosphorus Palace', stars: 5, score: 4.9, reviews: 940, location: 'Beşiktaş Strait', distanceKm: 3.1, price: 22400, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'Waterfront Ottoman grandeur with private pier and heated infinity pool.' },
    { name: 'Golden Horn Crown Hotel', stars: 5, score: 4.8, reviews: 710, location: 'Taksim / Beyoğlu', distanceKm: 1.8, price: 18900, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Restaurant'], desc: 'Sophisticated five-star stay uniting modern luxury with skyline views.' }
  ],

  // ================= SYDNEY =================
  sydney: [
    { name: 'The Rocks Harbour Inn', stars: 3, score: 4.4, reviews: 425, location: 'The Rocks', distanceKm: 0.7, price: 8400, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water'], desc: 'Historic sandstone charm just a short walk to Circular Quay ferries.' },
    { name: 'Darling Harbour Compact Stay', stars: 3, score: 4.3, reviews: 510, location: 'Pyrmont', distanceKm: 1.3, price: 7900, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Gym', 'TV', 'Hot Water', 'Restaurant'], desc: 'Practical city base near light rail, eateries and waterfront walkways.' },
    { name: 'Bondi Coastal Suites', stars: 4, score: 4.6, reviews: 640, location: 'Bondi Beach', distanceKm: 6.4, price: 15800, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Sunlit ocean-breeze apartments steps from Sydney’s iconic surf beach.' },
    { name: 'Circular Quay Horizon Hotel', stars: 4, score: 4.7, reviews: 585, location: 'CBD / Harbour', distanceKm: 0.5, price: 16900, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'Room Service', 'Parking', 'Restaurant'], desc: 'Refined downtown retreat facing the Opera House and Harbour Bridge.' },
    { name: 'Opera Cove Grand Sanctuary', stars: 5, score: 4.9, reviews: 910, location: 'Bennelong Point', distanceKm: 0.3, price: 32500, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'Landmark harbourfront hotel with dramatic views of white Opera House sails.' },
    { name: 'Blue Ridge Estate Resort', stars: 5, score: 4.8, reviews: 490, location: 'Katoomba, Blue Mountains', distanceKm: 8.8, price: 26800, style: 'Luxury', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Tranquil luxury sanctuary perched above misty eucalyptus canyons.' }
  ],

  // ================= DARJEELING =================
  darjeeling: [
    { name: 'Mall Road Pine Stay', stars: 3, score: 4.3, reviews: 245, location: 'Chowrasta Mall Road', distanceKm: 0.6, price: 2100, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Hot Water', 'TV', 'Mountain View'], desc: 'Cozy wooden rooms overlooking the mist-wrapped Chowrasta promenade and Kanchenjunga peaks.' },
    { name: 'Batasia View Inn', stars: 3, score: 4.2, reviews: 188, location: 'Ghoom / Batasia Loop', distanceKm: 2.8, price: 1950, style: 'Budget', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Parking', 'Hot Water', 'TV', 'Balcony'], desc: 'Peaceful Himalayan guesthouse steps from the iconic Darjeeling toy train loop.' },
    { name: 'Happy Valley Tea Retreat', stars: 4, score: 4.6, reviews: 410, location: 'Lebong Cart Road', distanceKm: 2.2, price: 4600, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Heritage plantation lodge surrounded by emerald organic tea slopes and morning mist.' },
    { name: 'Windamere Colonial Crest', stars: 4, score: 4.7, reviews: 520, location: 'Observatory Hill', distanceKm: 0.9, price: 5800, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'Breakfast', 'Room Service', 'Hot Water', 'TV', 'Mountain View', 'Restaurant'], desc: 'Charming British-era bungalow offering afternoon Darjeeling tea and cozy fireplaces.' },
    { name: 'Mayfair Hill Resort & Spa', stars: 5, score: 4.9, reviews: 760, location: 'The Mall, Opposite Governor House', distanceKm: 0.8, price: 11800, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Gym', 'Parking', 'Hot Water', 'Room Service', 'Mountain View', 'Restaurant'], desc: 'Grand five-star heritage sanctuary framed by manicured gardens and Himalayan views.' },
    { name: 'Kanchenjunga Horizon Sanctuary', stars: 5, score: 4.8, reviews: 430, location: 'Jalapahar Ridge', distanceKm: 1.9, price: 10400, style: 'Luxury', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Parking', 'Hot Water', 'Room Service', 'Balcony', 'Mountain View', 'Bonfire'], desc: 'Exclusive ridge-top chalets crafted for golden sunrises over snow-crowned peaks.' }
  ],

  // ================= UDAIPUR =================
  udaipur: [
    { name: 'Gangaur Ghat Haveli', stars: 3, score: 4.4, reviews: 310, location: 'Old City / Lake Pichola', distanceKm: 0.8, price: 2400, style: 'Budget', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Hot Water', 'TV', 'Balcony'], desc: 'Traditional painted haveli featuring rooftop dinners overlooking Lake Pichola.' },
    { name: 'Fateh Sagar Courtyard Inn', stars: 3, score: 4.3, reviews: 230, location: 'Fateh Sagar Road', distanceKm: 2.1, price: 2650, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Parking', 'Hot Water', 'TV', 'Restaurant'], desc: 'Bright family-friendly hotel close to Sahelion Ki Bari and evening lakeside walks.' },
    { name: 'Jagmandir Lakeview Hotel', stars: 4, score: 4.7, reviews: 560, location: 'Pichola Waterfront', distanceKm: 1.4, price: 5400, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'Room Service', 'Balcony', 'Restaurant'], desc: 'Sandstone arches, tranquil courtyard pool, and direct vistas of City Palace lights.' },
    { name: 'Aravalli Mist Boutique Resort', stars: 4, score: 4.6, reviews: 415, location: 'Badi Lake Road', distanceKm: 5.5, price: 5900, style: 'Comfort', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Mountain View', 'Restaurant'], desc: 'Serene hillside retreat tucked beside peaceful Badi Lake and Aravalli slopes.' },
    { name: 'Taj Pichola Royal Palace', stars: 5, score: 4.9, reviews: 980, location: 'Pichola Island', distanceKm: 1.2, price: 14500, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Airport Shuttle', 'Restaurant'], desc: 'Iconic white-marble palace sanctuary floating above shimmering Lake Pichola waters.' },
    { name: 'Sajjangarh Crown Villas', stars: 5, score: 4.8, reviews: 510, location: 'Monsoon Palace Foothills', distanceKm: 4.8, price: 12200, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Mountain View'], desc: 'Royal Mewar-inspired private pool villas with sunset terraces and butler service.' }
  ],

  // ================= HAMPI =================
  hampi: [
    { name: 'Virupaksha Heritage Guesthouse', stars: 3, score: 4.3, reviews: 215, location: 'Hampi Bazaar', distanceKm: 0.4, price: 1750, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Hot Water', 'TV', 'Balcony'], desc: 'Steps from ancient Virupaksha Temple with sunlit terraces facing Matanga Hill.' },
    { name: 'Tungabhadra Boulder Inn', stars: 3, score: 4.4, reviews: 195, location: 'Anegundi / Hippie Island', distanceKm: 2.3, price: 2100, style: 'Budget', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'Restaurant'], desc: 'Relaxed palm-fringed cottages amid Hampi’s iconic granite boulder hills.' },
    { name: 'Hampi Heritage Courtyard', stars: 4, score: 4.6, reviews: 390, location: 'Kamalapur', distanceKm: 3.1, price: 4400, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'Hot Water', 'Restaurant'], desc: 'Vijayanagara-styled stone resort surrounded by banana groves and lotus ponds.' },
    { name: 'Kishkinda River Retreat', stars: 4, score: 4.5, reviews: 320, location: 'Hospet Road', distanceKm: 4.8, price: 4800, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'Room Service'], desc: 'Spacious modern resort bridging Hospet station and UNESCO temple ruins.' },
    { name: 'Evolve Back Kamalapura Palace', stars: 5, score: 4.9, reviews: 640, location: 'Kamalapura Reserve', distanceKm: 3.8, price: 13800, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Balcony', 'Restaurant'], desc: 'Regal fort-inspired sanctuary modeled after the timeless Vijayanagara Empire.' },
    { name: 'Deccan Royal Ruins Resort', stars: 5, score: 4.8, reviews: 380, location: 'Sanapur Lake Road', distanceKm: 5.2, price: 10900, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Room Service', 'Mountain View'], desc: 'Boutique luxury suites featuring infinity pools and curated coracle sunset rides.' }
  ],

  // ================= RISHIKESH =================
  rishikesh: [
    { name: 'Tapovan Ganga Breeze Stay', stars: 3, score: 4.4, reviews: 360, location: 'Tapovan, Laxman Jhula', distanceKm: 1.5, price: 1950, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Hot Water', 'TV', 'Balcony'], desc: 'Airy yoga-friendly stay steps from cafés, suspension bridges, and rafting points.' },
    { name: 'Ram Jhula Ashram Inn', stars: 3, score: 4.3, reviews: 240, location: 'Swarg Ashram', distanceKm: 1.1, price: 2200, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Hot Water', 'TV', 'Restaurant'], desc: 'Tranquil vegetarian riverside inn near Parmarth Niketan evening Ganga Aarti.' },
    { name: 'Emerald Rapids Adventure Resort', stars: 4, score: 4.6, reviews: 480, location: 'Shivpuri Riverbank', distanceKm: 6.2, price: 4700, style: 'Comfort', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'Hot Water', 'Mountain View', 'Bonfire'], desc: 'Riverside cottages ideal for white-water rafting, bonfires, and starry skies.' },
    { name: 'Aloha Ganga View Suites', stars: 4, score: 4.7, reviews: 610, location: 'Tapovan Crest', distanceKm: 2.0, price: 5600, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Balcony', 'Mountain View'], desc: 'Serene hillside suites overlooking the turquoise bend of the holy Ganges.' },
    { name: 'Taj Rishikesh Himalayan Retreat', stars: 5, score: 4.9, reviews: 790, location: 'Singthali Village', distanceKm: 8.5, price: 13200, style: 'Luxury', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Mountain View', 'Restaurant'], desc: 'Private riverfront sanctuary nestled in forested Himalayan foothills.' },
    { name: 'Ananda Wellness Palace & Spa', stars: 5, score: 4.9, reviews: 680, location: 'Narendra Nagar Ridge', distanceKm: 7.4, price: 14900, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Mountain View'], desc: 'World-renowned Ayurvedic wellness estate overlooking the Rishikesh valley.' }
  ],

  // ================= ANDAMAN =================
  andaman: [
    { name: 'Port Blair Harbour Inn', stars: 3, score: 4.3, reviews: 295, location: 'Aberdeen Bazaar', distanceKm: 1.2, price: 2500, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Convenient island base near Cellular Jail, ferry jetty, and seafood restaurants.' },
    { name: 'Havelock Coral Beach Huts', stars: 3, score: 4.5, reviews: 410, location: 'Vijaynagar Beach, Havelock', distanceKm: 3.1, price: 3200, style: 'Budget', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Breezy tropical cottages steps from turquoise tides and scuba dive centers.' },
    { name: 'Radhanagar Lagoon Resort', stars: 4, score: 4.7, reviews: 560, location: 'Swaraj Dweep (Havelock)', distanceKm: 4.8, price: 6800, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Room Service', 'Sea View', 'Restaurant'], desc: 'Lush palm-lined villas minutes from Asia’s top-rated Radhanagar white sand beach.' },
    { name: 'Neil Island Emerald Retreat', stars: 4, score: 4.6, reviews: 390, location: 'Laxmanpur Beach, Neil', distanceKm: 5.5, price: 6200, style: 'Comfort', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'Balcony', 'Sea View'], desc: 'Tranquil coral island hideaway with natural rock bridge walks and sunset decks.' },
    { name: 'Taj Exotica Andaman Sanctuary', stars: 5, score: 4.9, reviews: 870, location: 'Radhanagar Beachfront', distanceKm: 5.1, price: 15800, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Sea View', 'Airport Shuttle'], desc: 'Five-star rainforest villas bordering pristine coral waters and powder-white sand.' },
    { name: 'SilverSand Oceanfront Villas', stars: 5, score: 4.8, reviews: 530, location: 'Govind Nagar, Havelock', distanceKm: 3.7, price: 12900, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Room Service', 'Sea View', 'Restaurant'], desc: 'Private beach resort offering sunset kayaking, fine seafood, and lagoon suites.' }
  ],

  // ================= KASHMIR =================
  kashmir: [
    { name: 'Dal Lake Shikara Houseboat', stars: 3, score: 4.5, reviews: 420, location: 'Dal Lake Ghat No. 7', distanceKm: 1.8, price: 2900, style: 'Budget', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'Breakfast', 'Hot Water', 'TV', 'Balcony', 'Mountain View'], desc: 'Hand-carved cedarwood houseboat floating peacefully amid lotus beds and Zabarwan peaks.' },
    { name: 'Boulevard Pine Inn', stars: 3, score: 4.3, reviews: 265, location: 'Boulevard Road, Srinagar', distanceKm: 2.2, price: 2600, style: 'Budget', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'TV', 'Restaurant'], desc: 'Cozy lakeside hotel minutes from Mughal Gardens and evening shikara rides.' },
    { name: 'Gulmarg Snowcrest Chalet', stars: 4, score: 4.7, reviews: 540, location: 'Gulmarg Gondola Road', distanceKm: 6.5, price: 6200, style: 'Comfort', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Breakfast', 'Spa', 'Parking', 'Hot Water', 'TV', 'Mountain View', 'Restaurant'], desc: 'Warm alpine chalet steps from the Gulmarg cable car and snow-covered meadows.' },
    { name: 'Pahalgam Lidder Riverside Resort', stars: 4, score: 4.7, reviews: 495, location: 'Lidder Valley, Pahalgam', distanceKm: 5.8, price: 5900, style: 'Comfort', galleryKey: 'mountainLodge', facilities: ['Free WiFi', 'Breakfast', 'Parking', 'Hot Water', 'Balcony', 'Mountain View', 'Bonfire'], desc: 'Pine-scented riverfront cottages offering soothing sounds of rushing glacier water.' },
    { name: 'The Lalit Grand Palace Srinagar', stars: 5, score: 4.9, reviews: 880, location: 'Gupkar Road, Dal Lake', distanceKm: 3.1, price: 14800, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Mountain View', 'Airport Shuttle'], desc: 'Former royal palace surrounded by chinar trees with sweeping Dal Lake vistas.' },
    { name: 'Khyber Himalayan Resort & Spa', stars: 5, score: 4.9, reviews: 760, location: 'Gulmarg Heights', distanceKm: 6.9, price: 16500, style: 'Luxury', galleryKey: 'alpineChalet', facilities: ['Free WiFi', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Mountain View', 'Restaurant'], desc: 'Heated glass-walled pool facing Affarwat peaks and bespoke Kashmiri hospitality.' }
  ],

  // ================= AGRA =================
  agra: [
    { name: 'Taj East Gate Comfort Inn', stars: 3, score: 4.3, reviews: 380, location: 'Tajganj East Gate', distanceKm: 0.9, price: 1950, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Parking', 'TV', 'Hot Water'], desc: 'Walkable value stay 10 minutes from the Taj Mahal with rooftop monument views.' },
    { name: 'Mughal Courtyard Stay', stars: 3, score: 4.2, reviews: 270, location: 'Fatehabad Road', distanceKm: 2.1, price: 2250, style: 'Budget', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Parking', 'Hot Water', 'TV', 'Restaurant'], desc: 'Welcoming sandstone hotel near Shilpgram crafts village and petha shops.' },
    { name: 'Crystal Sarovar Taj View', stars: 4, score: 4.6, reviews: 590, location: 'Fatehabad Tourist Corridor', distanceKm: 2.4, price: 4800, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'Room Service', 'Restaurant'], desc: 'Contemporary rooms featuring a rooftop sky terrace overlooking the Taj Mahal.' },
    { name: 'Radisson Heritage Agra', stars: 4, score: 4.6, reviews: 640, location: 'Taj East Gate Road', distanceKm: 1.8, price: 5400, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service'], desc: 'Refined four-star stay boasting an infinity rooftop pool aimed straight at the Taj.' },
    { name: 'The Oberoi Amarvilas Sanctuary', stars: 5, score: 4.9, reviews: 1120, location: 'Taj East Gate Boulevard', distanceKm: 0.6, price: 18500, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Airport Shuttle', 'Restaurant'], desc: 'World-famous luxury retreat where every room frames the timeless Taj Mahal.' },
    { name: 'ITC Mughal Royal Resort', stars: 5, score: 4.8, reviews: 870, location: 'Tajganj Gardens', distanceKm: 2.0, price: 11900, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Restaurant'], desc: 'Award-winning red sandstone oasis set within 23 acres of lush Mughal gardens.' }
  ],

  // ================= MYSORE =================
  mysore: [
    { name: 'Palace Square Heritage Inn', stars: 3, score: 4.3, reviews: 260, location: 'Sayyaji Rao Road', distanceKm: 0.7, price: 1900, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Parking', 'TV', 'Hot Water'], desc: 'Clean, central stay just minutes on foot from Mysore Palace and Devaraja Market.' },
    { name: 'Chamundi Breeze Stay', stars: 3, score: 4.2, reviews: 195, location: 'Nazarbad / Zoo Road', distanceKm: 1.6, price: 2150, style: 'Budget', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Parking', 'Hot Water', 'TV', 'Restaurant'], desc: 'Family-friendly hotel close to Mysore Zoo, Karanji Lake, and silk emporiums.' },
    { name: 'Royal Orchid Metropole', stars: 4, score: 4.7, reviews: 510, location: 'Jhansi Lakshmibai Road', distanceKm: 1.9, price: 4900, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Parking', 'Room Service', 'Balcony', 'Restaurant'], desc: '1920s Maharaja guesthouse restored with colonnaded verandas and garden dining.' },
    { name: 'Grand Mercure Mysore Retreat', stars: 4, score: 4.6, reviews: 470, location: 'New Sayyaji Rao Road', distanceKm: 2.3, price: 5200, style: 'Comfort', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Gym', 'Parking', 'Room Service', 'Restaurant'], desc: 'Modern architectural hotel featuring rooftop Dasara parade views and spa.' },
    { name: 'Lalitha Mahal Palace Hotel', stars: 5, score: 4.9, reviews: 810, location: 'Chamundi Hill Foothills', distanceKm: 4.2, price: 11200, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Parking', 'Room Service', 'Balcony', 'Airport Shuttle', 'Restaurant'], desc: 'Gleaming white Wodeyar palace with grand chandeliers and royal courtyard lawns.' },
    { name: 'Radisson Blu Plaza Mysore', stars: 5, score: 4.8, reviews: 640, location: 'MG Road, Indiranagar', distanceKm: 2.8, price: 9400, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Parking', 'Room Service', 'Mountain View'], desc: 'Upscale luxury sanctuary framing views of Chamundi Hill and serene Mysore skies.' }
  ],

  // ================= NEW YORK =================
  new_york: [
    { name: 'Midtown Pod & Urban Inn', stars: 3, score: 4.3, reviews: 680, location: 'Midtown East, Manhattan', distanceKm: 1.4, price: 11800, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Restaurant'], desc: 'Smart compact Manhattan stay steps from Grand Central and Chrysler Building.' },
    { name: 'Brooklyn Bridge Loft Inn', stars: 3, score: 4.4, reviews: 520, location: 'DUMBO, Brooklyn', distanceKm: 3.9, price: 10900, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Gym'], desc: 'Hip loft-style rooms overlooking East River piers and Lower Manhattan skyline.' },
    { name: 'Times Square Lumiere Hotel', stars: 4, score: 4.6, reviews: 910, location: 'Times Square / Broadway', distanceKm: 0.4, price: 21500, style: 'Comfort', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'Room Service', 'Restaurant', 'TV'], desc: 'Vibrant Broadway hub minutes from neon lights, theatres, and subway lines.' },
    { name: 'SoHo Cast-Iron Boutique', stars: 4, score: 4.7, reviews: 740, location: 'SoHo Historic District', distanceKm: 2.8, price: 23800, style: 'Comfort', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Gym', 'Balcony', 'Room Service', 'Restaurant'], desc: 'Stylish gallery-lined boutique hotel surrounded by designer shopping and cafés.' },
    { name: 'The Plaza Central Park Grand', stars: 5, score: 4.9, reviews: 1380, location: 'Fifth Avenue / Central Park', distanceKm: 1.1, price: 42500, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Gym', 'Room Service', 'Airport Shuttle', 'Restaurant'], desc: 'Iconic Manhattan landmark bordering Central Park with timeless white-glove service.' },
    { name: 'Hudson Yards Sky Sanctuary', stars: 5, score: 4.8, reviews: 860, location: 'Hudson Yards, West Side', distanceKm: 1.8, price: 37800, style: 'Luxury', galleryKey: 'skylineLuxury', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Restaurant'], desc: 'Glass-walled luxury tower soaring above the High Line and shimmering Hudson River.' }
  ],

  // ================= ROME =================
  rome: [
    { name: 'Trastevere Cobblestone Inn', stars: 3, score: 4.4, reviews: 510, location: 'Trastevere', distanceKm: 1.8, price: 8800, style: 'Budget', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water'], desc: 'Ivy-draped Roman guesthouse tucked amid trattorias, gelato bars, and quiet alleys.' },
    { name: 'Termini Corso Express Stay', stars: 3, score: 4.2, reviews: 440, location: 'Monti / Termini', distanceKm: 1.4, price: 7900, style: 'Budget', galleryKey: 'urbanBoutique', facilities: ['Free WiFi', 'AC', 'TV', 'Hot Water', 'Airport Shuttle'], desc: 'Clean, walkable base connecting directly to Colosseum and Leonardo Express train.' },
    { name: 'Navona Fountain Boutique Hotel', stars: 4, score: 4.7, reviews: 690, location: 'Piazza Navona', distanceKm: 0.6, price: 17400, style: 'Comfort', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Room Service', 'Balcony', 'Restaurant'], desc: 'Baroque-era suites minutes on foot from Pantheon and sparkling Trevi Fountain.' },
    { name: 'Colosseum Terrace Suites', stars: 4, score: 4.6, reviews: 615, location: 'Celio / Via Cavour', distanceKm: 0.9, price: 16200, style: 'Comfort', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'TV', 'Hot Water', 'Restaurant'], desc: 'Sunlit rooftop breakfast terrace framing the ancient arches of the Colosseum.' },
    { name: 'Hotel Hassler Spanish Steps', stars: 5, score: 4.9, reviews: 980, location: 'Piazza Trinità dei Monti', distanceKm: 0.7, price: 36800, style: 'Luxury', galleryKey: 'heritagePalace', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Spa', 'Gym', 'Room Service', 'Balcony', 'Airport Shuttle', 'Restaurant'], desc: 'Eternal Roman elegance crowning the Spanish Steps with Michelin rooftop dining.' },
    { name: 'Villa Borghese Imperial Palace', stars: 5, score: 4.8, reviews: 790, location: 'Via Veneto', distanceKm: 1.3, price: 32400, style: 'Luxury', galleryKey: 'europeanBoutique', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Parking', 'Restaurant'], desc: 'Grand neoclassical sanctuary bordering lush cypress gardens and art galleries.' }
  ],

  // ================= SANTORINI =================
  santorini: [
    { name: 'Kamari Black Beach Inn', stars: 3, score: 4.4, reviews: 390, location: 'Kamari Village', distanceKm: 3.8, price: 8900, style: 'Budget', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Balcony', 'Sea View'], desc: 'Crisp Cycladic whitewashed rooms steps from Santorini’s volcanic pebble shore.' },
    { name: 'Fira White Terrace Stay', stars: 3, score: 4.5, reviews: 460, location: 'Fira Town', distanceKm: 0.6, price: 10200, style: 'Budget', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'TV', 'Hot Water', 'Balcony'], desc: 'Charming caldera-edge guesthouse near cable car, cafés, and cliffside trails.' },
    { name: 'Imerovigli Caldera Boutique', stars: 4, score: 4.8, reviews: 640, location: 'Imerovigli Ridge', distanceKm: 2.1, price: 21500, style: 'Comfort', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Balcony', 'Sea View', 'Restaurant'], desc: 'Infinity-edge plunge pools perched high above the shimmering Aegean caldera.' },
    { name: 'Oia Blue Dome Cave Suites', stars: 4, score: 4.8, reviews: 720, location: 'Oia Sunset Promenade', distanceKm: 5.4, price: 24800, style: 'Comfort', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Room Service', 'Balcony', 'Sea View'], desc: 'Traditional cave-carved suites overlooking Santorini’s world-famous golden sunset.' },
    { name: 'Aegean Mirage Private Villas', stars: 5, score: 4.9, reviews: 920, location: 'Oia Cliffside', distanceKm: 5.6, price: 41500, style: 'Luxury', galleryKey: 'tropicalVilla', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Room Service', 'Balcony', 'Sea View', 'Airport Shuttle', 'Restaurant'], desc: 'All-white architectural sanctuaries with private heated infinity pools and butler service.' },
    { name: 'Canaves Sunset Sanctuary', stars: 5, score: 4.9, reviews: 810, location: 'Ammoudi Bay', distanceKm: 5.9, price: 38900, style: 'Luxury', galleryKey: 'beachResort', facilities: ['Free WiFi', 'AC', 'Breakfast', 'Swimming Pool', 'Spa', 'Gym', 'Room Service', 'Sea View', 'Airport Shuttle'], desc: 'Exclusive clifftop paradise combining Cycladic minimalism and fine Mediterranean dining.' }
  ]
};

export const HOTELS_BY_DESTINATION = Object.fromEntries(
  Object.entries(RAW_HOTELS).map(([destId, list]) => [
    destId,
    list.map((cfg, idx) => makeHotel(destId, idx, cfg))
  ])
);

export const ALL_HOTELS = Object.values(HOTELS_BY_DESTINATION).flat();
