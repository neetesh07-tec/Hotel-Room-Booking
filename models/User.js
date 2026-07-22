// Import bcrypt for secure password hashing and database query function
const bcrypt = require('bcryptjs');
const { query } = require('../config/db');

/**
 * Find single user by database ID (only returns safe fields, no password hash)
 */
async function findById(id) {
  const { rows } = await query('SELECT id, name, email, role, phone, google_id FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

/**
 * Find single user by email (includes password hash for login verification)
 */
async function findByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
}

/**
 * Create a new user with hashed password (never stores plain text!)
 */
async function create({ name, email, password }) {
  const hash = await bcrypt.hash(password, 12); // Hash password with 12 rounds of salt
  const { rows } = await query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role, phone',
    [name, email, hash]
  );
  return rows[0];
}

/**
 * Verify password matches stored hash for login
 */
async function verifyPassword(user, password) {
  if (!user || !user.password_hash) return false;
  return bcrypt.compare(password, user.password_hash);
}

/**
 * Find existing user by Google ID, or create new user if not found
 * If user exists but doesn't have a Google ID, link their account
 */
async function findOrCreateGoogle({ googleId, email, name }) {
  const existing = await findByEmail(email);
  if (existing) {
    // User already exists with this email, link their Google account if not already linked
    if (!existing.google_id) {
      const { rows } = await query('UPDATE users SET google_id = $1 WHERE id = $2 RETURNING id, name, email, role, phone', [googleId, existing.id]);
      return rows[0];
    }
    return findById(existing.id);
  }
  // No existing user, create a new one with Google ID
  const { rows } = await query(
    'INSERT INTO users (name, email, google_id) VALUES ($1, $2, $3) RETURNING id, name, email, role, phone',
    [name, email, googleId]
  );
  return rows[0];
}

/**
 * Update user profile details (name, phone)
 */
async function updateProfile(id, { name, phone }) {
  const { rows } = await query(
    'UPDATE users SET name = $1, phone = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, email, role, phone',
    [name, phone || null, id]
  );
  return rows[0];
}

// Export all user functions
module.exports = { findById, findByEmail, create, verifyPassword, findOrCreateGoogle, updateProfile };
