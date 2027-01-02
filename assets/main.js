function formatMoney(cents, format) {
  if (typeof cents === 'string') { cents = cents.replace('.', ''); }

  const placeholderRegex = /\{\{\s*(\w+)\s*\}\}/;
  const formatString = format || '';
  const match = formatString.match(placeholderRegex);
  if (!match) { return formatString; }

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

  return formatString.replace(placeholderRegex, value);
}

window.formatMoney = formatMoney;

document.addEventListener('mouseover', (e) => {
  const card = e.target.closest('[is="product-promo"], [is="product-carousel-item"]');
  const img2 = card?.querySelector('img.image-2');
  if (!img2 || img2.classList.contains('is-loaded')) { return; }
  if (img2.complete && img2.naturalWidth > 0) {
    img2.classList.add('is-loaded');
  } else {
    img2.addEventListener('load', () => img2.classList.add('is-loaded'), { once: true });
  }
});

(() => {
  const SHOW_DELAY_MS = 120;
  const GAP_PX = 8;
  const EDGE_PX = 8;
  const ARROW_INSET_PX = 10;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

  let tooltipEl = null;
  let activeTrigger = null;
  let showTimer = null;

  function ensureTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.className = 'ui-tooltip';
      tooltipEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function positionTooltip(trigger) {
    const tip = ensureTooltip();
    tip.style.top = '0px';
    tip.style.left = '0px';
    const triggerRect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();

    const fitsAbove = triggerRect.top - tipRect.height - GAP_PX >= EDGE_PX;
    const placement = fitsAbove ? 'top' : 'bottom';
    tip.dataset.placement = placement;

    const top = placement === 'top'
      ? triggerRect.top - tipRect.height - GAP_PX
      : triggerRect.bottom + GAP_PX;

    const triggerCenterX = triggerRect.left + triggerRect.width / 2;
    const rawLeft = triggerCenterX - tipRect.width / 2;
    const maxLeft = Math.max(EDGE_PX, window.innerWidth - tipRect.width - EDGE_PX);
    const left = Math.max(EDGE_PX, Math.min(rawLeft, maxLeft));

    const maxArrowX = Math.max(ARROW_INSET_PX, tipRect.width - ARROW_INSET_PX);
    const arrowX = Math.max(ARROW_INSET_PX, Math.min(triggerCenterX - left, maxArrowX));

    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.setProperty('--tooltip-arrow-x', `${Math.round(arrowX)}px`);
  }

  function showTooltip(trigger) {
    const text = trigger.getAttribute('data-tooltip');
    if (!text) { return; }

    activeTrigger = trigger;
    const tip = ensureTooltip();
    tip.textContent = text;
    positionTooltip(trigger);
    tip.getBoundingClientRect();
    tip.classList.add('is-visible');
  }

  function scheduleShow(trigger, delay) {
    clearTimeout(showTimer);
    if (trigger === activeTrigger) { return; }
    if (delay <= 0) {
      showTooltip(trigger);
      return;
    }
    showTimer = setTimeout(() => {
      showTooltip(trigger);
    }, delay);
  }

  function hideTooltip() {
    clearTimeout(showTimer);
    showTimer = null;
    activeTrigger = null;
    tooltipEl?.classList.remove('is-visible');
  }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || !canHover.matches) { return; }
    const trigger = e.target.closest('[data-tooltip]');
    if (!trigger) { return; }
    if (trigger.contains(e.relatedTarget)) { return; }
    scheduleShow(trigger, SHOW_DELAY_MS);
  });

  document.addEventListener('pointerout', (e) => {
    const trigger = e.target.closest('[data-tooltip]');
    if (!trigger) { return; }
    if (trigger.contains(e.relatedTarget)) { return; }
    hideTooltip();
  });

  document.addEventListener('focusin', (e) => {
    const trigger = e.target.closest('[data-tooltip]');
    if (!trigger || !trigger.matches(':focus-visible')) { return; }
    scheduleShow(trigger, 0);
  });

  document.addEventListener('focusout', (e) => {
    if (e.target.closest('[data-tooltip]')) {
      hideTooltip();
    }
  });

  document.addEventListener('pointerdown', hideTooltip);
  document.addEventListener('click', hideTooltip);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hideTooltip();
    }
  });
  window.addEventListener('scroll', hideTooltip, { capture: true, passive: true });
  window.addEventListener('resize', hideTooltip, { passive: true });
})();

(() => {
  const FORM_ID = 'footer-newsletter-form';
  const SCROLL_KEY = 'pp_footer_newsletter_submitted_at';
  const MAX_AGE_MS = 60_000;

  function readTimestamp() {
    try {
      return Number(window.sessionStorage.getItem(SCROLL_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  function clearTimestamp() {
    try {
      window.sessionStorage.removeItem(SCROLL_KEY);
    } catch { /* ignore storage errors */ }
  }

  function markSubmitted() {
    try {
      window.sessionStorage.setItem(SCROLL_KEY, String(Date.now()));
    } catch { /* ignore storage errors */ }
  }

  const submittedAt = readTimestamp();
  if (submittedAt) {
    const form = document.querySelector(`#${FORM_ID}`);
    const statusEl = form?.querySelector('.footer-newsletter__status');
    const isFresh = Date.now() - submittedAt < MAX_AGE_MS;

    if (statusEl && isFresh) {
      clearTimestamp();
      statusEl.scrollIntoView({ behavior: 'instant', block: 'center' });
    } else if (!isFresh) {
      clearTimestamp();
    }
  }

  document.addEventListener('submit', (e) => {
    const form = e.target.closest(`#${FORM_ID}`);
    if (!form) { return; }
    markSubmitted();
    const submitBtn = form.querySelector('.footer-newsletter__submit');
    submitBtn?.classList.add('button-loading');
  });

  window.addEventListener('pageshow', () => {
    document.querySelector(`#${FORM_ID} .footer-newsletter__submit`)?.classList.remove('button-loading');
  });
})();
