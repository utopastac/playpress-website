document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('[data-mobile-shop-toggle]');
  const menu = document.getElementById('mobile-shop-menu');
  const header = document.querySelector('header[is="header"]');
  const mobileQuery = window.matchMedia('(max-width: 769px)');

  // Compact desktop sticky header on scroll and hide on scroll down / reveal on scroll up
  let isScrolled = false;
  let lastScrollY = window.scrollY;
  function updateScrolled() {
    if (!header) { return; }
    if (mobileQuery.matches || header.classList.contains('is-sticky-disabled')) {
      isScrolled = false;
      header.classList.remove('is-scrolled', 'is-hidden');
      lastScrollY = window.scrollY;
      return;
    }
    const y = window.scrollY;
    if (!isScrolled && y > 40) {
      isScrolled = true;
      header.classList.add('is-scrolled');
    } else if (isScrolled && y < 10) {
      isScrolled = false;
      header.classList.remove('is-scrolled');
    }

    if (y <= 120) {
      header.classList.remove('is-hidden');
      lastScrollY = y;
      return;
    }

    const delta = y - lastScrollY;
    if (delta > 6) {
      header.classList.add('is-hidden');
      lastScrollY = y;
    } else if (delta < -6) {
      header.classList.remove('is-hidden');
      lastScrollY = y;
    }
  }

  window.addEventListener('scroll', updateScrolled, { passive: true });
  mobileQuery.addEventListener('change', updateScrolled);
  updateScrolled();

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
