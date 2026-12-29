/**
 * Dr. Pravin Kumar Agarwal | Dr. Ramgopal Agarwal Diagnostic Clinic
 * Client interactions: navigation drawer, FAQ accordion, homepage category overview,
 * /tests-and-fees filtering/search with Inquire redirect, and Resend contact form.
 */

(function () {
  'use strict';

  const yearEl = document.getElementById('footer-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Mobile Navigation Drawer
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  function setDrawerOpen(open) {
    if (!menuToggle || !mobileDrawer) return;
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    if (open) {
      mobileDrawer.hidden = false;
      mobileDrawer.classList.add('is-open');
    } else {
      mobileDrawer.classList.remove('is-open');
      mobileDrawer.hidden = true;
    }
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setDrawerOpen(!isOpen);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawerOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setDrawerOpen(false);
        menuToggle.focus();
      }
    });

    document.addEventListener('pointerdown', (event) => {
      if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
      if (mobileDrawer.contains(event.target) || menuToggle.contains(event.target)) return;
      setDrawerOpen(false);
    });
  }

  // FAQ Accordion
  const faqButtons = Array.from(document.querySelectorAll('.faq-btn'));
  faqButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const panelId = button.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) return;

      const isExpanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', isExpanded ? 'false' : 'true');
      panel.hidden = isExpanded;
    });
  });

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function applyTestPrefill(categoryLabel, testName, price) {
    const contactSection = document.getElementById('contact');
    const selectEl = document.getElementById('contact-service');
    const messageEl = document.getElementById('contact-message');
    const nameEl = document.getElementById('contact-name');

    if (!contactSection) {
      const params = new URLSearchParams({
        test: testName,
        category: categoryLabel,
        price: String(price),
      });
      window.location.href = `/?${params.toString()}#contact`;
      return;
    }

    if (selectEl) {
      const optionValue = `${testName} (Rs. ${Number(price).toLocaleString('en-IN')})`;
      let existing = Array.from(selectEl.options).find((opt) => opt.value === optionValue);
      if (!existing) {
        existing = new Option(optionValue, optionValue);
        selectEl.add(existing, 0);
      }
      selectEl.value = optionValue;
    }

    if (messageEl) {
      messageEl.value = `Inquiry for ${testName} (${categoryLabel}, listed tariff Rs. ${Number(price).toLocaleString('en-IN')}). Please confirm timing and preparation.`;
      messageEl.dispatchEvent(new Event('input'));
    }

    contactSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (nameEl) {
      setTimeout(() => nameEl.focus({ preventScroll: true }), 250);
    }
  }

  // Homepage Compact 8-Category Overview
  const overviewRoot = document.getElementById('category-overview-grid');

  function renderCategoryOverview(data) {
    if (!overviewRoot) return;
    overviewRoot.innerHTML = '';

    (data.categories || []).forEach((cat) => {
      const prices = (cat.items || []).map((i) => Number(i.price)).filter((n) => n > 0);
      const minPrice = prices.length ? Math.min(...prices) : 0;

      const tile = createEl('a', 'category-tile');
      tile.href = `/tests-and-fees?category=${encodeURIComponent(cat.id)}`;

      const body = createEl('div');
      const top = createEl('div', 'category-tile__top');
      top.appendChild(createEl('span', 'category-tile__badge', cat.badge));
      top.appendChild(createEl('span', 'category-tile__count', `${cat.items.length} tests`));
      body.appendChild(top);
      body.appendChild(createEl('h3', 'category-tile__title', cat.label));
      body.appendChild(createEl('p', 'category-tile__desc', cat.summary));

      const foot = createEl('div', 'category-tile__foot');
      foot.appendChild(
        createEl('span', '', minPrice ? `From Rs. ${minPrice.toLocaleString('en-IN')}` : 'View fees')
      );
      foot.appendChild(createEl('span', 'category-tile__link', 'View Tests ->'));

      tile.appendChild(body);
      tile.appendChild(foot);
      overviewRoot.appendChild(tile);
    });
  }

  // Dedicated /tests-and-fees Full Directory
  const tabsRoot = document.getElementById('service-tabs');
  const gridRoot = document.getElementById('services-grid');
  const summaryRoot = document.getElementById('catalog-summary');
  const searchInput = document.getElementById('service-search');

  let catalogData = null;
  let activeCategory = 'all';
  let searchQuery = '';

  function renderCatalog() {
    if (!gridRoot || !catalogData) return;
    const query = searchQuery.trim().toLowerCase();

    const categories = (catalogData.categories || [])
      .filter((cat) => activeCategory === 'all' || cat.id === activeCategory)
      .map((cat) => {
        const filteredItems = !query
          ? cat.items
          : cat.items.filter(
              (item) =>
                item.name.toLowerCase().includes(query) ||
                cat.label.toLowerCase().includes(query) ||
                cat.summary.toLowerCase().includes(query)
            );
        return { ...cat, items: filteredItems };
      })
      .filter((cat) => cat.items.length > 0);

    const totalShown = categories.reduce((sum, cat) => sum + cat.items.length, 0);
    if (summaryRoot) {
      summaryRoot.textContent =
        totalShown > 0
          ? `Showing ${totalShown} test${totalShown === 1 ? '' : 's'} across ${categories.length} categor${categories.length === 1 ? 'y' : 'ies'}.`
          : 'No matching tests found.';
    }

    gridRoot.innerHTML = '';

    if (categories.length === 0) {
      const empty = createEl('div', 'empty-state');
      empty.style.gridColumn = '1 / -1';
      empty.appendChild(
        createEl(
          'p',
          '',
          `No diagnostic tests matched "${searchQuery.trim()}". Clear your search or call +91 90589 85577 to confirm test availability.`
        )
      );
      gridRoot.appendChild(empty);
      return;
    }

    categories.forEach((cat) => {
      const card = createEl('article', 'service-card');

      const top = createEl('div', 'service-card__top');
      top.appendChild(createEl('h3', 'service-card__title', cat.label));
      top.appendChild(createEl('span', 'service-card__badge', cat.badge));
      card.appendChild(top);

      card.appendChild(createEl('p', 'service-card__summary', cat.summary));

      const list = createEl('ul', 'price-list');
      cat.items.forEach((item) => {
        const row = createEl('li', 'price-list__row');
        row.appendChild(createEl('span', 'price-list__name', item.name));

        const actions = createEl('span', 'price-list__actions');
        actions.appendChild(
          createEl('span', 'price-list__fee', `Rs. ${Number(item.price).toLocaleString('en-IN')}`)
        );

        const bookBtn = createEl('button', 'price-list__book', 'Inquire');
        bookBtn.type = 'button';
        bookBtn.setAttribute('aria-label', `Inquire about ${item.name}`);
        bookBtn.addEventListener('click', () =>
          applyTestPrefill(cat.label, item.name, item.price)
        );
        actions.appendChild(bookBtn);

        row.appendChild(actions);
        list.appendChild(row);
      });

      card.appendChild(list);
      gridRoot.appendChild(card);
    });
  }

  function initServiceTabs(categories) {
    if (!tabsRoot) return;
    categories.forEach((cat) => {
      const btn = createEl('button', 'filter-tab', cat.label);
      btn.type = 'button';
      btn.dataset.category = cat.id;
      btn.setAttribute('aria-pressed', activeCategory === cat.id ? 'true' : 'false');
      tabsRoot.appendChild(btn);
    });

    const allBtn = tabsRoot.querySelector('[data-category="all"]');
    if (allBtn) {
      allBtn.setAttribute('aria-pressed', activeCategory === 'all' ? 'true' : 'false');
    }

    tabsRoot.addEventListener('click', (event) => {
      const btn = event.target.closest('.filter-tab');
      if (!btn) return;
      activeCategory = btn.dataset.category || 'all';
      tabsRoot.querySelectorAll('.filter-tab').forEach((tab) => {
        tab.setAttribute('aria-pressed', tab === btn ? 'true' : 'false');
      });
      renderCatalog();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', (event) => {
      searchQuery = event.target.value || '';
      renderCatalog();
    });
  }

  const liveFeeEls = Array.from(document.querySelectorAll('[data-live-consult-fee]'));
  const liveOptEl = document.querySelector('[data-live-consult-option]');

  function applyConsultancyFeeUI(data) {
    const fee = Number(data && data.consultancy && data.consultancy.fee);
    if (!Number.isFinite(fee) || fee <= 0) return;
    const formatted = `Rs. ${fee.toLocaleString('en-IN')}`;
    liveFeeEls.forEach((el) => {
      el.textContent = formatted;
    });
    if (liveOptEl) {
      liveOptEl.value = `Physician Consultation (${formatted})`;
      liveOptEl.textContent = `Physician Consultation: Dr. Pravin Kumar Agarwal (${formatted})`;
    }
  }

  if (overviewRoot || gridRoot || liveFeeEls.length || liveOptEl) {
    const initialCategory = new URLSearchParams(window.location.search).get('category');
    fetch('/data/services.json', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load service catalog');
        return res.json();
      })
      .then((data) => {
        catalogData = data;
        applyConsultancyFeeUI(data);
        if (overviewRoot) {
          renderCategoryOverview(data);
        }
        if (gridRoot) {
          if (initialCategory && (data.categories || []).some((c) => c.id === initialCategory)) {
            activeCategory = initialCategory;
          }
          initServiceTabs(data.categories || []);
          renderCatalog();
        }
      })
      .catch(() => {
        const target = gridRoot || overviewRoot;
        if (!target) return;
        target.innerHTML = '';
        const fallback = createEl(
          'div',
          'empty-state',
          'Diagnostic menu is temporarily unavailable. Please call +91 90589 85577 or +91 89238 35003 for test fees and slots.'
        );
        fallback.style.gridColumn = '1 / -1';
        target.appendChild(fallback);
      });
  }

  // Auto-grow underline textareas cleanly without initial gap
  document.querySelectorAll('.u-field__control--textarea').forEach((ta) => {
    const resize = () => {
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(38, ta.scrollHeight)}px`;
    };
    ta.addEventListener('input', resize);
    resize();
  });

  // Apply pre-fill if redirected from /tests-and-fees?test=...
  const urlParams = new URLSearchParams(window.location.search);
  const prefillTest = urlParams.get('test');
  if (prefillTest && document.getElementById('contact')) {
    applyTestPrefill(
      urlParams.get('category') || 'Diagnostic Service',
      prefillTest,
      urlParams.get('price') || '0'
    );
  }

  // Contact and Appointment Forms
  const forms = Array.from(document.querySelectorAll('.js-contact-form'));

  function setStatus(statusEl, kind, text) {
    if (!statusEl) return;
    statusEl.className = 'form-status';
    if (kind === 'success') statusEl.classList.add('is-success');
    if (kind === 'error') statusEl.classList.add('is-error');
    statusEl.textContent = text;
  }

  function clearInvalid(form) {
    form.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
      el.removeAttribute('aria-invalid');
    });
  }

  forms.forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearInvalid(form);

      const statusEl = form.querySelector('.form-status');
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalBtnText = submitBtn ? submitBtn.textContent : 'Submit';

      const formData = new FormData(form);
      const payload = {
        name: String(formData.get('name') || '').trim(),
        phone: String(formData.get('phone') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        service: String(formData.get('service') || '').trim(),
        preferredDate: String(formData.get('preferredDate') || '').trim(),
        message: String(formData.get('message') || '').trim(),
        website: String(formData.get('website') || '').trim(),
        consent: formData.get('consent') === 'on',
        source: form.dataset.source || 'Website Form',
      };

      const digits = payload.phone.replace(/\D/g, '');
      if (payload.name.length < 2) {
        const input = form.querySelector('[name="name"]');
        if (input) {
          input.setAttribute('aria-invalid', 'true');
          input.focus();
        }
        setStatus(statusEl, 'error', 'Please enter your full name.');
        return;
      }
      if (digits.length < 10 || digits.length > 15) {
        const input = form.querySelector('[name="phone"]');
        if (input) {
          input.setAttribute('aria-invalid', 'true');
          input.focus();
        }
        setStatus(statusEl, 'error', 'Please enter a valid 10-digit mobile number.');
        return;
      }
      if (!payload.consent) {
        const input = form.querySelector('[name="consent"]');
        if (input) input.focus();
        setStatus(statusEl, 'error', 'Please check the consent box before submitting.');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('is-loading');
        submitBtn.textContent = 'Sending Request...';
      }
      setStatus(statusEl, '', '');

      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
          if (data.fieldErrors) {
            Object.keys(data.fieldErrors).forEach((fieldName) => {
              const el = form.querySelector(`[name="${fieldName}"]`);
              if (el) el.setAttribute('aria-invalid', 'true');
            });
          }
          setStatus(
            statusEl,
            'error',
            data.error || 'Could not send your request. Please call +91 90589 85577 directly.'
          );
          return;
        }

        form.reset();
        const ta = form.querySelector('.u-field__control--textarea');
        if (ta) ta.dispatchEvent(new Event('input'));
        setStatus(
          statusEl,
          'success',
          data.message || 'Thank you! Your inquiry has been sent to the clinic team.'
        );
      } catch {
        setStatus(
          statusEl,
          'error',
          'Network error. Please call +91 90589 85577 or +91 89238 35003 directly.'
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove('is-loading');
          submitBtn.textContent = originalBtnText;
        }
      }
    });
  });
})();
