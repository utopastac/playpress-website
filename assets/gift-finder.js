document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('section[is="gift-finder"]').forEach((root) => {
    initGiftFinder(root);
  });
});

function matchesAgeBucket(ageRaw, cols, bucket) {
  if (bucket === 'all') { return true; }
  const age = Number(bucket);
  if (!age) { return true; }

  if (ageRaw) {
    const rangeMatch = ageRaw.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (rangeMatch) {
      const min = Number(rangeMatch[1]);
      const max = Number(rangeMatch[2]);
      return age === 8 ? max >= 8 : (age >= min && age <= max);
    }

    const plusMatch = ageRaw.match(/(\d+)/);
    if (plusMatch) {
      const min = Number(plusMatch[1]);
      if (age === 8) { return min >= 6; }
      return min <= age && (age - min) <= 2;
    }
  }

  const fallbackCols = {
    3: ['3'],
    4: ['3', '4-5'],
    5: ['4-5'],
    6: ['ages-6-8'],
    7: ['ages-6-8'],
    8: ['ages-6-8', '8'],
  };
  return (fallbackCols[age] || []).some((handle) => cols.includes(handle));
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

  function cardMatches(card, filters) {
    const price = Number(card.dataset.price) || 0;
    const age = card.dataset.age || '';
    const cols = (card.dataset.collections || '').split(',').filter(Boolean);

    const ageOk = matchesAgeBucket(age, cols, filters.age);
    const themeOk = filters.theme === 'all' || cols.includes(filters.theme);
    const budgetOk = matchesBudget(price, filters.budget);
    return ageOk && themeOk && budgetOk;
  }

  function updatePillAvailability() {
    root.querySelectorAll('[data-filter-group]').forEach((groupEl) => {
      const group = groupEl.dataset.filterGroup;
      groupEl.querySelectorAll('[data-filter-value]').forEach((pill) => {
        const value = pill.dataset.filterValue;
        if (value === 'all' || state[group] === value) {
          pill.disabled = false;
          return;
        }
        const candidate = { ...state, [group]: value };
        const hasMatch = cards.some((card) => cardMatches(card, candidate));
        pill.disabled = !hasMatch;
      });
    });
  }

  function applyFilters() {
    let totalMatches = 0;
    let shown = 0;
    const hasActiveFilter = state.age !== 'all' || state.theme !== 'all' || state.budget !== 'all';

    cards.forEach((card) => {
      const match = cardMatches(card, state);

      if (match) {
        totalMatches += 1;
        const visible = shown < maxResults;
        card.hidden = !visible;
        card.classList.toggle('is-featured', visible && shown === 0 && hasActiveFilter);
        if (visible) { shown += 1; }
      } else {
        card.hidden = true;
        card.classList.remove('is-featured');
      }
    });

    updatePillAvailability();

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
      if (!pill || pill.disabled) { return; }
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

  root.addEventListener('click', (e) => {
    const thumb = e.target.closest('[data-finder-thumb]');
    if (!thumb) { return; }
    e.preventDefault();
    const card = thumb.closest('[data-finder-card]');
    const mainImg = card?.querySelector('[data-finder-main-img]');
    if (!mainImg) { return; }
    mainImg.src = thumb.dataset.finderThumb;
    mainImg.removeAttribute('srcset');
    if (thumb.dataset.finderThumbAlt) {
      mainImg.alt = thumb.dataset.finderThumbAlt;
    }
    card.querySelectorAll('[data-finder-thumb]').forEach((btn) => {
      btn.classList.toggle('is-active', btn === thumb);
    });
  });

  applyFilters();
}
