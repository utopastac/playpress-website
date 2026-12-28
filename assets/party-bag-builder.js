document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[is="party-bag-builder"]').forEach((builder) => {
    new PartyBagBuilder(builder);
  });
});

class PartyBagBuilder {
  constructor(root) {
    this.root = root;
    this.quantities = {};
    this.buttonText = root.dataset.buttonText ?? 'Add to bag';
    this.discountTiers = JSON.parse(root.dataset.discountTiers ?? '[]')
      .filter((tier) => tier.minQty > 0)
      .sort((a, b) => a.minQty - b.minQty);

    this.productDataMap = {};
    try {
      const raw = root.querySelector('[data-party-bag-products]')?.textContent;
      if (raw) this.productDataMap = JSON.parse(raw);
    } catch {
      this.productDataMap = {};
    }

    this.qvModal = root.querySelector('[data-qv-modal]');
    this.qvMainImg = root.querySelector('[data-qv-main-img]');
    this.qvThumbs = root.querySelector('[data-qv-thumbs]');
    this.qvTitle = root.querySelector('[data-qv-title]');
    this.qvPrice = root.querySelector('[data-qv-price]');
    this.qvMeta = root.querySelector('[data-qv-meta]');
    this.qvDesc = root.querySelector('[data-qv-desc]');
    this.qvAddBtn = root.querySelector('[data-qv-add]');
    this.qvLink = root.querySelector('[data-qv-link]');
    this.activeQvVariantId = null;

    this.setupEventListeners();
    this.updateSummary();
  }

