// Import Room, Booking, and Review models
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const Review = require('../models/Review');

/**
 * Helper: Convert uploaded file objects to public URL paths for room images
 */
function imageUrls(files) {
  return (files || []).map((file) => `/uploads/rooms/${file.filename}`);
}

/**
 * Helper: Process form data to create/room payload, split amenities string to array
 */
function roomPayload(body) {
  return {
    ...body,
    amenities: String(body.amenities || '').split(',').map((item) => item.trim()).filter(Boolean)
  };
}

/**
 * Render admin dashboard with all stats, rooms, bookings, reviews, pending & upcoming
 */
async function dashboard(req, res, next) {
  try {
    // Fetch all data in parallel for performance
    const [bookings, roomsResult, reviews, stats, roomSummary] = await Promise.all([
      Booking.all(),
      Room.list({ page: 1, limit: 100 }),
      Review.all(),
      Booking.adminStats(),
      Room.adminSummary()
    ]);
    // Filter pending bookings
    const pendingBookings = bookings.filter((b) => b.status === 'pending_payment');
    // Filter upcoming bookings (confirmed, check-in in next 7 days)
    const upcomingBookings = bookings.filter((b) => {
      if (b.status !== 'confirmed') return false;
      const checkIn = new Date(b.check_in);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const weekOut = new Date(today);
      weekOut.setDate(weekOut.getDate() + 7);
      return checkIn >= today && checkIn <= weekOut;
    });
    res.render('admin/dashboard', {
      title: 'Admin dashboard',
      bookings,
      rooms: roomsResult.rooms,
      reviews,
      stats,
      roomSummary,
      pendingBookings,
      upcomingBookings
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Render new room form
 */
function newRoom(req, res) {
  res.render('admin/room-form', { title: 'Add room', room: null, action: '/admin/rooms', method: 'POST' });
}

/**
 * Handle new room form submission (requires at least 3 images)
 */
async function createRoom(req, res, next) {
  try {
    // Validate at least 3 images are uploaded
    if ((req.files || []).length < 3) {
      req.flash('error', 'Upload at least 3 room images.');
      return res.redirect('/admin/rooms/new');
    }
    await Room.create(roomPayload(req.body), imageUrls(req.files));
    req.flash('success', 'Room created.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
}

/**
 * Render edit room form
 */
async function editRoom(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).render('errors/404', { title: 'Room not found' });
    res.render('admin/room-form', { title: 'Edit room', room, action: `/admin/rooms/${room.id}?_method=PUT`, method: 'PUT' });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle edit room form submission (can add new images)
 */
async function updateRoom(req, res, next) {
  try {
    await Room.update(req.params.id, roomPayload(req.body), imageUrls(req.files));
    req.flash('success', 'Room updated.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
}

/**
 * Delete a room
 */
async function deleteRoom(req, res, next) {
  try {
    await Room.remove(req.params.id);
    req.flash('success', 'Room deleted.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
}

/**
 * Cancel any booking (admin only)
 */
async function cancelBooking(req, res, next) {
  try {
    await Booking.cancel(req.params.id, null, true);
    req.flash('success', 'Booking cancelled.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
}

/**
 * Delete any review (admin only)
 */
async function deleteReview(req, res, next) {
  try {
    await Review.remove(req.params.id);
    req.flash('success', 'Review deleted.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
}

// Export all admin controllers
module.exports = { dashboard, newRoom, createRoom, editRoom, updateRoom, deleteRoom, cancelBooking, deleteReview };
