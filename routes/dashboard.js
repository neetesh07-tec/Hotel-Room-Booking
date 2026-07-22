// Import Express, dashboard controller, and auth middleware
const express = require('express');
const controller = require('../controllers/dashboardController');
const { ensureAuthenticated } = require('../middleware/auth');

const router = express.Router();

// User dashboard (must be logged in)
router.get('/', ensureAuthenticated, controller.index);

// Update user profile (must be logged in)
router.post('/profile', ensureAuthenticated, controller.updateProfile);

module.exports = router;
