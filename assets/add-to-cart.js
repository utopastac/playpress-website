window.addEventListener('load', () => {
  let addButton = null;

  const cartModal = document.querySelector('#cart-modal');
  const cartModalClose = document.querySelector('#cart-modal-close');
  const cartBackdrop = document.querySelector('#cart-drawer-backdrop');
  const drawerItemsEl = document.querySelector('#cart-drawer-items');
  const drawerEmptyEl = document.querySelector('#cart-drawer-empty');
  const drawerFooterEl = document.querySelector('#cart-drawer-footer');
  const drawerCountEl = document.querySelector('#cart-drawer-count');
  const drawerSubtotalEl = document.querySelector('#cart-drawer-subtotal');
  const drawerPostageEl = document.querySelector('#cart-drawer-postage');
  const drawerPostageTextEl = document.querySelector('#cart-drawer-postage-text');
  const drawerPostageFillEl = document.querySelector('#cart-drawer-postage-fill');
  const drawerSuggestEl = document.querySelector('#cart-drawer-suggest');
  const drawerSuggestLinkEl = document.querySelector('#cart-drawer-suggest-link');
  const drawerSuggestImgEl = document.querySelector('#cart-drawer-suggest-img');
  const drawerSuggestTitleEl = document.querySelector('#cart-drawer-suggest-title');
  const drawerSuggestMetaEl = document.querySelector('#cart-drawer-suggest-meta');
  const drawerSuggestAddBtn = document.querySelector('#cart-drawer-suggest-add');

  let miniProducts = [];
  try {
    const rawMinis = document.querySelector('#cart-drawer-minis')?.textContent;
    if (rawMinis) { miniProducts = JSON.parse(rawMinis); }
  } catch { /* ignore invalid JSON */ }

  const cartUrl = cartModal?.dataset.cartUrl ?? '/cart.js';
  const cartChangeUrl = cartModal?.dataset.cartChangeUrl ?? '/cart/change.js';
  const postageThresholdCents = Number(cartModal?.dataset.postageThreshold) || 1000;
  const postageThresholdLabel = cartModal?.dataset.postageThresholdLabel || '£10';

  cartModalClose?.addEventListener('click', hideModal);
  cartBackdrop?.addEventListener('click', hideModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cartModal?.classList.contains('is-visible')) {
      hideModal();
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

  document.querySelectorAll('.add-to-cart').forEach(button => {
    button.addEventListener('click', (e) => {
      e.preventDefault();
      addButton = button;
      const productItem = button.closest('.product-item');
      if (!productItem) { return; }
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
  });

  drawerItemsEl?.addEventListener('click', (e) => {
    const row = e.target.closest('.cart-drawer__item');
    const key = row?.dataset.key;
    if (!row || !key || row.classList.contains('is-loading')) { return; }

    if (e.target.closest('.cart-drawer__remove')) {
      updateDrawerItem(row, key, 0);
      return;
    }

    const qtyBtn = e.target.closest('.cart-drawer__qty button');
    if (qtyBtn) {
      const currentQty = Number(row.dataset.qty) || 1;
      const nextQty = qtyBtn.dataset.action === 'plus' ? currentQty + 1 : Math.max(0, currentQty - 1);
      updateDrawerItem(row, key, nextQty);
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

  async function updateDrawerItem(row, key, quantity) {
    row.classList.add('is-loading');
    try {
      const res = await fetch(cartChangeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity }),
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

    if (drawerCountEl) { drawerCountEl.textContent = String(cart.item_count ?? 0); }
    if (drawerSubtotalEl) { drawerSubtotalEl.textContent = window.formatMoney(cart.total_price ?? 0, format); }

    const met = (cart.total_price ?? 0) >= postageThresholdCents;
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

    if (drawerItemsEl) {
      drawerItemsEl.innerHTML = '';
      (cart.items ?? []).forEach(item => {
        const li = document.createElement('li');
        li.className = 'cart-drawer__item';
        li.dataset.key = item.key;
        li.dataset.qty = String(item.quantity);

        const img = document.createElement('img');
        img.className = 'cart-drawer__item-img';
        img.src = item.image || '';
        img.alt = item.product_title || '';
        img.width = 128;
        img.height = 128;

        const info = document.createElement('div');
        info.className = 'cart-drawer__item-info';

        const title = document.createElement('a');
        title.className = 'cart-drawer__item-title';
        title.href = item.url || '#';
        title.textContent = item.product_title || '';

        const meta = document.createElement('div');
        meta.className = 'cart-drawer__item-meta';

        const qty = document.createElement('div');
        qty.className = 'cart-drawer__qty';

        const minusBtn = document.createElement('button');
        minusBtn.type = 'button';
        minusBtn.dataset.action = 'minus';
        minusBtn.setAttribute('aria-label', 'Decrease quantity');
        minusBtn.textContent = '−';

        const qtyVal = document.createElement('span');
        qtyVal.textContent = String(item.quantity);

        const plusBtn = document.createElement('button');
        plusBtn.type = 'button';
        plusBtn.dataset.action = 'plus';
        plusBtn.setAttribute('aria-label', 'Increase quantity');
        plusBtn.textContent = '+';

        qty.append(minusBtn, qtyVal, plusBtn);

        const price = document.createElement('p');
        price.className = 'cart-drawer__item-price';
        price.textContent = window.formatMoney(item.final_line_price ?? item.line_price ?? 0, format);

        meta.append(qty, price);
        info.append(title, meta);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'cart-drawer__remove';
        removeBtn.setAttribute('aria-label', `Remove ${item.product_title || 'item'}`);
        removeBtn.textContent = '×';

        li.append(img, info, removeBtn);
        drawerItemsEl.appendChild(li);
      });
    }

    const isEmpty = !cart.items || cart.items.length === 0;
    if (drawerEmptyEl) { drawerEmptyEl.hidden = !isEmpty; }
    if (drawerFooterEl) { drawerFooterEl.hidden = isEmpty; }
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

  function updateHeaderPrices(cart) {
    const format = document.querySelector('[data-money-format]')?.getAttribute('data-money-format') ?? '';
    const totalEl = document.querySelector('#header-cart-total');
    const countEl = document.querySelector('#header-cart-item-count');
    if (totalEl) { totalEl.textContent = window.formatMoney(cart.total_price, format); }
    if (countEl) { countEl.textContent = cart.item_count; }
  }
});
