document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('section[is="mini-bundle-builder"]').forEach((root) => {
    initMiniBundleBuilder(root);
  });
});

function initMiniBundleBuilder(root) {
  const bundleSize = Math.max(2, Number(root.dataset.bundleSize) || 3);
  const discountPercent = Math.min(100, Math.max(0, Number(root.dataset.discountPercent) || 50));
  const cartAddUrl = root.dataset.cartAddUrl || '/cart/add.js';

  function ordinal(n) {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    const suffixes = { 1: 'st', 2: 'nd', 3: 'rd' };
    return `${n}${suffixes[n % 10] || 'th'}`;
  }

  const discountLabel = discountPercent === 50
    ? 'half price'
    : discountPercent === 100
      ? 'free'
      : `${discountPercent}% off`;

  const barEl = root.querySelector('.mini-bundle__bar');
  const slotsContainer = root.querySelector('[data-bundle-slots]');
  const messageEl = root.querySelector('[data-bundle-message]');
  const submitBtn = root.querySelector('[data-bundle-submit]');
  const cards = Array.from(root.querySelectorAll('[data-bundle-card]'));

  let productDataMap = {};
  try {
    const rawProducts = root.querySelector('[data-bundle-products]')?.textContent;
    if (rawProducts) productDataMap = JSON.parse(rawProducts);
  } catch {
    productDataMap = {};
  }

  const qvModal = root.querySelector('[data-qv-modal]');
  const qvMainImg = root.querySelector('[data-qv-main-img]');
  const qvThumbs = root.querySelector('[data-qv-thumbs]');
  const qvTitle = root.querySelector('[data-qv-title]');
  const qvPrice = root.querySelector('[data-qv-price]');
  const qvMeta = root.querySelector('[data-qv-meta]');
  const qvDesc = root.querySelector('[data-qv-desc]');
  const qvAddBtn = root.querySelector('[data-qv-add]');
  const qvLink = root.querySelector('[data-qv-link]');
  let activeQvCard = null;

  // Ordered array of selected items (length <= bundleSize)
  const selected = [];

  function formatMoney(cents) {
    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '£{{amount}}';
    if (typeof window.formatMoney === 'function') {
      return window.formatMoney(cents, format);
    }
    return `£${(cents / 100).toFixed(2)}`;
  }

  function countForVariant(variantId) {
    return selected.filter((item) => item.variantId === variantId).length;
  }

  function addItem(card) {
    if (selected.length >= bundleSize) return;
    selected.push({
      variantId: Number(card.dataset.variantId),
      title: card.dataset.title,
      price: Number(card.dataset.price) || 0,
      image: card.dataset.image,
    });
    render();
  }

  function removeOneVariant(variantId) {
    const idx = selected.findLastIndex((item) => item.variantId === variantId);
    if (idx !== -1) {
      selected.splice(idx, 1);
      render();
    }
  }

  function removeSlot(index) {
    if (index >= 0 && index < selected.length) {
      selected.splice(index, 1);
      render();
    }
  }

  function render() {
    const isFull = selected.length >= bundleSize;
    const remaining = bundleSize - selected.length;
    const regularTotal = selected.reduce((sum, item) => sum + item.price, 0);
    const cheapestPrice = selected.length > 0
      ? Math.min(...selected.map((item) => item.price))
      : 0;
    const savings = isFull ? Math.round(cheapestPrice * (discountPercent / 100)) : 0;
    const bundleTotal = regularTotal - savings;

    barEl?.classList.toggle('is-ready', isFull);
    if (submitBtn) {
      submitBtn.disabled = !isFull;
    }

    if (messageEl) {
      if (isFull) {
        messageEl.textContent = savings > 0
          ? `Bundle ready! ${formatMoney(bundleTotal)} (save ${formatMoney(savings)})`
          : `Bundle ready! ${formatMoney(bundleTotal)}`;
      } else if (selected.length === 0) {
        messageEl.textContent = `Pick ${bundleSize} sets — get the ${ordinal(bundleSize)} ${discountLabel}`;
      } else {
        messageEl.textContent = `Pick ${remaining} more to get your ${ordinal(bundleSize)} ${discountLabel}`;
      }
    }

    if (slotsContainer) {
      const slotEls = slotsContainer.querySelectorAll('.mini-bundle__slot');
      slotEls.forEach((slotEl, i) => {
        const item = selected[i];
        slotEl.classList.toggle('is-filled', Boolean(item));
        if (item) {
          slotEl.innerHTML = `
            <img src="${item.image}" alt="${item.title.replace(/"/g, '&quot;')}" width="80" height="80" />
            <button type="button" class="mini-bundle__slot-remove" data-remove-slot="${i}" aria-label="Remove ${item.title.replace(/"/g, '&quot;')}"><span class="icon close" aria-hidden="true"></span></button>
          `;
        } else {
          slotEl.innerHTML = `<span class="mini-bundle__slot-empty" aria-hidden="true">${i + 1}</span>`;
        }
      });
    }

    cards.forEach((card) => {
      const variantId = Number(card.dataset.variantId);
      const qty = countForVariant(variantId);
      const addBtn = card.querySelector('[data-bundle-add]');
      const stepper = card.querySelector('[data-bundle-stepper]');
      const qtyEl = card.querySelector('[data-card-qty]');
      const incBtn = card.querySelector('[data-bundle-inc]');
      const badgeEl = card.querySelector('[data-card-badge]');

      card.classList.toggle('is-selected', qty > 0);
      if (badgeEl) {
        badgeEl.hidden = qty === 0;
        badgeEl.textContent = `×${qty}`;
      }
      if (addBtn) {
        addBtn.hidden = qty > 0;
        addBtn.disabled = isFull;
      }
      if (stepper) {
        stepper.hidden = qty === 0;
      }
      if (qtyEl) {
        qtyEl.textContent = String(qty);
      }
      if (incBtn) {
        incBtn.disabled = isFull;
      }
    });
  }

  cards.forEach((card) => {
    const variantId = Number(card.dataset.variantId);
    card.querySelector('[data-bundle-add]')?.addEventListener('click', () => addItem(card));
    card.querySelector('[data-bundle-inc]')?.addEventListener('click', () => addItem(card));
    card.querySelector('[data-bundle-dec]')?.addEventListener('click', () => removeOneVariant(variantId));

    const img2 = card.querySelector('img.image-2');
    if (img2) {
      const markLoaded = () => img2.classList.add('is-loaded');
      if (img2.complete && img2.naturalWidth > 0) {
        markLoaded();
      } else {
        img2.addEventListener('load', markLoaded, { once: true });
      }
    }

    card.querySelector('.mini-bundle__card-link')?.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !qvModal) return;
      const data = productDataMap[String(variantId)];
      if (!data) return;
      e.preventDefault();
      openQuickView(card, data);
    });
  });

  function openQuickView(card, data) {
    activeQvCard = card;
    const isFull = selected.length >= bundleSize;

    if (qvTitle) qvTitle.textContent = data.title || '';
    if (qvPrice) qvPrice.textContent = formatMoney(data.price || 0);
    if (qvLink) qvLink.href = data.url || '#';
    if (qvDesc) qvDesc.innerHTML = data.description || '';

    if (qvMeta) {
      const badges = [];
      if (data.ageRange) badges.push(`<span>Ages ${data.ageRange}</span>`);
      if (data.pieces) badges.push(`<span>${data.pieces} pieces</span>`);
      qvMeta.innerHTML = badges.join('');
      qvMeta.hidden = badges.length === 0;
    }

    const images = data.images || [];
    if (qvMainImg && images[0]) {
      qvMainImg.src = images[0].src;
      qvMainImg.alt = images[0].alt || data.title || '';
    }
    if (qvThumbs) {
      if (images.length > 1) {
        qvThumbs.innerHTML = images
          .map(
            (img, idx) => `
              <button type="button" class="mini-bundle__qv-thumb${idx === 0 ? ' is-active' : ''}" data-qv-thumb="${idx}" aria-label="View photo ${idx + 1}">
                <img src="${img.thumb}" alt="" width="120" height="80" loading="lazy" />
              </button>
            `,
          )
          .join('');
      } else {
        qvThumbs.innerHTML = '';
      }
    }

    if (qvAddBtn) {
      qvAddBtn.disabled = isFull;
      qvAddBtn.textContent = isFull
        ? `Bundle full (${bundleSize}/${bundleSize})`
        : 'Add to bundle';
    }

    qvModal.classList.add('is-open');
    qvModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeQuickView() {
    if (!qvModal || !qvModal.classList.contains('is-open')) return;
    qvModal.classList.remove('is-open');
    qvModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    activeQvCard = null;
  }

  qvModal?.querySelectorAll('[data-qv-close]').forEach((el) => {
    el.addEventListener('click', closeQuickView);
  });

  qvThumbs?.addEventListener('click', (e) => {
    const thumbBtn = e.target.closest('[data-qv-thumb]');
    if (!thumbBtn || !activeQvCard) return;
    const data = productDataMap[String(activeQvCard.dataset.variantId)];
    const idx = Number(thumbBtn.dataset.qvThumb);
    const img = data?.images?.[idx];
    if (!img || !qvMainImg) return;
    qvMainImg.src = img.src;
    qvMainImg.alt = img.alt || data.title || '';
    qvThumbs.querySelectorAll('.mini-bundle__qv-thumb').forEach((b, i) => {
      b.classList.toggle('is-active', i === idx);
    });
  });

  qvAddBtn?.addEventListener('click', () => {
    if (!activeQvCard || selected.length >= bundleSize) return;
    addItem(activeQvCard);
    closeQuickView();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeQuickView();
  });

  slotsContainer?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-slot]');
    if (!btn) return;
    removeSlot(Number(btn.dataset.removeSlot));
  });

  submitBtn?.addEventListener('click', async () => {
    if (selected.length < bundleSize || submitBtn.disabled) return;

    const grouped = new Map();
    selected.forEach((item) => {
      grouped.set(item.variantId, (grouped.get(item.variantId) || 0) + 1);
    });
    const items = Array.from(grouped.entries()).map(([id, quantity]) => ({ id, quantity }));

    submitBtn.classList.add('button-loading');
    submitBtn.disabled = true;

    try {
      const res = await fetch(cartAddUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) throw new Error('Bundle add failed');
      await res.json();

      submitBtn.classList.remove('button-loading');
      submitBtn.classList.add('button-added');
      setTimeout(() => {
        submitBtn.classList.remove('button-added');
      }, 1500);

      selected.length = 0;
      render();
      window.dispatchEvent(new CustomEvent('cart:open'));
    } catch (err) {
      console.error(err);
      submitBtn.classList.remove('button-loading');
      render();
    }
  });

  render();
}
