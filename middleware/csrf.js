// Import CSRF protection library
const { doubleCsrf } = require('csrf-csrf');

// Check if in production mode
const isProduction = process.env.NODE_ENV === 'production';

// Initialize double CSRF protection (secure cookie-based CSRF tokens)
const {
  invalidCsrfTokenError, // Used for custom error handling
  generateToken, // Generates a CSRF token to include in forms
  doubleCsrfProtection // The main CSRF middleware
} = doubleCsrf({
  getSecret: () => process.env.SESSION_SECRET || 'dev-secret-change-me',
  cookieName: isProduction ? '__Host-roomly-csrf' : 'roomly-csrf',
  cookieOptions: {
    httpOnly: true, // Cookie only accessible via server (no JS access)
    sameSite: 'lax', // Prevent cross-site cookie usage
    secure: isProduction, // Only send over HTTPS in production
    path: '/' // Cookie available for entire site
  },
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'], // Don't check CSRF for read-only methods
  getTokenFromRequest: (req) => req.body._csrf || req.headers['x-csrf-token']
});

/**
 * Check if request is an admin room upload (multipart form data)
 * We skip CSRF for these because multer handles file uploads before we can check CSRF
 */
function isAdminRoomUpload(req) {
  return (
    ['POST', 'PUT'].includes(req.method) &&
    /^\/admin\/rooms(\/\d+)?$/.test(req.path) &&
    (req.headers['content-type'] || '').includes('multipart/form-data')
  );
}

/**
 * Custom middleware that applies CSRF protection EXCEPT for admin room uploads
 */
function csrfUnlessMultipart(req, res, next) {
  if (isAdminRoomUpload(req)) return next(); // Skip CSRF for file uploads
  return doubleCsrfProtection(req, res, next); // Apply CSRF protection normally
}

// Export all CSRF functions and middleware
module.exports = {
  invalidCsrfTokenError,
  generateToken,
  doubleCsrfProtection,
  csrfUnlessMultipart
};
