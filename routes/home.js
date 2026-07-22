// Import Express and home controller
const express = require('express');
const controller = require('../controllers/homeController');

const router = express.Router();

// Home page route
router.get('/', controller.home);

module.exports = router;
