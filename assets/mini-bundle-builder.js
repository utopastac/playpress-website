document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('section[is="mini-bundle-builder"]').forEach((root) => {
    initMiniBundleBuilder(root);
  });
});

function initMiniBundleBuilder(root) {
  const bundleSize = Math.max(2, Number(root.dataset.bundleSize) || 3);
  const discountPercent = Math.min(100, Math.max(0, Number(root.dataset.discountPercent) || 50));
  const cartUrl = root.dataset.cartUrl || '/cart.js';
  const cartAddUrl = root.dataset.cartAddUrl || '/cart/add.js';
  const cartChangeUrl = root.dataset.cartChangeUrl || '/cart/change.js';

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

  const cardByVariant = new Map();
  cards.forEach((card) => {
    cardByVariant.set(Number(card.dataset.variantId), card);
  });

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

  let latestCart = { items: [], total_discount: 0, item_count: 0 };
  let mutationQueue = Promise.resolve();
  let syncingFromSelf = false;

  function enqueue(task) {
    const next = mutationQueue.then(task, task);
    mutationQueue = next.catch(() => {});
    return next;
  }

  function formatMoney(cents) {
    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '£{{amount}}';
    if (typeof window.formatMoney === 'function') {
      return window.formatMoney(cents, format);
    }
    return `£${(cents / 100).toFixed(2)}`;
  }

  function getQualifyingItems(cart) {
    const counts = new Map();
    const expanded = [];

    (cart.items ?? []).forEach((item) => {
      const variantId = Number(item.variant_id);
      const card = cardByVariant.get(variantId);
      if (!card) return;

      counts.set(variantId, (counts.get(variantId) || 0) + item.quantity);
      for (let i = 0; i < item.quantity; i += 1) {
        expanded.push({
          variantId,
          title: card.dataset.title || item.product_title || '',
          price: Number(card.dataset.price) || item.original_price || 0,
          image: card.dataset.image || item.image || '',
        });
      }
    });

    return { counts, expanded };
  }

  function renderFromCart(cart) {
    latestCart = cart || { items: [], total_discount: 0, item_count: 0 };
    const { counts, expanded } = getQualifyingItems(latestCart);
    const totalCount = expanded.length;
    const completedBundles = Math.floor(totalCount / bundleSize);
    const remainder = totalCount % bundleSize;
    const isUnlocked = completedBundles >= 1;

    let savings = latestCart.total_discount ?? 0;
    if (isUnlocked && savings <= 0) {
      const sortedPrices = expanded.map((i) => i.price).sort((a, b) => a - b);
      savings = sortedPrices
        .slice(0, completedBundles)
        .reduce((sum, p) => sum + Math.round(p * (discountPercent / 100)), 0);
    }

    barEl?.classList.toggle('is-ready', isUnlocked);
    if (submitBtn) {
      submitBtn.disabled = totalCount === 0;
    }

    if (messageEl) {
      if (totalCount === 0) {
        messageEl.textContent = `Pick ${bundleSize} sets — get the ${ordinal(bundleSize)} ${discountLabel}`;
      } else if (completedBundles === 0) {
        messageEl.textContent = `Pick ${bundleSize - remainder} more to get your ${ordinal(bundleSize)} ${discountLabel}`;
      } else {
        messageEl.textContent = savings > 0
          ? `Saving ${formatMoney(savings)} (${totalCount} in bag)`
          : `${totalCount} in bag`;
      }
    }

    if (slotsContainer) {
      const parts = [];

      // Render each completed bundle of `bundleSize` as a fanned/stacked deck
      for (let b = 0; b < completedBundles; b += 1) {
        const bundleItems = expanded.slice(b * bundleSize, (b + 1) * bundleSize);
        const cardsHtml = bundleItems
          .map(
            (item, idx) => `
              <img
                class="mini-bundle__stack-card"
                style="--stack-i: ${idx};"
                src="${item.image}"
                alt="${item.title.replace(/"/g, '&quot;')}"
                width="80"
                height="80"
              />
            `,
          )
          .join('');
        const popoverRows = bundleItems
          .map(
            (item) => `
              <li>
                <img src="${item.image}" alt="" width="48" height="48" />
                <span>${item.title.replace(/</g, '&lt;')}</span>
                <button
                  type="button"
                  class="mini-bundle__popover-remove"
                  data-remove-variant="${item.variantId}"
                  aria-label="Remove one ${item.title.replace(/"/g, '&quot;')}"
                ><span class="icon close" aria-hidden="true"></span></button>
              </li>
            `,
          )
          .join('');
        parts.push(`
          <div class="mini-bundle__stack-wrap">
            <button
              type="button"
              class="mini-bundle__stack"
              data-open-cart
              aria-label="Completed bundle ${b + 1} of ${bundleSize} sets — view in bag"
            >
              <span class="mini-bundle__stack-fan">${cardsHtml}</span>
              <span class="mini-bundle__stack-check" aria-hidden="true"><span class="icon check-mark"></span></span>
            </button>
            <div class="mini-bundle__stack-popover">
              <ul>${popoverRows}</ul>
            </div>
          </div>
        `);
      }

      // Always show the next set of slots after any completed stacks
      if (completedBundles > 0) {
        parts.push('<span class="mini-bundle__slots-divider" aria-hidden="true"></span>');
      }
      const activeItems = remainder > 0 ? expanded.slice(totalCount - remainder, totalCount) : [];
      for (let i = 0; i < bundleSize; i += 1) {
        const item = activeItems[i];
        if (item) {
          parts.push(`
            <div class="mini-bundle__slot is-filled" data-slot-index="${i}">
              <img src="${item.image}" alt="${item.title.replace(/"/g, '&quot;')}" width="80" height="80" />
              <button type="button" class="mini-bundle__slot-remove" data-remove-variant="${item.variantId}" aria-label="Remove one ${item.title.replace(/"/g, '&quot;')}"><span class="icon close" aria-hidden="true"></span></button>
            </div>
          `);
        } else {
          parts.push(`
            <div class="mini-bundle__slot" data-slot-index="${i}">
              <span class="mini-bundle__slot-empty" aria-hidden="true">${i + 1}</span>
            </div>
          `);
        }
      }

      slotsContainer.innerHTML = parts.join('');
    }

    cards.forEach((card) => {
      const variantId = Number(card.dataset.variantId);
      const qty = counts.get(variantId) || 0;
      const addBtn = card.querySelector('[data-bundle-add]');
      const stepper = card.querySelector('[data-bundle-stepper]');
      const qtyEl = card.querySelector('[data-card-qty]');
      const badgeEl = card.querySelector('[data-card-badge]');

      card.classList.toggle('is-selected', qty > 0);
      if (badgeEl) {
        badgeEl.hidden = qty === 0;
        badgeEl.textContent = `×${qty}`;
      }
      if (addBtn) {
        addBtn.hidden = qty > 0;
      }
      if (stepper) {
        stepper.hidden = qty === 0;
      }
      if (qtyEl) {
        qtyEl.textContent = String(qty);
      }
    });
  }

  function addVariantToCart(variantId, triggerCard) {
    const prevCount = getQualifyingItems(latestCart).expanded.length;
    triggerCard?.classList.add('is-busy');

    enqueue(async () => {
      try {
        const addRes = await fetch(cartAddUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
        });
        if (!addRes.ok) throw new Error('Cart add failed');

        const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
        if (!cartRes.ok) throw new Error('Cart fetch failed');
        const cart = await cartRes.json();

        renderFromCart(cart);
        const nextCount = getQualifyingItems(cart).expanded.length;

        syncingFromSelf = true;
        window.dispatchEvent(new CustomEvent('cart:sync', { detail: cart }));
        syncingFromSelf = false;

        // Open the cart drawer automatically each time the user completes a bundle (3, 6, 9...)
        if (Math.floor(nextCount / bundleSize) > Math.floor(prevCount / bundleSize)) {
          window.dispatchEvent(new CustomEvent('cart:open'));
        }
      } catch (err) {
        console.error(err);
      } finally {
        triggerCard?.classList.remove('is-busy');
      }
    });
  }

  function removeOneVariantFromCart(variantId, triggerCard) {
    triggerCard?.classList.add('is-busy');

    enqueue(async () => {
      try {
        // Always look up the live line item key from the latest cart state
        const line = (latestCart.items ?? []).find((i) => Number(i.variant_id) === Number(variantId));
        if (!line) return;

        const changeRes = await fetch(cartChangeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ id: line.key, quantity: Math.max(0, line.quantity - 1) }),
        });
        if (!changeRes.ok) throw new Error('Cart change failed');
        const cart = await changeRes.json();

        renderFromCart(cart);
        syncingFromSelf = true;
        window.dispatchEvent(new CustomEvent('cart:sync', { detail: cart }));
        syncingFromSelf = false;
      } catch (err) {
        console.error(err);
      } finally {
        triggerCard?.classList.remove('is-busy');
      }
    });
  }

  cards.forEach((card) => {
    const variantId = Number(card.dataset.variantId);
    card.querySelector('[data-bundle-add]')?.addEventListener('click', () => addVariantToCart(variantId, card));
    card.querySelector('[data-bundle-inc]')?.addEventListener('click', () => addVariantToCart(variantId, card));
    card.querySelector('[data-bundle-dec]')?.addEventListener('click', () => removeOneVariantFromCart(variantId, card));

    const img2 = card.querySelector('img.image-2');
    if (img2) {
      const markLoaded = () => img2.classList.add('is-loaded');
      if (img2.complete && img2.naturalWidth > 0) {
        markLoaded();
      } else {
        img2.addEventListener('load', markLoaded, { once: true });
      }
    }

    card.querySelector('[data-bundle-card-link]')?.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !qvModal) return;
      const data = productDataMap[String(variantId)];
      if (!data) return;
      e.preventDefault();
      openQuickView(card, data);
    });
  });

  function openQuickView(card, data) {
    activeQvCard = card;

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
                <img src="${img.thumb}" alt="" width="160" height="106" loading="lazy" />
              </button>
            `,
          )
          .join('');
      } else {
        qvThumbs.innerHTML = '';
      }
    }

    if (qvAddBtn) {
      qvAddBtn.disabled = false;
      qvAddBtn.textContent = 'Add to bag';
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
    if (!activeQvCard) return;
    const variantId = Number(activeQvCard.dataset.variantId);
    addVariantToCart(variantId, activeQvCard);
    closeQuickView();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeQuickView();
  });

  slotsContainer?.addEventListener('click', (e) => {
    const stackBtn = e.target.closest('[data-open-cart]');
    if (stackBtn) {
      window.dispatchEvent(new CustomEvent('cart:open'));
      return;
    }
    const btn = e.target.closest('[data-remove-variant]');
    if (!btn) return;
    const variantId = Number(btn.dataset.removeVariant);
    removeOneVariantFromCart(variantId, cardByVariant.get(variantId));
  });

  submitBtn?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('cart:open'));
  });

  // Stay in sync if the user edits items inside the slide-out cart drawer
  window.addEventListener('cart:updated', (e) => {
    if (syncingFromSelf || !e.detail) return;
    renderFromCart(e.detail);
  });

  // Hydrate immediately from the live cart
  fetch(cartUrl, { headers: { Accept: 'application/json' } })
    .then((res) => (res.ok ? res.json() : null))
    .then((cart) => {
      if (cart) renderFromCart(cart);
    })
    .catch((err) => console.error(err));
}
