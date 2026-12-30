window.addEventListener('load', () => {
  const cartRoot = document.querySelector('div[is="cart"]');
  const cartJsUrl = cartRoot?.dataset.cartUrl ?? `${getRoutesRoot()}cart.js`;
  const cartAddUrl = cartRoot?.dataset.cartAddUrl ?? `${getRoutesRoot()}cart/add.js`;
  const cartUpdateUrl = cartRoot?.dataset.cartUpdateUrl ?? `${getRoutesRoot()}cart/update.js`;
  const cartChangeUrl = cartRoot?.dataset.cartChangeUrl ?? `${getRoutesRoot()}cart/change.js`;
  const discountRoot = cartRoot?.dataset.discountRoot ?? `${getRoutesRoot()}discount/`;
  const checkoutUrl = cartRoot?.dataset.checkoutUrl ?? `${getRoutesRoot()}checkout`;
  const postageThresholdCents = Number(cartRoot?.dataset.postageThreshold) || 1000;
  const ukShippingCents = Number(cartRoot?.dataset.ukShippingCents) || 0;
  const ukShippingLabel = cartRoot?.dataset.ukShippingLabel || 'Charged at checkout';
  let appliedDiscountCode = '';
  let cartGroups = new Map();
  let cartMutationQueue = Promise.resolve();

  function enqueueCartMutation(task) {
    const next = cartMutationQueue.then(task, task);
    cartMutationQueue = next.catch(() => {});
    return next;
  }

  // Capture phase so cart page adds skip the global cart-modal handler
  cartRoot?.addEventListener('click', (e) => {
    const suggestBtn = e.target.closest('#cart-suggest .add-to-cart');
    if (suggestBtn) {
      e.preventDefault();
      e.stopPropagation();
      const suggest = suggestBtn.closest('#cart-suggest');
      const variantId = suggest?.getAttribute('data-variant-id') || suggestBtn.getAttribute('data-id');
      if (!variantId) { return; }
      addEasyAddItem(variantId, suggestBtn, suggest);
      return;
    }

    const easyAddBtn = e.target.closest('.cart-easy-add .add-to-cart');
    if (!easyAddBtn) { return; }

    e.preventDefault();
    e.stopPropagation();

    const productItem = easyAddBtn.closest('.product-item');
    const variantId = productItem?.getAttribute('data-id');
    if (!variantId) { return; }

    addEasyAddItem(variantId, easyAddBtn, productItem);
  }, true);

  cartRoot?.addEventListener('click', (e) => {
    const quantityBtn = e.target.closest('.quantity button');
    if (quantityBtn) {
      e.preventDefault();
      const plus = quantityBtn.classList.contains('plus');
      const input = quantityBtn.parentElement?.querySelector('input');
      if (!input) { return; }
      const value = Number(input.value);
      const item = quantityBtn.closest('.cart-item');
      const variantId = item?.getAttribute('data-variant-id');
      if (!item || !variantId) { return; }
      if (!plus && value <= 1) {
        removeCartItem(item, variantId);
        return;
      }
      if (plus) {
        incrementCartItem(variantId, item);
      } else {
        decrementCartItem(variantId, item);
      }
      return;
    }

    const removeBtn = e.target.closest('.remove-item');
    if (removeBtn) {
      e.preventDefault();
      const item = removeBtn.closest('.cart-item');
      const variantId = item?.getAttribute('data-variant-id');
      if (!item || !variantId) { return; }
      removeCartItem(item, variantId);
    }
  });

  document.querySelector('#discount-toggle')?.addEventListener('click', () => {
    toggleDiscountForm();
  });

  document.querySelector('#discount-apply')?.addEventListener('click', () => {
    const input = document.querySelector('#discount-code');
    applyDiscount(input?.value ?? '');
  });

  document.querySelector('#discount-code')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyDiscount(e.currentTarget.value ?? '');
    }
  });

  document.querySelector('#discount-chip-remove')?.addEventListener('click', () => {
    removeDiscount();
  });

  document.querySelector('#checkout-button')?.addEventListener('click', () => {
    goToCheckout();
  });

  window.addEventListener('cart:updated', (e) => {
    if (e.detail) {
      updateCartSummary(e.detail);
    }
  });

  fetch(cartJsUrl, { headers: { Accept: 'application/json' } })
    .then(res => { if (!res.ok) { throw new Error('Cart fetch failed'); } return res.json(); })
    .then(cart => {
      if (cart.item_count > 0) {
        syncAppliedDiscountFromCart(cart);
        updateCartSummary(cart);
      }
    })
    .catch(err => console.error('Cart sync failed:', err));

  async function addEasyAddItem(variantId, button, productItem) {
    button.classList.add('button-loading');
    button.disabled = true;

    try {
      const addRes = await fetch(cartAddUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
      });
      if (!addRes.ok) { throw new Error('Add to cart failed'); }

      const cartRes = await fetch(cartJsUrl, { headers: { Accept: 'application/json' } });
      if (!cartRes.ok) { throw new Error('Cart fetch failed'); }
      const cart = await cartRes.json();

      updateCartSummary(cart);

      const removedVariantId = productItem?.getAttribute('data-variant-id')
        || productItem?.getAttribute('data-id')
        || variantId;
      productItem?.remove();

      if (removedVariantId) {
        document.querySelector(
          `.cart-easy-add .product-item[data-id="${CSS.escape(String(removedVariantId))}"]`,
        )?.remove();
      }

      const grid = document.querySelector('.cart-easy-add [is="product-promos"] > div');
      if (!grid?.querySelector('.product-item')) {
        document.querySelector('.cart-easy-add')?.setAttribute('hidden', '');
      }
    } catch (err) {
      console.error('Easy add failed:', err);
      button.classList.remove('button-loading');
      button.disabled = false;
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

  function escapeOfferHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderLineOffers(el, item) {
    const offersEl = el.querySelector('.cart-item-offers');
    if (!offersEl) { return; }
    const offers = item.auto_discounts ?? extractAutoDiscountTitles(item);
    if (offers.length > 0) {
      offersEl.innerHTML = offers
        .map((title) => {
          const escaped = escapeOfferHtml(title);
          return `<span class="cart-offer-pill" title="${escaped}">${escaped}</span>`;
        })
        .join('');
      offersEl.hidden = false;
    } else {
      offersEl.innerHTML = '';
      offersEl.hidden = true;
    }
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

  function syncCartItems(cart, animatingOutEl = null) {
    const list = document.querySelector('#cart-table ul');
    if (!list) { return; }

    const format = getMoneyFormat();
    const grouped = groupCartItems(cart.items);
    cartGroups = new Map(grouped.map((g) => [String(g.variant_id), g]));

    const liveRows = Array.from(list.querySelectorAll('.cart-item')).filter(
      (el) => el !== animatingOutEl && !el.classList.contains('is-removing'),
    );
    const claimedRows = new Set();
    const matchedByGroup = new Map();

    grouped.forEach((group, idx) => {
      const match = liveRows.find(
        (el) => !claimedRows.has(el) && el.getAttribute('data-variant-id') === String(group.variant_id),
      );
      if (match) {
        claimedRows.add(match);
        matchedByGroup.set(idx, match);
      }
    });

    // Remove unclaimed stale rows (deleted or merged duplicate split lines)
    liveRows.forEach((el) => {
      if (!claimedRows.has(el)) { el.remove(); }
    });

    // Update matched rows and append newly added variants
    grouped.forEach((group, idx) => {
      const el = matchedByGroup.get(idx);
      if (el) {
        el.setAttribute('data-key', group.key);
        el.setAttribute('data-variant-id', String(group.variant_id));
        el.setAttribute('data-product-id', String(group.product_id));
        const input = el.querySelector('.quantity input');
        if (input) {
          input.value = group.quantity;
          input.id = `updates_${group.id}`;
        }
        const priceEl = el.querySelector('.price');
        renderLinePrice(priceEl, group, format);
        renderLineOffers(el, group);
        return;
      }

      const created = createCartItemElement(group, format);
      if (created) { list.appendChild(created); }
    });
  }

  function createCartItemElement(item, format) {
    const template = document.querySelector('#cart-item-template');
    if (!template) { return null; }

    const el = template.content.firstElementChild.cloneNode(true);
    el.setAttribute('data-key', item.key);
    el.setAttribute('data-variant-id', String(item.variant_id));
    el.setAttribute('data-product-id', String(item.product_id));

    const imageLink = el.querySelector('.image a');
    const image = el.querySelector('.image img');
    const titleLink = el.querySelector('.title a');
    const input = el.querySelector('.quantity input');
    const priceEl = el.querySelector('.price');

    if (imageLink) { imageLink.href = item.url; }
    if (image) {
      image.src = item.image ?? '';
      image.alt = item.product_title ?? '';
    }
    renderLineOffers(el, item);
    if (titleLink) {
      titleLink.href = item.url;
      titleLink.textContent = item.product_title ?? '';
    }
    if (input) {
      input.value = item.quantity;
      input.id = `updates_${item.id}`;
    }
    renderLinePrice(priceEl, item, format);

    return el;
  }

  function renderLinePrice(priceEl, item, format) {
    if (!priceEl) { return; }
    const finalPrice = item.final_line_price ?? item.line_price ?? 0;
    const originalPrice = item.original_line_price ?? finalPrice;
    if (originalPrice > finalPrice) {
      priceEl.innerHTML = `<span class="price-original">${formatMoney(originalPrice, format)}</span><span class="price-discounted">${formatMoney(finalPrice, format)}</span>`;
    } else {
      priceEl.textContent = formatMoney(finalPrice, format);
    }
  }

  function setCartItemLoading(item, loading) {
    if (!item) { return; }
    item.classList.toggle('is-loading', loading);
    item.querySelectorAll('button').forEach(btn => { btn.disabled = loading; });
  }

  function animateAndRemoveCartItem(item) {
    if (!item || !item.isConnected) { return; }
    item.classList.remove('is-loading');
    item.style.maxHeight = `${item.offsetHeight}px`;
    void item.offsetHeight;
    item.classList.add('is-removing');

    let removed = false;
    const finish = () => {
      if (removed) { return; }
      removed = true;
      item.remove();
    };
    item.addEventListener('transitionend', (e) => {
      if (e.target === item && e.propertyName === 'max-height') { finish(); }
    });
    setTimeout(finish, 360);
  }

  function removeCartItem(item, variantId) {
    if (!item || item.classList.contains('is-loading') || item.classList.contains('is-removing')) { return; }
    setCartItemLoading(item, true);

    enqueueCartMutation(async () => {
      if (!item.isConnected) { return; }
      try {
        const group = cartGroups.get(String(variantId));
        const updates = {};
        if (group?.lines?.length) {
          group.lines.forEach((l) => { updates[l.key] = 0; });
        } else {
          const key = item.getAttribute('data-key');
          if (key) { updates[key] = 0; }
        }
        const res = await fetch(cartUpdateUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ updates }),
        });
        if (!res.ok) { throw new Error('Cart update failed'); }
        const data = await res.json();
        updateCartSummary(data, item);
        animateAndRemoveCartItem(item);
      } catch (err) {
        console.error('Remove item failed:', err);
        try {
          const fresh = await fetch(cartJsUrl, { headers: { Accept: 'application/json' } }).then(r => r.json());
          updateCartSummary(fresh);
        } catch (syncErr) {
          console.error('Cart re-sync failed:', syncErr);
        }
        setCartItemLoading(item, false);
      }
    });
  }

  function incrementCartItem(variantId, item) {
    if (!item || item.classList.contains('is-loading') || item.classList.contains('is-removing')) { return; }
    setCartItemLoading(item, true);

    enqueueCartMutation(async () => {
      if (!item.isConnected) { return; }
      try {
        const addRes = await fetch(cartAddUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
        });
        if (!addRes.ok) { throw new Error('Cart add failed'); }
        const cartRes = await fetch(cartJsUrl, { headers: { Accept: 'application/json' } });
        if (!cartRes.ok) { throw new Error('Cart fetch failed'); }
        const data = await cartRes.json();
        updateCartSummary(data);
      } catch (err) {
        console.error('Quantity increment failed:', err);
      } finally {
        setCartItemLoading(item, false);
      }
    });
  }

  function decrementCartItem(variantId, item) {
    if (!item || item.classList.contains('is-loading') || item.classList.contains('is-removing')) { return; }
    setCartItemLoading(item, true);

    enqueueCartMutation(async () => {
      if (!item.isConnected) { return; }
      try {
        const group = cartGroups.get(String(variantId));
        const target = group?.lines?.[group.lines.length - 1];
        const key = target?.key || item.getAttribute('data-key');
        const nextQty = target ? Math.max(0, target.quantity - 1) : 0;
        const res = await fetch(cartChangeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ id: key, quantity: nextQty }),
        });
        if (!res.ok) { throw new Error('Cart update failed'); }
        const data = await res.json();
        updateCartSummary(data);
      } catch (err) {
        console.error('Quantity decrement failed:', err);
        try {
          const fresh = await fetch(cartJsUrl, { headers: { Accept: 'application/json' } }).then(r => r.json());
          updateCartSummary(fresh);
        } catch (syncErr) {
          console.error('Cart re-sync failed:', syncErr);
        }
      } finally {
        setCartItemLoading(item, false);
      }
    });
  }

  async function applyDiscount(code) {
    const trimmed = code.trim();
    if (!trimmed) {
      showDiscountMessage('Enter a discount code', 'error');
      return;
    }

    showDiscountMessage('', '');
    setDiscountLoading(true);

    try {
      const beforeCart = await fetch(cartJsUrl, { headers: { Accept: 'application/json' } })
        .then(res => { if (!res.ok) { throw new Error('Cart fetch failed'); } return res.json(); });

      await bindDiscountToCheckoutSession(trimmed);

      const updateRes = await fetch(cartUpdateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ discount: trimmed }),
      });

      if (!updateRes.ok) {
        throw new Error(`Discount application failed: ${updateRes.status}`);
      }

      const cart = await updateRes.json();

      if (isDiscountApplied(cart, trimmed, beforeCart)) {
        appliedDiscountCode = trimmed;
        updateCartSummary(cart);
        updateDiscountChip(trimmed);
        showDiscountMessage('', '');
      } else {
        appliedDiscountCode = '';
        updateDiscountChip('');
        showDiscountMessage(getDiscountErrorMessage(cart, trimmed), 'error');
      }
    } catch (err) {
      appliedDiscountCode = '';
      updateDiscountChip('');
      showDiscountMessage('Something went wrong. Please try again.', 'error');
      console.error('Discount apply failed:', err);
    } finally {
      setDiscountLoading(false);
    }
  }

  async function removeDiscount() {
    showDiscountMessage('', '');
    setDiscountLoading(true);

    try {
      await clearCheckoutDiscountSession();

      const updateRes = await fetch(cartUpdateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ discount: '' }),
      });

      if (!updateRes.ok) {
        throw new Error(`Discount removal failed: ${updateRes.status}`);
      }

      appliedDiscountCode = '';
      const cart = await updateRes.json();
      updateCartSummary(cart);
      updateDiscountChip('');
      const input = document.querySelector('#discount-code');
      if (input) { input.value = ''; }
    } catch (err) {
      console.error('Discount remove failed:', err);
    } finally {
      setDiscountLoading(false);
    }
  }

  function goToCheckout() {
    const checkoutPath = checkoutUrl.startsWith('http')
      ? checkoutUrl.replace(window.location.origin, '')
      : checkoutUrl;

    if (appliedDiscountCode) {
      window.location.href = `${discountRoot}${encodeURIComponent(appliedDiscountCode)}?redirect=${encodeURIComponent(checkoutPath)}`;
      return;
    }

    window.location.href = checkoutPath;
  }

  function bindDiscountToCheckoutSession(code) {
    return fetch(`${discountRoot}${encodeURIComponent(code)}`, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'same-origin',
    });
  }

  function clearCheckoutDiscountSession() {
    return fetch(`${discountRoot}none`, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'same-origin',
    });
  }

  function syncAppliedDiscountFromCart(cart) {
    const cartCode = cart.cart_level_discount_applications?.find(
      (app) => app.type === 'discount_code' && app.title,
    )?.title;
    const lineCode = cart.items
      ?.flatMap((item) => item.line_level_discount_allocations ?? [])
      .find((alloc) => alloc.discount_application?.type === 'discount_code' && alloc.discount_application?.title)
      ?.discount_application?.title;
    const codeFromCart = cartCode ?? lineCode;

    if (!codeFromCart) { return; }

    appliedDiscountCode = codeFromCart;
    updateDiscountChip(codeFromCart);
    bindDiscountToCheckoutSession(codeFromCart).catch(err => {
      console.error('Discount session sync failed:', err);
    });
  }

  function getDiscountErrorMessage(cart, code) {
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

  function isDiscountApplied(cart, code, beforeCart) {
    const normalizedCode = code.trim().toLowerCase();

    const inCartApplications = cart.cart_level_discount_applications?.some(
      (app) => app.title?.toLowerCase() === normalizedCode,
    );

    const inLineApplications = cart.items?.some(
      (item) => item.discounts?.some((discount) => discount.title?.toLowerCase() === normalizedCode),
    );

    const totalReduced = beforeCart
      && cart.total_price < beforeCart.total_price
      && cart.total_discount > beforeCart.total_discount;

    return Boolean(inCartApplications || inLineApplications || totalReduced);
  }

  function updateCartSummary(cart, animatingOutEl = null) {
    const format = getMoneyFormat();
    const hasDiscount = cart.total_discount > 0 || cart.cart_level_discount_applications?.length > 0;
    const met = cart.total_price >= postageThresholdCents;
    const shippingCents = met ? 0 : ukShippingCents;
    const totalWithShipping = cart.total_price + shippingCents;

    syncCartItems(cart, animatingOutEl);

    const discountRow = document.querySelector('#cart-discount-row');
    const discountLabelEl = document.querySelector('#cart-discount-label');
    const subtotalEl = document.querySelector('.subtotal-price');
    const discountEl = document.querySelector('.discount-price');
    const shippingEl = document.querySelector('.shipping-price');

    if (discountLabelEl) {
      const autoTitles = Array.from(new Set(
        (cart.cart_level_discount_applications ?? [])
          .filter((app) => app?.type !== 'discount_code' && app?.title)
          .map((app) => app.title),
      ));
      discountLabelEl.textContent = autoTitles.length > 0
        ? `Discount · ${autoTitles.join(', ')}`
        : 'Discount';
    }

    if (subtotalEl) {
      subtotalEl.textContent = formatMoney(
        hasDiscount ? cart.original_total_price : cart.total_price,
        format,
      );
    }

    if (hasDiscount) {
      discountRow?.removeAttribute('hidden');
      if (discountEl) {
        discountEl.textContent = `−${formatMoney(cart.total_discount, format)}`;
      }
      if (appliedDiscountCode) {
        updateDiscountChip(appliedDiscountCode);
      }
    } else {
      appliedDiscountCode = '';
      updateDiscountChip('');
      discountRow?.setAttribute('hidden', '');
    }

    if (shippingEl) {
      shippingEl.textContent = met
        ? 'Free'
        : (ukShippingCents > 0 ? formatMoney(ukShippingCents, format) : ukShippingLabel);
    }

    const isEmpty = cart.item_count === 0;
    const subtotalRow = document.querySelector('#cart-subtotal-row');
    const shippingRow = document.querySelector('#cart-shipping-row');

    if (isEmpty) {
      subtotalRow?.setAttribute('hidden', '');
      shippingRow?.setAttribute('hidden', '');
    } else {
      subtotalRow?.removeAttribute('hidden');
      shippingRow?.removeAttribute('hidden');
    }

    resetPrices(formatMoney(isEmpty ? 0 : totalWithShipping, format), cart.item_count);
    updatePostageUi(cart.total_price, format);
    updateBundleNudge(cart);

    const title = document.querySelector('#main-title');
    const table = document.querySelector('#cart-table');
    const checkoutBtn = document.querySelector('#checkout-button');
    const expressCheckout = document.querySelector('#cart-express-checkout');

    if (title) { title.textContent = isEmpty ? 'Your bag is empty' : 'Your bag'; }
    if (table) { table.hidden = isEmpty; }
    if (checkoutBtn) { checkoutBtn.disabled = isEmpty; }
    if (expressCheckout) { expressCheckout.hidden = isEmpty; }
  }

  function updateBundleNudge(cart) {
    const nudgeEl = document.querySelector('#cart-bundle-nudge');
    if (!nudgeEl) { return; }
    const miniIds = new Set(
      (nudgeEl.dataset.miniProductIds ?? '')
        .split(',')
        .map((id) => Number(id.trim()))
        .filter(Boolean),
    );
    const miniQty = (cart.items ?? []).reduce(
      (sum, item) => sum + (miniIds.has(item.product_id) ? item.quantity : 0),
      0,
    );
    nudgeEl.hidden = miniQty !== 2 || (cart.total_discount ?? 0) > 0;
  }

  function updatePostageUi(totalCents, format) {
    const met = totalCents >= postageThresholdCents;
    const remaining = Math.max(0, postageThresholdCents - totalCents);
    const progress = met
      ? 100
      : Math.min(100, Math.round((totalCents / postageThresholdCents) * 100));

    const postage = document.querySelector('#cart-postage');
    const message = document.querySelector('#cart-postage-message');
    const bar = document.querySelector('#cart-postage-bar');
    const barFill = document.querySelector('#cart-postage-bar-fill');

    postage?.classList.toggle('cart-postage--met', met);
    postage?.classList.toggle('cart-postage--under', !met);

    const postagePicker = document.querySelector('#cart-postage-picker');
    if (postagePicker) {
      postagePicker.hidden = met;
    }

    if (message) {
      message.textContent = met
        ? 'You’ve unlocked free UK delivery!'
        : `Add ${formatMoney(remaining, format)} more for free UK delivery`;
    }

    if (bar) { bar.setAttribute('aria-valuenow', String(progress)); }
    if (barFill) { barFill.style.width = `${progress}%`; }

    const suggest = document.querySelector('#cart-suggest');
    if (suggest) {
      const suggestProductId = suggest.getAttribute('data-product-id');
      const suggestInCart = suggestProductId
        && document.querySelector(
          `#cart-table .cart-item[data-product-id="${CSS.escape(suggestProductId)}"]`,
        );
      if (met || suggestInCart) {
        suggest.setAttribute('hidden', '');
      } else {
        suggest.removeAttribute('hidden');
      }
    }

    document.querySelectorAll('#delivery, #delivery-info-modal').forEach((el) => {
      el.classList.toggle('postage-met', met);
      el.classList.toggle('postage-under', !met);

      const charge = el.querySelector('[data-postage-uk-charge]');
      const chargeLabel = el.dataset.postageCharge || ukShippingLabel;

      if (charge) {
        charge.textContent = met ? 'Free' : chargeLabel;
      }

      const subline = el.querySelector('[data-postage-subline]');
      if (subline) {
        const thresholdLabel = el.dataset.postageThresholdLabel || '£10';
        subline.textContent = met
          ? 'Free UK delivery unlocked | Royal Mail 1st Class Tracked'
          : `UK delivery ${chargeLabel} | Free for orders over ${thresholdLabel}`;
      }
    });
  }

  function toggleDiscountForm(forceOpen) {
    const root = document.querySelector('#cart-discount');
    const toggle = document.querySelector('#discount-toggle');
    const form = document.querySelector('#discount-form');
    if (!toggle || !form) { return; }

    const open = forceOpen === true
      ? true
      : forceOpen === false
        ? false
        : form.hasAttribute('hidden');

    if (open) {
      form.removeAttribute('hidden');
      root?.classList.add('cart-discount--open');
      toggle.setAttribute('aria-expanded', 'true');
      document.querySelector('#discount-code')?.focus();
    } else {
      form.setAttribute('hidden', '');
      root?.classList.remove('cart-discount--open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  function updateDiscountChip(code) {
    const chips = document.querySelector('#discount-chips');
    const label = document.querySelector('#discount-chip-label');
    const input = document.querySelector('#discount-code');

    if (code) {
      if (label) { label.textContent = code; }
      chips?.removeAttribute('hidden');
      if (input) { input.value = ''; }
      toggleDiscountForm(false);
    } else {
      chips?.setAttribute('hidden', '');
      if (label) { label.textContent = ''; }
    }
  }

  function setDiscountLoading(isLoading) {
    const applyBtn = document.querySelector('#discount-apply');
    const input = document.querySelector('#discount-code');
    if (applyBtn) {
      applyBtn.disabled = isLoading;
      applyBtn.classList.toggle('button-loading', isLoading);
    }
    if (input) { input.disabled = isLoading; }
  }

  function showDiscountMessage(message, type) {
    const el = document.querySelector('#discount-message');
    if (!el) { return; }

    el.textContent = message;
    el.classList.remove('cart-discount__message--error');

    if (!message) {
      el.setAttribute('hidden', '');
      return;
    }

    el.removeAttribute('hidden');
    if (type === 'error') { el.classList.add('cart-discount__message--error'); }
  }

  function getRoutesRoot() {
    return window.Shopify?.routes?.root ?? '/';
  }

  function getMoneyFormat() {
    return document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '';
  }

  function resetPrices(totalPrice, totalCount) {
    document.querySelectorAll('.total-price').forEach(el => { el.textContent = totalPrice; });
    const totalEl = document.querySelector('#header-cart-total');
    const countEl = document.querySelector('#header-cart-item-count');
    const floatingTotalEl = document.querySelector('#floating-cart-total');
    const floatingCountEl = document.querySelector('#floating-cart-count');
    const floatingBtn = document.querySelector('#floating-cart-btn');
    const count = Number(totalCount);
    if (totalEl) { totalEl.textContent = totalPrice; }
    if (countEl) { countEl.textContent = totalCount; }
    if (floatingTotalEl) { floatingTotalEl.textContent = totalPrice; }
    if (floatingCountEl) { floatingCountEl.textContent = totalCount; }
    document.querySelector('#cart')?.classList.toggle('has-items', count > 0);
    if (floatingBtn) {
      floatingBtn.classList.toggle('has-items', count > 0);
      floatingBtn.setAttribute('aria-label', `Open bag (${count} ${count === 1 ? 'item' : 'items'})`);
    }
  }

  function formatMoney(cents, format) {
    if (typeof cents === 'string') { cents = cents.replace('.', ''); }
    const placeholderRegex = /\{\{\s*(\w+)\s*\}\}/;
    const match = (format || '').match(placeholderRegex);
    if (!match) { return format || ''; }

    function formatWithDelimiters(number, precision = 2, thousands = ',', decimal = '.') {
      if (isNaN(number) || number == null) { return '0'; }
      number = (number / 100.0).toFixed(precision);
      const [dollars, centsStr] = number.split('.');
      return dollars.replace(/(\d)(?=(\d\d\d)+(?!\d))/g, `$1${thousands}`) + (centsStr ? decimal + centsStr : '');
    }

    let value = '';
    switch (match[1]) {
      case 'amount':                                  value = formatWithDelimiters(cents, 2); break;
      case 'amount_no_decimals':                      value = formatWithDelimiters(cents, 0); break;
      case 'amount_with_comma_separator':             value = formatWithDelimiters(cents, 2, '.', ','); break;
      case 'amount_no_decimals_with_comma_separator': value = formatWithDelimiters(cents, 0, '.', ','); break;
    }
    return (format || '').replace(placeholderRegex, value);
  }
});
