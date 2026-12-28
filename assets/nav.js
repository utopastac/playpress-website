document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('[data-mobile-shop-toggle]');
  const menu = document.getElementById('mobile-shop-menu');
  const header = document.querySelector('header[is="header"]');
  const mobileQuery = window.matchMedia('(max-width: 769px)');

  // Show floating desktop utility pill once scrolled past the header
  let isScrolledPast = false;
  function updateScrolledPast() {
    if (!header) { return; }
    if (mobileQuery.matches) {
      isScrolledPast = false;
      header.classList.remove('is-scrolled-past');
      return;
    }
    const y = window.scrollY;
    if (!isScrolledPast && y > 120) {
      isScrolledPast = true;
      header.classList.add('is-scrolled-past');
    } else if (isScrolledPast && y <= 120) {
      isScrolledPast = false;
      header.classList.remove('is-scrolled-past');
    }
  }

  window.addEventListener('scroll', updateScrolledPast, { passive: true });
  mobileQuery.addEventListener('change', updateScrolledPast);
  updateScrolledPast();

  if (!toggle || !menu) { return; }

  function openMenu() {
    menu.classList.add('is-open');
    header?.classList.add('is-shop-open');
    toggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    if (!menu.classList.contains('is-open')) { return; }
    menu.classList.remove('is-open');
    header?.classList.remove('is-shop-open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', (e) => {
    if (!mobileQuery.matches) { return; }
    e.preventDefault();
    if (menu.classList.contains('is-open')) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  menu.querySelectorAll('[data-mobile-shop-close]').forEach((el) => {
    el.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenu();
    }
  });

  mobileQuery.addEventListener('change', (e) => {
    if (!e.matches) {
      closeMenu();
    }
  });
});
