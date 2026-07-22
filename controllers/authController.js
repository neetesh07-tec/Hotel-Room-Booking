// Import Passport and User model
const passport = require('passport');
const User = require('../models/User');

/**
 * Render user registration page
 */
function showRegister(req, res) {
  res.render('auth/register', { title: 'Create account' });
}

/**
 * Handle user registration form submission
 * Checks for existing email, creates new user, logs them in automatically
 */
async function register(req, res, next) {
  try {
    const existing = await User.findByEmail(req.body.email);
    if (existing) {
      req.flash('error', 'An account already exists for that email.');
      return res.redirect('/register');
    }
    const user = await User.create(req.body);
    req.login(user, (error) => {
      if (error) return next(error);
      req.flash('success', 'Welcome. Your account is ready.');
      res.redirect('/rooms');
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Render user login page, remembering next URL to redirect after login
 */
function showLogin(req, res) {
  res.render('auth/login', { title: 'Log in', next: req.query.next || '/rooms' });
}

/**
 * Handle user login form submission
 * Verifies email/password and logs user in
 */
async function login(req, res, next) {
  try {
    const user = await User.findByEmail(req.body.email);
    const valid = await User.verifyPassword(user, req.body.password);
    if (!valid) {
      req.flash('error', 'Invalid email or password.');
      return res.redirect('/login');
    }
    req.login(user, (error) => {
      if (error) return next(error);
      req.flash('success', 'You are logged in.');
      res.redirect(req.body.next || '/rooms');
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Start Google OAuth login flow
 */
function google(req, res, next) {
  if (!passport._strategy('google')) {
    req.flash('error', 'Google login is not configured yet.');
    return res.redirect('/login');
  }
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
}

/**
 * Handle Google OAuth callback after user grants permission
 */
function googleCallback(req, res, next) {
  passport.authenticate('google', {
    successRedirect: '/rooms',
    failureRedirect: '/login',
    failureFlash: true
  })(req, res, next);
}

/**
 * Log user out and redirect to home
 */
function logout(req, res, next) {
  req.logout((error) => {
    if (error) return next(error);
    req.flash('success', 'You have been logged out.');
    res.redirect('/');
  });
}

// Export all auth controllers
module.exports = { showRegister, register, showLogin, login, google, googleCallback, logout };
