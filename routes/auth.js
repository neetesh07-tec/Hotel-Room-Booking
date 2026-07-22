// Import Express, auth controller, auth middleware, and validation middleware
const express = require('express');
const controller = require('../controllers/authController');
const { ensureGuest } = require('../middleware/auth');
const { collectErrors, registerRules, loginRules } = require('../middleware/validators');

const router = express.Router();

// User registration routes (only for guests)
router.get('/register', ensureGuest, controller.showRegister);
router.post('/register', ensureGuest, registerRules, collectErrors, controller.register);

// User login routes (only for guests)
router.get('/login', ensureGuest, controller.showLogin);
router.post('/login', ensureGuest, loginRules, collectErrors, controller.login);

// Google OAuth login routes (only for guests)
router.get('/auth/google', ensureGuest, controller.google);
router.get('/auth/google/callback', ensureGuest, controller.googleCallback);

// Logout route
router.post('/logout', controller.logout);

module.exports = router;
