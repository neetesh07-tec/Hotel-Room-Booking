// Import database query function and connection pool
const { query, pool } = require('../config/db');

/**
 * Get all reviews for a specific room, with user and rating info
 */
async function forRoom(roomId) {
  const { rows } = await query(`
    SELECT rv.*, u.name, rt.rating
    FROM reviews rv
    JOIN users u ON u.id = rv.user_id
    LEFT JOIN ratings rt ON rt.booking_id = rv.booking_id
    WHERE rv.room_id = $1
    ORDER BY rv.created_at DESC
  `, [roomId]);
  return rows;
}

/**
 * Create a new review and rating (in a database transaction to ensure consistency)
 */
async function create({ userId, roomId, bookingId, comment, rating }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN'); // Start transaction
    
    // Insert review text
    await client.query(
      'INSERT INTO reviews (user_id, room_id, booking_id, comment) VALUES ($1, $2, $3, $4)',
      [userId, roomId, bookingId, comment]
    );
    
    // Insert star rating
    await client.query(
      'INSERT INTO ratings (user_id, room_id, booking_id, rating) VALUES ($1, $2, $3, $4)',
      [userId, roomId, bookingId, rating]
    );
    
    await client.query('COMMIT'); // Commit transaction if both inserts succeed
  } catch (error) {
    await client.query('ROLLBACK'); // Undo both inserts if either fails
    throw error;
  } finally {
    client.release(); // Return connection to pool
  }
}

/**
 * Get ALL reviews (for admin dashboard)
 */
async function all() {
  const { rows } = await query(`
    SELECT rv.*, u.name AS user_name, r.title AS room_title, rt.rating
    FROM reviews rv
    JOIN users u ON u.id = rv.user_id
    JOIN rooms r ON r.id = rv.room_id
    LEFT JOIN ratings rt ON rt.booking_id = rv.booking_id
    ORDER BY rv.created_at DESC
  `);
  return rows;
}

/**
 * Delete a review (admin only)
 */
async function remove(id) {
  await query('DELETE FROM reviews WHERE id = $1', [id]);
}

// Export all review functions
module.exports = { forRoom, create, all, remove };
