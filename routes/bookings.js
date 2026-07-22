// Import Express, booking controller, auth middleware, and validation middleware
const express = require('express');
const controller = require('../controllers/bookingController');
const { ensureAuthenticated } = require('../middleware/auth');
const { bookingRules, collectErrors } = require('../middleware/validators');

const router = express.Router();

// Create new booking (must be logged in, with validation)
router.post('/', ensureAuthenticated, bookingRules, collectErrors, controller.create);

// Payment page for pending booking (must be logged in)
router.get('/:id/payment', ensureAuthenticated, controller.payment);

// Confirm payment (must be logged in)
router.post('/:id/pay', ensureAuthenticated, controller.confirm);

// Cancel booking (must be logged in)
router.post('/:id/cancel', ensureAuthenticated, controller.cancel);

module.exports = router;
