// Import PostgreSQL client library
const { Pool } = require('pg');

// Create a connection pool (reusable connections to database for better performance)
const pool = new Pool({
  host: process.env.PG_HOST || 'localhost', // Database server address
  port: Number(process.env.PG_PORT || 5432), // Database server port
  database: process.env.PG_DATABASE || 'hotel_booking', // Name of database to use
  user: process.env.PG_USER || 'postgres', // Database username
  password: process.env.PG_PASSWORD || 'postgres' // Database password
});

// Helper function to run SQL queries (simpler than using pool.query directly)
async function query(text, params) {
  return pool.query(text, params);
}

// Export pool and query function so other files can use them
module.exports = { pool, query };
