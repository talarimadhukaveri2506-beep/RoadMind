/**
 * Review Service for RoamMind.
 * Provides deterministic seeded reviews (6–8 per hotel and per place/destination)
 * plus localStorage persistence for user reviews and one-vote-per-user helpful votes.
 */

const USER_REVIEWS_KEY = 'roammind_user_reviews_v1';
const HELPFUL_VOTES_KEY = 'roammind_helpful_votes_v1';

const REVIEWERS = [
  { name: 'Aarav Reddy', country: 'India' },
  { name: 'Neha Sharma', country: 'India' },
  { name: 'Rohan Kulkarni', country: 'India' },
  { name: 'Divya Nair', country: 'India' },
  { name: 'Vikram Patel', country: 'India' },
  { name: 'Ananya Menon', country: 'India' },
  { name: 'Karthik Rao', country: 'India' },
  { name: 'Priya Iyer', country: 'India' },
  { name: 'Siddharth Verma', country: 'India' },
  { name: 'Meera Joshi', country: 'India' },
  { name: 'Aditya Gupta', country: 'India' },
  { name: 'Kavya Krishnan', country: 'India' },
  { name: 'Nikhil Sen', country: 'India' },
  { name: 'Pooja Deshmukh', country: 'India' },
  { name: 'Harsh Malhotra', country: 'India' },
  { name: 'Daniel George', country: 'UK' },
  { name: 'Elena Novak', country: 'Czechia' },
  { name: 'Claire Bennett', country: 'USA' },
  { name: 'Lucas Meyer', country: 'Germany' },
  { name: 'Sophie Laurent', country: 'France' },
  { name: 'Kenji Takahashi', country: 'Japan' },
  { name: 'Grace Tan', country: 'Singapore' },
  { name: 'Liam O’Connor', country: 'Australia' },
  { name: 'Hannah Brooks', country: 'Canada' },
  { name: 'Faisal Ahmed', country: 'UAE' },
  { name: 'Marco Rossi', country: 'Italy' }
];

const HOTEL_SEED_REVIEWS = [
  {
    rating: 5,
    title: 'Spotless rooms & warm service',
    text: 'The room was spacious, spotless, and quiet at night. Housekeeping was prompt and the staff greeted us warmly every morning.'
  },
  {
    rating: 5,
    title: 'Unbeatable location',
    text: 'Located close to major attractions and dining spots, yet peaceful inside. Getting cabs and local transit right outside was effortless.'
  },
  {
    rating: 4,
    title: 'Great breakfast spread',
    text: 'Loved the fresh breakfast buffet with both local specialties and continental options. Coffee was hot and service stayed attentive even during peak hours.'
  },
  {
    rating: 5,
    title: 'Comfortable stay for our family',
    text: 'Crisp linens, strong WiFi, and a super smooth check-in. The front desk happily helped us plan local sightseeing and airport transfers.'
  },
  {
    rating: 4,
    title: 'Good food & cozy ambience',
    text: 'In-room dining arrived hot and tasted delicious. Common areas are well maintained and the evening ambience felt very relaxing.'
  },
  {
    rating: 3,
    title: 'Nice location, average wait times',
    text: 'The location and rooms were decent for the price. Check-in took about 20 minutes longer than expected, though staff remained polite.'
  },
  {
    rating: 5,
    title: 'Would gladly stay again',
    text: 'Clean bathrooms, reliable hot water, and comfortable beds after long days exploring. Excellent overall service and value.'
  },
  {
    rating: 4,
    title: 'Thoughtful hospitality',
    text: 'Our room view was lovely and the food at the restaurant was fresh. Minor street noise in the morning, but overall a very pleasant stay.'
  }
];

