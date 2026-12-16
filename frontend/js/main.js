/**
 * TripWise Shared UI Module
 *
 * Manages:
 * - Consistent Navbar & Mobile Drawer across all pages
 * - Scroll transparency transition on Homepage Hero
 * - Consistent Footer & Policy dialogs
 * - Toast notifications, modals, currency formatting, XSS escaping, and wishlist toggles
 */

(function attachMainUI(global) {
  const NAV_ITEMS = [
    { href: 'index.html', label: 'Home' },
    { href: 'destinations.html', label: 'Destinations' },
    { href: 'planner.html', label: 'Plan a Trip' },
    { href: 'stays.html', label: 'Stays' },
    { href: 'my-trips.html', label: 'My Trips' },
    { href: 'about.html', label: 'About' }
  ];

  function currentPageName() {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    return path === '' ? 'index.html' : path;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    const num = Number(amount) || 0;
    return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  }

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  /**
   * Custom promise-based confirmation dialog (replaces browser alert/confirm).
   */
  function confirmDialog(title, message) {
    return new Promise((resolve) => {
      let backdrop = document.getElementById('tw-confirm-modal');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'tw-confirm-modal';
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
          <div class="modal-dialog" style="max-width:440px;">
            <div class="modal-header">
              <h3 id="tw-confirm-title" style="margin:0;"></h3>
            </div>
            <p id="tw-confirm-msg" style="color:var(--muted-grey);margin-bottom:22px;"></p>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" id="tw-confirm-cancel" class="btn btn-outline">Cancel</button>
              <button type="button" id="tw-confirm-ok" class="btn btn-primary">Confirm</button>
            </div>
          </div>`;
        document.body.appendChild(backdrop);
      }

      document.getElementById('tw-confirm-title').textContent = title;
      document.getElementById('tw-confirm-msg').textContent = message;
      openModal('tw-confirm-modal');

      const cleanup = (val) => {
        closeModal('tw-confirm-modal');
        resolve(val);
      };

      document.getElementById('tw-confirm-cancel').onclick = () => cleanup(false);
      document.getElementById('tw-confirm-ok').onclick = () => cleanup(true);
    });
  }

  function animateCounter(el, targetValue, prefix = '', suffix = '') {
    if (!el) return;
    const end = Number(targetValue) || 0;
    const duration = 550;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const current = Math.round(end * progress);
      el.textContent = `${prefix}${current.toLocaleString('en-IN')}${suffix}`;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function renderNavbar(user = null) {
    const mount = document.getElementById('navbar-mount');
    if (!mount) return;
    const activePage = currentPageName();

    const linksHtml = NAV_ITEMS.map((item) => {
      const isActive =
        activePage === item.href ||
        (item.href === 'destinations.html' && activePage === 'destination-details.html') ||
        (item.href === 'stays.html' && activePage === 'hotel-details.html');
      return `<li><a href="${item.href}" class="nav-link ${isActive ? 'active' : ''}">${item.label}</a></li>`;
    }).join('');

    const rightDesktopHtml = user
      ? `
        <a href="budget.html" class="nav-link" title="Budget Optimizer">Budget</a>
        <span class="nav-user-pill">
          <i data-lucide="user" style="width:15px;height:15px;color:var(--sand-gold);"></i>
          ${escapeHtml(user.full_name.split(' ')[0])}
        </span>
        <button type="button" id="nav-logout-btn" class="btn btn-sm btn-outline-light">Logout</button>
      `
      : `
        <a href="login.html" class="nav-link">Login</a>
        <a href="register.html" class="btn btn-gold btn-sm">Get Started</a>
      `;

    const mobileLinksHtml = NAV_ITEMS.map((item) => {
      const isActive = activePage === item.href;
      return `<a href="${item.href}" class="${isActive ? 'active' : ''}">${item.label}</a>`;
    }).join('');

    const mobileRightHtml = user
      ? `
        <a href="budget.html">Budget Optimizer</a>
        <button type="button" id="mobile-logout-btn" class="btn btn-outline-light">Logout (${escapeHtml(user.full_name.split(' ')[0])})</button>
      `
      : `
        <a href="login.html" class="btn btn-outline-light" style="text-align:center;">Login</a>
        <a href="register.html" class="btn btn-gold" style="text-align:center;">Get Started</a>
      `;

    mount.innerHTML = `
      <nav id="main-navbar" class="navbar" aria-label="Main navigation">
        <div class="container nav-inner">
          <a href="index.html" class="nav-brand">
            <span class="nav-brand-icon"><i data-lucide="compass" style="width:20px;height:20px;"></i></span>
            <span>TripWise</span>
          </a>

          <ul class="nav-links">${linksHtml}</ul>

          <div class="nav-actions">${rightDesktopHtml}</div>

          <button type="button" id="nav-toggle-btn" class="nav-toggle" aria-label="Toggle menu" aria-expanded="false">
            <i data-lucide="menu" style="width:22px;height:22px;"></i>
          </button>
        </div>
      </nav>

      <div id="mobile-menu" class="mobile-menu" aria-hidden="true">
        ${mobileLinksHtml}
        <div class="mobile-menu-actions">${mobileRightHtml}</div>
      </div>
    `;

    // Wire mobile menu open/close
    const toggleBtn = document.getElementById('nav-toggle-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    if (toggleBtn && mobileMenu) {
      toggleBtn.addEventListener('click', () => {
        const isOpen = mobileMenu.classList.toggle('open');
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
        mobileMenu.setAttribute('aria-hidden', String(!isOpen));
        toggleBtn.innerHTML = isOpen
          ? '<i data-lucide="x" style="width:22px;height:22px;"></i>'
          : '<i data-lucide="menu" style="width:22px;height:22px;"></i>';
        refreshIcons();
      });

      mobileMenu.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          mobileMenu.classList.remove('open');
          toggleBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Wire logout buttons
    const handleLogout = async () => {
      try {
        await global.TripWiseAPI.post('/auth/logout', {});
      } catch (_e) {
        // Clear local state regardless
      }
      global.TripWiseAPI.setToken('');
      if (global.TripWiseAuth) global.TripWiseAuth.currentUser = null;
      showToast('You have been logged out.', 'success');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 500);
    };

    const desktopLogout = document.getElementById('nav-logout-btn');
    const mobileLogout = document.getElementById('mobile-logout-btn');
    if (desktopLogout) desktopLogout.addEventListener('click', handleLogout);
    if (mobileLogout) mobileLogout.addEventListener('click', handleLogout);

    handleScrollNavbar();
    refreshIcons();
  }

  function handleScrollNavbar() {
    const navbar = document.getElementById('main-navbar');
    if (!navbar) return;
    if (!document.body.classList.contains('has-hero')) {
      navbar.classList.add('scrolled');
      return;
    }
    if (window.scrollY > 45) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  }

  function renderFooter() {
    const mount = document.getElementById('footer-mount');
    if (!mount) return;

    mount.innerHTML = `
      <footer class="footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <a href="index.html" class="nav-brand" style="margin-bottom:14px;">
                <span class="nav-brand-icon"><i data-lucide="compass" style="width:20px;height:20px;"></i></span>
                <span>TripWise</span>
              </a>
              <p style="font-size:0.92rem;max-width:320px;">
                Plan Smarter. Travel Better. Discover destinations, personalize day-wise itineraries, compare stays, and manage trip budgets with clarity.
              </p>
            </div>

            <div>
              <h4>Quick Links</h4>
              <ul class="footer-links">
                <li><a href="destinations.html">Destinations</a></li>
                <li><a href="planner.html">Smart Trip Planner</a></li>
                <li><a href="stays.html">Hotel Comparison</a></li>
                <li><a href="budget.html">Budget Optimizer</a></li>
                <li><a href="my-trips.html">My Trips Dashboard</a></li>
              </ul>
            </div>

            <div>
              <h4>Platform</h4>
              <ul class="footer-links">
                <li><a href="about.html">About TripWise</a></li>
                <li><a href="login.html">Demo Login</a></li>
                <li><a href="register.html">Create Account</a></li>
                <li><a href="#" data-policy="privacy">Privacy Policy</a></li>
                <li><a href="#" data-policy="terms">Terms of Use</a></li>
              </ul>
            </div>

            <div>
              <h4>Contact &amp; Project Info</h4>
              <ul class="footer-links">
                <li><i data-lucide="mail" style="width:14px;height:14px;display:inline;vertical-align:middle;margin-right:6px;"></i> hello@tripwise.demo</li>
                <li><i data-lucide="map-pin" style="width:14px;height:14px;display:inline;vertical-align:middle;margin-right:6px;"></i> Bengaluru, Karnataka, India</li>
                <li style="display:flex;gap:12px;margin-top:6px;">
                  <a href="https://github.com" target="_blank" rel="noopener" aria-label="GitHub"><i data-lucide="github" style="width:18px;height:18px;"></i></a>
                  <a href="about.html" aria-label="Globe"><i data-lucide="globe" style="width:18px;height:18px;"></i></a>
                </li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>&copy; 2026 TripWise — Web Technology Mini-Project. Demonstration platform only.</span>
            <span>Maps &copy; OpenStreetMap contributors &bull; Demo hotel &amp; pricing data</span>
          </div>
        </div>
      </footer>
    `;

    mount.querySelectorAll('[data-policy]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const kind = el.getAttribute('data-policy');
        const msg =
          kind === 'privacy'
            ? 'Privacy Placeholder: TripWise stores account credentials securely with bcrypt hashing and only keeps trip plans and demo bookings you save in PostgreSQL.'
            : 'Terms Placeholder: TripWise is an educational Web Technology mini-project. Simulated hotel bookings and prices are demonstration records and not live reservations.';
        showToast(msg, 'info');
      });
    });

    refreshIcons();
  }

  /**
   * Shared Wishlist Toggle for Destination and Hotel cards.
   */
  async function toggleWishlist(itemType, itemId, buttonEl) {
    if (!global.TripWiseAuth?.currentUser) {
      showToast('Please sign in to save items to your wishlist.', 'warning');
      return;
    }

    try {
      const existingWishlistId = buttonEl.getAttribute('data-wishlist-id');
      if (existingWishlistId) {
        await global.TripWiseAPI.delete(`/wishlist/${existingWishlistId}`);
        buttonEl.removeAttribute('data-wishlist-id');
        buttonEl.classList.remove('active');
        showToast('Removed from wishlist.', 'info');
      } else {
        const body =
          itemType === 'destination'
            ? { item_type: 'destination', destination_id: Number(itemId) }
            : { item_type: 'hotel', hotel_id: Number(itemId) };
        const res = await global.TripWiseAPI.post('/wishlist', body);
        buttonEl.setAttribute('data-wishlist-id', res.data.id);
        buttonEl.classList.add('active');
        showToast('Saved to wishlist!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Could not update wishlist.', 'error');
    }
  }

  window.addEventListener('scroll', handleScrollNavbar, { passive: true });
  document.addEventListener('DOMContentLoaded', () => {
    renderNavbar(null);
    renderFooter();
    refreshIcons();
  });

  // Expose globally for inline handlers & page modules
  global.openModal = openModal;
  global.closeModal = closeModal;
  global.TripWiseUI = {
    renderNavbar,
    renderFooter,
    showToast,
    openModal,
    closeModal,
    confirmDialog,
    formatCurrency,
    escapeHtml,
    refreshIcons,
    animateCounter,
    toggleWishlist,
    fallbackImage: 'assets/fallback-travel.svg'
  };
})(window);
