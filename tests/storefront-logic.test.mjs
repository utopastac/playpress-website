import test from 'node:test';
import assert from 'node:assert/strict';

// ─── 1. Cart reconciliation & discount filtering ───────────────────────

function extractManualDiscountCode(cart) {
  const cartCode = cart.cart_level_discount_applications?.find(
    (app) => app.type === 'discount_code' && app.title,
  )?.title;
  const lineCode = cart.items
    ?.flatMap((item) => item.line_level_discount_allocations ?? [])
    .find((alloc) => alloc.discount_application?.type === 'discount_code' && alloc.discount_application?.title)
    ?.discount_application?.title;
  return cartCode ?? lineCode ?? '';
}

function reconcileCartRows(liveRows, cartItems) {
  const claimed = new Set();
  const matched = new Map();

  // Pass 1: exact key
  cartItems.forEach((item, idx) => {
    const row = liveRows.find((r) => !claimed.has(r) && r.key === item.key);
    if (row) {
      claimed.add(row);
      matched.set(idx, row);
    }
  });

  // Pass 2: fallback to unclaimed row with same variant_id
  cartItems.forEach((item, idx) => {
    if (matched.has(idx)) return;
    const row = liveRows.find((r) => !claimed.has(r) && r.variantId === String(item.variant_id));
    if (row) {
      claimed.add(row);
      matched.set(idx, row);
    }
  });

  const removed = liveRows.filter((r) => !claimed.has(r));
  const created = [];
  const updated = [];

  cartItems.forEach((item, idx) => {
    const row = matched.get(idx);
    if (row) {
      row.key = item.key;
      row.qty = item.quantity;
      updated.push(row);
    } else {
      created.push({ key: item.key, variantId: String(item.variant_id), qty: item.quantity });
    }
  });

  return { updated, created, removed };
}

test('extractManualDiscountCode ignores automatic Buy X get Y discounts', () => {
  const cart = {
    cart_level_discount_applications: [],
    items: [
      {
        line_level_discount_allocations: [
          {
            discount_application: {
              type: 'automatic',
              title: 'Buy 2 Mini Sets, get a 3rd half price',
            },
          },
        ],
      },
    ],
  };
  assert.equal(extractManualDiscountCode(cart), '');
});

test('extractManualDiscountCode detects manual discount_code applications', () => {
  const cart = {
    cart_level_discount_applications: [
      { type: 'discount_code', title: 'WELCOME10' },
    ],
    items: [],
  };
  assert.equal(extractManualDiscountCode(cart), 'WELCOME10');
});

test('reconcileCartRows updates stale data-key when Shopify recalculates Buy X get Y', () => {
  const liveRows = [
    { key: '111:old', variantId: '111', qty: 1 },
    { key: '222:same', variantId: '222', qty: 1 },
  ];
  const cartItems = [
    { key: '111:new', variant_id: 111, quantity: 1 },
    { key: '222:same', variant_id: 222, quantity: 1 },
  ];

  const { updated, created, removed } = reconcileCartRows(liveRows, cartItems);
  assert.equal(updated.length, 2);
  assert.equal(updated[0].key, '111:new');
  assert.equal(created.length, 0);
  assert.equal(removed.length, 0);
});

test('reconcileCartRows splits a single variant into two rows without colliding', () => {
  const liveRows = [{ key: '111:a', variantId: '111', qty: 2 }];
  const cartItems = [
    { key: '111:a', variant_id: 111, quantity: 2 },
    { key: '111:discounted', variant_id: 111, quantity: 1 },
  ];

  const { updated, created, removed } = reconcileCartRows(liveRows, cartItems);
  assert.equal(updated.length, 1);
  assert.equal(created.length, 1);
  assert.equal(created[0].key, '111:discounted');
  assert.equal(removed.length, 0);
});

function groupCartItems(items) {
  const byVariant = new Map();
  (items ?? []).forEach((item) => {
    const variantKey = String(item.variant_id);
    const finalPrice = item.final_line_price ?? item.line_price ?? 0;
    const originalPrice = item.original_line_price ?? finalPrice;
    const existing = byVariant.get(variantKey);
    if (existing) {
      existing.quantity += item.quantity;
      existing.final_line_price += finalPrice;
      existing.original_line_price += originalPrice;
      existing.lines.push({ key: item.key, quantity: item.quantity });
    } else {
      byVariant.set(variantKey, {
        ...item,
        final_line_price: finalPrice,
        original_line_price: originalPrice,
        lines: [{ key: item.key, quantity: item.quantity }],
      });
    }
  });
  return Array.from(byVariant.values());
}

test('groupCartItems merges Buy X get Y split lines into one row with combined totals and keys', () => {
  const items = [
    { key: '111:full', variant_id: 111, quantity: 2, original_line_price: 1200, final_line_price: 1200 },
    { key: '111:half', variant_id: 111, quantity: 1, original_line_price: 600, final_line_price: 300 },
    { key: '222:full', variant_id: 222, quantity: 1, original_line_price: 800, final_line_price: 800 },
  ];

  const grouped = groupCartItems(items);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].quantity, 3);
  assert.equal(grouped[0].original_line_price, 1800);
  assert.equal(grouped[0].final_line_price, 1500);
  assert.deepEqual(grouped[0].lines, [
    { key: '111:full', quantity: 2 },
    { key: '111:half', quantity: 1 },
  ]);
  assert.equal(grouped[1].quantity, 1);
});

