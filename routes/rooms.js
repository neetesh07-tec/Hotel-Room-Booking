// Import Express, room controller, auth middleware, and validation middleware
const express = require('express');
const controller = require('../controllers/roomController');
const { ensureAuthenticated } = require('../middleware/auth');
const { collectErrors, reviewRules } = require('../middleware/validators');

const router = express.Router();

// Room listing page (must be logged in)
router.get('/', ensureAuthenticated, controller.index);

// Single room detail page (must be logged in)
router.get('/:slug', ensureAuthenticated, controller.show);

// Create room review (must be logged in, with validation)
router.post('/:slug/reviews', ensureAuthenticated, reviewRules, collectErrors, controller.review);

module.exports = router;
