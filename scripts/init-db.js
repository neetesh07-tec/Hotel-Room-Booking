// Load environment variables
require('dotenv').config();

// Import dependencies
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

/**
 * Main function to initialize database schema and seed sample data
 */
async function main() {
  // Create database tables using schema.sql file
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);

  // Create default admin user (if doesn't already exist)
  const adminHash = await bcrypt.hash('password', 12);
  await pool.query(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES ('Admin', 'admin@example.com', $1, 'admin')
    ON CONFLICT (email) DO NOTHING
  `, [adminHash]);

  // Sample rooms data to seed the database
  const rooms = [
    ['Skyline King Suite', 'skyline-king-suite', 'A bright suite with city views, a king bed, workspace, rainfall shower, and lounge seating.', 'Suite', 229, 2, ['King bed', 'City view', 'Wi-Fi', 'Breakfast']],
    ['Garden Deluxe Room', 'garden-deluxe-room', 'A calm garden-facing room with natural textures, queen bed, private balcony, and premium linens.', 'Deluxe', 159, 2, ['Queen bed', 'Balcony', 'Wi-Fi', 'Tea station']],
    ['Family Comfort Studio', 'family-comfort-studio', 'A spacious studio for families with flexible sleeping, kitchenette, smart TV, and generous storage.', 'Family', 199, 4, ['Kitchenette', 'Smart TV', 'Wi-Fi', 'Sofa bed']],
    ['Executive Twin Room', 'executive-twin-room', 'A polished twin room for business travelers with fast Wi-Fi, desk, blackout curtains, and minibar.', 'Executive', 179, 2, ['Twin beds', 'Desk', 'Minibar', 'Wi-Fi']],
    ['Poolside Premium Room', 'poolside-premium-room', 'A serene poolside retreat with direct terrace access, king bed, and a spa-inspired bathroom.', 'Premium', 249, 2, ['Pool access', 'King bed', 'Terrace', 'Breakfast']],
    ['Compact Solo Room', 'compact-solo-room', 'A thoughtfully designed single room with everything needed for short city stays.', 'Single', 99, 1, ['Single bed', 'Wi-Fi', 'Desk', 'Coffee']]
  ];

  // Insert sample rooms (upsert on conflict)
  for (const room of rooms) {
    const result = await pool.query(`
      INSERT INTO rooms (title, slug, description, room_type, price_per_night, capacity, amenities)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
      RETURNING id, slug, title
    `, room);
    const inserted = result.rows[0];
    // Insert sample images for each room (only if not already present)
    const images = [1, 2, 3].map((n, index) => [
      inserted.id,
      `https://images.unsplash.com/photo-${index === 0 ? '1566073771259-6a8506099945' : index === 1 ? '1590490360182-c33d57733427' : '1582719478250-c89cae4dc85b'}?auto=format&fit=crop&w=1200&q=80`,
      `${inserted.title} image ${n}`,
      index
    ]);
    for (const image of images) {
      await pool.query(`
        INSERT INTO room_images (room_id, image_url, alt_text, sort_order)
        SELECT $1, $2, $3, $4
        WHERE NOT EXISTS (
          SELECT 1 FROM room_images WHERE room_id = $1 AND sort_order = $4
        )
      `, image);
    }
  }

  console.log('Database initialized. Admin login: admin@example.com / password');
  await pool.end();
}

// Run main function with error handling
main().catch(async (error) => {
  console.error(error);
  await pool.end();
  process.exit(1);
});
