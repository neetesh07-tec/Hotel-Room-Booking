// Mobile nav toggle: open/close nav menu on click
document.querySelector('[data-nav-toggle]')?.addEventListener('click', () => {
  document.querySelector('[data-nav]')?.classList.toggle('open');
});

// Countdown timers (for pending booking payment windows)
document.querySelectorAll('[data-countdown]').forEach((node) => {
  const deadline = new Date(node.dataset.countdown).getTime();
  // Render countdown to element
  const render = () => {
    const diff = deadline - Date.now();
    if (diff <= 0) {
      node.textContent = 'Expired';
      node.classList.add('expired');
      return;
    }
    const minutes = Math.floor(diff / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    node.textContent = `${minutes}m ${String(seconds).padStart(2, '0')}s remaining`;
  };
  render();
  setInterval(render, 1000);
});

// Room image gallery with prev/next buttons and auto-advance
document.querySelectorAll('[data-gallery]').forEach((gallery) => {
  const images = Array.from(gallery.querySelectorAll('img'));
  let index = 0;
  // Show specified image index (with wrap-around)
  const show = (next) => {
    images[index]?.classList.remove('active');
    index = (next + images.length) % images.length;
    images[index]?.classList.add('active');
  };
  // Previous button click
  gallery.querySelector('[data-gallery-prev]')?.addEventListener('click', () => show(index - 1));
  // Next button click
  gallery.querySelector('[data-gallery-next]')?.addEventListener('click', () => show(index + 1));
  // Auto-advance every 5 seconds if there are multiple images
  if (images.length > 1) setInterval(() => show(index + 1), 5000);
});
