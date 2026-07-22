// Import express-validator for form validation
const { body, validationResult } = require('express-validator');

/**
 * Middleware to collect validation errors and redirect back with flash messages
 */
function collectErrors(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next(); // No errors, continue to next handler
  // Show all validation errors as flash messages and redirect back
  req.flash('error', errors.array().map((error) => error.msg).join(' '));
  res.redirect('back');
}

/**
 * Validation rules for user registration
 */
const registerRules = [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters.'),
  body('email').trim().isEmail().withMessage('Enter a valid email.').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
];

/**
 * Validation rules for user login
 */
const loginRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.')
];

/**
 * Validation rules for creating a booking
 */
const bookingRules = [
  body('check_in').isISO8601().withMessage('Choose a valid check-in date.'),
  body('check_out').isISO8601().withMessage('Choose a valid check-out date.'),
  body('guests').isInt({ min: 1 }).withMessage('Guests must be at least 1.')
];

/**
 * Validation rules for writing a review
 */
const reviewRules = [
  body('comment').trim().isLength({ min: 8, max: 1000 }).withMessage('Review must be 8 to 1000 characters.'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.')
];

// Export all validation middleware and rules
module.exports = { collectErrors, registerRules, loginRules, bookingRules, reviewRules };
