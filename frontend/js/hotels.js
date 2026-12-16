/**
 * TripWise Hotels Discovery, Explainable Match Scoring, Comparison & Booking Simulation
 */

(function attachHotelsModule(global) {
  let compareSelection = []; // Array of hotel IDs (max 3)
  let hotelWishlistMap = new Map();

  async function loadHotelWishlist() {
    if (!global.TripWiseAuth?.currentUser) return;
    try {
      const res = await global.TripWiseAPI.get('/wishlist');
      hotelWishlistMap.clear();
      (res.data || []).forEach((w) => {
        if (w.item_type === 'hotel') hotelWishlistMap.set(Number(w.hotel_id), w.id);
      });
    } catch (_err) {
      // Ignore unauthenticated
    }
  }

  function updateCompareBar() {
    const bar = document.getElementById('compare-bar');
    const countEl = document.getElementById('compare-count');
    if (!bar || !countEl) return;
    countEl.textContent = String(compareSelection.length);
    bar.classList.toggle('visible', compareSelection.length > 0);
  }

  function renderHotelCard(h) {
    const ui = global.TripWiseUI;
    const isCompared = compareSelection.includes(h.id);
    const wishlistId = hotelWishlistMap.get(Number(h.id));
    const isWished = Boolean(wishlistId);

    return `
      <article class="card card-hover" style="display:flex;flex-direction:column;">
        <div class="card-media">
          <img
            src="${ui.escapeHtml(h.image_url)}"
            alt="${ui.escapeHtml(h.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${ui.fallbackImage}';"
          />
          <span class="badge badge-forest card-badge-left">${h.matchScore}% Match</span>
          <button
            type="button"
            class="wishlist-fab ${isWished ? 'active' : ''}"
            data-wishlist-btn="hotel"
            data-id="${h.id}"
            ${wishlistId ? `data-wishlist-id="${wishlistId}"` : ''}
            aria-label="Save ${ui.escapeHtml(h.name)} to wishlist"
          >
            <i data-lucide="heart" style="width:17px;height:17px;"></i>
          </button>
        </div>

        <div class="card-body" style="display:flex;flex-direction:column;flex:1;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
            <div>
              <span class="badge badge-gold" style="margin-bottom:6px;">${h.star_rating}&#9733; ${ui.escapeHtml(h.accommodation_type)}</span>
              <h3 style="margin:0;font-size:1.15rem;">${ui.escapeHtml(h.name)}</h3>
              <span style="font-size:0.84rem;color:var(--muted-grey);">
                ${ui.escapeHtml(h.location_area)}, ${ui.escapeHtml(h.destination_name)} &bull; ${h.distance_km} km away
              </span>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-weight:800;font-size:1.15rem;color:var(--deep-forest);">${ui.formatCurrency(h.price_per_night)}</div>
              <div style="font-size:0.78rem;color:var(--muted-grey);">/night (Demo)</div>
            </div>
          </div>

          <!-- Explainable Match Score Breakdown -->
          <div style="background:var(--warm-ivory);padding:10px 12px;border-radius:8px;margin:10px 0;">
            <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:600;">
              <span>Explainable Match Score</span>
              <span style="color:var(--travel-teal);">${h.matchScore}/100</span>
            </div>
            <div class="match-bar-wrap">
              <div class="match-bar-track"><div class="match-bar-fill" style="width:${h.matchScore}%;"></div></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin-top:8px;font-size:0.76rem;color:var(--muted-grey);">
              <span>Budget Fit: <strong>${h.breakdown.budgetFit}%</strong></span>
              <span>Amenities: <strong>${h.breakdown.amenitiesMatch}%</strong></span>
              <span>Rating (${h.demo_rating}): <strong>${h.breakdown.ratingScore}%</strong></span>
              <span>Proximity: <strong>${h.breakdown.locationProximity}%</strong></span>
            </div>
          </div>

          <div class="chip-group" style="margin-bottom:14px;">
            ${(h.amenities || [])
              .slice(0, 4)
              .map((a) => `<span class="badge badge-teal">${ui.escapeHtml(a)}</span>`)
              .join('')}
          </div>

          <div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--border-light);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:0.84rem;color:var(--muted-grey);">
              Est. ${h.nights}n total: <strong>${ui.formatCurrency(h.estimatedTotal)}</strong>
            </span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm ${isCompared ? 'btn-gold' : 'btn-outline'}" data-compare-id="${h.id}">
                ${isCompared ? 'Selected' : 'Compare'}
              </button>
              <a href="hotel-details.html?id=${h.id}" class="btn btn-sm btn-primary">View Details</a>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  async function initStaysPage() {
    const grid = document.getElementById('stays-grid');
    if (!grid) return;

    await global.TripWiseAuth?.readyPromise;
    await loadHotelWishlist();
    const ui = global.TripWiseUI;

    const destSelect = document.getElementById('stay-destination');
    const checkinEl = document.getElementById('stay-checkin');
    const checkoutEl = document.getElementById('stay-checkout');
    const guestsEl = document.getElementById('stay-guests');
    const roomsEl = document.getElementById('stay-rooms');
    const maxPriceEl = document.getElementById('stay-max-price');
    const priceLabel = document.getElementById('stay-price-label');
    const starsEl = document.getElementById('stay-stars');
    const typeEl = document.getElementById('stay-type');
    const distEl = document.getElementById('stay-distance');
    const sortEl = document.getElementById('stay-sort');
    const countEl = document.getElementById('stays-count');

    // Default dates
    const today = new Date();
    checkinEl.value = new Date(today.getTime() + 14 * 86400000).toISOString().slice(0, 10);
    checkoutEl.value = new Date(today.getTime() + 16 * 86400000).toISOString().slice(0, 10);

    const urlParams = new URLSearchParams(window.location.search);
    const qDestId = urlParams.get('destinationId') || '';

    try {
      const dRes = await global.TripWiseAPI.get('/destinations?limit=50');
      (dRes.data || []).forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = `${d.name} (${d.country})`;
        destSelect.appendChild(opt);
      });
      if (qDestId) destSelect.value = qDestId;
    } catch (_err) {
      // Ignore
    }

    function getSelectedAmenities() {
      return Array.from(document.querySelectorAll('#stay-amenity-chips .chip.active')).map((c) =>
        c.getAttribute('data-amenity')
      );
    }

    async function fetchAndRenderHotels() {
      const params = new URLSearchParams();
      if (destSelect.value) params.set('destinationId', destSelect.value);
      if (checkinEl.value) params.set('checkIn', checkinEl.value);
      if (checkoutEl.value) params.set('checkOut', checkoutEl.value);
      params.set('guests', guestsEl.value || '2');
      params.set('rooms', roomsEl.value || '1');
      params.set('maxPrice', maxPriceEl.value);
      params.set('maxBudgetPerNight', maxPriceEl.value);
      if (starsEl.value) params.set('starRating', starsEl.value);
      if (typeEl.value !== 'all') params.set('type', typeEl.value);
      if (distEl.value) params.set('maxDistance', distEl.value);
      const am = getSelectedAmenities();
      if (am.length > 0) params.set('amenities', am.join(','));
      params.set('sort', sortEl.value);
      params.set('limit', '40');

      try {
        const res = await global.TripWiseAPI.get(`/hotels/search?${params.toString()}`);
        const hotels = res.data || [];
        countEl.textContent = `Showing ${hotels.length} stay${hotels.length === 1 ? '' : 's'} (${res.meta.nights} night(s), ${res.meta.roomsCount} room(s))`;

        if (hotels.length === 0) {
          grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h4>No stays match your filters</h4><p>Try expanding your nightly budget slider or clearing amenity filters.</p></div>`;
          return;
        }

        grid.innerHTML = hotels.map(renderHotelCard).join('');

        grid.querySelectorAll('[data-wishlist-btn="hotel"]').forEach((btn) => {
          btn.addEventListener('click', () => ui.toggleWishlist('hotel', btn.getAttribute('data-id'), btn));
        });

        grid.querySelectorAll('[data-compare-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-compare-id'));
            if (compareSelection.includes(id)) {
              compareSelection = compareSelection.filter((x) => x !== id);
            } else {
              if (compareSelection.length >= 3) {
                ui.showToast('You can compare up to 3 hotels at a time.', 'warning');
                return;
              }
              compareSelection.push(id);
            }
            updateCompareBar();
            fetchAndRenderHotels();
          });
        });

        ui.refreshIcons();
      } catch (err) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Error loading stays: ${ui.escapeHtml(err.message)}</div>`;
      }
    }

    document.getElementById('hotel-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      fetchAndRenderHotels();
    });

    maxPriceEl.addEventListener('input', () => {
      priceLabel.textContent = ui.formatCurrency(maxPriceEl.value);
    });
    [destSelect, maxPriceEl, starsEl, typeEl, distEl, sortEl].forEach((el) =>
      el.addEventListener('change', fetchAndRenderHotels)
    );

    document.querySelectorAll('#stay-amenity-chips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('active');
        fetchAndRenderHotels();
      });
    });

    document.getElementById('stay-reset-btn').addEventListener('click', () => {
      destSelect.value = '';
      maxPriceEl.value = '12000';
      priceLabel.textContent = '₹12,000';
      starsEl.value = '';
      typeEl.value = 'all';
      distEl.value = '';
      sortEl.value = 'match';
      document.querySelectorAll('#stay-amenity-chips .chip').forEach((c) => c.classList.remove('active'));
      fetchAndRenderHotels();
    });

    document.getElementById('clear-compare-btn').addEventListener('click', () => {
      compareSelection = [];
      updateCompareBar();
      fetchAndRenderHotels();
    });

    document.getElementById('open-compare-btn').addEventListener('click', async () => {
      if (compareSelection.length < 2) {
        ui.showToast('Select at least 2 hotels to compare.', 'warning');
        return;
      }
      try {
        const diff = Math.max(
          1,
          Math.round((new Date(checkoutEl.value) - new Date(checkinEl.value)) / 86400000) || 2
        );
        const res = await global.TripWiseAPI.post('/hotels/compare', {
          hotelIds: compareSelection,
          nights: diff,
          rooms: Number(roomsEl.value) || 1,
          maxBudgetPerNight: Number(maxPriceEl.value) || 5000,
          amenities: getSelectedAmenities()
        });
        const hotels = res.data || [];

        const tableHtml = `
          <table class="compare-table">
            <thead>
              <tr>
                <th>Metric</th>
                ${hotels.map((h) => `<th>${ui.escapeHtml(h.name)}<br/><span style="font-weight:400;font-size:0.8rem;">${ui.escapeHtml(h.destination_name)}</span></th>`).join('')}
              </tr>
            </thead>
            <tbody>
              <tr><th>Price / Night (Demo)</th>${hotels.map((h) => `<td><strong>${ui.formatCurrency(h.price_per_night)}</strong></td>`).join('')}</tr>
              <tr><th>Est. Total (${res.meta.nights} nights)</th>${hotels.map((h) => `<td><strong>${ui.formatCurrency(h.estimatedTotal)}</strong></td>`).join('')}</tr>
              <tr><th>Overall Match Score</th>${hotels.map((h) => `<td><span class="badge badge-teal">${h.matchScore}%</span></td>`).join('')}</tr>
              <tr><th>Budget Fit (40%)</th>${hotels.map((h) => `<td>${h.breakdown.budgetFit}/100</td>`).join('')}</tr>
              <tr><th>Amenities Match (25%)</th>${hotels.map((h) => `<td>${h.breakdown.amenitiesMatch}/100</td>`).join('')}</tr>
              <tr><th>Demo Rating (20%)</th>${hotels.map((h) => `<td>${h.demo_rating} &#9733; (${h.breakdown.ratingScore}/100)</td>`).join('')}</tr>
              <tr><th>Distance (15%)</th>${hotels.map((h) => `<td>${h.distance_km} km (${h.breakdown.locationProximity}/100)</td>`).join('')}</tr>
              <tr><th>Amenities</th>${hotels.map((h) => `<td>${(h.amenities || []).map(ui.escapeHtml).join(', ')}</td>`).join('')}</tr>
              <tr><th>Action</th>${hotels.map((h) => `<td><a href="hotel-details.html?id=${h.id}" class="btn btn-sm btn-primary">Select Stay</a></td>`).join('')}</tr>
            </tbody>
          </table>`;

        document.getElementById('compare-table-wrap').innerHTML = tableHtml;
        global.openModal('compare-modal');
      } catch (err) {
        ui.showToast(err.message || 'Comparison failed.', 'error');
      }
    });

    fetchAndRenderHotels();
  }

  // Hotel Details & Simulated Booking Workflow
  async function initHotelDetailsPage() {
    const root = document.getElementById('hotel-detail-root');
    if (!root) return;

    await global.TripWiseAuth?.readyPromise;
    const ui = global.TripWiseUI;
    const hotelId = new URLSearchParams(window.location.search).get('id') || '1';

    try {
      const res = await global.TripWiseAPI.get(`/hotels/${encodeURIComponent(hotelId)}`);
      const h = res.data;

      const today = new Date();
      const defaultIn = new Date(today.getTime() + 14 * 86400000).toISOString().slice(0, 10);
      const defaultOut = new Date(today.getTime() + 16 * 86400000).toISOString().slice(0, 10);

      root.innerHTML = `
        <div style="margin-bottom:18px;">
          <a href="stays.html?destinationId=${h.destination_id}" class="btn btn-sm btn-outline">
            <i data-lucide="arrow-left" style="width:15px;height:15px;"></i> Back to Stays
          </a>
        </div>

        <div class="split-layout" style="grid-template-columns:1.4fr 1fr;">
          <!-- Left: Hotel Info, Match Breakdown & Map -->
          <div style="display:flex;flex-direction:column;gap:24px;">
            <div class="card">
              <div style="height:330px;overflow:hidden;position:relative;">
                <img src="${ui.escapeHtml(h.image_url)}" alt="${ui.escapeHtml(h.name)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${ui.fallbackImage}';" />
                <span class="badge badge-forest card-badge-left">${h.star_rating}&#9733; ${ui.escapeHtml(h.accommodation_type)}</span>
              </div>
              <div class="card-body">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
                  <div>
                    <h1 style="margin-bottom:4px;">${ui.escapeHtml(h.name)}</h1>
                    <p style="color:var(--muted-grey);margin:0;">${ui.escapeHtml(h.address)} &bull; ${h.distance_km} km from center</p>
                  </div>
                  <div style="text-align:right;">
                    <span class="badge badge-gold" style="font-size:0.9rem;">Demo Rating: ${h.demo_rating}/5.0</span>
                  </div>
                </div>
                <p style="margin-top:16px;">${ui.escapeHtml(h.description)}</p>

                <h4>Included Amenities</h4>
                <div class="chip-group">
                  ${(h.amenities || []).map((a) => `<span class="badge badge-teal">${ui.escapeHtml(a)}</span>`).join('')}
                </div>
              </div>
            </div>

            <div class="card card-body">
              <h3 style="margin-bottom:10px;">Hotel Location &amp; Nearby Attractions</h3>
              <div id="hotel-detail-map" class="map-box"></div>
              <div class="map-legend">
                <span><span class="legend-dot" style="background:#C9964D;"></span>${ui.escapeHtml(h.name)}</span>
                <span><span class="legend-dot" style="background:#287C70;"></span>Nearby Attractions</span>
              </div>
            </div>
          </div>

          <!-- Right: Simulated Hotel Booking Panel -->
          <aside class="card card-body">
            <span class="badge badge-gold" style="margin-bottom:10px;">Booking Simulation</span>
            <h2 style="margin-bottom:4px;">Simulate Reservation</h2>
            <p style="font-size:0.86rem;color:var(--muted-grey);margin-bottom:16px;">
              Tests live PostgreSQL room availability, overlap prevention, and server-side price calculation.
            </p>

            <form id="sim-booking-form">
              <div class="form-group">
                <label class="form-label" for="bk-room">Select Room Type</label>
                <select id="bk-room" class="form-control" required>
                  ${(h.rooms || [])
                    .map(
                      (r) =>
                        `<option value="${r.id}" data-price="${r.price_per_night}" data-max="${r.max_guests}">${ui.escapeHtml(r.room_type)} — ${ui.formatCurrency(r.price_per_night)}/night (Max ${r.max_guests} guests)</option>`
                    )
                    .join('')}
                </select>
              </div>

              <div class="grid-2" style="gap:10px;">
                <div class="form-group">
                  <label class="form-label" for="bk-in">Check-in</label>
                  <input type="date" id="bk-in" class="form-control" value="${defaultIn}" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-out">Check-out</label>
                  <input type="date" id="bk-out" class="form-control" value="${defaultOut}" required />
                </div>
              </div>

              <div class="grid-2" style="gap:10px;">
                <div class="form-group">
                  <label class="form-label" for="bk-guests">Guests</label>
                  <input type="number" id="bk-guests" class="form-control" min="1" max="12" value="2" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="bk-rooms-count">Rooms</label>
                  <input type="number" id="bk-rooms-count" class="form-control" min="1" max="5" value="1" required />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="bk-notes">Guest Note (optional)</label>
                <input type="text" id="bk-notes" class="form-control" placeholder="e.g., Late check-in around 8 PM" />
              </div>

              <!-- Price Breakdown -->
              <div id="bk-breakdown" style="background:var(--warm-ivory);padding:14px;border-radius:10px;margin-bottom:16px;font-size:0.9rem;"></div>

              <div class="demo-notice" style="margin-bottom:14px;">
                <i data-lucide="shield-alert" style="width:17px;height:17px;flex-shrink:0;"></i>
                <span>Simulated demo booking only — no card payment or real reservation is made.</span>
              </div>

              <button type="submit" id="bk-submit-btn" class="btn btn-primary" style="width:100%;">Confirm Demo Booking</button>
            </form>
          </aside>
        </div>
      `;

      ui.refreshIcons();

      if (global.TripWiseMap) {
        const map = global.TripWiseMap.initMap('hotel-detail-map', h.latitude, h.longitude, 13);
        global.TripWiseMap.plotLocations(map, {
          hotels: [h],
          attractions: h.nearbyAttractions || []
        });
      }

      const roomSel = document.getElementById('bk-room');
      const inEl = document.getElementById('bk-in');
      const outEl = document.getElementById('bk-out');
      const roomsCountEl = document.getElementById('bk-rooms-count');
      const breakdownEl = document.getElementById('bk-breakdown');

      function updateBreakdown() {
        const selectedOpt = roomSel.options[roomSel.selectedIndex];
        const rate = Number(selectedOpt?.getAttribute('data-price') || h.price_per_night);
        const nights = Math.max(0, Math.round((new Date(outEl.value) - new Date(inEl.value)) / 86400000));
        const rCount = Math.max(1, Number(roomsCountEl.value) || 1);
        const subtotal = rate * nights * rCount;
        const taxes = Math.round(subtotal * 0.12);
        const total = subtotal + taxes;

        breakdownEl.innerHTML =
          nights > 0
            ? `
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>${ui.formatCurrency(rate)} &times; ${nights} night(s) &times; ${rCount} room(s)</span><span>${ui.formatCurrency(subtotal)}</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:8px;color:var(--muted-grey);"><span>Simulated Taxes &amp; Fees (12%)</span><span>${ui.formatCurrency(taxes)}</span></div>
            <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid var(--border-light);font-weight:800;font-size:1.05rem;"><span>Estimated Total (Demo)</span><span>${ui.formatCurrency(total)}</span></div>
          `
            : `<span style="color:var(--danger);">Check-out date must be after check-in date.</span>`;
      }

      [roomSel, inEl, outEl, roomsCountEl].forEach((el) => el.addEventListener('change', updateBreakdown));
      updateBreakdown();

      document.getElementById('sim-booking-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!global.TripWiseAuth?.currentUser) {
          ui.showToast('Please sign in to confirm a demo booking.', 'warning');
          setTimeout(() => {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
          }, 900);
          return;
        }

        const btn = document.getElementById('bk-submit-btn');
        btn.disabled = true;
        btn.textContent = 'Checking Availability...';

        try {
          const bookRes = await global.TripWiseAPI.post('/bookings', {
            hotel_id: h.id,
            room_id: Number(roomSel.value),
            check_in_date: inEl.value,
            check_out_date: outEl.value,
            guests: Number(document.getElementById('bk-guests').value),
            rooms_count: Number(roomsCountEl.value),
            guest_notes: document.getElementById('bk-notes').value.trim()
          });

          const b = bookRes.data;
          document.getElementById('booking-confirm-body').innerHTML = `
            <div class="demo-notice" style="margin-bottom:14px;">
              <span>${ui.escapeHtml(bookRes.disclaimer)}</span>
            </div>
            <p><strong>Booking Reference:</strong> <span class="badge badge-teal" style="font-size:0.95rem;">${ui.escapeHtml(b.booking_reference)}</span></p>
            <p><strong>Hotel:</strong> ${ui.escapeHtml(b.hotel_name)} (${ui.escapeHtml(b.room_type)})</p>
            <p><strong>Dates:</strong> ${ui.escapeHtml(String(b.check_in_date).slice(0, 10))} to ${ui.escapeHtml(String(b.check_out_date).slice(0, 10))} (${b.nights} night(s))</p>
            <p><strong>Guests &amp; Rooms:</strong> ${b.guests} guest(s), ${b.rooms_count} room(s)</p>
            <p><strong>Server-Calculated Total (incl. taxes):</strong> <strong>${ui.formatCurrency(b.total_price)}</strong></p>
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
              <a href="my-trips.html" class="btn btn-primary">View in My Trips</a>
            </div>
          `;
          global.openModal('booking-confirm-modal');
          ui.showToast('Demo booking saved to PostgreSQL!', 'success');
        } catch (err) {
          ui.showToast(err.message || 'Booking failed.', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Confirm Demo Booking';
        }
      });
    } catch (err) {
      root.innerHTML = `<div class="empty-state"><h3>Hotel not found</h3><p>${ui.escapeHtml(err.message)}</p><a href="stays.html" class="btn btn-primary">Browse Stays</a></div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initStaysPage();
    initHotelDetailsPage();
  });
})(window);
