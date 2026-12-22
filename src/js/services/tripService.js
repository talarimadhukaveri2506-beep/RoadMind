/**
 * Trip & Booking Persistence Service (localStorage-backed).
 * Manages saved trips and hotel bookings scoped per user.
 */

const TRIPS_KEY = 'roammind_trips';
const BOOKINGS_KEY = 'roammind_bookings';

function readList(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeList(key, items) {
  localStorage.setItem(key, JSON.stringify(items));
}

export const tripService = {
  // ---------------- Saved Trips ----------------
  getUserTrips(userId) {
    return readList(TRIPS_KEY)
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  },

  saveTrip(userId, trip) {
    const trips = readList(TRIPS_KEY);
    const now = new Date().toISOString();
    const record = {
      ...trip,
      userId,
      updatedAt: now,
      createdAt: trip.createdAt || now
    };
    const idx = trips.findIndex((t) => t.id === record.id && t.userId === userId);
    if (idx >= 0) {
      trips[idx] = record;
    } else {
      trips.push(record);
    }
    writeList(TRIPS_KEY, trips);
    return record;
  },

  deleteTrip(userId, tripId) {
    const trips = readList(TRIPS_KEY).filter((t) => !(t.id === tripId && t.userId === userId));
    writeList(TRIPS_KEY, trips);
  },

  // ---------------- Hotel Bookings ----------------
  getUserBookings(userId) {
    return readList(BOOKINGS_KEY)
      .filter((b) => b.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  createBooking(userId, bookingInput) {
    const bookings = readList(BOOKINGS_KEY);
    const code = Math.floor(1000 + Math.random() * 9000);
    const booking = {
      id: `RM-BK-${code}`,
      userId,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      ...bookingInput
    };
    bookings.push(booking);
    writeList(BOOKINGS_KEY, bookings);
    return booking;
  },

  cancelBooking(userId, bookingId) {
    const bookings = readList(BOOKINGS_KEY);
    const idx = bookings.findIndex((b) => b.id === bookingId && b.userId === userId);
    if (idx >= 0) {
      bookings[idx].status = 'cancelled';
      writeList(BOOKINGS_KEY, bookings);
      return bookings[idx];
    }
    return null;
  }
};
