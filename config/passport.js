// Import Passport, Google OAuth 2.0 strategy, and User model
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

/**
 * Serialize user to session (store only user ID in session cookie for security)
 */
passport.serializeUser((user, done) => done(null, user.id));

/**
 * Deserialize user from session (fetch full user object from DB using stored ID)
 */
passport.deserializeUser(async (id, done) => {
  try {
    done(null, await User.findById(id));
  } catch (error) {
    done(error);
  }
});

/**
 * Configure Google OAuth 2.0 login strategy (only if credentials are provided in .env)
 */
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: `${process.env.APP_URL || 'http://localhost:3000'}/auth/google/callback`
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      // Extract email from Google profile
      const email = profile.emails && profile.emails[0] && profile.emails[0].value;
      if (!email) return done(null, false, { message: 'Google account has no email address.' });
      
      // Find or create user with Google info
      const user = await User.findOrCreateGoogle({
        googleId: profile.id,
        email,
        name: profile.displayName || email.split('@')[0]
      });
      done(null, user);
    } catch (error) {
      done(error);
    }
  }));
}
