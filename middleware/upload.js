// Import path for file system operations and multer for file uploads
const path = require('path');
const multer = require('multer');

// Configure multer storage settings (where to save files and what to name them)
const storage = multer.diskStorage({
  // Destination folder for room images
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads', 'rooms')),
  // Generate safe, unique filename using timestamp + sanitized original name
  filename: (req, file, cb) => {
    const safeName = file.originalname.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

// Create multer upload instance with restrictions
const upload = multer({
  storage, // Use our custom storage configuration
  limits: { fileSize: 5 * 1024 * 1024, files: 6 }, // Max 5MB per file, max 6 files total
  fileFilter: (req, file, cb) => {
    // Only allow image files (jpeg, png, etc.)
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Only image uploads are allowed.'));
    cb(null, true);
  }
});

// Export upload middleware for use in routes
module.exports = upload;
