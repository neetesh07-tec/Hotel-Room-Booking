// Load environment variables from .env file
require('dotenv').config();

// Import required dependencies
const path = require('path'); // For working with file paths
const express = require('express'); // Web framework for Node.js
const session = require('express-session'); // For managing user sessions
const PgSession = require('connect-pg-simple')(session); // Store sessions in PostgreSQL
const cookieParser = require('cookie-parser'); // For parsing cookies
const flash = require('connect-flash'); // For temporary flash messages (errors/success)
const helmet = require('helmet'); // For security headers
const rateLimit = require('express-rate-limit'); // To prevent abuse by limiting requests
const methodOverride = require('method-override'); // To use PUT/DELETE in HTML forms
const passport = require('passport'); // For authentication
const { pool } = require('./config/db'); // Database connection pool
const { invalidCsrfTokenError, generateToken, csrfUnlessMultipart } = require('./middleware/csrf'); // CSRF protection
require('./config/passport'); // Initialize Passport authentication config

// Create Express app
const app = express();
const isProduction = process.env.NODE_ENV === 'production'; // Check if in production mode

// Configure view engine (EJS) for rendering HTML
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views')); // Tell Express where to find EJS files
app.locals.siteName = 'Roomly'; // Makes site name available in all EJS templates

// Ignore Chrome DevTools requests for a config file
app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
  res.status(204).end();
});

// Security & config middleware
app.use(helmet({ contentSecurityPolicy: false })); // Add basic security headers
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 })); // Limit to 300 requests/15 mins per IP
app.use(express.static(path.join(__dirname, 'public'))); // Serve static files (CSS, JS, images) from /public
app.use('/uploads', express.static(path.join(__dirname, 'uploads'))); // Serve uploaded room images from /uploads
app.use(express.urlencoded({ extended: true })); // Parse form data from HTML forms
app.use(express.json()); // Parse JSON data (for APIs)
app.use(methodOverride((req) => { // Allow PUT/DELETE methods in HTML forms using a hidden field (_method)
  if (req.body && typeof req.body._method === 'string') return req.body._method; // Check form body first
  if (req.query && typeof req.query._method === 'string') return req.query._method; // Then check URL query
}));

// Configure user sessions
app.use(session({
  store: new PgSession({ pool, tableName: 'session' }), // Store sessions in PostgreSQL database
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me', // Secret to sign the session cookie (CHANGE IN PRODUCTION!)
  resave: false, // Don't save session if nothing changed
  saveUninitialized: false, // Don't create empty sessions
  cookie: { // Session cookie settings
    httpOnly: true, // Cookie only accessible via server (no JS access)
    sameSite: 'lax', // Prevent CSRF by restricting cookie to same site
    secure: isProduction, // Only send cookie over HTTPS in production
    maxAge: 1000 * 60 * 60 * 24 * 7 // Session expires after 1 week
  }
}));

// More middleware
app.use(cookieParser()); // Parse cookies from requests
app.use(flash()); // Enable flash messages (e.g., "Room booked successfully!")
app.use(passport.initialize()); // Initialize Passport authentication
app.use(passport.session()); // Restore authentication state from session
app.use(csrfUnlessMultipart); // Protect against CSRF attacks (except file uploads)

// Make data available to ALL EJS templates
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null; // Current logged-in user (or null)
  res.locals.success = req.flash('success'); // Success messages to show
  res.locals.error = req.flash('error'); // Error messages to show
  res.locals.csrfToken = generateToken(req, res); // CSRF token for forms
  res.locals.originalUrl = req.originalUrl; // URL the user is visiting
  next(); // Pass request to the next middleware/route
});

// Connect all our routes (URL paths to controllers)
app.use('/', require('./routes/home')); // Home page
app.use('/', require('./routes/auth')); // Login, register, logout
app.use('/rooms', require('./routes/rooms')); // Room browsing, details, reviews
app.use('/bookings', require('./routes/bookings')); // Booking, payment, cancellation
app.use('/dashboard', require('./routes/dashboard')); // User's personal dashboard
app.use('/admin', require('./routes/admin')); // Admin area (manage rooms/bookings/reviews)

// 404 Not Found handler (when no route matches)
app.use((req, res) => {
  res.status(404).render('errors/404', { title: 'Page not found' });
});

// 500 Error handler (something broke on the server)
app.use((err, req, res, next) => {
  if (err === invalidCsrfTokenError) {
    req.flash('error', 'Your session expired. Please try again.');
    return res.redirect('back');
  }
  console.error(err); // Log error details to terminal
  res.status(500).render('errors/500', { title: 'Something went wrong' });
});

// Start the server on configured port
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Roomly running at http://localhost:${port}`);
});

