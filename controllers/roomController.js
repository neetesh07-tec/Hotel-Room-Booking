// Import Room, Booking, and Review models
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const Review = require('../models/Review');

/**
 * Render room listing page with filters and pagination
 */
async function index(req, res, next) {
  try {
    // Fetch rooms (with filters) and available room types in parallel
    const [result, types] = await Promise.all([Room.list(req.query), Room.types()]);
    res.render('rooms/index', { title: 'Explore rooms', ...result, filters: req.query, types });
  } catch (error) {
    next(error);
  }
}

/**
 * Render single room detail page, with reviews and review eligibility check
 */
async function show(req, res, next) {
  try {
    const room = await Room.findBySlug(req.params.slug);
    if (!room) return res.status(404).render('errors/404', { title: 'Room not found' });
    // Fetch reviews and check if current user can review in parallel
    const [reviews, reviewBooking] = await Promise.all([
      Review.forRoom(room.id),
      req.user ? Booking.userCanReview(req.user.id, room.id) : Promise.resolve(null)
    ]);
    res.render('rooms/show', { title: room.title, room, reviews, reviewBooking });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle review form submission (must be logged in and have a confirmed stay)
 */
async function review(req, res, next) {
  try {
    const room = await Room.findBySlug(req.params.slug);
    if (!room) return res.status(404).render('errors/404', { title: 'Room not found' });
    // Check if user is eligible to review
    const booking = await Booking.userCanReview(req.user.id, room.id);
    if (!booking) {
      req.flash('error', 'You can review this room after a confirmed booking.');
      return res.redirect(`/rooms/${room.slug}`);
    }
    // Create review and rating
    await Review.create({
      userId: req.user.id,
      roomId: room.id,
      bookingId: booking.id,
      comment: req.body.comment,
      rating: Number(req.body.rating)
    });
    req.flash('success', 'Thanks for your review.');
    res.redirect(`/rooms/${room.slug}`);
  } catch (error) {
    next(error);
  }
}

// Export all room controllers
module.exports = { index, show, review };
