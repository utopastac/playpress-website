
function updateDispatchCountdown() {
  const el = document.querySelector('[data-dispatch-countdown]');
  if (!el) return;

  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(new Date());

    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const day = map.weekday;
    const hour = Number(map.hour) % 24;
    const minute = Number(map.minute);
    const isWeekday = !['Sat', 'Sun'].includes(day);
    const cutoffMinutes = 16 * 60;
    const nowMinutes = hour * 60 + minute;

    if (isWeekday && nowMinutes < cutoffMinutes) {
      const diff = cutoffMinutes - nowMinutes;
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      const timeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
      el.innerHTML = `Order within <strong>${timeStr}</strong> for same-day Royal Mail 1st Class Tracked dispatch`;
    } else if (day === 'Fri' || day === 'Sat' || day === 'Sun') {
      el.innerHTML = `Order before <strong>4pm Monday</strong> for Royal Mail 1st Class Tracked dispatch`;
    } else {
      el.innerHTML = `Order before <strong>4pm tomorrow</strong> for Royal Mail 1st Class Tracked dispatch`;
    }
  } catch {
    // Keep static fallback copy
  }
}

function initThumbnailGallery(root = document) {
  const thumbGallery = root.querySelector('div[is="gallery"][data-layout="thumbnails"]');
  if (!thumbGallery) { return; }
  const stageImages = thumbGallery.querySelectorAll('.gallery-stage .page-image');
  const thumbButtons = thumbGallery.querySelectorAll('.gallery-thumb');
  thumbButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = btn.getAttribute('data-thumb-index');
      stageImages.forEach((img) => {
        img.classList.toggle('is-active', img.getAttribute('data-index') === idx);
      });
      thumbButtons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-selected', String(active));
      });
    });
  });
}

function initCarouselGallery(root = document) {
  const gallery = root.querySelector('div[is="gallery"][data-layout="carousel"]');
  if (!gallery) { return; }
  const stage = gallery.querySelector('.gallery-stage');
  const slides = Array.from(stage?.querySelectorAll('.page-image') || []);
  const dots = Array.from(gallery.querySelectorAll('.gallery-carousel__dot'));
  const prevBtn = gallery.querySelector('[data-carousel-prev]');
  const nextBtn = gallery.querySelector('[data-carousel-next]');
  if (!stage || slides.length < 2 || !prevBtn || !nextBtn) { return; }

  let activeIndex = 0;
  let rafId = null;

  function setActive(index) {
    activeIndex = Math.max(0, Math.min(slides.length - 1, index));
    const atStart = stage.scrollLeft <= 2;
    const atEnd = stage.scrollLeft + stage.clientWidth >= stage.scrollWidth - 2;
    const displayIndex = atEnd ? slides.length - 1 : activeIndex;

    dots.forEach((dot, i) => {
      const active = i === displayIndex;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', String(active));
    });
    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
  }

  function scrollToSlide(index) {
    const clamped = Math.max(0, Math.min(slides.length - 1, index));
    activeIndex = clamped;
    stage.scrollTo({ left: slides[clamped].offsetLeft, behavior: 'smooth' });
  }

  prevBtn.addEventListener('click', () => {
    scrollToSlide(activeIndex - 1);
  });

  nextBtn.addEventListener('click', () => {
    scrollToSlide(activeIndex + 1);
  });

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      scrollToSlide(i);
    });
  });

  stage.addEventListener('scroll', () => {
    if (rafId !== null) { return; }
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      let nearest = 0;
      let bestDist = Infinity;
      slides.forEach((slide, i) => {
        const dist = Math.abs(slide.offsetLeft - stage.scrollLeft);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = i;
        }
      });
      setActive(nearest);
    });
  }, { passive: true });

  window.addEventListener('resize', () => setActive(activeIndex), { passive: true });
  setActive(0);
}

document.addEventListener('DOMContentLoaded', () => {
  updateDispatchCountdown();
  setInterval(updateDispatchCountdown, 60000);
  initThumbnailGallery();
  initCarouselGallery();
});

document.addEventListener('shopify:section:load', (e) => {
  initThumbnailGallery(e.target);
  initCarouselGallery(e.target);
});

window.addEventListener("load", function(){
  const images = document.querySelectorAll('.page-image');
  const galleryLightbox = document.querySelector('#gallery-lightbox');
  if (!galleryLightbox) {
    return;
  }

  galleryLightbox.addEventListener('click', closeGallery);

  images.forEach((image) => {
    image.addEventListener('click', openGallery);
  });

  function openGallery(event){
    const index = event.currentTarget.getAttribute("data-index");
    const imageTarget = galleryLightbox.querySelector(`[data-index="${index}"]`);
    if (!imageTarget) {
      return;
    }

    document.body.style.top = `-${window.scrollY}px`;
    document.body.classList.add("fixed");

    galleryLightbox.classList.add("is-visible");

    const rect = imageTarget.getBoundingClientRect();
    galleryLightbox.scrollTo(0, 0);
    galleryLightbox.scrollTo(0, rect.top - 40);
  }

  function closeGallery(){
    document.body.classList.remove("fixed");
    const scrollY = document.body.style.top;
    galleryLightbox.classList.remove("is-visible");
    document.body.style.top = '';
    window.scrollTo(0, parseInt(scrollY || '0') * -1);
  }

  // Record this product for the Recently Viewed section
  const recentEl = document.querySelector('[data-recent-product]');
  if (recentEl) {
    try {
      const item = JSON.parse(recentEl.dataset.recentProduct);
      if (item && item.handle) {
        const key = 'playpress_recently_viewed';
        const existing = JSON.parse(window.localStorage.getItem(key) || '[]');
        const next = [item, ...existing.filter((p) => p && p.handle !== item.handle)].slice(0, 8);
        window.localStorage.setItem(key, JSON.stringify(next));
      }
    } catch { /* ignore storage errors */ }
  }
});
