document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('section[is="gift-finder"]').forEach((root) => {
    initGiftFinder(root);
  });
});

function matchesAgeBucket(ageRaw, bucket) {
  if (bucket === 'all') { return true; }
  const target = Number(bucket);
  if (!ageRaw) { return false; }

  const rangeMatch = ageRaw.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (rangeMatch) {
    const min = Number(rangeMatch[1]);
    const max = Number(rangeMatch[2]);
    return target >= min && target <= max;
  }

  const plusMatch = ageRaw.match(/(\d+)/);
  if (plusMatch) {
    const min = Number(plusMatch[1]);
    if (bucket === '3') { return min <= 3; }
    if (bucket === '4') { return min <= 5; }
    if (bucket === '6') { return min <= 7; }
    return min >= 6;
  }

  return false;
}

function matchesBudget(priceCents, budget) {
  if (budget === 'all') { return true; }
  if (budget === 'under-10') { return priceCents < 1000; }
  if (budget === '10-15') { return priceCents >= 1000 && priceCents <= 1500; }
  if (budget === '15-plus') { return priceCents > 1500; }
  return true;
}

function initGiftFinder(root) {
  const maxResults = Number(root.dataset.maxResults) || 8;
  const cards = Array.from(root.querySelectorAll('[data-finder-card]'));
  const countEl = root.querySelector('[data-finder-count]');
  const emptyEl = root.querySelector('[data-finder-empty]');
  const resetBtns = root.querySelectorAll('[data-finder-reset]');

  const state = { age: 'all', theme: 'all', budget: 'all' };

  cards.forEach((card) => {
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

  function applyFilters() {
    let totalMatches = 0;
    let shown = 0;

    cards.forEach((card) => {
      const price = Number(card.dataset.price) || 0;
      const age = card.dataset.age || '';
      const cols = (card.dataset.collections || '').split(',').filter(Boolean);

      const ageOk = matchesAgeBucket(age, state.age);
      const themeOk = state.theme === 'all' || cols.includes(state.theme);
      const budgetOk = matchesBudget(price, state.budget);
      const match = ageOk && themeOk && budgetOk;

      if (match) {
        totalMatches += 1;
        const visible = shown < maxResults;
        card.hidden = !visible;
        if (visible) { shown += 1; }
      } else {
        card.hidden = true;
      }
    });

    const hasActiveFilter = state.age !== 'all' || state.theme !== 'all' || state.budget !== 'all';
    resetBtns.forEach((btn) => {
      if (btn.classList.contains('gift-finder__reset')) {
        btn.hidden = !hasActiveFilter;
      }
    });

    if (emptyEl) {
      emptyEl.hidden = totalMatches > 0;
    }

    if (countEl) {
      if (totalMatches === 0) {
        countEl.textContent = '0 matching playsets';
      } else if (totalMatches > shown) {
        countEl.textContent = `Showing ${shown} of ${totalMatches} matching playsets`;
      } else {
        countEl.textContent = `${totalMatches} matching ${totalMatches === 1 ? 'playset' : 'playsets'}`;
      }
    }
  }

  root.querySelectorAll('[data-filter-group]').forEach((groupEl) => {
    const group = groupEl.dataset.filterGroup;
    groupEl.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-filter-value]');
      if (!pill) { return; }
      state[group] = pill.dataset.filterValue;
      groupEl.querySelectorAll('[data-filter-value]').forEach((btn) => {
        const active = btn === pill;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  });

  resetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.age = 'all';
      state.theme = 'all';
      state.budget = 'all';
      root.querySelectorAll('[data-filter-group]').forEach((groupEl) => {
        groupEl.querySelectorAll('[data-filter-value]').forEach((pill) => {
          const active = pill.dataset.filterValue === 'all';
          pill.classList.toggle('is-active', active);
          pill.setAttribute('aria-pressed', String(active));
        });
      });
      applyFilters();
    });
  });

  applyFilters();
}