const PLACE_SEED_REVIEWS = [
  {
    rating: 5,
    title: 'Unforgettable views at sunrise',
    text: 'The panoramic views are breathtaking! Arriving around sunrise meant cooler weather, golden light, and far fewer crowds for photos.'
  },
  {
    rating: 4,
    title: 'Best time is early morning',
    text: 'Midday gets quite busy and warm, so late morning or sunset works best. Easy ticket counter access and well-marked walking paths.'
  },
  {
    rating: 5,
    title: 'Worth every rupee of the ticket',
    text: 'Entry tickets were reasonably priced and quick to book. Clean surroundings, rich atmosphere, and plenty of scenic viewpoints.'
  },
  {
    rating: 4,
    title: 'Great views, manageable crowd',
    text: 'Weekdays are noticeably calmer than weekends. Spending 2–3 hours here lets you enjoy the sights without feeling rushed.'
  },
  {
    rating: 5,
    title: 'A highlight of our trip',
    text: 'Stunning backdrop and peaceful corners once you walk a little past the main entrance. Carry water and wear comfortable walking shoes.'
  },
  {
    rating: 3,
    title: 'Beautiful spot, very crowded',
    text: 'The views live up to the hype, though weekend queues for tickets and photo spots can be long. Go right at opening time if you can.'
  },
  {
    rating: 5,
    title: 'Magical evening light',
    text: 'Visited right before sunset and stayed through dusk. Smooth entry process, friendly locals, and gorgeous views all around.'
  },
  {
    rating: 4,
    title: 'Easy to visit with family',
    text: 'Well-maintained grounds and clear signboards. Early afternoon crowds fade by 4 PM, which is the best time to soak in the views.'
  }
];

const SEED_DATES = [
  '2026-12-10', '2026-11-24', '2026-11-08', '2026-10-22',
  '2026-10-05', '2026-09-19', '2026-08-29', '2026-08-11',
  '2026-07-23', '2026-06-14', '2026-05-03', '2026-03-27'
];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function makeItemKey(type, id) {
  return `${type}:${id}`;
}

export function getSeededReviews(type, id, label = '') {
  const safeType = type === 'hotel' ? 'hotel' : 'place';
  const key = makeItemKey(safeType, id);
  const h = hashString(key);
  const pool = safeType === 'hotel' ? HOTEL_SEED_REVIEWS : PLACE_SEED_REVIEWS;
  const count = 6 + (h % 3); // 6, 7, or 8 seeded reviews per item
  const reviews = [];

  for (let i = 0; i < count; i++) {
    const reviewer = REVIEWERS[(h + i * 5) % REVIEWERS.length];
    const tmpl = pool[(h + i) % pool.length];
    const visitDate = SEED_DATES[(h + i * 2) % SEED_DATES.length];
    const baseHelpful = 3 + ((h + i * 11) % 34);
    let rating = tmpl.rating;
    // Slight deterministic variation so distribution bars vary naturally
    if ((h + i * 7) % 13 === 0 && rating > 2) rating = rating - 1;
    if ((h + i * 17) % 19 === 0) rating = 2;

    const text = i === 0 && label ? `${label} — ${tmpl.text}` : tmpl.text;

    reviews.push({
      id: `seed_${safeType}_${String(id).replace(/[^a-zA-Z0-9_-]/g, '_')}_${i}`,
      name: reviewer.name,
      country: reviewer.country,
      rating,
      title: tmpl.title,
      text,
      visitDate,
      createdAt: visitDate,
      baseHelpful,
      isUser: false,
      userId: null
    });
  }

  return reviews;
}

function getAllUserReviewsMap() {
  return readJson(USER_REVIEWS_KEY, {});
}

function getAllHelpfulVotesMap() {
  return readJson(HELPFUL_VOTES_KEY, {});
}

export function getUserReviews(type, id) {
  const map = getAllUserReviewsMap();
  const list = map[makeItemKey(type, id)];
  return Array.isArray(list) ? list : [];
}

function countUserVotesForReview(votesMap, reviewId) {
  let total = 0;
  for (const uid of Object.keys(votesMap)) {
    if (votesMap[uid] && votesMap[uid][reviewId]) total++;
  }
  return total;
}

export function hasVotedHelpful(reviewId, userId) {
  if (!userId) return false;
  const votesMap = getAllHelpfulVotesMap();
  return Boolean(votesMap[userId] && votesMap[userId][reviewId]);
}

