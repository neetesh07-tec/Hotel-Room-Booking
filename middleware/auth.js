/**
 * Middleware to ensure user is LOGGED IN
 * Redirects to login page if not authenticated, remembering original URL for redirect after login
 */
function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  req.flash('error', 'Please log in to continue.');
  res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

/**
 * Middleware to ensure user is NOT LOGGED IN (for login/register pages)
 * Redirects to rooms page if already authenticated
 */
function ensureGuest(req, res, next) {
  if (!req.isAuthenticated || !req.isAuthenticated()) return next();
  res.redirect('/rooms');
}

/**
 * Middleware to ensure user is an ADMIN
 * Redirects to dashboard if not admin
 */
function ensureAdmin(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user.role === 'admin') return next();
  req.flash('error', 'Admin access is required.');
  res.redirect('/dashboard');
}

// Export all auth middleware
module.exports = { ensureAuthenticated, ensureGuest, ensureAdmin };
