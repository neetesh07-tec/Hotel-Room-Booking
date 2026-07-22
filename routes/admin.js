// Import Express, admin controller, auth middleware, CSRF middleware, and upload middleware
const express = require('express');
const controller = require('../controllers/adminController');
const { ensureAdmin } = require('../middleware/auth');
const { doubleCsrfProtection } = require('../middleware/csrf');
const upload = require('../middleware/upload');

const router = express.Router();

// Apply admin authentication middleware to ALL admin routes
router.use(ensureAdmin);

// Admin dashboard
router.get('/', controller.dashboard);

// Admin room management routes
router.get('/rooms/new', controller.newRoom);
router.post('/rooms', upload.array('images', 6), doubleCsrfProtection, controller.createRoom);
router.get('/rooms/:id/edit', controller.editRoom);
router.put('/rooms/:id', upload.array('images', 6), doubleCsrfProtection, controller.updateRoom);
router.delete('/rooms/:id', controller.deleteRoom);

// Admin booking management
router.post('/bookings/:id/cancel', controller.cancelBooking);

// Admin review management
router.delete('/reviews/:id', controller.deleteReview);

module.exports = router;
