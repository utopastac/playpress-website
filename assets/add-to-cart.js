window.addEventListener('load', () => {
  let addButton = null;

  const cartModal = document.querySelector('#cart-modal');
  const cartModalClose = document.querySelector('#cart-modal-close');
  const cartBackdrop = document.querySelector('#cart-drawer-backdrop');
  const floatingCartBtn = document.querySelector('#floating-cart-btn');
  const floatingSearchBtn = document.querySelector('#floating-search-btn');
  const drawerItemsEl = document.querySelector('#cart-drawer-items');
  const drawerItemTemplate = document.querySelector('#cart-drawer-item-template');
  const drawerEmptyEl = document.querySelector('#cart-drawer-empty');
  const drawerRecentEl = document.querySelector('#cart-drawer-recent');
  const drawerRecentListEl = document.querySelector('#cart-drawer-recent-list');
  const drawerFooterEl = document.querySelector('#cart-drawer-footer');
  const drawerTitleWrapEl = document.querySelector('#cart-drawer-title-wrap');
  const drawerCountEl = document.querySelector('#cart-drawer-count');
  const drawerSubtotalEl = document.querySelector('#cart-drawer-subtotal');
  const drawerDiscountRowEl = document.querySelector('#cart-drawer-discount-row');
  const drawerDiscountLabelEl = document.querySelector('#cart-drawer-discount-label');
  const drawerDiscountEl = document.querySelector('#cart-drawer-discount');
  const drawerShippingRowEl = document.querySelector('#cart-drawer-shipping-row');
  const drawerShippingEl = document.querySelector('#cart-drawer-shipping');
  const drawerTotalEl = document.querySelector('#cart-drawer-total');
  const drawerPostageEl = document.querySelector('#cart-drawer-postage');
  const drawerPostageTextEl = document.querySelector('#cart-drawer-postage-text');
  const drawerPostageFillEl = document.querySelector('#cart-drawer-postage-fill');
  const drawerSuggestEl = document.querySelector('#cart-drawer-suggest');
  const drawerSuggestLinkEl = document.querySelector('#cart-drawer-suggest-link');
  const drawerSuggestImgEl = document.querySelector('#cart-drawer-suggest-img');
  const drawerSuggestTitleEl = document.querySelector('#cart-drawer-suggest-title');
  const drawerSuggestMetaEl = document.querySelector('#cart-drawer-suggest-meta');
  const drawerSuggestAddBtn = document.querySelector('#cart-drawer-suggest-add');
  const drawerUnderTenEl = document.querySelector('#cart-drawer-under-ten');
  const drawerBundleNudgeEl = document.querySelector('#cart-drawer-bundle-nudge');
  const drawerDiscountRootEl = document.querySelector('#drawer-cart-discount');
  const drawerDiscountToggleEl = document.querySelector('#drawer-discount-toggle');
  const drawerDiscountFormEl = document.querySelector('#drawer-discount-form');
  const drawerDiscountInputEl = document.querySelector('#drawer-discount-code');
  const drawerDiscountApplyEl = document.querySelector('#drawer-discount-apply');
  const drawerDiscountChipsEl = document.querySelector('#drawer-discount-chips');
  const drawerDiscountChipLabelEl = document.querySelector('#drawer-discount-chip-label');
  const drawerDiscountChipRemoveEl = document.querySelector('#drawer-discount-chip-remove');
  const drawerDiscountMsgEl = document.querySelector('#drawer-discount-message');
  const drawerCheckoutLinkEl = document.querySelector('#cart-modal-checkout-link');
  const bundlePickerEl = document.querySelector('#bundle-picker-modal');
  const topupPickerEl = document.querySelector('#topup-picker-modal');
  const deliveryModalEl = document.querySelector('#delivery-info-modal');
  let activePickerEl = null;
  let drawerDiscountCode = '';

  let miniProducts = [];
  try {
    const rawMinis = document.querySelector('#cart-drawer-minis')?.textContent;
    if (rawMinis) { miniProducts = JSON.parse(rawMinis); }
  } catch { /* ignore invalid JSON */ }

  const cartUrl = cartModal?.dataset.cartUrl ?? '/cart.js';
  const cartAddUrl = '/cart/add.js';
  const cartUpdateUrl = '/cart/update.js';
  const cartChangeUrl = cartModal?.dataset.cartChangeUrl ?? '/cart/change.js';
  const discountRoot = `${window.Shopify?.routes?.root ?? '/'}discount/`;
  let drawerGroups = new Map();
  const postageThresholdCents = Number(cartModal?.dataset.postageThreshold) || 1000;
  const postageThresholdLabel = cartModal?.dataset.postageThresholdLabel || '£10';
  const ukShippingCents = Number(cartModal?.dataset.ukShippingCents) || 0;
  const ukShippingLabel = cartModal?.dataset.ukShippingLabel || 'Charged at checkout';

  cartModalClose?.addEventListener('click', hideModal);
  cartBackdrop?.addEventListener('click', hideModal);

  drawerDiscountToggleEl?.addEventListener('click', () => {
    toggleDrawerDiscountForm();
  });

  drawerDiscountApplyEl?.addEventListener('click', () => {
    applyDrawerDiscount(drawerDiscountInputEl?.value ?? '');
  });

  drawerDiscountInputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyDrawerDiscount(e.currentTarget.value ?? '');
    }
  });

  drawerDiscountChipRemoveEl?.addEventListener('click', () => {
    removeDrawerDiscount();
  });

  const headerCartLink = document.querySelector('#cart a');
  headerCartLink?.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    if (window.location.pathname === '/cart' || window.location.pathname === '/cart/') { return; }
    if (!cartModal) { return; }
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('cart:open'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (activePickerEl?.classList.contains('is-open')) {
        closePickerModal();
        return;
      }
      if (cartModal?.classList.contains('is-visible')) {
        hideModal();
      }
    }
  });

  function openPickerModal(modalEl) {
    if (!modalEl) { return; }
    modalEl.querySelectorAll('img.image-2:not(.is-loaded)').forEach((img2) => {
      const markLoaded = () => img2.classList.add('is-loaded');
      if (img2.complete && img2.naturalWidth > 0) {
        markLoaded();
      } else {
        img2.addEventListener('load', markLoaded, { once: true });
      }
    });
    activePickerEl = modalEl;
    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closePickerModal() {
    if (!activePickerEl || !activePickerEl.classList.contains('is-open')) { return; }
    activePickerEl.classList.remove('is-open');
    activePickerEl.setAttribute('aria-hidden', 'true');
    activePickerEl = null;
    if (!cartModal?.classList.contains('is-visible')) {
      document.body.style.overflow = '';
    }
  }

  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-open-bundle-picker]')) {
      e.preventDefault();
      openPickerModal(bundlePickerEl);
      return;
    }

    if (e.target.closest('[data-open-topup-picker]')) {
      e.preventDefault();
      openPickerModal(topupPickerEl);
      return;
    }

    if (e.target.closest('[data-open-delivery-modal]')) {
      e.preventDefault();
      openPickerModal(deliveryModalEl);
      return;
    }

    if (e.target.closest('.bundle-picker [data-picker-close]')) {
      closePickerModal();
      return;
    }

    const pickerAddBtn = e.target.closest('[data-picker-add]');
    if (!pickerAddBtn || pickerAddBtn.disabled) { return; }

    const variantId = pickerAddBtn.dataset.pickerAdd;
    if (!variantId) { return; }

    pickerAddBtn.classList.add('button-loading');
    pickerAddBtn.disabled = true;

    try {
      const addRes = await fetch(cartAddUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
      });
      if (!addRes.ok) { throw new Error('Picker add failed'); }
      const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { throw new Error('Cart fetch failed'); }
      const cart = await cartRes.json();

      closePickerModal();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
    } finally {
      pickerAddBtn.classList.remove('button-loading');
      pickerAddBtn.disabled = false;
    }
  });

  drawerSuggestAddBtn?.addEventListener('click', async () => {
    const variantId = drawerSuggestAddBtn.dataset.id;
    if (!variantId) { return; }
    drawerSuggestAddBtn.classList.add('button-loading');
    drawerSuggestAddBtn.disabled = true;
    try {
      const addRes = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
      });
      if (!addRes.ok) { throw new Error('Add to cart failed'); }
      const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { throw new Error('Cart fetch failed'); }
      const cart = await cartRes.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
    } finally {
      drawerSuggestAddBtn.classList.remove('button-loading');
      drawerSuggestAddBtn.disabled = false;
    }
  });

  document.addEventListener('click', (e) => {
    const button = e.target.closest('.add-to-cart');
    if (!button || button.closest('#cart-suggest')) { return; }
    const productItem = button.closest('.product-item');
    if (!productItem) { return; }
    e.preventDefault();
    addButton = button;
    const id = productItem.getAttribute('data-id');
    const isMainProduct = productItem.getAttribute('data-main-product') === 'true';
    let quantity = 1;
    if (isMainProduct) {
      const input = document.querySelector('#quantity');
      if (input) { quantity = Number(input.value) || 1; }
    }
    button.classList.remove('button-added');
    button.classList.add('button-loading');
    addToCart(id, quantity, button);
  });

  drawerItemsEl?.addEventListener('click', (e) => {
    const row = e.target.closest('.cart-item');
    const variantId = row?.dataset.variantId;
    if (!row || !variantId || row.classList.contains('is-loading')) { return; }

    if (e.target.closest('.remove-item')) {
      removeDrawerVariant(row, variantId);
      return;
    }

    const qtyBtn = e.target.closest('.quantity button');
    if (qtyBtn) {
      if (qtyBtn.classList.contains('plus')) {
        incrementDrawerVariant(row, variantId);
      } else {
        decrementDrawerVariant(row, variantId);
      }
    }
  });

  async function addToCart(id, quantity, button) {
    try {
      const addRes = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: [{ id, quantity }] }),
      });
      if (!addRes.ok) { throw new Error('Add to cart failed'); }
      await addRes.json();
      button.classList.remove('button-loading');
      button.classList.add('button-added');
      clearTimeout(button._addedTimeout);
      button._addedTimeout = setTimeout(() => {
        button.classList.remove('button-added');
      }, 1800);

      const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { throw new Error('Cart fetch failed'); }
      const cart = await cartRes.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
      openModal();
    } catch (err) {
      console.error(err);
      button.classList.remove('button-loading');
    }
  }

  function extractAutoDiscountTitles(item) {
    const titles = [];
    (item?.line_level_discount_allocations ?? []).forEach((alloc) => {
      const app = alloc?.discount_application;
      if (app?.type !== 'discount_code' && app?.title && !titles.includes(app.title)) {
        titles.push(app.title);
      }
    });
    return titles;
  }

  function groupCartItems(items) {
    const byVariant = new Map();
    (items ?? []).forEach((item) => {
      const variantKey = String(item.variant_id);
      const finalPrice = item.final_line_price ?? item.line_price ?? 0;
      const originalPrice = item.original_line_price ?? finalPrice;
      const autoTitles = extractAutoDiscountTitles(item);
      const existing = byVariant.get(variantKey);
      if (existing) {
        existing.quantity += item.quantity;
        existing.final_line_price += finalPrice;
        existing.original_line_price += originalPrice;
        existing.lines.push({ key: item.key, quantity: item.quantity });
        autoTitles.forEach((t) => {
          if (!existing.auto_discounts.includes(t)) { existing.auto_discounts.push(t); }
        });
      } else {
        byVariant.set(variantKey, {
          ...item,
          final_line_price: finalPrice,
          original_line_price: originalPrice,
          auto_discounts: autoTitles,
          lines: [{ key: item.key, quantity: item.quantity }],
        });
      }
    });
    return Array.from(byVariant.values());
  }

  async function removeDrawerVariant(row, variantId) {
    const group = drawerGroups.get(String(variantId));
    if (!group) { return; }
    row.classList.add('is-loading');
    try {
      const updates = {};
      group.lines.forEach((l) => { updates[l.key] = 0; });
      const res = await fetch(cartUpdateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ updates }),
      });
      if (!res.ok) { throw new Error('Cart update failed'); }
      const cart = await res.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
      row.classList.remove('is-loading');
    }
  }

  async function incrementDrawerVariant(row, variantId) {
    row.classList.add('is-loading');
    try {
      const addRes = await fetch(cartAddUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
      });
      if (!addRes.ok) { throw new Error('Cart add failed'); }
      const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { throw new Error('Cart fetch failed'); }
      const cart = await cartRes.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
      row.classList.remove('is-loading');
    }
  }

  async function decrementDrawerVariant(row, variantId) {
    const group = drawerGroups.get(String(variantId));
    if (!group) { return; }
    if (group.quantity <= 1) {
      removeDrawerVariant(row, variantId);
      return;
    }
    row.classList.add('is-loading');
    try {
      const target = group.lines[group.lines.length - 1];
      const res = await fetch(cartChangeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: target.key, quantity: Math.max(0, target.quantity - 1) }),
      });
      if (!res.ok) { throw new Error('Cart update failed'); }
      const cart = await res.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
      row.classList.remove('is-loading');
    }
  }

  function renderDrawer(cart) {
    if (!cartModal || !cart) { return; }
    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '';

    const met = (cart.total_price ?? 0) >= postageThresholdCents;
    const shippingCents = met ? 0 : ukShippingCents;
    const totalWithShipping = (cart.total_price ?? 0) + shippingCents;

    const totalDiscount = cart.total_discount ?? 0;
    const subtotalCents = totalDiscount > 0
      ? (cart.original_total_price ?? (cart.total_price ?? 0) + totalDiscount)
      : (cart.total_price ?? 0);

    const itemCount = Number(cart.item_count ?? 0);
    if (drawerCountEl) { drawerCountEl.textContent = String(itemCount); }
    if (drawerTitleWrapEl) { drawerTitleWrapEl.classList.toggle('has-items', itemCount > 0); }
    if (drawerSubtotalEl) { drawerSubtotalEl.textContent = window.formatMoney(subtotalCents, format); }
    if (drawerDiscountRowEl) { drawerDiscountRowEl.hidden = totalDiscount <= 0; }
    if (drawerDiscountLabelEl) {
      const cartAutoTitles = (cart.cart_level_discount_applications ?? [])
        .filter((app) => app?.type !== 'discount_code' && app?.title)
        .map((app) => app.title);
      const uniqueTitles = Array.from(new Set(cartAutoTitles));
      drawerDiscountLabelEl.textContent = uniqueTitles.length > 0
        ? `Discount · ${uniqueTitles.join(', ')}`
        : 'Discount';
    }
    if (drawerDiscountEl && totalDiscount > 0) {
      drawerDiscountEl.textContent = `−${window.formatMoney(totalDiscount, format)}`;
    }
    if (drawerShippingRowEl) { drawerShippingRowEl.hidden = met; }
    if (drawerShippingEl) { drawerShippingEl.textContent = ukShippingLabel; }
    if (drawerTotalEl) { drawerTotalEl.textContent = window.formatMoney(totalWithShipping, format); }

    const pct = Math.min(100, Math.round(((cart.total_price ?? 0) / postageThresholdCents) * 100));
    if (drawerPostageEl) {
      drawerPostageEl.classList.toggle('is-met', met);
    }
    if (drawerPostageFillEl) {
      drawerPostageFillEl.style.width = `${pct}%`;
    }
    if (drawerPostageTextEl) {
      if (met) {
        drawerPostageTextEl.textContent = 'You’ve unlocked free UK delivery!';
      } else {
        const remaining = Math.max(0, postageThresholdCents - (cart.total_price ?? 0));
        drawerPostageTextEl.textContent = cart.item_count > 0
          ? `Add ${window.formatMoney(remaining, format)} more for free UK delivery`
          : `Free UK delivery on orders over ${postageThresholdLabel}`;
      }
    }
    if (deliveryModalEl) {
      const chargeLabel = deliveryModalEl.dataset.postageCharge || ukShippingLabel;
      const thresholdLabel = deliveryModalEl.dataset.postageThresholdLabel || postageThresholdLabel;
      const ukChargeEl = deliveryModalEl.querySelector('[data-postage-uk-charge]');
      const sublineEl = deliveryModalEl.querySelector('[data-postage-subline]');
      if (ukChargeEl) { ukChargeEl.textContent = met ? 'Free' : chargeLabel; }
      if (sublineEl) {
        sublineEl.textContent = met
          ? 'Free UK delivery unlocked | Royal Mail 1st Class Tracked'
          : `UK delivery ${chargeLabel} | Free for orders over ${thresholdLabel}`;
      }
    }

    if (drawerSuggestEl) {
      const remaining = Math.max(0, postageThresholdCents - (cart.total_price ?? 0));
      let suggestion = null;
      if (!met && cart.item_count > 0 && miniProducts.length > 0) {
        const inCartIds = new Set((cart.items ?? []).map(i => i.product_id));
        const candidates = miniProducts.filter(p => !inCartIds.has(p.id));
        const fitting = candidates.filter(p => p.price >= remaining).sort((a, b) => a.price - b.price);
        suggestion = fitting[0] ?? candidates[0] ?? null;
      }

      if (suggestion) {
        if (drawerSuggestLinkEl) { drawerSuggestLinkEl.href = suggestion.url; }
        if (drawerSuggestImgEl) {
          drawerSuggestImgEl.src = suggestion.image;
          drawerSuggestImgEl.alt = suggestion.title;
        }
        if (drawerSuggestTitleEl) {
          drawerSuggestTitleEl.href = suggestion.url;
          drawerSuggestTitleEl.textContent = suggestion.title;
        }
        if (drawerSuggestMetaEl) {
          const unlocks = suggestion.price >= remaining;
          drawerSuggestMetaEl.innerHTML = unlocks
            ? `${window.formatMoney(suggestion.price, format)} <span>· Unlocks free delivery</span>`
            : window.formatMoney(suggestion.price, format);
        }
        if (drawerSuggestAddBtn) { drawerSuggestAddBtn.dataset.id = String(suggestion.variantId); }
        drawerSuggestEl.hidden = false;
      } else {
        drawerSuggestEl.hidden = true;
      }
    }

    if (drawerUnderTenEl) {
      drawerUnderTenEl.hidden = met || (cart.item_count ?? 0) === 0;
    }

    if (drawerBundleNudgeEl) {
      const configuredIds = (drawerBundleNudgeEl.dataset.miniProductIds ?? '')
        .split(',')
        .map((id) => Number(id.trim()))
        .filter(Boolean);
      const miniIdSet = new Set(
        configuredIds.length > 0 ? configuredIds : miniProducts.map(p => p.id),
      );
      const miniQty = (cart.items ?? []).reduce(
        (sum, item) => sum + (miniIdSet.has(item.product_id) ? item.quantity : 0),
        0,
      );
      drawerBundleNudgeEl.hidden = miniQty !== 2 || (cart.total_discount ?? 0) > 0;
    }

    if (drawerItemsEl && drawerItemTemplate) {
      const grouped = groupCartItems(cart.items);
      drawerGroups = new Map(grouped.map((g) => [String(g.variant_id), g]));
      drawerItemsEl.innerHTML = '';
      grouped.forEach(item => {
        const li = drawerItemTemplate.content.firstElementChild.cloneNode(true);
        li.dataset.key = item.key;
        li.dataset.variantId = String(item.variant_id);
        li.dataset.qty = String(item.quantity);

        const imgLink = li.querySelector('.image a');
        const img = li.querySelector('.image img');
        const titleLink = li.querySelector('.title a');
        const offersEl = li.querySelector('.cart-drawer__item-offers');
        const qtyInput = li.querySelector('.quantity input');
        const priceEl = li.querySelector('.price');
        const removeBtn = li.querySelector('.remove-item');

        if (imgLink) { imgLink.href = item.url || '#'; }
        if (img) {
          img.src = item.image || '';
          img.alt = item.product_title || '';
        }
        if (titleLink) {
          titleLink.href = item.url || '#';
          titleLink.textContent = item.product_title || '';
        }
        if (offersEl) {
          const offers = item.auto_discounts ?? [];
          if (offers.length > 0) {
            offersEl.innerHTML = offers
              .map((title) => {
                const escaped = escapeRecentHtml(title);
                return `<span class="cart-drawer__offer-pill" title="${escaped}">${escaped}</span>`;
              })
              .join('');
            offersEl.hidden = false;
          } else {
            offersEl.innerHTML = '';
            offersEl.hidden = true;
          }
        }
        if (qtyInput) { qtyInput.value = String(item.quantity); }
        if (priceEl) {
          const finalPrice = item.final_line_price ?? item.line_price ?? 0;
          const originalPrice = item.original_line_price ?? finalPrice;
          if (originalPrice > finalPrice) {
            priceEl.innerHTML = `<span class="price-original">${window.formatMoney(originalPrice, format)}</span><span class="price-discounted">${window.formatMoney(finalPrice, format)}</span>`;
          } else {
            priceEl.textContent = window.formatMoney(finalPrice, format);
          }
        }
        if (removeBtn) {
          removeBtn.setAttribute('aria-label', `Remove ${item.product_title || 'item'}`);
        }

        drawerItemsEl.appendChild(li);
      });
    }

    const isEmpty = !cart.items || cart.items.length === 0;
    if (drawerEmptyEl) { drawerEmptyEl.hidden = !isEmpty; }
    if (drawerFooterEl) { drawerFooterEl.hidden = isEmpty; }
    syncDrawerDiscountChip(cart);
    if (isEmpty) { renderEmptyRecent(); }
  }

  function extractDrawerManualCode(cart) {
    if (window.PlaypressCartUtils?.extractManualDiscountCode) {
      return window.PlaypressCartUtils.extractManualDiscountCode(cart);
    }
    const cartMatch = cart.cart_level_discount_applications?.find(
      (app) => app.type === 'discount_code' && app.title,
    );
    if (cartMatch?.title) { return cartMatch.title; }
    const lineMatch = (cart.items || [])
      .flatMap((item) => item.line_level_discount_allocations || [])
      .map((alloc) => alloc.discount_application)
      .find((app) => app?.type === 'discount_code' && app.title);
    return lineMatch?.title || '';
  }

  function syncDrawerDiscountChip(cart) {
    const manualCode = extractDrawerManualCode(cart);
    drawerDiscountCode = manualCode || '';
    updateDrawerDiscountChip(drawerDiscountCode);
  }

  function toggleDrawerDiscountForm(forceOpen) {
    if (!drawerDiscountToggleEl || !drawerDiscountFormEl) { return; }
    const open = forceOpen === true
      ? true
      : forceOpen === false
        ? false
        : drawerDiscountFormEl.hasAttribute('hidden');
    if (open) {
      drawerDiscountFormEl.removeAttribute('hidden');
      drawerDiscountRootEl?.classList.add('cart-discount--open');
      drawerDiscountToggleEl.setAttribute('aria-expanded', 'true');
      drawerDiscountInputEl?.focus();
    } else {
      drawerDiscountFormEl.setAttribute('hidden', '');
      drawerDiscountRootEl?.classList.remove('cart-discount--open');
      drawerDiscountToggleEl.setAttribute('aria-expanded', 'false');
    }
  }

  function updateDrawerDiscountChip(code) {
    if (code) {
      if (drawerDiscountChipLabelEl) { drawerDiscountChipLabelEl.textContent = code; }
      drawerDiscountChipsEl?.removeAttribute('hidden');
      if (drawerDiscountInputEl) { drawerDiscountInputEl.value = ''; }
      if (drawerCheckoutLinkEl) {
        drawerCheckoutLinkEl.href = `${discountRoot}${encodeURIComponent(code)}?redirect=${encodeURIComponent('/checkout')}`;
      }
      toggleDrawerDiscountForm(false);
    } else {
      drawerDiscountChipsEl?.setAttribute('hidden', '');
      if (drawerDiscountChipLabelEl) { drawerDiscountChipLabelEl.textContent = ''; }
      if (drawerCheckoutLinkEl) {
        drawerCheckoutLinkEl.href = '/checkout';
      }
    }
  }

  function setDrawerDiscountLoading(isLoading) {
    if (drawerDiscountApplyEl) {
      drawerDiscountApplyEl.disabled = isLoading;
      drawerDiscountApplyEl.classList.toggle('button-loading', isLoading);
    }
    if (drawerDiscountInputEl) { drawerDiscountInputEl.disabled = isLoading; }
  }

  function showDrawerDiscountMessage(message, type) {
    if (!drawerDiscountMsgEl) { return; }
    drawerDiscountMsgEl.textContent = message;
    drawerDiscountMsgEl.classList.remove('cart-discount__message--error');
    if (!message) {
      drawerDiscountMsgEl.setAttribute('hidden', '');
      return;
    }
    drawerDiscountMsgEl.removeAttribute('hidden');
    if (type === 'error') { drawerDiscountMsgEl.classList.add('cart-discount__message--error'); }
  }

  function getDrawerDiscountErrorMessage(cart, code) {
    const normalized = code.trim().toLowerCase();
    const entry = (cart?.discount_codes ?? []).find(
      (d) => d?.code?.toLowerCase() === normalized,
    );
    if (entry?.message) { return entry.message; }

    const autoTitles = [];
    (cart?.cart_level_discount_applications ?? []).forEach((app) => {
      if (app?.type !== 'discount_code' && app?.title && !autoTitles.includes(app.title)) {
        autoTitles.push(app.title);
      }
    });
    (cart?.items ?? []).forEach((item) => {
      extractAutoDiscountTitles(item).forEach((title) => {
        if (!autoTitles.includes(title)) { autoTitles.push(title); }
      });
    });

    if (entry?.applicable === true) {
      if (autoTitles.length > 0) {
        return `“${code}” is valid, but can’t be combined with ${autoTitles[0]}.`;
      }
      return `“${code}” couldn’t be applied to these items. Check if it’s a shipping discount at checkout.`;
    }
    if (autoTitles.length > 0) {
      return `This code may be invalid, ineligible, or can’t be combined with ${autoTitles[0]}.`;
    }
    return `“${code}” couldn’t be applied. Check the code, minimum spend, or item eligibility.`;
  }

  function isDrawerDiscountApplied(cart, code, beforeCart) {
    const normalized = code.trim().toLowerCase();
    const inCart = cart.cart_level_discount_applications?.some(
      (app) => app.title?.toLowerCase() === normalized,
    );
    const inLine = cart.items?.some(
      (item) => item.discounts?.some((d) => d.title?.toLowerCase() === normalized),
    );
    const totalReduced = beforeCart
      && cart.total_price < beforeCart.total_price
      && cart.total_discount > beforeCart.total_discount;
    return Boolean(inCart || inLine || totalReduced);
  }

  async function applyDrawerDiscount(code) {
    const trimmed = code.trim();
    if (!trimmed) {
      showDrawerDiscountMessage('Enter a discount code', 'error');
      return;
    }
    showDrawerDiscountMessage('', '');
    setDrawerDiscountLoading(true);
    try {
      const beforeCart = await fetch(cartUrl, { headers: { Accept: 'application/json' } })
        .then((res) => { if (!res.ok) { throw new Error('Cart fetch failed'); } return res.json(); });

      await fetch(`${discountRoot}${encodeURIComponent(trimmed)}`, {
        method: 'GET',
        redirect: 'manual',
        credentials: 'same-origin',
      });

      const updateRes = await fetch(cartUpdateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ discount: trimmed }),
      });
      if (!updateRes.ok) { throw new Error('Discount update failed'); }
      const cart = await updateRes.json();

      if (isDrawerDiscountApplied(cart, trimmed, beforeCart)) {
        drawerDiscountCode = trimmed;
        updateHeaderPrices(cart);
        renderDrawer(cart);
        showDrawerDiscountMessage('', '');
      } else {
        drawerDiscountCode = '';
        updateDrawerDiscountChip('');
        showDrawerDiscountMessage(getDrawerDiscountErrorMessage(cart, trimmed), 'error');
      }
    } catch (err) {
      console.error('Drawer discount apply failed:', err);
      drawerDiscountCode = '';
      updateDrawerDiscountChip('');
      showDrawerDiscountMessage('Something went wrong. Please try again.', 'error');
    } finally {
      setDrawerDiscountLoading(false);
    }
  }

  async function removeDrawerDiscount() {
    showDrawerDiscountMessage('', '');
    setDrawerDiscountLoading(true);
    try {
      await fetch(`${discountRoot}none`, {
        method: 'GET',
        redirect: 'manual',
        credentials: 'same-origin',
      });
      const updateRes = await fetch(cartUpdateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ discount: '' }),
      });
      if (!updateRes.ok) { throw new Error('Discount removal failed'); }
      drawerDiscountCode = '';
      const cart = await updateRes.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
      if (drawerDiscountInputEl) { drawerDiscountInputEl.value = ''; }
    } catch (err) {
      console.error('Drawer discount remove failed:', err);
    } finally {
      setDrawerDiscountLoading(false);
    }
  }

  function escapeRecentHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderEmptyRecent() {
    if (!drawerRecentEl || !drawerRecentListEl) { return; }
    let stored = [];
    try {
      stored = JSON.parse(window.localStorage.getItem('playpress_recently_viewed') || '[]');
      if (!Array.isArray(stored)) { stored = []; }
    } catch {
      stored = [];
    }

    const items = stored
      .filter((item) => item && item.handle && item.url && item.image)
      .slice(0, 4);

    if (items.length === 0) {
      drawerRecentEl.hidden = true;
      drawerRecentListEl.innerHTML = '';
      return;
    }

    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '£{{amount}}';
    drawerRecentListEl.innerHTML = items.map((item) => {
      const title = escapeRecentHtml(item.title);
      const url = escapeRecentHtml(item.url);
      const img = escapeRecentHtml(item.image);
      const price = escapeRecentHtml(window.formatMoney(item.price, format));
      const canAdd = item.available !== false && Number(item.variantId) > 0;
      return `
        <li class="cart-drawer__recent-item product-item" data-id="${escapeRecentHtml(item.variantId)}">
          <a class="cart-drawer__recent-link" href="${url}">
            <img class="cart-drawer__recent-img" src="${img}" alt="" width="112" height="84" loading="lazy" />
            <span class="cart-drawer__recent-info">
              <span class="cart-drawer__recent-title">${title}</span>
              <span class="cart-drawer__recent-price">${price}</span>
            </span>
          </a>
          ${canAdd ? `<button type="button" class="cart-drawer__recent-add add-to-cart" aria-label="Add ${title} to bag" data-tooltip="Add to bag"><span class="icon plus-sm" aria-hidden="true"></span>Add</button>` : ''}
        </li>
      `;
    }).join('');
    drawerRecentEl.hidden = false;
  }

  function openModal() {
    if (!cartModal) { return; }
    addButton?.classList.remove('button-loading');
    cartModal.classList.add('is-visible');
    cartModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function hideModal() {
    if (!cartModal) { return; }
    cartModal.classList.remove('is-visible');
    cartModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  window.addEventListener('cart:sync', (e) => {
    const cart = e.detail;
    if (!cart) { return; }
    updateHeaderPrices(cart);
    renderDrawer(cart);
  });

  window.addEventListener('cart:open', async () => {
    openModal();
    try {
      const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { return; }
      const cart = await cartRes.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
    }
  });

  // Pre-hydrate drawer silently so the first tap opens with live items immediately
  if (cartModal) {
    fetch(cartUrl, { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((cart) => {
        if (cart) {
          renderDrawer(cart);
        }
      })
      .catch(() => {});
  }

  floatingSearchBtn?.addEventListener('click', () => {
    document.querySelector('.header-search-trigger')?.click();
  });

  floatingCartBtn?.addEventListener('click', async () => {
    openModal();
    try {
      const cartRes = await fetch(cartUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { return; }
      const cart = await cartRes.json();
      updateHeaderPrices(cart);
      renderDrawer(cart);
    } catch (err) {
      console.error(err);
    }
  });

  function updateHeaderPrices(cart) {
    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '';
    const totalEl = document.querySelector('#header-cart-total');
    const countEl = document.querySelector('#header-cart-item-count');
    const floatingTotalEl = document.querySelector('#floating-cart-total');
    const floatingCountEl = document.querySelector('#floating-cart-count');
    const formattedTotal = window.formatMoney(cart.total_price, format);
    const count = Number(cart.item_count);
    if (totalEl) { totalEl.textContent = formattedTotal; }
    if (countEl) { countEl.textContent = count; }
    if (floatingTotalEl) { floatingTotalEl.textContent = formattedTotal; }
    if (floatingCountEl) { floatingCountEl.textContent = count; }
    document.querySelector('#cart')?.classList.toggle('has-items', count > 0);
    if (floatingCartBtn) {
      floatingCartBtn.classList.toggle('has-items', count > 0);
      floatingCartBtn.setAttribute('aria-label', `Open bag (${count} ${count === 1 ? 'item' : 'items'})`);
    }
    window.dispatchEvent(new CustomEvent('cart:updated', { detail: cart }));
  }
});
