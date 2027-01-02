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
  const ERROR_ID = 'footer-newsletter-error';

  function showError(form, message) {
    let errorEl = form.querySelector('.footer-newsletter__status.is-error');
    if (!errorEl) {
      errorEl = document.createElement('p');
      errorEl.id = ERROR_ID;
      errorEl.className = 'footer-newsletter__status is-error';
      errorEl.setAttribute('role', 'alert');
      form.appendChild(errorEl);
    } else if (!errorEl.id) {
      errorEl.id = ERROR_ID;
    }
    errorEl.textContent = message;

    const input = form.querySelector('.footer-newsletter__input');
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', errorEl.id);
      input.focus();
    }
  }

  function showSuccess(form, text = 'Thanks for joining!') {
    const statusEl = document.createElement('p');
    statusEl.className = 'footer-newsletter__status is-success';
    statusEl.setAttribute('role', 'status');
    statusEl.textContent = text;
    form.replaceChildren(statusEl);
  }

  document.addEventListener('input', (e) => {
    const input = e.target.closest(`#${FORM_ID} .footer-newsletter__input`);
    if (!input) { return; }
    const form = input.closest('form');
    const errorEl = form?.querySelector('.footer-newsletter__status.is-error');
    if (errorEl) {
      errorEl.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest(`#${FORM_ID}`);
    if (!form) { return; }
    if (form.dataset.submitting === 'true') {
      e.preventDefault();
      return;
    }

    e.preventDefault();
    const submitBtn = form.querySelector('.footer-newsletter__submit');
    const existingError = form.querySelector('.footer-newsletter__status.is-error');
    const input = form.querySelector('.footer-newsletter__input');
    existingError?.remove();
    input?.removeAttribute('aria-invalid');
    input?.removeAttribute('aria-describedby');

    const formData = new FormData(form);
    form.dataset.submitting = 'true';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('button-loading');
    }

    try {
      const action = form.getAttribute('action') || '/contact';
      const res = await fetch(action, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'text/html' },
        credentials: 'same-origin',
      });

      if (res.redirected && res.url.includes('/challenge')) {
        window.location.href = res.url;
        return;
      }

      if (!res.ok) {
        showError(form, 'Sorry, something went wrong. Please try again.');
        return;
      }

      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');

      if (doc.querySelector('.shopify-challenge__container, form[action*="/challenge"]')) {
        form.dataset.submitting = 'false';
        form.submit();
        return;
      }

      const updatedForm = doc.querySelector(`#${FORM_ID}`);
      const successEl = updatedForm?.querySelector('.footer-newsletter__status.is-success');
      if (successEl) {
        showSuccess(form, successEl.textContent?.trim() || 'Thanks for joining!');
        return;
      }

      const errorEl = updatedForm?.querySelector('.footer-newsletter__status.is-error');
      if (errorEl) {
        showError(form, errorEl.textContent?.trim() || 'Please enter a valid email address.');
        return;
      }

      if (res.url.includes('customer_posted=true')) {
        showSuccess(form);
        return;
      }

      showError(form, 'Sorry, we could not subscribe that email. Please try again.');
    } catch {
      showError(form, 'Sorry, something went wrong. Please try again.');
    } finally {
      form.dataset.submitting = 'false';
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('button-loading');
      }
    }
  });
})();
