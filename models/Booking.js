// Import database query function and connection pool
const { query, pool } = require('../config/db');

/**
 * Mark all pending payment bookings as EXPIRED if their reservation time is past
 * (Reservations are held for 1 hour before expiring)
 */
async function expirePending() {
  await query(`
    UPDATE bookings
    SET status = 'expired', updated_at = NOW()
    WHERE status = 'pending_payment' AND reserved_until < NOW()
  `);
}

/**
 * Check if a room is already booked for given dates
 * @param {number} roomId - ID of room to check
 * @param {string} checkIn - Check-in date (YYYY-MM-DD)
 * @param {string} checkOut - Check-out date (YYYY-MM-DD)
 * @returns {boolean} - True if there's a date conflict
 */
async function hasDateConflict(roomId, checkIn, checkOut) {
  await expirePending(); // First expire old pending bookings to free up dates
  const { rows } = await query(`
    SELECT 1 FROM bookings
    WHERE room_id = $1
      AND status IN ('pending_payment', 'confirmed')
      AND daterange(check_in, check_out, '[)') && daterange($2::date, $3::date, '[)')
    LIMIT 1
  `, [roomId, checkIn, checkOut]);
  return Boolean(rows[0]);
}

/**
 * Create a new booking (with database transaction to ensure data consistency)
 * @param {Object} params - Booking details { userId, room, checkIn, checkOut, guests }
 * @returns {Object} - Created booking
 */
async function create({ userId, room, checkIn, checkOut, guests }) {
  // Calculate number of nights and total price
  const nights = Math.max(Math.ceil((new Date(checkOut) - new Date(checkIn)) / 86400000), 1);
  const total = Number(room.price_per_night) * nights;
  
  // Get a dedicated database client for the transaction
  const client = await pool.connect();
  try {
    await client.query('BEGIN'); // Start transaction
    
    // Double-check for date conflicts inside the transaction
    const conflict = await client.query(`
      SELECT 1 FROM bookings
      WHERE room_id = $1 AND status IN ('pending_payment', 'confirmed')
      AND daterange(check_in, check_out, '[)') && daterange($2::date, $3::date, '[)')
      LIMIT 1
    `, [room.id, checkIn, checkOut]);
    if (conflict.rows[0]) throw new Error('Room is already reserved for those dates.');
    
    // Insert booking (hold room for 1 hour)
    const { rows } = await client.query(`
      INSERT INTO bookings (user_id, room_id, check_in, check_out, guests, total_amount, reserved_until)
      VALUES ($1, $2, $3, $4, $5, $6, NOW() + INTERVAL '1 hour') RETURNING *
    `, [userId, room.id, checkIn, checkOut, guests, total]);
    
    // Insert payment record
    await client.query('INSERT INTO payments (booking_id, amount) VALUES ($1, $2)', [rows[0].id, total]);
    
    await client.query('COMMIT'); // Commit transaction if all steps succeed
    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK'); // Undo all changes if any step fails
    throw error;
  } finally {
    client.release(); // Return client to pool whether success or failure
  }
}

/**
 * Find single booking by ID, with room and payment details
 */
async function findById(id) {
  await expirePending();
  const { rows } = await query(`
    SELECT b.*, r.title AS room_title, r.slug AS room_slug, r.price_per_night, p.status AS payment_status
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    LEFT JOIN payments p ON p.booking_id = b.id
    WHERE b.id = $1
  `, [id]);
  return rows[0] || null;
}

/**
 * Get all bookings for a specific user
 */
async function forUser(userId) {
  await expirePending();
  const { rows } = await query(`
    SELECT b.*, r.title AS room_title, r.slug AS room_slug, img.image_url
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    LEFT JOIN LATERAL (SELECT image_url FROM room_images WHERE room_id = r.id ORDER BY sort_order LIMIT 1) img ON TRUE
    WHERE b.user_id = $1
    ORDER BY b.created_at DESC
  `, [userId]);
  return rows;
}

/**
 * Get ALL bookings (for admin dashboard)
 */
async function all() {
  await expirePending();
  const { rows } = await query(`
    SELECT b.*, u.name AS user_name, u.email, r.title AS room_title, p.status AS payment_status
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    JOIN rooms r ON r.id = b.room_id
    LEFT JOIN payments p ON p.booking_id = b.id
    ORDER BY b.created_at DESC
  `);
  return rows;
}

/**
 * Confirm payment for a pending booking (mark booking as confirmed)
 */
async function confirmPayment(id, userId) {
  const { rows } = await query(`
    UPDATE bookings b
    SET status = 'confirmed', updated_at = NOW()
    WHERE b.id = $1 AND b.user_id = $2 AND b.status = 'pending_payment' AND b.reserved_until > NOW()
    RETURNING b.*
  `, [id, userId]);
  if (!rows[0]) return null; // Booking doesn't exist, expired, or not user's
  
  // Mark payment as successful with a demo transaction ID
  await query(`
    UPDATE payments SET status = 'successful', paid_at = NOW(), transaction_id = $1
    WHERE booking_id = $2
  `, [`demo-${Date.now()}`, id]);
  return rows[0];
}

/**
 * Cancel a booking (user or admin)
 */
async function cancel(id, userId, isAdmin = false) {
  const params = isAdmin ? [id] : [id, userId]; // Admin doesn't need user ID check
  const ownerSql = isAdmin ? '' : 'AND user_id = $2';
  const { rows } = await query(`
    UPDATE bookings SET status = 'cancelled', updated_at = NOW()
    WHERE id = $1 ${ownerSql} AND status IN ('pending_payment', 'confirmed')
    RETURNING *
  `, params);
  return rows[0] || null;
}

/**
 * Get booking stats for admin dashboard
 */
async function adminStats() {
  await expirePending();
  const { rows } = await query(`
    SELECT
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'confirmed') AS confirmed_bookings,
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'pending_payment') AS pending_payments,
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'cancelled') AS cancelled_bookings,
      (SELECT COALESCE(SUM(total_amount), 0)::numeric FROM bookings WHERE status = 'confirmed') AS total_revenue,
      (SELECT COUNT(*)::int FROM bookings
        WHERE status = 'confirmed' AND check_in BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days') AS upcoming_check_ins
  `);
  return rows[0];
}

/**
 * Check if user is eligible to review a room (must have a confirmed stay and not already reviewed)
 */
async function userCanReview(userId, roomId) {
  const { rows } = await query(`
    SELECT b.* FROM bookings b
    LEFT JOIN reviews rv ON rv.booking_id = b.id
    WHERE b.user_id = $1 AND b.room_id = $2 AND b.status = 'confirmed' AND rv.id IS NULL
    ORDER BY b.check_out DESC LIMIT 1
  `, [userId, roomId]);
  return rows[0] || null;
}

// Export all booking functions
module.exports = { expirePending, hasDateConflict, create, findById, forUser, all, adminStats, confirmPayment, cancel, userCanReview };
