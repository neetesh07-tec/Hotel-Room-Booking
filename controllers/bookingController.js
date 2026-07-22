// Import Room and Booking models
const Room = require('../models/Room');
const Booking = require('../models/Booking');

/**
 * Handle booking form submission: checks availability, creates pending booking (held for 1 hour)
 */
async function create(req, res, next) {
  try {
    const room = await Room.findById(req.body.room_id);
    // Check if room exists and is available
    if (!room || !room.is_available) {
      req.flash('error', 'That room is not available.');
      return res.redirect('/rooms');
    }
    // Check guest count doesn't exceed room capacity
    if (Number(req.body.guests) > room.capacity) {
      req.flash('error', `This room supports up to ${room.capacity} guests.`);
      return res.redirect(`/rooms/${room.slug}`);
    }
    // Check for date conflicts (room already booked for those dates)
    if (await Booking.hasDateConflict(room.id, req.body.check_in, req.body.check_out)) {
      req.flash('error', 'This room is already reserved for those dates.');
      return res.redirect(`/rooms/${room.slug}`);
    }
    // Create pending booking
    const booking = await Booking.create({
      userId: req.user.id,
      room,
      checkIn: req.body.check_in,
      checkOut: req.body.check_out,
      guests: Number(req.body.guests)
    });
    req.flash('success', 'Reservation held for 1 hour. Complete payment to confirm.');
    res.redirect(`/bookings/${booking.id}/payment`);
  } catch (error) {
    next(error);
  }
}

/**
 * Render payment page for pending booking
 */
async function payment(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id);
    // Ensure booking exists and belongs to current user (or user is admin)
    if (!booking || (booking.user_id !== req.user.id && req.user.role !== 'admin')) {
      return res.status(404).render('errors/404', { title: 'Booking not found' });
    }
    res.render('bookings/payment', { title: 'Complete payment', booking });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle payment confirmation (simulates payment, marks booking as confirmed)
 */
async function confirm(req, res, next) {
  try {
    const booking = await Booking.confirmPayment(req.params.id, req.user.id);
    if (!booking) {
      req.flash('error', 'Payment window expired or booking was not found.');
      return res.redirect('/dashboard');
    }
    req.flash('success', 'Payment successful. Your booking is confirmed.');
    res.redirect('/dashboard');
  } catch (error) {
    next(error);
  }
}

/**
 * Cancel a booking
 */
async function cancel(req, res, next) {
  try {
    const booking = await Booking.cancel(req.params.id, req.user.id);
    req.flash(booking ? 'success' : 'error', booking ? 'Booking cancelled.' : 'Booking could not be cancelled.');
    res.redirect('/dashboard');
  } catch (error) {
    next(error);
  }
}

// Export all booking controllers
module.exports = { create, payment, confirm, cancel };
