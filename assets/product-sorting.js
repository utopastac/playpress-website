document.addEventListener('DOMContentLoaded', function() {
  const sortSelect = document.getElementById('sort-by');
  const productPromos = document.querySelector('.product-promos-container');
  const productGrid = productPromos?.querySelector('.product-grid');
  
  if (!productPromos || !productGrid) {
    return;
  }
  
  // Normalise raw metafield age values (e.g. "5+", "6-10", "7-11") into canonical age categories: 3+, 4+, 6+, 8+
  function normalizeAgeRange(raw) {
    if (!raw) { return ''; }
    const match = raw.toString().match(/(\d+)/);
    if (!match) { return ''; }
    const num = parseInt(match[1], 10);
    if (num <= 3) { return '3+'; }
    if (num <= 5) { return '4+'; }
    if (num <= 7) { return '6+'; }
    return '8+';
  }

  // Store all products in memory
  const allProducts = Array.from(productGrid.children).map((product, index) => ({
    element: product,
    title: product.querySelector('.product-title')?.textContent?.toLowerCase() || '',
    price: parseFloat(product.querySelector('.product-price')?.dataset.price || '0'),
    date: new Date(product.dataset.date || '1970-01-01'),
    collections: (product.dataset.collections || '').split(',').filter(c => c),
    ageRange: normalizeAgeRange(product.dataset.ageRange || ''),
    isNew: product.dataset.isNew === 'true',
    awardWinning: product.dataset.awardWinning === 'true',
    travelSized: product.dataset.travelSized === 'true',
    pieces: product.dataset.pieces ? parseInt(product.dataset.pieces, 10) : null,
    originalIndex: index
  }));

  // Collect all unique collection handles for debugging
  const allCollectionHandles = new Set();
  allProducts.forEach(product => {
    product.collections.forEach(handle => {
      if (handle) allCollectionHandles.add(handle);
    });
  });
  //console.log('All collection handles:', Array.from(allCollectionHandles).sort().join(', '));

  // Get filter elements (works for both modal and sidebar)
  const collectionCheckboxes = document.querySelectorAll('input[name="collection-filter"]');
  const priceCheckboxes = document.querySelectorAll('input[name="price-range"]');
  const ageRangeCheckboxes = document.querySelectorAll('input[name="age-range"]');
  const piecesCheckboxes = document.querySelectorAll('input[name="pieces-range"]');
  const newOnlyCheckboxes = document.querySelectorAll('input[name="new-only"]');
  const awardCheckboxes = document.querySelectorAll('input[name="award-winning"]');
  const travelCheckboxes = document.querySelectorAll('input[name="travel-sized"]');
  const keywordInputs = document.querySelectorAll('input[name="keyword-filter"]');

  function getKeywordQuery() {
    for (const input of keywordInputs) {
      const val = input.value.trim().toLowerCase();
      if (val) { return val; }
    }
    return '';
  }

  function getCheckedValues(inputs) {
    const values = new Set();
    Array.from(inputs).forEach(input => {
      if (input.checked) {
        values.add(input.value);
      }
    });
    return Array.from(values);
  }

  function getUniqueFilterInputs(inputs) {
    const seen = new Set();
    return Array.from(inputs).filter(input => {
      if (seen.has(input.value)) {
        return false;
      }
      seen.add(input.value);
      return true;
    });
  }

  function isNewOnlyActive() {
    return Array.from(newOnlyCheckboxes).some(checkbox => checkbox.checked);
  }

  function isAwardActive() {
    return Array.from(awardCheckboxes).some(checkbox => checkbox.checked);
  }

  function isTravelActive() {
    return Array.from(travelCheckboxes).some(checkbox => checkbox.checked);
  }

  function syncCheckboxGroup(inputs, sourceCheckbox, matchByValue = false) {
    inputs.forEach(checkbox => {
      if (checkbox !== sourceCheckbox && (!matchByValue || checkbox.value === sourceCheckbox.value)) {
        checkbox.checked = sourceCheckbox.checked;
      }
    });
  }

  function syncCollectionCheckboxes(sourceCheckbox) {
    collectionCheckboxes.forEach(checkbox => {
      if (checkbox !== sourceCheckbox && checkbox.value === sourceCheckbox.value) {
        checkbox.checked = sourceCheckbox.checked;
      }
    });
  }

  // Get modal and sidebar elements
  const filterModal = document.getElementById('filter-modal');
  const filterSidebar = document.getElementById('filter-sidebar');
  const productGridWrapper = document.querySelector('.product-grid-wrapper');
  const filterToggle = document.getElementById('filter-toggle');
  const filterClose = document.getElementById('filter-modal-close');
  const filterApply = document.getElementById('filter-modal-apply');
  const viewToggleButtons = document.querySelectorAll('.view-toggle-button');
  let currentView = 'standard';

  function setProductView(view) {
    currentView = view === 'large' ? 'large' : 'standard';
    productPromos.classList.toggle('is-view-large', currentView === 'large');
    viewToggleButtons.forEach(btn => {
      const isActive = btn.dataset.view === currentView;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  viewToggleButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view === currentView) { return; }
      setProductView(btn.dataset.view);
      syncUrlQueryFromFilters();
    });
  });
  
  // Check if we're on a large screen
  function isLargeScreen() {
    return window.matchMedia('(min-width: 1080px)').matches;
  }

  const filterClearButtons = document.querySelectorAll('.filter-clear-button');

  function hasActiveFilters() {
    if (getCheckedValues(collectionCheckboxes).length > 0) {
      return true;
    }

    if (Array.from(priceCheckboxes).some(checkbox => checkbox.checked)) {
      return true;
    }

    if (Array.from(ageRangeCheckboxes).some(checkbox => checkbox.checked)) {
      return true;
    }

    if (Array.from(piecesCheckboxes).some(checkbox => checkbox.checked)) {
      return true;
    }

    if (isNewOnlyActive() || isAwardActive() || isTravelActive() || getKeywordQuery()) {
      return true;
    }

    return false;
  }

  function clearFilters() {
    keywordInputs.forEach(input => {
      input.value = '';
    });
    collectionCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    priceCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    ageRangeCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    piecesCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    newOnlyCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    awardCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    travelCheckboxes.forEach(checkbox => {
      checkbox.checked = false;
    });

    updateDisplay();
  }

  function updateClearFiltersVisibility() {
    const active = hasActiveFilters();

    document.querySelectorAll('.filter-clear-group, .filter-header-clear').forEach(container => {
      container.classList.toggle('is-active', active);
    });
  }

  function matchesPiecesRange(pieces, range) {
    if (pieces === null || Number.isNaN(pieces)) {
      return false;
    }
    if (range === 'under-25') return pieces < 25;
    if (range === '25-50') return pieces >= 25 && pieces <= 50;
    if (range === '50-plus') return pieces > 50;
    return false;
  }

  function matchesFilters(product, filters) {
    if (filters.collections && filters.collections.length > 0) {
      const matchesCollection = filters.collections.some(collectionHandle =>
        product.collections.includes(collectionHandle)
      );
      if (!matchesCollection) {
        return false;
      }
    }

    if (filters.prices && filters.prices.length > 0) {
      const matchesPrice = filters.prices.some(priceThreshold => product.price < priceThreshold);
      if (!matchesPrice) {
        return false;
      }
    }

    if (filters.ageRanges && filters.ageRanges.length > 0) {
      if (!product.ageRange || !filters.ageRanges.includes(product.ageRange)) {
        return false;
      }
    }

    if (filters.piecesRanges && filters.piecesRanges.length > 0) {
      const matchesPieces = filters.piecesRanges.some(range => matchesPiecesRange(product.pieces, range));
      if (!matchesPieces) {
        return false;
      }
    }

    if (filters.newOnly && !product.isNew) {
      return false;
    }

    if (filters.awardWinning && !product.awardWinning) {
      return false;
    }

    if (filters.travelSized && !product.travelSized) {
      return false;
    }

    if (filters.keyword) {
      const matchesTitle = product.title.includes(filters.keyword);
      const matchesCollection = product.collections.some(c => c.includes(filters.keyword));
      if (!matchesTitle && !matchesCollection) {
        return false;
      }
    }

    return true;
  }

  function getCurrentFilters() {
    return {
      collections: getCheckedValues(collectionCheckboxes),
      prices: getCheckedValues(priceCheckboxes).map(value => parseFloat(value)),
      ageRanges: getCheckedValues(ageRangeCheckboxes),
      piecesRanges: getCheckedValues(piecesCheckboxes),
      newOnly: isNewOnlyActive(),
      awardWinning: isAwardActive(),
      travelSized: isTravelActive(),
      keyword: getKeywordQuery()
    };
  }

  // Function to apply filters
  function applyFilters(products) {
    const current = getCurrentFilters();
    return products.filter(product => matchesFilters(product, current));
  }

  // Function to apply sorting
  function applySorting(products, sortBy) {
    if (!sortBy) {
      return products;
    }

    return [...products].sort((a, b) => {
      switch(sortBy) {
        case 'featured':
          return a.originalIndex - b.originalIndex;
        case 'title-ascending':
          return a.title.localeCompare(b.title);
        case 'title-descending':
          return b.title.localeCompare(a.title);
        case 'price-ascending':
          return a.price - b.price;
        case 'price-descending':
          return b.price - a.price;
        case 'created-descending':
          return b.date - a.date;
        case 'created-ascending':
          return a.date - b.date;
        default:
          return 0;
      }
    });
  }

  // Function to check if a filter combination would result in any products
  function wouldHaveResults(testFilters) {
    return allProducts.some(product => matchesFilters(product, testFilters));
  }

  // Function to count results for a filter option
  function countResultsForFilter(testFilters) {
    return allProducts.filter(product => matchesFilters(product, testFilters)).length;
  }

  // Function to update filter counts
  function updateFilterCounts() {
    const current = getCurrentFilters();

    getUniqueFilterInputs(collectionCheckboxes).forEach(checkbox => {
      const collectionHandle = checkbox.value;
      const count = countResultsForFilter({ ...current, collections: [collectionHandle] });
      document.querySelectorAll(`.filter-count[data-collection-handle="${collectionHandle}"]`).forEach(el => {
        el.textContent = `${count}`;
      });
    });

    getUniqueFilterInputs(priceCheckboxes).forEach(checkbox => {
      const priceValue = parseFloat(checkbox.value);
      const count = countResultsForFilter({ ...current, prices: [priceValue] });
      document.querySelectorAll(`.filter-count[data-price-value="${priceValue}"]`).forEach(el => {
        el.textContent = `${count}`;
      });
    });

    getUniqueFilterInputs(ageRangeCheckboxes).forEach(checkbox => {
      const ageRangeValue = checkbox.value;
      const count = countResultsForFilter({ ...current, ageRanges: [ageRangeValue] });
      document.querySelectorAll(`.filter-count[data-age-range="${ageRangeValue}"]`).forEach(el => {
        el.textContent = `${count}`;
      });
    });

    getUniqueFilterInputs(piecesCheckboxes).forEach(checkbox => {
      const piecesValue = checkbox.value;
      const count = countResultsForFilter({ ...current, piecesRanges: [piecesValue] });
      document.querySelectorAll(`.filter-count[data-pieces-value="${piecesValue}"]`).forEach(el => {
        el.textContent = `${count}`;
      });
    });

    document.querySelectorAll('.filter-count[data-filter-new]').forEach(el => {
      const count = countResultsForFilter({ ...current, newOnly: true });
      el.textContent = `${count}`;
    });

    document.querySelectorAll('.filter-count[data-filter-award]').forEach(el => {
      const count = countResultsForFilter({ ...current, awardWinning: true });
      el.textContent = `${count}`;
    });

    document.querySelectorAll('.filter-count[data-filter-travel]').forEach(el => {
      const count = countResultsForFilter({ ...current, travelSized: true });
      el.textContent = `${count}`;
    });
  }

  // Function to update disabled state of filter options
  function updateFilterAvailability() {
    const current = getCurrentFilters();

    getUniqueFilterInputs(collectionCheckboxes).forEach(checkbox => {
      const disabled = !checkbox.checked && !wouldHaveResults({
        ...current,
        collections: [...current.collections, checkbox.value]
      });
      collectionCheckboxes.forEach(synced => {
        if (synced.value === checkbox.value) {
          synced.disabled = disabled;
        }
      });
    });

    getUniqueFilterInputs(priceCheckboxes).forEach(checkbox => {
      const testPrice = parseFloat(checkbox.value);
      const disabled = !checkbox.checked && !wouldHaveResults({
        ...current,
        prices: [...current.prices, testPrice]
      });
      priceCheckboxes.forEach(synced => {
        if (synced.value === checkbox.value) {
          synced.disabled = disabled;
        }
      });
    });

    getUniqueFilterInputs(ageRangeCheckboxes).forEach(checkbox => {
      const disabled = !checkbox.checked && !wouldHaveResults({
        ...current,
        ageRanges: [...current.ageRanges, checkbox.value]
      });
      ageRangeCheckboxes.forEach(synced => {
        if (synced.value === checkbox.value) {
          synced.disabled = disabled;
        }
      });
    });

    getUniqueFilterInputs(piecesCheckboxes).forEach(checkbox => {
      const disabled = !checkbox.checked && !wouldHaveResults({
        ...current,
        piecesRanges: [...current.piecesRanges, checkbox.value]
      });
      piecesCheckboxes.forEach(synced => {
        if (synced.value === checkbox.value) {
          synced.disabled = disabled;
        }
      });
    });

    newOnlyCheckboxes.forEach(checkbox => {
      checkbox.disabled = !checkbox.checked && !wouldHaveResults({ ...current, newOnly: true });
    });

    awardCheckboxes.forEach(checkbox => {
      checkbox.disabled = !checkbox.checked && !wouldHaveResults({ ...current, awardWinning: true });
    });

    travelCheckboxes.forEach(checkbox => {
      checkbox.disabled = !checkbox.checked && !wouldHaveResults({ ...current, travelSized: true });
    });
  }

  // Function to update display
  function syncUrlQueryFromFilters() {
    const params = new URLSearchParams();
    const current = getCurrentFilters();

    if (current.collections.length) { params.set('collection', current.collections.join(',')); }
    if (current.prices.length) { params.set('price', current.prices.join(',')); }
    if (current.ageRanges.length) { params.set('age', current.ageRanges.join(',')); }
    if (current.piecesRanges.length) { params.set('pieces', current.piecesRanges.join(',')); }
    if (current.newOnly) { params.set('new', 'true'); }
    if (current.awardWinning) { params.set('award', 'true'); }
    if (current.travelSized) { params.set('travel', 'true'); }
    if (current.keyword) { params.set('q', current.keyword); }

    const sortBy = sortSelect ? sortSelect.value : 'featured';
    if (sortBy && sortBy !== 'featured') { params.set('sort', sortBy); }
    if (currentView === 'large') { params.set('view', 'large'); }

    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }

  function updateDisplay() {
    const sortBy = sortSelect ? sortSelect.value : 'featured';

    updateClearFiltersVisibility();
    syncUrlQueryFromFilters();
    
    // Apply filters first
    let filteredProducts = applyFilters(allProducts);

    if (filterApply) {
      filterApply.textContent = `Apply filters (${filteredProducts.length})`;
    }
    
    // Update filter availability and counts before displaying
    updateFilterAvailability();
    updateFilterCounts();
    
    // Then apply sorting
    const sortedProducts = applySorting(filteredProducts, sortBy);

    // Create a set of filtered product elements for quick lookup
    const filteredElementSet = new Set(sortedProducts.map(p => p.element));
    
    // Batch all DOM operations in a single frame
    requestAnimationFrame(() => {
      // Step 1: Update visibility of all products
      allProducts.forEach(product => {
        const element = product.element;
        const shouldBeVisible = filteredElementSet.has(element);
        
        if (shouldBeVisible) {
          // Show product
          if (element.style.display === 'none') {
            element.style.display = '';
            // Use requestAnimationFrame for opacity to ensure display is set first
            requestAnimationFrame(() => {
              element.style.opacity = '1';
              element.style.visibility = 'visible';
            });
          } else {
            element.style.opacity = '1';
            element.style.visibility = 'visible';
          }
        } else {
          // Hide product
          element.style.opacity = '0';
          element.style.visibility = 'hidden';
        }
      });
      
      // Step 2: Reorder products efficiently - only if order changed
      const sortedElements = sortedProducts.map(p => p.element);
      const currentVisible = Array.from(productGrid.children).filter(child => 
        filteredElementSet.has(child) && child.style.opacity !== '0'
      );
      
      // Check if reordering is needed by comparing visible products
      const needsReorder = currentVisible.length !== sortedElements.length ||
        currentVisible.some((child, index) => child !== sortedElements[index]);
      
      if (needsReorder) {
        // Use DocumentFragment for efficient batch reordering
        const fragment = document.createDocumentFragment();
        
        // Add sorted visible products to fragment
        sortedElements.forEach(element => {
          if (filteredElementSet.has(element)) {
            fragment.appendChild(element);
          }
        });
        
        // Remove visible products from grid
        currentVisible.forEach(element => {
          if (element.parentNode === productGrid) {
            productGrid.removeChild(element);
          }
        });
        
        // Insert sorted products at the beginning
        const firstChild = productGrid.firstChild;
        if (firstChild) {
          productGrid.insertBefore(fragment, firstChild);
        } else {
          productGrid.appendChild(fragment);
        }
      }

      // Step 3: Hide products that should be hidden (after a delay for smooth transition)
      setTimeout(() => {
        allProducts.forEach(product => {
          if (!filteredElementSet.has(product.element) && 
              product.element.style.opacity === '0') {
            product.element.style.display = 'none';
          }
        });
      }, 200);

    // Remove loading state
    productPromos.classList.remove('loading');
    updateClearFiltersVisibility();
  });
  }

  // Custom dropdown for sorting
  const sortToggle = document.getElementById('sort-toggle');
  const sortDropdown = document.getElementById('sort-dropdown');
  const sortSelected = document.getElementById('sort-selected');
  const sortOptions = document.querySelectorAll('.sort-option');

  // Map sort values to display text
  const sortLabels = {
    'featured': 'Featured',
    'created-descending': 'Newest',
    'price-ascending': 'Price: Low to High',
    'price-descending': 'Price: High to Low',
    'title-ascending': 'Alphabetical: A-Z',
    'title-descending': 'Alphabetical: Z-A'
  };

  // Function to update sort display
  function updateSortDisplay(value) {
    if (sortSelected) {
      sortSelected.textContent = sortLabels[value] || 'Featured';
    }
    if (sortSelect) {
      sortSelect.value = value;
    }
    // Update active state
    sortOptions.forEach(option => {
      if (option.dataset.value === value) {
        option.setAttribute('aria-selected', 'true');
      } else {
        option.setAttribute('aria-selected', 'false');
      }
    });
  }

  // Toggle dropdown
  if (sortToggle && sortDropdown) {
    sortToggle.addEventListener('click', function(e) {
      e.stopPropagation();
      const isOpen = sortDropdown.classList.toggle('open');
      sortToggle.setAttribute('aria-expanded', isOpen);
    });

    // Handle option selection
    sortOptions.forEach(option => {
      option.addEventListener('click', function(e) {
        e.stopPropagation();
        const value = this.dataset.value;
        updateSortDisplay(value);
        sortDropdown.classList.remove('open');
        if (sortToggle) {
          sortToggle.setAttribute('aria-expanded', 'false');
        }
        updateDisplay();
      });
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', function(e) {
      if (sortDropdown && !sortDropdown.contains(e.target) && !sortToggle.contains(e.target)) {
        sortDropdown.classList.remove('open');
        sortToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Close dropdown on Escape key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && sortDropdown && sortDropdown.classList.contains('open')) {
        sortDropdown.classList.remove('open');
        sortToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Set up event listeners for sorting (hidden select for compatibility)
  if (sortSelect) {
    sortSelect.addEventListener('change', updateDisplay);
    // Set initial sort to featured
    sortSelect.value = 'featured';
    updateSortDisplay('featured');
  }

  if (collectionCheckboxes.length > 0) {
    collectionCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', function() {
        syncCollectionCheckboxes(this);
        updateDisplay();
      });
    });
  }

  if (priceCheckboxes.length > 0) {
    priceCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', updateDisplay);
    });
  }

  // Function to extract numeric value from age range (e.g., "3-5" -> 3, "6-8" -> 6, "9+" -> 9)
  function getAgeRangeNumericValue(ageRange) {
    if (!ageRange) return 999; // Put empty/invalid at end
    const match = ageRange.toString().match(/^(\d+)/);
    return match ? parseInt(match[1], 10) : 999;
  }

  // Function to sort age range checkboxes numerically
  function sortAgeRangeCheckboxes() {
    const ageRangeContainers = document.querySelectorAll('.age-range-checkboxes');
    
    ageRangeContainers.forEach(container => {
      const items = Array.from(container.querySelectorAll('.age-range-checkbox-item'));
      
      // Sort items by extracting the first number from the age range value
      items.sort((a, b) => {
        const checkboxA = a.querySelector('input[name="age-range"]');
        const checkboxB = b.querySelector('input[name="age-range"]');
        if (!checkboxA || !checkboxB) return 0;
        
        const valueA = getAgeRangeNumericValue(checkboxA.value);
        const valueB = getAgeRangeNumericValue(checkboxB.value);
        
        return valueA - valueB;
      });
      
      // Reorder DOM elements
      items.forEach(item => container.appendChild(item));
    });
  }

  // Sort age range checkboxes on page load
  sortAgeRangeCheckboxes();

  // Set up event listeners for age range checkboxes
  if (ageRangeCheckboxes && ageRangeCheckboxes.length > 0) {
    ageRangeCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', updateDisplay);
    });
  }

  if (newOnlyCheckboxes.length > 0) {
    newOnlyCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', function() {
        syncCheckboxGroup(newOnlyCheckboxes, this);
        updateDisplay();
      });
    });
  }

  if (awardCheckboxes.length > 0) {
    awardCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', function() {
        syncCheckboxGroup(awardCheckboxes, this);
        updateDisplay();
      });
    });
  }

  if (travelCheckboxes.length > 0) {
    travelCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', function() {
        syncCheckboxGroup(travelCheckboxes, this);
        updateDisplay();
      });
    });
  }

  if (piecesCheckboxes.length > 0) {
    piecesCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', function() {
        syncCheckboxGroup(piecesCheckboxes, this, true);
        updateDisplay();
      });
    });
  }

  function updateFilterToggleLabel() {
    if (!filterToggle) {
      return;
    }
    if (isLargeScreen() && filterSidebar && productGridWrapper) {
      const hidden = productGridWrapper.classList.contains('filters-hidden');
      filterToggle.textContent = hidden ? 'Show filters' : 'Hide filters';
      filterToggle.setAttribute('aria-expanded', String(!hidden));
    } else {
      filterToggle.textContent = 'Filters';
      filterToggle.removeAttribute('aria-expanded');
    }
  }

  // Modal toggle on mobile, sidebar collapse on desktop
  function toggleFilters() {
    if (isLargeScreen() && filterSidebar && productGridWrapper) {
      productGridWrapper.classList.toggle('filters-hidden');
      updateFilterToggleLabel();
      return;
    }

    if (filterModal) {
      const isVisible = filterModal.classList.contains('is-visible');

      if (isVisible) {
        hideFilterModal();
      } else {
        showFilterModal();
      }
    }
  }

  function hideFilterModal() {
    if (!filterModal) {
      return;
    }
    filterModal.classList.remove('is-visible');
    document.body.style.overflow = '';
    window.setTimeout(function() {
      if (!filterModal.classList.contains('is-visible')) {
        filterModal.style.display = 'none';
      }
    }, 300);
  }

  function showFilterModal() {
    if (!filterModal || isLargeScreen()) {
      return;
    }
    filterModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(function() {
      window.requestAnimationFrame(function() {
        filterModal.classList.add('is-visible');
      });
    });
  }

  if (filterToggle) {
    filterToggle.addEventListener('click', toggleFilters);
    updateFilterToggleLabel();
  }
  
  // Handle window resize to show/hide sidebar appropriately
  window.addEventListener('resize', function() {
    if (isLargeScreen() && filterSidebar) {
      // On large screens, ensure sidebar is visible (unless user collapsed it)
      filterSidebar.style.display = '';
      if (filterModal) {
        filterModal.classList.remove('is-visible');
        filterModal.style.display = 'none';
        document.body.style.overflow = '';
      }
    } else if (filterSidebar) {
      // On small screens, hide sidebar
      filterSidebar.style.display = 'none';
    }
    updateFilterToggleLabel();
  });

  if (filterClose) {
    filterClose.addEventListener('click', hideFilterModal);
  }

  if (filterApply) {
    filterApply.addEventListener('click', function() {
      hideFilterModal();
      updateDisplay();
    });
  }

  filterClearButtons.forEach(button => {
    button.addEventListener('click', clearFilters);
  });

  // Close modal when clicking outside (on backdrop)
  if (filterModal) {
    filterModal.addEventListener('click', function(e) {
      if (e.target === filterModal) {
        hideFilterModal();
      }
    });
  }

  // Close modal on Escape key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && filterModal && filterModal.classList.contains('is-visible')) {
      hideFilterModal();
    }
  });

  function applyUrlQueryFilters() {
    const params = new URLSearchParams(window.location.search);
    if (!params.toString()) { return; }

    function checkMatching(inputs, values) {
      if (!values.length) { return; }
      const wanted = new Set(values.map(v => v.trim().toLowerCase()).filter(Boolean));
      inputs.forEach(input => {
        if (wanted.has(input.value.trim().toLowerCase())) {
          input.checked = true;
          input.closest('details')?.setAttribute('open', '');
        }
      });
    }

    function splitParam(name) {
      return params.getAll(name).flatMap(v => v.split(','));
    }

    checkMatching(collectionCheckboxes, [...splitParam('collection'), ...splitParam('collections')]);
    checkMatching(priceCheckboxes, splitParam('price'));
    checkMatching(
      ageRangeCheckboxes,
      [...splitParam('age'), ...splitParam('age-range')].map(normalizeAgeRange).filter(Boolean),
    );
    checkMatching(piecesCheckboxes, splitParam('pieces'));

    if (params.get('new') === 'true' || params.get('new') === '1') {
      newOnlyCheckboxes.forEach(cb => { cb.checked = true; });
    }
    if (params.get('award') === 'true' || params.get('award') === '1') {
      awardCheckboxes.forEach(cb => { cb.checked = true; });
    }
    if (params.get('travel') === 'true' || params.get('travel') === '1') {
      travelCheckboxes.forEach(cb => { cb.checked = true; });
    }

    const qParam = params.get('q');
    if (qParam) {
      keywordInputs.forEach(input => { input.value = qParam; });
    }

    const sortParam = params.get('sort');
    if (sortParam && sortSelect && Array.from(sortSelect.options).some(o => o.value === sortParam)) {
      sortSelect.value = sortParam;
    }

    const viewParam = params.get('view');
    if (viewParam === 'large') {
      setProductView('large');
    }
  }

  keywordInputs.forEach(input => {
    input.addEventListener('input', () => {
      keywordInputs.forEach(other => {
        if (other !== input) { other.value = input.value; }
      });
      updateDisplay();
    });
  });

  // Apply URL query pre-filters and run initial display update
  applyUrlQueryFilters();
  updateDisplay();
});