// ─── 2. Mini Bundle Builder rollover & savings math ────────────────────

function computeMiniBundleState(expandedItems, bundleSize = 3, discountPercent = 50, cartDiscount = 0) {
  const totalCount = expandedItems.length;
  const completedBundles = Math.floor(totalCount / bundleSize);
  const remainder = totalCount % bundleSize;
  const isUnlocked = completedBundles >= 1;

  let savings = cartDiscount;
  if (isUnlocked && savings <= 0) {
    const sortedPrices = expandedItems.map((i) => i.price).sort((a, b) => a - b);
    savings = sortedPrices
      .slice(0, completedBundles)
      .reduce((sum, p) => sum + Math.round(p * (discountPercent / 100)), 0);
  }

  return { totalCount, completedBundles, remainder, isUnlocked, savings };
}

test('Mini Bundle Builder computes 50% off cheapest item across mixed prices', () => {
  const items = [{ price: 800 }, { price: 600 }, { price: 700 }];
  const state = computeMiniBundleState(items, 3, 50, 0);
  assert.equal(state.completedBundles, 1);
  assert.equal(state.remainder, 0);
  assert.equal(state.isUnlocked, true);
  assert.equal(state.savings, 300); // 50% of £6.00
});

test('Mini Bundle Builder rolls over cleanly at 4, 5, and 6 items', () => {
  const four = computeMiniBundleState(Array(4).fill({ price: 600 }), 3, 50, 0);
  assert.equal(four.completedBundles, 1);
  assert.equal(four.remainder, 1);
  assert.equal(four.savings, 300);

  const six = computeMiniBundleState(Array(6).fill({ price: 600 }), 3, 50, 0);
  assert.equal(six.completedBundles, 2);
  assert.equal(six.remainder, 0);
  assert.equal(six.savings, 600);
});

// ─── 3. Party Bag Builder tier math ────────────────────────────────────

function computePartyBagTier(quantity, subtotal, tiers) {
  const sorted = [...tiers].filter((t) => t.minQty > 0).sort((a, b) => a.minQty - b.minQty);
  let current = null;
  let next = null;
  for (const t of sorted) {
    if (quantity >= t.minQty) current = t;
    else if (!next) next = t;
  }
  const discountPercent = current ? current.discount : 0;
  const discountAmount = Math.round(subtotal * (discountPercent / 100));
  return { current, next, discountPercent, discountAmount, total: subtotal - discountAmount };
}

test('Party Bag Builder selects correct 5/10/20 tiers and calculates savings', () => {
  const tiers = [
    { minQty: 5, discount: 10 },
    { minQty: 10, discount: 15 },
    { minQty: 20, discount: 30 },
  ];

  const at4 = computePartyBagTier(4, 2400, tiers);
  assert.equal(at4.discountPercent, 0);
  assert.equal(at4.next.minQty, 5);

  const at5 = computePartyBagTier(5, 3000, tiers);
  assert.equal(at5.discountPercent, 10);
  assert.equal(at5.discountAmount, 300);
  assert.equal(at5.next.minQty, 10);

  const at20 = computePartyBagTier(20, 12000, tiers);
  assert.equal(at20.discountPercent, 30);
  assert.equal(at20.discountAmount, 3600);
  assert.equal(at20.total, 8400);
  assert.equal(at20.next, null);
});

// ─── 4. UK dispatch countdown logic ────────────────────────────────────

function getDispatchMessage(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const day = map.weekday;
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const isWeekday = !['Sat', 'Sun'].includes(day);
  const cutoff = 16 * 60;
  const now = hour * 60 + minute;

  if (isWeekday && now < cutoff) {
    const diff = cutoff - now;
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }
  if (day === 'Fri' || day === 'Sat' || day === 'Sun') {
    return '4pm Monday';
  }
  return '4pm tomorrow';
}

test('UK dispatch countdown handles weekday before 4pm, after 4pm, and weekend', () => {
  // Wed 16 Dec 2026 13:45 UTC (= 13:45 GMT London) -> 2h 15m left
  assert.equal(getDispatchMessage(new Date('2026-12-16T13:45:00Z')), '2h 15m');
  // Wed 16 Dec 2026 16:05 UTC -> 4pm tomorrow
  assert.equal(getDispatchMessage(new Date('2026-12-16T16:05:00Z')), '4pm tomorrow');
  // Fri 18 Dec 2026 16:30 UTC -> 4pm Monday
  assert.equal(getDispatchMessage(new Date('2026-12-18T16:30:00Z')), '4pm Monday');
  // Sun 20 Dec 2026 10:00 UTC -> 4pm Monday
  assert.equal(getDispatchMessage(new Date('2026-12-20T10:00:00Z')), '4pm Monday');
});
