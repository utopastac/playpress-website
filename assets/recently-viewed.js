document.addEventListener('DOMContentLoaded', () => {
  const sections = document.querySelectorAll('section[is="recently-viewed"]');
  if (sections.length === 0) { return; }

  let stored = [];
  try {
    stored = JSON.parse(window.localStorage.getItem('playpress_recently_viewed') || '[]');
    if (!Array.isArray(stored)) { stored = []; }
  } catch {
    stored = [];
  }

  if (stored.length === 0) { return; }

  const moneyFormat = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '£{{amount}}';

  function formatMoney(cents) {
    if (typeof window.formatMoney === 'function') {
      return window.formatMoney(cents, moneyFormat);
    }
    return `£${(Number(cents || 0) / 100).toFixed(2)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  sections.forEach((section) => {
    const currentHandle = section.dataset.currentHandle || '';
    const maxItems = Number(section.dataset.maxItems) || 4;
    const grid = section.querySelector('[data-recent-grid]');
    if (!grid) { return; }

    const items = stored
      .filter((item) => item && item.handle && item.handle !== currentHandle && item.url && item.image)
      .slice(0, maxItems);

    if (items.length === 0) { return; }

    grid.innerHTML = items.map((item) => {
      const safeTitle = escapeHtml(item.title);
      const safeUrl = escapeHtml(item.url);
      const safeImg = escapeHtml(item.image);
      const safeImg2 = item.image2 ? escapeHtml(item.image2) : '';
      const safeAge = item.ageRange ? escapeHtml(item.ageRange) : '';
      const canAdd = item.available !== false && Number(item.variantId) > 0;

      return `
        <article class="bundle-card product-item" data-id="${escapeHtml(item.variantId)}">
          <a class="bundle-card__link" href="${safeUrl}">
            <div class="bundle-card__image">
              <img src="${safeImg}" alt="${safeTitle}" class="image-1" width="600" height="400" loading="lazy" />
              ${safeImg2 ? `<img src="${safeImg2}" alt="${safeTitle}" class="image-2" width="600" height="400" loading="lazy" />` : ''}
              ${safeAge ? `<div class="age-watermark" aria-label="Ages ${safeAge}">${safeAge}</div>` : ''}
            </div>
            <div class="bundle-card__info">
              <h3>${safeTitle}</h3>
              <p class="bundle-card__price">${escapeHtml(formatMoney(item.price))}</p>
            </div>
          </a>
          ${canAdd ? '<div class="bundle-card__controls"><button type="button" class="bundle-card__add add-to-cart"><span class="icon plus-sm" aria-hidden="true"></span>Add to bag</button></div>' : ''}
        </article>
      `;
    }).join('');

    grid.querySelectorAll('img.image-2').forEach((img2) => {
      const markLoaded = () => img2.classList.add('is-loaded');
      if (img2.complete && img2.naturalWidth > 0) {
        markLoaded();
      } else {
        img2.addEventListener('load', markLoaded, { once: true });
      }
    });

    section.hidden = false;
  });
});