  setupEventListeners() {
    this.root.querySelectorAll('[data-quantity-increase]').forEach((button) => {
      button.addEventListener('click', () => this.changeVariantQuantity(button.dataset.productId, 1));
    });

    this.root.querySelectorAll('[data-quantity-decrease]').forEach((button) => {
      button.addEventListener('click', () => this.changeVariantQuantity(button.dataset.productId, -1));
    });

    this.root.querySelectorAll('[data-qv-open]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const variantId = trigger.dataset.qvOpen;
        const data = this.productDataMap[variantId];
        if (data) this.openQuickView(variantId, data);
      });
    });

    this.qvModal?.querySelectorAll('[data-qv-close]').forEach((el) => {
      el.addEventListener('click', () => this.closeQuickView());
    });

    this.qvThumbs?.addEventListener('click', (e) => {
      const thumbBtn = e.target.closest('[data-qv-thumb]');
      if (!thumbBtn || !this.activeQvVariantId) return;
      const data = this.productDataMap[this.activeQvVariantId];
      const idx = Number(thumbBtn.dataset.qvThumb);
      const img = data?.images?.[idx];
      if (!img || !this.qvMainImg) return;
      this.qvMainImg.src = img.src;
      this.qvMainImg.alt = img.alt || data.title || '';
      this.qvThumbs.querySelectorAll('.party-bag-builder__qv-thumb').forEach((b, i) => {
        b.classList.toggle('is-active', i === idx);
      });
    });

    this.qvAddBtn?.addEventListener('click', () => {
      if (!this.activeQvVariantId) return;
      this.changeVariantQuantity(this.activeQvVariantId, 1);
      this.closeQuickView();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeQuickView();
    });

    this.root.querySelectorAll('[data-add-to-cart]').forEach((button) => {
      button.addEventListener('click', () => this.handleAddToCart(button));
    });

    this.setupStickyBar();
  }

  setupStickyBar() {
    const stickyBar = this.root.querySelector('[data-sticky-bar]');
    const sidebar = this.root.querySelector('.party-bag-builder__sidebar');
    if (!stickyBar || !sidebar || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const show = !entry.isIntersecting;
        stickyBar.classList.toggle('is-visible', show);
        stickyBar.setAttribute('aria-hidden', String(!show));
      },
      { threshold: 0.1 },
    );

    observer.observe(sidebar);
  }

  openQuickView(variantId, data) {
    if (!this.qvModal) return;
    this.activeQvVariantId = String(variantId);

    if (this.qvTitle) this.qvTitle.textContent = data.title || '';
    if (this.qvPrice) this.qvPrice.textContent = this.formatMoney(data.price || 0);
    if (this.qvLink) this.qvLink.href = data.url || '#';
    if (this.qvDesc) this.qvDesc.innerHTML = data.description || '';

    if (this.qvMeta) {
      const badges = [];
      if (data.ageRange) badges.push(`<span>Ages ${data.ageRange}</span>`);
      if (data.pieces) badges.push(`<span>${data.pieces} pieces</span>`);
      this.qvMeta.innerHTML = badges.join('');
      this.qvMeta.hidden = badges.length === 0;
    }

    const images = data.images || [];
    if (this.qvMainImg && images[0]) {
      this.qvMainImg.src = images[0].src;
      this.qvMainImg.alt = images[0].alt || data.title || '';
    }
    if (this.qvThumbs) {
      if (images.length > 1) {
        this.qvThumbs.innerHTML = images
          .map(
            (img, idx) => `
              <button type="button" class="party-bag-builder__qv-thumb${idx === 0 ? ' is-active' : ''}" data-qv-thumb="${idx}" aria-label="View photo ${idx + 1}">
                <img src="${img.thumb}" alt="" width="160" height="106" loading="lazy" />
              </button>
            `,
          )
          .join('');
      } else {
        this.qvThumbs.innerHTML = '';
      }
    }

    this.qvModal.classList.add('is-open');
    this.qvModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  closeQuickView() {
    if (!this.qvModal || !this.qvModal.classList.contains('is-open')) return;
    this.qvModal.classList.remove('is-open');
    this.qvModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    this.activeQvVariantId = null;
  }

  changeVariantQuantity(variantId, delta) {
    const row = this.root.querySelector(`[data-product-card][data-variant-id="${CSS.escape(String(variantId))}"]`);
    if (!row) return;

    const price = parseFloat(row.dataset.productPrice) || 0;
    if (!this.quantities[variantId]) {
      this.quantities[variantId] = { quantity: 0, price };
    }

    const nextQty = Math.max(0, this.quantities[variantId].quantity + delta);
    this.quantities[variantId].quantity = nextQty;

    const display = row.querySelector('[data-quantity-display]');
    const decreaseBtn = row.querySelector('[data-quantity-decrease]');
    if (display) display.textContent = String(nextQty);
    if (decreaseBtn) decreaseBtn.disabled = nextQty === 0;
    row.classList.toggle('is-selected', nextQty > 0);

    this.updateSummary();
  }

  updateSummary() {
    let totalQuantity = 0;
    let subtotal = 0;

    for (const productId in this.quantities) {
      const item = this.quantities[productId];
      totalQuantity += item.quantity;
      subtotal += item.quantity * item.price;
    }

    const currentTier = this.getCurrentTier(totalQuantity);
    const discountPercent = currentTier ? currentTier.discount : 0;
    const discountAmount = Math.round(subtotal * (discountPercent / 100));
    const total = subtotal - discountAmount;

    this.root.querySelectorAll('[data-total-quantity]').forEach((el) => {
      el.textContent = String(totalQuantity);
    });
    this.root.querySelectorAll('[data-subtotal]').forEach((el) => {
      el.textContent = this.formatMoney(subtotal);
    });
    this.root.querySelectorAll('[data-discount-amount]').forEach((el) => {
      el.textContent = `−${this.formatMoney(discountAmount)}`;
    });
    this.root.querySelectorAll('[data-total]').forEach((el) => {
      el.textContent = this.formatMoney(total);
    });
    this.root.querySelectorAll('[data-discount-row]').forEach((el) => {
      el.hidden = discountAmount <= 0;
    });
    this.root.querySelectorAll('[data-add-to-cart]').forEach((btn) => {
      btn.disabled = totalQuantity === 0;
    });

    this.updateDiscountBanner(totalQuantity, currentTier);
  }

  getCurrentTier(quantity) {
    let currentTier = null;
    for (const tier of this.discountTiers) {
      if (quantity >= tier.minQty) currentTier = tier;
    }
    return currentTier;
  }

  getNextTier(quantity) {
    for (const tier of this.discountTiers) {
      if (quantity < tier.minQty) return tier;
    }
    return null;
  }

  updateDiscountBanner(quantity, currentTier) {
    const discountPercent = currentTier ? currentTier.discount : 0;
    const nextTier = this.getNextTier(quantity);

    let currentText = 'Select items to build your party bag';
    if (quantity === 0) {
      const first = this.discountTiers[0];
      currentText = first
        ? `Add ${first.minQty} items to save ${first.discount}%`
        : 'Select items to build your party bag';
    } else if (discountPercent > 0) {
      currentText = `You’re saving ${discountPercent}%!`;
    } else {
      currentText = `${quantity} item${quantity === 1 ? '' : 's'} selected`;
    }

    let nextText = '';
    if (quantity > 0) {
      if (nextTier) {
        const needed = nextTier.minQty - quantity;
        nextText = `Add ${needed} more to save ${nextTier.discount}%`;
      } else if (this.discountTiers.length > 0) {
        nextText = 'Maximum bulk discount unlocked!';
      }
    }

    const target = nextTier
      ? nextTier.minQty
      : (this.discountTiers[this.discountTiers.length - 1]?.minQty || 1);
    const pct = Math.min(100, Math.round((quantity / target) * 100));

    const activeTierIndex = currentTier ? this.discountTiers.indexOf(currentTier) + 1 : 0;

    this.root.querySelectorAll('[data-discount-banner]').forEach((el) => {
      el.classList.toggle('is-saving', discountPercent > 0);
      el.classList.toggle('is-max', discountPercent > 0 && !nextTier);
      if (activeTierIndex > 0) {
        el.dataset.activeTier = String(activeTierIndex);
      } else {
        delete el.dataset.activeTier;
      }
    });
    this.root.querySelectorAll('[data-current-tier]').forEach((el) => {
      el.textContent = currentText;
    });
    this.root.querySelectorAll('[data-next-tier]').forEach((el) => {
      el.textContent = nextText;
    });
    this.root.querySelectorAll('[data-progress-fill]').forEach((el) => {
      el.style.width = `${pct}%`;
    });

    this.root.querySelectorAll('[data-tier-item]').forEach((li) => {
      const minQty = Number(li.dataset.tierItem);
      li.classList.toggle('is-active', Boolean(currentTier && currentTier.minQty === minQty));
    });
  }

  async handleAddToCart(triggerBtn) {
    const items = [];
    for (const productId in this.quantities) {
      const item = this.quantities[productId];
      if (item.quantity > 0) {
        items.push({ id: Number(productId), quantity: item.quantity });
      }
    }

    if (items.length === 0) return;

    const buttons = Array.from(this.root.querySelectorAll('[data-add-to-cart]'));
    triggerBtn?.classList.add('button-loading');
    buttons.forEach((b) => { b.disabled = true; });

    try {
      const response = await fetch(this.root.dataset.cartUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) throw new Error('Failed to add items to cart');

      triggerBtn?.classList.remove('button-loading');
      triggerBtn?.classList.add('button-added');
      setTimeout(() => {
        triggerBtn?.classList.remove('button-added');
        buttons.forEach((b) => { b.disabled = false; });
      }, 1400);

      window.dispatchEvent(new CustomEvent('cart:open'));
    } catch (error) {
      console.error(error);
      triggerBtn?.classList.remove('button-loading');
      buttons.forEach((b) => { b.disabled = false; });
      this.showMessage('Could not add items to bag. Please try again.', 'error');
    }
  }

  showMessage(text, type) {
    const messageEl = this.root.querySelector('[data-message]');
    if (!messageEl) return;
    messageEl.textContent = text;
    messageEl.className = `party-bag-builder__message is-${type}`;
    messageEl.hidden = false;
    setTimeout(() => { messageEl.hidden = true; }, 5000);
  }

  formatMoney(cents) {
    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '£{{amount}}';
    if (typeof window.formatMoney === 'function') {
      return window.formatMoney(cents, format);
    }
    return `£${(cents / 100).toFixed(2)}`;
  }
}
