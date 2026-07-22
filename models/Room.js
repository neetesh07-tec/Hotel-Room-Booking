// Import database query function
const { query } = require('../config/db');

/**
 * Helper function to make URL-friendly slugs from room titles
 * e.g., "Deluxe King Room" → "deluxe-king-room"
 */
function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Get list of rooms, with filters and pagination
 * @param {Object} filters - Search/filter options (q, type, available, maxPrice, minRating, page)
 * @returns {Object} - { rooms, page, totalPages }
 */
async function list(filters = {}) {
  const page = Math.max(Number(filters.page || 1), 1); // Current page (minimum 1)
  const limit = Math.min(Math.max(Number(filters.limit || 9), 1), 100); // Rooms per page (1-100)
  const offset = (page - 1) * limit; // Number of rooms to skip for pagination
  const where = []; // Array of SQL WHERE conditions
  const params = []; // Array of safe parameters to prevent SQL injection

  // Apply search filter (search title or description)
  if (filters.q) {
    params.push(`%${filters.q}%`);
    where.push(`(r.title ILIKE $${params.length} OR r.description ILIKE $${params.length})`);
  }
  // Apply room type filter
  if (filters.type) {
    params.push(filters.type);
    where.push(`r.room_type = $${params.length}`);
  }
  // Apply availability filter
  if (filters.available === 'true') where.push('r.is_available = TRUE');
  // Apply max price filter
  if (filters.maxPrice) {
    params.push(Number(filters.maxPrice));
    where.push(`r.price_per_night <= $${params.length}`);
  }
  // Apply minimum rating filter
  if (filters.minRating) {
    params.push(Number(filters.minRating));
    where.push(`COALESCE(avg_rating.average_rating, 0) >= $${params.length}`);
  }

  // Build the WHERE clause for SQL (join conditions with AND)
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  
  // Base SQL query (shared between room list and count query)
  const base = `
    FROM rooms r
    LEFT JOIN LATERAL (
      SELECT image_url FROM room_images WHERE room_id = r.id ORDER BY sort_order, created_at LIMIT 1
    ) first_image ON TRUE
    LEFT JOIN LATERAL (
      SELECT ROUND(AVG(rating)::numeric, 1) AS average_rating, COUNT(*)::int AS rating_count
      FROM ratings WHERE room_id = r.id
    ) avg_rating ON TRUE
    ${whereSql}
  `;

  // Run room list query and count query at the same time (parallel)
  const [{ rows: rooms }, { rows: countRows }] = await Promise.all([
    query(`
      SELECT r.*, first_image.image_url, COALESCE(avg_rating.average_rating, 0) AS average_rating,
             COALESCE(avg_rating.rating_count, 0) AS rating_count
      ${base}
      ORDER BY r.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `, params),
    query(`SELECT COUNT(*)::int AS count ${base}`, params)
  ]);

  // Return results with pagination info
  return { rooms, page, totalPages: Math.max(Math.ceil((countRows[0].count || 0) / limit), 1) };
}

/**
 * Get list of all unique room types for filter dropdown
 */
async function types() {
  const { rows } = await query('SELECT DISTINCT room_type FROM rooms ORDER BY room_type');
  return rows.map((row) => row.room_type);
}

/**
 * Find single room by its URL-friendly slug
 * @param {string} slug - Room's slug
 * @returns {Object|null} - Room with images and ratings
 */
async function findBySlug(slug) {
  const { rows } = await query(`
    SELECT r.*, COALESCE(ROUND(AVG(rt.rating)::numeric, 1), 0) AS average_rating,
           COUNT(rt.id)::int AS rating_count
    FROM rooms r
    LEFT JOIN ratings rt ON rt.room_id = r.id
    WHERE r.slug = $1
    GROUP BY r.id
  `, [slug]);
  if (!rows[0]) return null; // Room not found
  
  // Load all images for this room
  rows[0].images = (await query('SELECT * FROM room_images WHERE room_id = $1 ORDER BY sort_order, created_at', [rows[0].id])).rows;
  return rows[0];
}

/**
 * Find single room by database ID
 */
async function findById(id) {
  const { rows } = await query('SELECT * FROM rooms WHERE id = $1', [id]);
  return rows[0] || null;
}

/**
 * Create a new room in the database
 * @param {Object} data - Room details (title, description, etc.)
 * @param {Array} imageUrls - List of uploaded image paths
 */
async function create(data, imageUrls) {
  const slug = `${slugify(data.title)}-${Date.now()}`; // Unique slug using title + timestamp
  const { rows } = await query(`
    INSERT INTO rooms (title, slug, description, room_type, price_per_night, capacity, amenities, is_available)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *
  `, [data.title, slug, data.description, data.room_type, data.price_per_night, data.capacity, data.amenities, data.is_available === 'on']);
  
  await saveImages(rows[0].id, rows[0].title, imageUrls); // Save uploaded images
  return rows[0];
}

/**
 * Update existing room details
 */
async function update(id, data, imageUrls) {
  const { rows } = await query(`
    UPDATE rooms
    SET title = $1, description = $2, room_type = $3, price_per_night = $4, capacity = $5,
        amenities = $6, is_available = $7, updated_at = NOW()
    WHERE id = $8 RETURNING *
  `, [data.title, data.description, data.room_type, data.price_per_night, data.capacity, data.amenities, data.is_available === 'on', id]);
  
  if (imageUrls.length) await saveImages(id, data.title, imageUrls); // Add new images if provided
  return rows[0];
}

/**
 * Delete a room from the database
 */
async function remove(id) {
  await query('DELETE FROM rooms WHERE id = $1', [id]);
}

/**
 * Get summary stats for admin dashboard (total rooms, available, average price)
 */
async function adminSummary() {
  const { rows } = await query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE is_available)::int AS available,
      COUNT(*) FILTER (WHERE NOT is_available)::int AS unavailable,
      ROUND(AVG(price_per_night)::numeric, 0) AS avg_price
    FROM rooms
  `);
  return rows[0];
}

/**
 * Helper function to save uploaded room images
 */
async function saveImages(roomId, title, imageUrls) {
  // Get next available sort order for images
  const existing = await query('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM room_images WHERE room_id = $1', [roomId]);
  let order = Number(existing.rows[0].next);
  
  // Insert each image
  for (const imageUrl of imageUrls) {
    await query(
      'INSERT INTO room_images (room_id, image_url, alt_text, sort_order) VALUES ($1, $2, $3, $4)',
      [roomId, imageUrl, `${title} photo`, order++]
    );
  }
}

// Export all functions for use in other files
module.exports = { list, types, findBySlug, findById, create, update, remove, adminSummary };
