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
            <button type="button" class="mini-bundle__slot-remove" data-remove-slot="${i}" aria-label="Remove ${item.title.replace(/"/g, '&quot;')}">×</button>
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
