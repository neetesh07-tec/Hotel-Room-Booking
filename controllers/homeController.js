/**
 * Render home page
 */
function home(req, res) {
  res.render('home', { title: 'Hotel room booking made calm' });
}

// Export home page controller
module.exports = { home };
