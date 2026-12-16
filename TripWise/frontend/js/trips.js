/**
 * TripWise My Trips Dashboard, Readiness Checklist, Group Sharing & Voting Module
 */

(function attachTripsModule(global) {
  async function initMyTripsPage() {
    const root = document.getElementById('my-trips-root');
    if (!root) return;

    await global.TripWiseAuth?.readyPromise;
    const ui = global.TripWiseUI;

    const printBtn = document.getElementById('print-trips-btn');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    if (!global.TripWiseAuth?.currentUser) {
      root.innerHTML = `
        <div class="empty-state">
          <i data-lucide="lock" style="width:44px;height:44px;color:var(--travel-teal);margin:0 auto 12px;"></i>
          <h2>Sign in to view your trips</h2>
          <p style="max-width:460px;margin:0 auto 20px;">Manage saved trips, itineraries, simulated hotel bookings, wishlists, and travel readiness checklists.</p>
          <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
            <a href="login.html?redirect=my-trips.html" class="btn btn-primary">Sign In</a>
            <a href="register.html" class="btn btn-outline">Create Account</a>
          </div>
        </div>`;
      ui.refreshIcons();
      return;
    }

    try {
      const [tripsRes, bookingsRes, wishlistRes] = await Promise.all([
        global.TripWiseAPI.get('/trips'),
        global.TripWiseAPI.get('/bookings'),
        global.TripWiseAPI.get('/wishlist')
      ]);

      const trips = tripsRes.data || [];
      const bookings = bookingsRes.data || [];
      const wishlist = wishlistRes.data || [];

      const totalExpenditure = trips.reduce((sum, t) => sum + Number(t.total_budget || 0), 0);
      const upcomingTrips = trips.filter((t) => t.status !== 'completed');
      const completedTrips = trips.filter((t) => t.status === 'completed');

      root.innerHTML = `
        <!-- KPI Summary -->
        <div class="grid-4" style="margin-bottom:28px;">
          <div class="stat-card">
            <div class="stat-label">Planned Trips</div>
            <div class="stat-value" id="dash-trips-count">0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Planned Budget</div>
            <div class="stat-value" id="dash-total-budget">₹0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Demo Hotel Bookings</div>
            <div class="stat-value" id="dash-bookings-count">0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Saved Wishlist Items</div>
            <div class="stat-value" id="dash-wishlist-count">0</div>
          </div>
        </div>

        <!-- Trips Section -->
        <div style="margin-bottom:36px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
            <h2 style="margin:0;">Upcoming &amp; Active Trips (${upcomingTrips.length})</h2>
            <span style="color:var(--muted-grey);font-size:0.9rem;">Completed trips: ${completedTrips.length}</span>
          </div>

          ${
            trips.length === 0
              ? `<div class="empty-state"><h4>No trips saved yet</h4><p>Start in the Smart Trip Planner to create your first personalized itinerary.</p><a href="planner.html" class="btn btn-primary">Plan a Trip</a></div>`
              : `<div class="grid-3">
                  ${trips
                    .map((t) => {
                      const pct = t.checklist_total > 0 ? Math.round((t.checklist_done / t.checklist_total) * 100) : 0;
                      return `
                    <article class="card card-hover" style="display:flex;flex-direction:column;">
                      <div class="card-media" style="height:185px;">
                        <img src="${ui.escapeHtml(t.destination_image)}" alt="${ui.escapeHtml(t.destination_name)}" onerror="this.onerror=null;this.src='${ui.fallbackImage}';" />
                        <span class="badge badge-forest card-badge-left" style="text-transform:capitalize;">${ui.escapeHtml(t.status)}</span>
                      </div>
                      <div class="card-body" style="display:flex;flex-direction:column;flex:1;">
                        <h3 style="margin-bottom:4px;">${ui.escapeHtml(t.title)}</h3>
                        <p style="font-size:0.86rem;color:var(--muted-grey);margin-bottom:10px;">
                          ${ui.escapeHtml(t.destination_name)}, ${ui.escapeHtml(t.destination_country)} &bull; ${String(t.start_date).slice(0, 10)} to ${String(t.end_date).slice(0, 10)}
                        </p>
                        <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:10px;">
                          <span>Budget: <strong>${ui.formatCurrency(t.total_budget)}</strong></span>
                          <span>${t.itinerary_count} activities</span>
                        </div>

                        <div style="margin-bottom:14px;">
                          <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--muted-grey);">
                            <span>Travel Readiness</span><span>${pct}%</span>
                          </div>
                          <div class="match-bar-track"><div class="match-bar-fill" style="width:${pct}%;"></div></div>
                        </div>

                        <div style="margin-top:auto;display:flex;gap:6px;flex-wrap:wrap;">
                          <a href="planner.html?tripId=${t.id}" class="btn btn-sm btn-primary">Itinerary</a>
                          <a href="budget.html?tripId=${t.id}" class="btn btn-sm btn-outline">Budget</a>
                          <button type="button" class="btn btn-sm btn-outline" data-checklist-trip="${t.id}">Checklist</button>
                          <button type="button" class="btn btn-sm btn-outline" data-share-trip="${t.id}">Share</button>
                          <button type="button" class="btn btn-sm btn-outline" data-dup-trip="${t.id}">Duplicate</button>
                          <button type="button" class="btn btn-sm btn-danger" data-del-trip="${t.id}">Delete</button>
                        </div>
                      </div>
                    </article>`;
                    })
                    .join('')}
                </div>`
          }
        </div>

        <!-- Simulated Hotel Bookings -->
        <div style="margin-bottom:36px;">
          <h2 style="margin-bottom:14px;">Simulated Hotel Bookings (${bookings.length})</h2>
          ${
            bookings.length === 0
              ? `<div class="empty-state"><p style="margin:0;">No simulated hotel bookings yet. Explore <a href="stays.html" style="color:var(--travel-teal);font-weight:600;">Stays</a> to simulate a booking.</p></div>`
              : `<div class="grid-2">
                  ${bookings
                    .map(
                      (b) => `
                    <article class="card card-body">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;">
                        <div>
                          <span class="badge ${b.status === 'confirmed_demo' ? 'badge-success' : 'badge-danger'}" style="margin-bottom:6px;">
                            ${b.status === 'confirmed_demo' ? 'Confirmed (Demo)' : 'Cancelled'}
                          </span>
                          <h4 style="margin:0;">${ui.escapeHtml(b.hotel_name)}</h4>
                          <span style="font-size:0.84rem;color:var(--muted-grey);">${ui.escapeHtml(b.room_type)} &bull; Ref: <strong>${ui.escapeHtml(b.booking_reference)}</strong></span>
                        </div>
                        <strong style="font-size:1.1rem;">${ui.formatCurrency(b.total_price)}</strong>
                      </div>
                      <p style="font-size:0.86rem;color:var(--muted-grey);margin-bottom:12px;">
                        ${String(b.check_in_date).slice(0, 10)} to ${String(b.check_out_date).slice(0, 10)} (${b.nights} nights, ${b.rooms_count} room(s), ${b.guests} guest(s))
                      </p>
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <a href="hotel-details.html?id=${b.hotel_id}" class="btn btn-sm btn-outline">View Hotel</a>
                        ${
                          b.status === 'confirmed_demo'
                            ? `<button type="button" class="btn btn-sm btn-danger" data-cancel-booking="${b.id}">Cancel Demo Booking</button>`
                            : ''
                        }
                      </div>
                    </article>`
                    )
                    .join('')}
                </div>`
          }
        </div>

        <!-- Wishlist Section -->
        <div>
          <h2 style="margin-bottom:14px;">Saved Wishlist (${wishlist.length})</h2>
          ${
            wishlist.length === 0
              ? `<div class="empty-state"><p style="margin:0;">Tap the heart icon on any destination or hotel to save it here.</p></div>`
              : `<div class="grid-3">
                  ${wishlist
                    .map(
                      (w) => `
                    <article class="card">
                      <div class="card-media" style="height:155px;">
                        <img src="${ui.escapeHtml(w.item.image_url)}" alt="${ui.escapeHtml(w.item.name)}" onerror="this.onerror=null;this.src='${ui.fallbackImage}';" />
                        <span class="badge badge-forest card-badge-left" style="text-transform:capitalize;">${ui.escapeHtml(w.item_type)}</span>
                      </div>
                      <div class="card-body">
                        <h4 style="margin-bottom:4px;">${ui.escapeHtml(w.item.name)}</h4>
                        <p style="font-size:0.84rem;color:var(--muted-grey);margin-bottom:12px;">${ui.escapeHtml(w.item.subtitle)} &bull; ${ui.formatCurrency(w.item.price)}</p>
                        <div style="display:flex;justify-content:space-between;gap:8px;">
                          <a href="${w.item_type === 'destination' ? `destination-details.html?id=${w.destination_id}` : `hotel-details.html?id=${w.hotel_id}`}" class="btn btn-sm btn-primary">View</a>
                          <button type="button" class="btn btn-sm btn-outline" data-remove-wish="${w.id}">Remove</button>
                        </div>
                      </div>
                    </article>`
                    )
                    .join('')}
                </div>`
          }
        </div>
      `;

      ui.animateCounter(document.getElementById('dash-trips-count'), trips.length);
      ui.animateCounter(document.getElementById('dash-total-budget'), totalExpenditure, '₹');
      ui.animateCounter(document.getElementById('dash-bookings-count'), bookings.length);
      ui.animateCounter(document.getElementById('dash-wishlist-count'), wishlist.length);

      // Wire Trip Actions
      root.querySelectorAll('[data-dup-trip]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await global.TripWiseAPI.post(`/trips/${btn.getAttribute('data-dup-trip')}/duplicate`, {});
          ui.showToast('Trip duplicated!', 'success');
          initMyTripsPage();
        });
      });

      root.querySelectorAll('[data-del-trip]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await ui.confirmDialog('Delete Trip', 'Are you sure you want to delete this trip and its itinerary?');
          if (!ok) return;
          await global.TripWiseAPI.delete(`/trips/${btn.getAttribute('data-del-trip')}`);
          ui.showToast('Trip deleted.', 'info');
          initMyTripsPage();
        });
      });

      root.querySelectorAll('[data-checklist-trip]').forEach((btn) => {
        btn.addEventListener('click', () => openChecklistModal(Number(btn.getAttribute('data-checklist-trip'))));
      });

      root.querySelectorAll('[data-share-trip]').forEach((btn) => {
        btn.addEventListener('click', () => openShareModal(Number(btn.getAttribute('data-share-trip'))));
      });

      root.querySelectorAll('[data-cancel-booking]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await ui.confirmDialog('Cancel Demo Booking', 'Cancel this simulated booking and release room inventory?');
          if (!ok) return;
          await global.TripWiseAPI.patch(`/bookings/${btn.getAttribute('data-cancel-booking')}/cancel`, {});
          ui.showToast('Demo booking cancelled.', 'info');
          initMyTripsPage();
        });
      });

      root.querySelectorAll('[data-remove-wish]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await global.TripWiseAPI.delete(`/wishlist/${btn.getAttribute('data-remove-wish')}`);
          ui.showToast('Removed from wishlist.', 'info');
          initMyTripsPage();
        });
      });

      ui.refreshIcons();
    } catch (err) {
      root.innerHTML = `<div class="empty-state"><h3>Failed to load dashboard</h3><p>${ui.escapeHtml(err.message)}</p></div>`;
    }
  }

  async function openChecklistModal(tripId) {
    const ui = global.TripWiseUI;
    const titleEl = document.getElementById('trip-modal-title');
    const bodyEl = document.getElementById('trip-modal-body');

    titleEl.textContent = 'Travel Readiness Checklist';
    bodyEl.innerHTML = '<p>Loading checklist...</p>';
    global.openModal('trip-manage-modal');

    async function loadAndRender() {
      const res = await global.TripWiseAPI.get(`/trips/${tripId}/checklist`);
      const { items, completionPct } = res.data;

      bodyEl.innerHTML = `
        <div style="margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px;">
            <span>Completion Progress</span>
            <span style="color:var(--travel-teal);">${completionPct}%</span>
          </div>
          <div class="match-bar-track" style="height:10px;"><div class="match-bar-fill" style="width:${completionPct}%;"></div></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${items
            .map(
              (item) => `
            <label style="display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--border-light);border-radius:10px;cursor:pointer;">
              <input type="checkbox" data-check-key="${ui.escapeHtml(item.item_key)}" ${item.is_completed ? 'checked' : ''} style="width:18px;height:18px;" />
              <span style="font-weight:500;${item.is_completed ? 'text-decoration:line-through;color:var(--muted-grey);' : ''}">${ui.escapeHtml(item.label)}</span>
            </label>`
            )
            .join('')}
        </div>
      `;

      bodyEl.querySelectorAll('[data-check-key]').forEach((cb) => {
        cb.addEventListener('change', async () => {
          await global.TripWiseAPI.put(`/trips/${tripId}/checklist`, {
            item_key: cb.getAttribute('data-check-key'),
            is_completed: cb.checked
          });
          ui.showToast('Checklist progress saved!', 'success');
          await loadAndRender();
          initMyTripsPage();
        });
      });
    }

    await loadAndRender();
  }

  async function openShareModal(tripId) {
    const ui = global.TripWiseUI;
    document.getElementById('trip-modal-title').textContent = 'Share Trip & Group Voting';
    const bodyEl = document.getElementById('trip-modal-body');
    bodyEl.innerHTML = '<p>Generating share link...</p>';
    global.openModal('trip-manage-modal');

    const [shareRes, votesRes] = await Promise.all([
      global.TripWiseAPI.post(`/trips/${tripId}/share`, {}),
      global.TripWiseAPI.get(`/trips/${tripId}/votes`)
    ]);

    const shareUrl = `${window.location.origin}/shared-trip.html?code=${shareRes.data.share_code}`;
    const summary = votesRes.data.summary;

    bodyEl.innerHTML = `
      <p style="color:var(--muted-grey);">Send this link to travel companions so they can view your itinerary and vote on hotels and attractions:</p>
      <div style="display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap;">
        <input type="text" id="share-url-input" class="form-control" value="${ui.escapeHtml(shareUrl)}" readonly style="flex:1;" />
        <button type="button" id="copy-share-btn" class="btn btn-primary">Copy Link</button>
        <a href="shared-trip.html?code=${ui.escapeHtml(shareRes.data.share_code)}" class="btn btn-gold">Open Shared View</a>
      </div>

      <h4 style="margin-bottom:8px;">Current Group Voting Results</h4>
      <div class="grid-2">
        <div class="stat-card">
          <div class="stat-label">Top Voted Hotels</div>
          ${
            summary.hotels.length > 0
              ? summary.hotels.map((v) => `<div>${ui.escapeHtml(v.name)}: <strong>${v.score > 0 ? `+${v.score}` : v.score}</strong> (${v.count} votes)</div>`).join('')
              : '<span style="color:var(--muted-grey);font-size:0.85rem;">No hotel votes yet.</span>'
          }
        </div>
        <div class="stat-card">
          <div class="stat-label">Top Voted Attractions</div>
          ${
            summary.attractions.length > 0
              ? summary.attractions.map((v) => `<div>${ui.escapeHtml(v.name)}: <strong>${v.score > 0 ? `+${v.score}` : v.score}</strong> (${v.count} votes)</div>`).join('')
              : '<span style="color:var(--muted-grey);font-size:0.85rem;">No attraction votes yet.</span>'
          }
        </div>
      </div>
    `;

    document.getElementById('copy-share-btn').addEventListener('click', () => {
      navigator.clipboard?.writeText(shareUrl);
      ui.showToast('Share link copied to clipboard!', 'success');
    });
  }

  // Shared Trip Public View & Voting
  async function initSharedTripPage() {
    const root = document.getElementById('shared-trip-root');
    if (!root) return;

    await global.TripWiseAuth?.readyPromise;
    const ui = global.TripWiseUI;
    const code = new URLSearchParams(window.location.search).get('code');

    if (!code) {
      root.innerHTML = `<div class="empty-state"><h3>Missing share code</h3><p>Ask the trip organizer for a valid TripWise share link.</p></div>`;
      return;
    }

    async function renderShared() {
      try {
        const res = await global.TripWiseAPI.get(`/trips/shared/${encodeURIComponent(code)}`);
        const t = res.data;

        const votesMap = new Map();
        (t.votes || []).forEach((v) => {
          const key = `${v.item_type}:${v.hotel_id || v.attraction_id}`;
          votesMap.set(key, (votesMap.get(key) || 0) + Number(v.vote_value));
        });

        root.innerHTML = `
          <div class="card card-body" style="margin-bottom:24px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;">
              <div>
                <span class="badge badge-gold" style="margin-bottom:8px;">Shared by ${ui.escapeHtml(t.owner_name)}</span>
                <h2 style="margin-bottom:4px;">${ui.escapeHtml(t.title)}</h2>
                <p style="color:var(--muted-grey);margin:0;">${ui.escapeHtml(t.destination_name)}, ${ui.escapeHtml(t.destination_country)} &bull; ${String(t.start_date).slice(0, 10)} to ${String(t.end_date).slice(0, 10)} &bull; ${t.travellers} travellers</p>
              </div>
              <div style="text-align:right;">
                <div style="font-size:0.84rem;color:var(--muted-grey);">Planned Group Budget</div>
                <strong style="font-size:1.3rem;">${ui.formatCurrency(t.total_budget)}</strong>
              </div>
            </div>

            <div class="form-group" style="margin-top:16px;max-width:340px;">
              <label class="form-label" for="shared-voter-name">Your Name (for group voting)</label>
              <input type="text" id="shared-voter-name" class="form-control" value="${ui.escapeHtml(global.TripWiseAuth?.currentUser?.full_name || 'Friend')}" />
            </div>
          </div>

          <div class="grid-2" style="margin-bottom:24px;">
            <div class="card card-body">
              <h3 style="margin-bottom:14px;">Vote on Candidate Hotels</h3>
              <div style="display:flex;flex-direction:column;gap:12px;">
                ${(t.candidateHotels || [])
                  .map((h) => {
                    const score = votesMap.get(`hotel:${h.id}`) || 0;
                    return `
                  <div class="stat-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
                    <div>
                      <strong>${ui.escapeHtml(h.name)}</strong>
                      <div style="font-size:0.84rem;color:var(--muted-grey);">${ui.formatCurrency(h.price_per_night)}/night &bull; Score: <strong>${score}</strong></div>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn btn-sm btn-primary" data-vote="hotel:${h.id}:1">+1</button>
                      <button type="button" class="btn btn-sm btn-outline" data-vote="hotel:${h.id}:-1">-1</button>
                    </div>
                  </div>`;
                  })
                  .join('')}
              </div>
            </div>

            <div class="card card-body">
              <h3 style="margin-bottom:14px;">Vote on Attractions</h3>
              <div style="display:flex;flex-direction:column;gap:12px;">
                ${(t.candidateAttractions || [])
                  .map((a) => {
                    const score = votesMap.get(`attraction:${a.id}`) || 0;
                    return `
                  <div class="stat-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
                    <div>
                      <strong>${ui.escapeHtml(a.name)}</strong>
                      <div style="font-size:0.84rem;color:var(--muted-grey);">${ui.escapeHtml(a.category)} &bull; Score: <strong>${score}</strong></div>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn btn-sm btn-primary" data-vote="attraction:${a.id}:1">+1</button>
                      <button type="button" class="btn btn-sm btn-outline" data-vote="attraction:${a.id}:-1">-1</button>
                    </div>
                  </div>`;
                  })
                  .join('')}
              </div>
            </div>
          </div>

          <div class="card card-body">
            <h3 style="margin-bottom:14px;">Planned Day-Wise Itinerary</h3>
            <div class="timeline">
              ${(t.itinerary || [])
                .map(
                  (item) => `
                <div class="timeline-item">
                  <span class="badge badge-teal" style="margin-bottom:6px;">Day ${item.day_number} &bull; ${ui.escapeHtml(item.time_slot)}</span>
                  <h4 style="margin-bottom:4px;">${ui.escapeHtml(item.title)}</h4>
                  <p style="margin:0;color:var(--muted-grey);font-size:0.9rem;">${ui.escapeHtml(item.description)}</p>
                </div>`
                )
                .join('')}
            </div>
          </div>
        `;

        root.querySelectorAll('[data-vote]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const [item_type, item_id, vote_value] = btn.getAttribute('data-vote').split(':');
            const voter_name = document.getElementById('shared-voter-name').value.trim() || 'Guest Friend';
            await global.TripWiseAPI.post(`/trips/${t.id}/votes`, {
              shareCode: code,
              item_type,
              item_id: Number(item_id),
              vote_value: Number(vote_value),
              voter_name
            });
            ui.showToast('Vote recorded!', 'success');
            renderShared();
          });
        });
      } catch (err) {
        root.innerHTML = `<div class="empty-state"><h3>Shared trip unavailable</h3><p>${ui.escapeHtml(err.message)}</p></div>`;
      }
    }

    renderShared();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMyTripsPage();
    initSharedTripPage();
  });
})(window);