export function toggleHelpful(reviewId, userId, baseHelpful = 0) {
  const voterKey = userId || 'guest_session';
  const votesMap = getAllHelpfulVotesMap();
  if (!votesMap[voterKey]) votesMap[voterKey] = {};

  let voted;
  if (votesMap[voterKey][reviewId]) {
    delete votesMap[voterKey][reviewId];
    voted = false;
  } else {
    votesMap[voterKey][reviewId] = true;
    voted = true;
  }
  writeJson(HELPFUL_VOTES_KEY, votesMap);

  const userVotes = countUserVotesForReview(votesMap, reviewId);
  return { voted, count: (Number(baseHelpful) || 0) + userVotes };
}

export function getAllReviews(type, id, label = '') {
  const votesMap = getAllHelpfulVotesMap();
  const seeded = getSeededReviews(type, id, label);
  const userRevs = getUserReviews(type, id);

  return [...userRevs, ...seeded].map((r) => {
    const base = Number(r.baseHelpful) || 0;
    const extra = countUserVotesForReview(votesMap, r.id);
    return {
      ...r,
      helpfulCount: base + extra
    };
  });
}

export function getReviewSummary(type, id, label = '') {
  const reviews = getAllReviews(type, id, label);
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  reviews.forEach((r) => {
    const s = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
    distribution[s] = (distribution[s] || 0) + 1;
    sum += s;
  });
  const count = reviews.length;
  const average = count ? Number((sum / count).toFixed(1)) : 0;
  return { average, count, distribution };
}

function emitReviewsUpdated(type, id, label = '') {
  const summary = getReviewSummary(type, id, label);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('rm:reviews-updated', {
        detail: { type, id, key: makeItemKey(type, id), ...summary }
      })
    );
  }
  return summary;
}

export function addUserReview({ type, id, label = '', user, rating, title, text, visitDate }) {
  const map = getAllUserReviewsMap();
  const key = makeItemKey(type, id);
  const list = Array.isArray(map[key]) ? map[key] : [];
  const name = (user?.fullName || user?.username || 'Traveller').trim();
  const newReview = {
    id: `usrrev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: user?.id || 'guest',
    name,
    country: '',
    rating: Math.max(1, Math.min(5, Number(rating) || 5)),
    title: title.trim(),
    text: text.trim(),
    visitDate,
    createdAt: new Date().toISOString().slice(0, 10),
    baseHelpful: 0,
    isUser: true
  };
  map[key] = [newReview, ...list];
  writeJson(USER_REVIEWS_KEY, map);
  return { review: newReview, summary: emitReviewsUpdated(type, id, label) };
}

export function updateUserReview({ type, id, label = '', reviewId, userId, rating, title, text, visitDate }) {
  const map = getAllUserReviewsMap();
  const key = makeItemKey(type, id);
  const list = Array.isArray(map[key]) ? map[key] : [];
  const idx = list.findIndex((r) => r.id === reviewId && r.userId === userId);
  if (idx === -1) return null;

  list[idx] = {
    ...list[idx],
    rating: Math.max(1, Math.min(5, Number(rating) || 5)),
    title: title.trim(),
    text: text.trim(),
    visitDate,
    updatedAt: new Date().toISOString().slice(0, 10)
  };
  map[key] = list;
  writeJson(USER_REVIEWS_KEY, map);
  return { review: list[idx], summary: emitReviewsUpdated(type, id, label) };
}

export function deleteUserReview({ type, id, label = '', reviewId, userId }) {
  const map = getAllUserReviewsMap();
  const key = makeItemKey(type, id);
  const list = Array.isArray(map[key]) ? map[key] : [];
  const next = list.filter((r) => !(r.id === reviewId && r.userId === userId));
  if (next.length === list.length) return null;

  map[key] = next;
  writeJson(USER_REVIEWS_KEY, map);
  return { summary: emitReviewsUpdated(type, id, label) };
}
