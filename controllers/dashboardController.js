// Import Booking and User models
const Booking = require('../models/Booking');
const User = require('../models/User');

/**
 * Render user dashboard (or redirect admin to admin dashboard)
 */
async function index(req, res, next) {
  try {
    // Redirect admins to admin dashboard instead of user dashboard
    if (req.user.role === 'admin') {
      return res.redirect('/admin');
    }
    const bookings = await Booking.forUser(req.user.id);
    res.render('dashboard/index', { title: 'My account', bookings });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle user profile update form submission
 */
async function updateProfile(req, res, next) {
  try {
    await User.updateProfile(req.user.id, { name: req.body.name, phone: req.body.phone });
    req.flash('success', 'Profile updated.');
    res.redirect('/dashboard');
  } catch (error) {
    next(error);
  }
}

// Export all dashboard controllers
module.exports = { index, updateProfile };
