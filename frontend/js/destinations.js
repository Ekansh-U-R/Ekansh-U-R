/**
 * TripWise Destinations Module
 *
 * Handles:
 * 1. Homepage Hero Search Panel & Popular Destinations (Bali, Santorini, Switzerland, Tokyo, Kashmir, Goa)
 * 2. Destinations Discovery Page (search, suggestions, country/budget/interest filters, sorting)
 * 3. Destination Details Page (info, weather notice, attractions, interactive map, nearby hotels, reviews)
 */

(function attachDestinationsModule(global) {
  let cachedWishlistMap = new Map();

  async function loadUserDestinationWishlist() {
    if (!global.TripWiseAuth?.currentUser) return;
    try {
      const res = await global.TripWiseAPI.get('/wishlist');
      cachedWishlistMap.clear();
      (res.data || []).forEach((w) => {
        if (w.item_type === 'destination') {
          cachedWishlistMap.set(Number(w.destination_id), w.id);
        }
      });
    } catch (_err) {
      // Ignore if unauthenticated
    }
  }

  function renderDestinationCard(dest) {
    const ui = global.TripWiseUI;
    const wishlistId = cachedWishlistMap.get(Number(dest.id));
    const isWished = Boolean(wishlistId);

    return `
      <article class="card card-hover" style="display:flex;flex-direction:column;">
        <div class="card-media">
          <img
            src="${ui.escapeHtml(dest.image_url)}"
            alt="${ui.escapeHtml(dest.name)}, ${ui.escapeHtml(dest.country)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${ui.fallbackImage}';"
          />
          <span class="badge badge-forest card-badge-left">
            <i data-lucide="star" style="width:12px;height:12px;color:#E8B978;fill:#E8B978;"></i>
            ${dest.demo_rating} (Demo)
          </span>
          <button
            type="button"
            class="wishlist-fab ${isWished ? 'active' : ''}"
            data-wishlist-btn="destination"
            data-id="${dest.id}"
            ${wishlistId ? `data-wishlist-id="${wishlistId}"` : ''}
            aria-label="Save ${ui.escapeHtml(dest.name)} to wishlist"
          >
            <i data-lucide="heart" style="width:17px;height:17px;"></i>
          </button>
        </div>

        <div class="card-body" style="display:flex;flex-direction:column;flex:1;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
            <div>
              <h3 style="margin:0;font-size:1.22rem;">${ui.escapeHtml(dest.name)}</h3>
              <span style="font-size:0.85rem;color:var(--muted-grey);">${ui.escapeHtml(dest.country)} &bull; ${ui.escapeHtml(dest.region)}</span>
            </div>
            <span class="badge badge-teal">From ${ui.formatCurrency(dest.estimated_daily_budget)}/day</span>
          </div>

          <p style="color:var(--muted-grey);font-size:0.92rem;margin:8px 0 14px;flex:1;">
            ${ui.escapeHtml(dest.short_description)}
          </p>

          <div class="chip-group" style="margin-bottom:16px;">
            ${(dest.interests || [])
              .slice(0, 3)
              .map((tag) => `<span class="badge badge-gold">${ui.escapeHtml(tag)}</span>`)
              .join('')}
          </div>

          <div style="display:flex;gap:10px;">
            <a href="destination-details.html?id=${dest.id}" class="btn btn-primary btn-sm" style="flex:1;">Explore</a>
            <a href="planner.html?destinationId=${dest.id}" class="btn btn-outline btn-sm">Plan Trip</a>
          </div>
        </div>
      </article>
    `;
  }

  function wireWishlistButtons(container) {
    container.querySelectorAll('[data-wishlist-btn="destination"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        global.TripWiseUI.toggleWishlist('destination', btn.getAttribute('data-id'), btn);
      });
    });
  }

  function setupAutocomplete(inputEl, listEl, destinations, onPick) {
    if (!inputEl || !listEl) return;

    const showSuggestions = () => {
      const term = inputEl.value.trim().toLowerCase();
      if (!term) {
        listEl.classList.remove('open');
        listEl.innerHTML = '';
        return;
      }

      const matches = destinations
        .filter((d) => d.name.toLowerCase().includes(term) || d.country.toLowerCase().includes(term))
        .slice(0, 6);

      if (matches.length === 0) {
        listEl.classList.remove('open');
        return;
      }

      listEl.innerHTML = matches
        .map(
          (d) => `
          <div class="autocomplete-item" data-name="${global.TripWiseUI.escapeHtml(d.name)}" data-id="${d.id}">
            <strong>${global.TripWiseUI.escapeHtml(d.name)}</strong>
            <span style="color:var(--muted-grey);">${global.TripWiseUI.escapeHtml(d.country)}</span>
          </div>`
        )
        .join('');
      listEl.classList.add('open');

      listEl.querySelectorAll('.autocomplete-item').forEach((item) => {
        item.addEventListener('click', () => {
          inputEl.value = item.getAttribute('data-name');
          listEl.classList.remove('open');
          if (onPick) onPick(item.getAttribute('data-id'), item.getAttribute('data-name'));
        });
      });
    };

    inputEl.addEventListener('input', showSuggestions);
    document.addEventListener('click', (e) => {
      if (!inputEl.contains(e.target) && !listEl.contains(e.target)) {
        listEl.classList.remove('open');
      }
    });
  }

  // 1. Homepage initialization
  async function initHomepage() {
    const popularGrid = document.getElementById('popular-destinations-grid');
    const heroForm = document.getElementById('hero-search-form');
    if (!popularGrid && !heroForm) return;

    await global.TripWiseAuth?.readyPromise;
    await loadUserDestinationWishlist();

    // Set sensible default dates in hero panel
    const today = new Date();
    const in14 = new Date(today.getTime() + 14 * 86400000).toISOString().slice(0, 10);
    const in17 = new Date(today.getTime() + 17 * 86400000).toISOString().slice(0, 10);
    const checkinEl = document.getElementById('hero-checkin');
    const checkoutEl = document.getElementById('hero-checkout');
    if (checkinEl && !checkinEl.value) checkinEl.value = in14;
    if (checkoutEl && !checkoutEl.value) checkoutEl.value = in17;

    try {
      const allRes = await global.TripWiseAPI.get('/destinations?limit=30');
      const allDests = allRes.data || [];

      if (heroForm) {
        const destInput = document.getElementById('hero-destination');
        const sugBox = document.getElementById('hero-suggestions');
        setupAutocomplete(destInput, sugBox, allDests);

        heroForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const q = destInput.value.trim();
          const checkIn = checkinEl?.value || '';
          const checkOut = checkoutEl?.value || '';
          const travellers = document.getElementById('hero-travellers')?.value || '2';

          const params = new URLSearchParams();
          if (q) params.set('search', q);
          if (checkIn) params.set('checkIn', checkIn);
          if (checkOut) params.set('checkOut', checkOut);
          params.set('travellers', travellers);
          window.location.href = `destinations.html?${params.toString()}`;
        });
      }

      if (popularGrid) {
        const popular = allDests.filter((d) => d.is_popular).slice(0, 6);
        popularGrid.innerHTML = popular.map(renderDestinationCard).join('');
        wireWishlistButtons(popularGrid);
        global.TripWiseUI.refreshIcons();
      }
    } catch (err) {
      if (popularGrid) {
        popularGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Unable to load destinations right now (${global.TripWiseUI.escapeHtml(err.message)}). Make sure the backend API is running.</div>`;
      }
    }
  }

  // 2. Destinations Discovery Page
  async function initDestinationsPage() {
    const grid = document.getElementById('destinations-grid');
    if (!grid) return;

    await global.TripWiseAuth?.readyPromise;
    await loadUserDestinationWishlist();

    const searchInput = document.getElementById('dest-search');
    const countrySelect = document.getElementById('dest-country');
    const budgetSlider = document.getElementById('dest-budget');
    const budgetLabel = document.getElementById('dest-budget-label');
    const sortSelect = document.getElementById('dest-sort');
    const countLabel = document.getElementById('dest-results-count');
    const chipsContainer = document.getElementById('dest-interest-chips');
    const resetBtn = document.getElementById('dest-reset-btn');
    const sugBox = document.getElementById('dest-suggestions');

    let activeInterest = 'all';
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('search')) searchInput.value = urlParams.get('search');

    // Load all once for country dropdown & autocomplete suggestions
    try {
      const initRes = await global.TripWiseAPI.get('/destinations?limit=50');
      const countries = initRes.meta?.countries || [];
      countries.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        countrySelect.appendChild(opt);
      });
      setupAutocomplete(searchInput, sugBox, initRes.data || [], () => fetchAndRender());
    } catch (_err) {
      // Handled by main fetch
    }

    async function fetchAndRender() {
      const params = new URLSearchParams();
      if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
      if (countrySelect.value !== 'all') params.set('country', countrySelect.value);
      params.set('maxBudget', budgetSlider.value);
      if (activeInterest !== 'all') params.set('interest', activeInterest);
      params.set('sort', sortSelect.value);

      try {
        const res = await global.TripWiseAPI.get(`/destinations?${params.toString()}`);
        const list = res.data || [];
        countLabel.textContent = `Showing ${list.length} destination${list.length === 1 ? '' : 's'}`;

        if (list.length === 0) {
          grid.innerHTML = `
            <div class="empty-state" style="grid-column:1/-1;">
              <h4>No destinations match your filters</h4>
              <p>Try increasing your daily budget slider or clearing the interest filter.</p>
            </div>`;
          return;
        }

        grid.innerHTML = list.map(renderDestinationCard).join('');
        wireWishlistButtons(grid);
        global.TripWiseUI.refreshIcons();
      } catch (err) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Failed to fetch destinations: ${global.TripWiseUI.escapeHtml(err.message)}</div>`;
      }
    }

    let debounceTimer;
    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchAndRender, 240);
    });
    countrySelect.addEventListener('change', fetchAndRender);
    sortSelect.addEventListener('change', fetchAndRender);
    budgetSlider.addEventListener('input', () => {
      budgetLabel.textContent = global.TripWiseUI.formatCurrency(budgetSlider.value);
    });
    budgetSlider.addEventListener('change', fetchAndRender);

    chipsContainer.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        chipsContainer.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        activeInterest = chip.getAttribute('data-interest');
        fetchAndRender();
      });
    });

    resetBtn.addEventListener('click', () => {
      searchInput.value = '';
      countrySelect.value = 'all';
      budgetSlider.value = '15000';
      budgetLabel.textContent = '₹15,000';
      sortSelect.value = 'popularity';
      activeInterest = 'all';
      chipsContainer.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.getAttribute('data-interest') === 'all'));
      fetchAndRender();
    });

    fetchAndRender();
  }

  // 3. Destination Details Page
  async function initDestinationDetailsPage() {
    const root = document.getElementById('dest-detail-root');
    if (!root) return;

    await global.TripWiseAuth?.readyPromise;
    const idParam = new URLSearchParams(window.location.search).get('id') || '1';
    const ui = global.TripWiseUI;

    try {
      const res = await global.TripWiseAPI.get(`/destinations/${encodeURIComponent(idParam)}`);
      const d = res.data;

      const weatherBlock = d.weather?.available
        ? `<div class="stat-card"><div class="stat-label">Live Weather</div><div class="stat-value">${d.weather.temp_c}&deg;C</div><span style="font-size:0.82rem;color:var(--muted-grey);">${ui.escapeHtml(d.weather.condition)}</span></div>`
        : `<div class="stat-card"><div class="stat-label">Best Travel Season</div><div class="stat-value" style="font-size:1.1rem;">${ui.escapeHtml(d.best_season)}</div><span style="font-size:0.78rem;color:var(--muted-grey);">Live weather API not configured</span></div>`;

      root.innerHTML = `
        <div style="margin-bottom:18px;">
          <a href="destinations.html" class="btn btn-sm btn-outline"><i data-lucide="arrow-left" style="width:15px;height:15px;"></i> Back to Destinations</a>
        </div>

        <div class="card" style="margin-bottom:28px;">
          <div style="position:relative;height:360px;overflow:hidden;">
            <img src="${ui.escapeHtml(d.image_url)}" alt="${ui.escapeHtml(d.name)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${ui.fallbackImage}';" />
            <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(20,45,42,0.1) 0%, rgba(20,45,42,0.82) 100%);"></div>
            <div style="position:absolute;bottom:24px;left:28px;right:28px;color:#fff;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;">
              <div>
                <span class="badge badge-gold" style="margin-bottom:8px;">${ui.escapeHtml(d.country)} &bull; ${ui.escapeHtml(d.region)}</span>
                <h1 style="color:#fff;margin:0;font-size:clamp(2rem,4vw,3rem);">${ui.escapeHtml(d.name)}</h1>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <a href="planner.html?destinationId=${d.id}" class="btn btn-gold">Plan This Trip</a>
                <a href="stays.html?destinationId=${d.id}" class="btn btn-outline-light">View Nearby Stays</a>
              </div>
            </div>
          </div>

          <div class="card-body">
            <p style="font-size:1.05rem;color:var(--text-dark);max-width:860px;">${ui.escapeHtml(d.description)}</p>
            <div class="grid-4" style="margin-top:20px;">
              <div class="stat-card">
                <div class="stat-label">Est. Daily Budget (Demo)</div>
                <div class="stat-value">${ui.formatCurrency(d.estimated_daily_budget)}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Local Currency</div>
                <div class="stat-value" style="font-size:1.25rem;">${ui.escapeHtml(d.currency)}</div>
              </div>
              ${weatherBlock}
              <div class="stat-card">
                <div class="stat-label">Demo Rating</div>
                <div class="stat-value">${d.demo_rating} / 5.0</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Popular Attractions -->
        <div style="margin-bottom:32px;">
          <h2 style="margin-bottom:16px;">Popular Attractions &amp; Local Activities</h2>
          <div class="grid-3">
            ${(d.attractions || [])
              .map(
                (a) => `
              <article class="card">
                <div class="card-media" style="height:175px;">
                  <img src="${ui.escapeHtml(a.image_url)}" alt="${ui.escapeHtml(a.name)}" loading="lazy" onerror="this.onerror=null;this.src='${ui.fallbackImage}';" />
                  <span class="badge badge-forest card-badge-left">${ui.escapeHtml(a.category)}</span>
                </div>
                <div class="card-body">
                  <h4 style="margin-bottom:6px;">${ui.escapeHtml(a.name)}</h4>
                  <p style="font-size:0.88rem;color:var(--muted-grey);margin-bottom:10px;">${ui.escapeHtml(a.description)}</p>
                  <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600;color:var(--travel-teal);">
                    <span>Est. ${ui.formatCurrency(a.estimated_cost)}</span>
                    <span>${a.duration_hours} hrs &bull; ${ui.escapeHtml(a.best_time_of_day)}</span>
                  </div>
                </div>
              </article>`
              )
              .join('')}
          </div>
        </div>

        <!-- Interactive Map -->
        <div class="card card-body" style="margin-bottom:32px;">
          <h2 style="margin-bottom:6px;">Interactive Destination Map</h2>
          <p style="color:var(--muted-grey);font-size:0.9rem;margin-bottom:14px;">Explore attractions and nearby demonstration hotels around ${ui.escapeHtml(d.name)}.</p>
          <div id="dest-detail-map" class="map-box"></div>
          <div class="map-legend">
            <span><span class="legend-dot" style="background:#287C70;"></span>Attractions</span>
            <span><span class="legend-dot" style="background:#C9964D;"></span>Nearby Demo Hotels</span>
          </div>
        </div>

        <!-- Nearby Hotels -->
        <div style="margin-bottom:32px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
            <h2 style="margin:0;">Nearby Hotels (Demo Data)</h2>
            <a href="stays.html?destinationId=${d.id}" class="btn btn-sm btn-outline">Compare All Stays</a>
          </div>
          <div class="grid-3">
            ${(d.hotels || [])
              .map(
                (h) => `
              <article class="card card-hover">
                <div class="card-media" style="height:175px;">
                  <img src="${ui.escapeHtml(h.image_url)}" alt="${ui.escapeHtml(h.name)}" loading="lazy" onerror="this.onerror=null;this.src='${ui.fallbackImage}';" />
                  <span class="badge badge-forest card-badge-left">${h.star_rating}&#9733; ${ui.escapeHtml(h.accommodation_type)}</span>
                </div>
                <div class="card-body">
                  <h4>${ui.escapeHtml(h.name)}</h4>
                  <p style="font-size:0.86rem;color:var(--muted-grey);margin-bottom:10px;">${ui.escapeHtml(h.location_area)} &bull; ${h.distance_km} km from center</p>
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${ui.formatCurrency(h.price_per_night)}/night</strong>
                    <a href="hotel-details.html?id=${h.id}" class="btn btn-sm btn-primary">View Stay</a>
                  </div>
                </div>
              </article>`
              )
              .join('')}
          </div>
        </div>

        <!-- Traveller Notes / Reviews -->
        <div class="card card-body">
          <h2 style="margin-bottom:14px;">Traveller Notes &amp; Reviews</h2>
          <div class="grid-2" style="margin-bottom:20px;">
            ${
              (d.reviews || []).length > 0
                ? d.reviews
                    .map(
                      (r) => `
                <div class="stat-card">
                  <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                    <strong>${ui.escapeHtml(r.author_name)}</strong>
                    <span class="badge badge-gold">${r.rating} &#9733; ${r.is_demo ? '(Demo)' : ''}</span>
                  </div>
                  <p style="margin:0;color:var(--muted-grey);font-size:0.9rem;">${ui.escapeHtml(r.comment)}</p>
                </div>`
                    )
                    .join('')
                : '<p style="color:var(--muted-grey);">No reviews yet. Be the first to add one!</p>'
            }
          </div>

          <form id="dest-review-form" style="border-top:1px solid var(--border-light);padding-top:16px;">
            <h4>Share a Review</h4>
            <div class="grid-2" style="gap:12px;">
              <div class="form-group">
                <label class="form-label" for="rev-rating">Rating</label>
                <select id="rev-rating" class="form-control">
                  <option value="5">5 - Excellent</option>
                  <option value="4.5">4.5 - Great</option>
                  <option value="4">4 - Good</option>
                  <option value="3">3 - Average</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="rev-comment">Your Experience</label>
                <input type="text" id="rev-comment" class="form-control" placeholder="What stood out on your trip?" required minlength="5" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Post Review</button>
          </form>
        </div>
      `;

      ui.refreshIcons();

      if (global.TripWiseMap) {
        const map = global.TripWiseMap.initMap('dest-detail-map', d.latitude, d.longitude, 11);
        global.TripWiseMap.plotLocations(map, {
          attractions: d.attractions || [],
          hotels: d.hotels || []
        });
      }

      const revForm = document.getElementById('dest-review-form');
      if (revForm) {
        revForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!global.TripWiseAuth?.currentUser) {
            ui.showToast('Please sign in to post a review.', 'warning');
            return;
          }
          try {
            await global.TripWiseAPI.post(`/destinations/${d.id}/reviews`, {
              rating: document.getElementById('rev-rating').value,
              comment: document.getElementById('rev-comment').value.trim()
            });
            ui.showToast('Review added!', 'success');
            initDestinationDetailsPage();
          } catch (err) {
            ui.showToast(err.message || 'Could not save review.', 'error');
          }
        });
      }
    } catch (err) {
      root.innerHTML = `<div class="empty-state"><h3>Destination not found</h3><p>${ui.escapeHtml(err.message)}</p><a href="destinations.html" class="btn btn-primary">Browse Destinations</a></div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHomepage();
    initDestinationsPage();
    initDestinationDetailsPage();
  });
})(window);
