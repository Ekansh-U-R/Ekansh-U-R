/**
 * TripWise Smart Trip Planner Module
 *
 * Manages:
 * - Loading destinations & saved trips (?tripId=...)
 * - Generating rule-based day-wise itineraries via POST /api/trips/:id/generate-itinerary
 * - Interactive editing: add, edit, remove, reorder activities, and regenerate single day
 * - Saving trips & itinerary items to PostgreSQL
 * - Syncing itinerary stops onto the Leaflet map with route lines
 */

(function attachPlannerModule(global) {
  let currentItems = [];
  let destinationsList = [];
  let activeTripId = null;
  let plannerMap = null;

  function getSelectedInterests() {
    return Array.from(document.querySelectorAll('#plan-interest-chips .chip.active')).map((el) =>
      el.getAttribute('data-interest')
    );
  }

  function renderTimeline() {
    const container = document.getElementById('itinerary-timeline-container');
    const ui = global.TripWiseUI;
    if (!container) return;

    if (currentItems.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h4>No activities in itinerary</h4>
          <p>Click <strong>Generate Itinerary</strong> or add a custom activity.</p>
        </div>`;
      return;
    }

    // Group items by day_number
    const grouped = new Map();
    currentItems.forEach((item, idx) => {
      const day = Number(item.day_number) || 1;
      if (!grouped.has(day)) grouped.set(day, []);
      grouped.get(day).push({ ...item, _index: idx });
    });

    const days = Array.from(grouped.keys()).sort((a, b) => a - b);

    container.innerHTML = days
      .map((day) => {
        const dayItems = grouped.get(day);
        const dayCost = dayItems.reduce((sum, x) => sum + Number(x.estimated_cost || 0), 0);

        return `
        <div style="margin-bottom:28px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
            <div>
              <span class="badge badge-forest" style="font-size:0.85rem;">Day ${day}</span>
              <span style="margin-left:10px;font-size:0.88rem;color:var(--muted-grey);">Est. activity cost: <strong>${ui.formatCurrency(dayCost)}/person</strong></span>
            </div>
            <button type="button" class="btn btn-sm btn-outline" data-regen-day="${day}">
              <i data-lucide="refresh-cw" style="width:14px;height:14px;"></i> Regenerate Day ${day}
            </button>
          </div>

          <div class="timeline">
            ${dayItems
              .map(
                (item, posInDay) => `
              <div class="timeline-item">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                  <div style="flex:1;min-width:220px;">
                    <span class="badge badge-teal" style="text-transform:capitalize;margin-bottom:6px;">${ui.escapeHtml(item.time_slot)} &bull; ${item.duration_hours} hrs</span>
                    <h4 style="margin:0 0 6px;">${ui.escapeHtml(item.title)}</h4>
                    <p style="color:var(--muted-grey);font-size:0.9rem;margin:0 0 8px;">${ui.escapeHtml(item.description)}</p>
                    <div style="font-size:0.82rem;color:var(--muted-grey);display:flex;gap:14px;flex-wrap:wrap;">
                      <span><i data-lucide="map-pin" style="width:13px;height:13px;display:inline;"></i> ${ui.escapeHtml(item.location_name || 'Destination')}</span>
                      <span><strong>Est. ${ui.formatCurrency(item.estimated_cost)}</strong> / person</span>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-outline" title="Move Up" data-move-up="${item._index}" ${posInDay === 0 ? 'disabled' : ''}>&uarr;</button>
                    <button type="button" class="btn btn-sm btn-outline" title="Move Down" data-move-down="${item._index}" ${posInDay === dayItems.length - 1 ? 'disabled' : ''}>&darr;</button>
                    <button type="button" class="btn btn-sm btn-outline" data-edit-idx="${item._index}">Edit</button>
                    <button type="button" class="btn btn-sm btn-danger" data-del-idx="${item._index}">Remove</button>
                  </div>
                </div>
              </div>`
              )
              .join('')}
          </div>
        </div>`;
      })
      .join('');

    // Wire item actions
    container.querySelectorAll('[data-del-idx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-del-idx'));
        const item = currentItems[idx];
        if (activeTripId && item.id) {
          try {
            await global.TripWiseAPI.delete(`/itinerary-items/${item.id}`);
          } catch (err) {
            ui.showToast(err.message, 'error');
            return;
          }
        }
        currentItems.splice(idx, 1);
        renderTimeline();
        syncMap();
        ui.showToast('Activity removed.', 'info');
      });
    });

    container.querySelectorAll('[data-edit-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-edit-idx'));
        openActivityModal(idx);
      });
    });

    container.querySelectorAll('[data-move-up]').forEach((btn) => {
      btn.addEventListener('click', () => reorderWithinDay(Number(btn.getAttribute('data-move-up')), -1));
    });

    container.querySelectorAll('[data-move-down]').forEach((btn) => {
      btn.addEventListener('click', () => reorderWithinDay(Number(btn.getAttribute('data-move-down')), 1));
    });

    container.querySelectorAll('[data-regen-day]').forEach((btn) => {
      btn.addEventListener('click', () => regenerateSingleDay(Number(btn.getAttribute('data-regen-day'))));
    });

    ui.refreshIcons();
  }

  async function reorderWithinDay(idx, direction) {
    const item = currentItems[idx];
    if (!item) return;
    const sameDayIndices = currentItems
      .map((x, i) => (Number(x.day_number) === Number(item.day_number) ? i : -1))
      .filter((i) => i !== -1);
    const pos = sameDayIndices.indexOf(idx);
    const targetPos = pos + direction;
    if (targetPos < 0 || targetPos >= sameDayIndices.length) return;

    const swapIdx = sameDayIndices[targetPos];
    [currentItems[idx], currentItems[swapIdx]] = [currentItems[swapIdx], currentItems[idx]];

    // Update sort_order cleanly
    currentItems.forEach((x, i) => {
      x.sort_order = i + 1;
    });

    if (activeTripId) {
      try {
        if (currentItems[idx].id) {
          await global.TripWiseAPI.put(`/itinerary-items/${currentItems[idx].id}`, { sort_order: currentItems[idx].sort_order });
        }
        if (currentItems[swapIdx].id) {
          await global.TripWiseAPI.put(`/itinerary-items/${currentItems[swapIdx].id}`, { sort_order: currentItems[swapIdx].sort_order });
        }
      } catch (_err) {
        // Non-blocking
      }
    }

    renderTimeline();
    syncMap();
  }

  async function regenerateSingleDay(dayNumber) {
    const destId = document.getElementById('plan-destination').value;
    const start = document.getElementById('plan-start').value;
    const end = document.getElementById('plan-end').value;
    const travellers = Number(document.getElementById('plan-travellers').value) || 2;
    const budget = Number(document.getElementById('plan-budget').value) || 18000;
    const style = document.getElementById('plan-style').value;
    const pace = document.getElementById('plan-pace').value;
    const interests = getSelectedInterests();

    const otherDaysAttrIds = currentItems
      .filter((i) => Number(i.day_number) !== dayNumber && i.attraction_id)
      .map((i) => i.attraction_id);

    try {
      const endpoint = activeTripId
        ? `/trips/${activeTripId}/generate-itinerary`
        : '/trips/preview/generate-itinerary';
      const res = await global.TripWiseAPI.post(endpoint, {
        destination_id: Number(destId),
        start_date: start,
        end_date: end,
        travellers,
        total_budget: budget,
        interests,
        travel_style: style,
        activity_pace: pace,
        onlyDay: dayNumber,
        excludeAttractionIds: otherDaysAttrIds
      });

      if (activeTripId) {
        currentItems = res.data || [];
      } else {
        const remaining = currentItems.filter((i) => Number(i.day_number) !== dayNumber);
        currentItems = [...remaining, ...(res.data || [])].sort(
          (a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order
        );
      }

      renderTimeline();
      syncMap();
      global.TripWiseUI.showToast(`Regenerated Day ${dayNumber} activities.`, 'success');
    } catch (err) {
      global.TripWiseUI.showToast(err.message || 'Could not regenerate day.', 'error');
    }
  }

  function openActivityModal(editIdx = null) {
    const isEdit = editIdx !== null && editIdx !== undefined;
    document.getElementById('activity-modal-title').textContent = isEdit ? 'Edit Activity' : 'Add Custom Activity';
    document.getElementById('act-index').value = isEdit ? String(editIdx) : '';

    if (isEdit) {
      const item = currentItems[editIdx];
      document.getElementById('act-day').value = item.day_number;
      document.getElementById('act-slot').value = item.time_slot;
      document.getElementById('act-title').value = item.title;
      document.getElementById('act-desc').value = item.description || '';
      document.getElementById('act-cost').value = item.estimated_cost || 0;
      document.getElementById('act-duration').value = item.duration_hours || 2;
      document.getElementById('act-location').value = item.location_name || '';
    } else {
      document.getElementById('act-day').value = 1;
      document.getElementById('act-slot').value = 'afternoon';
      document.getElementById('act-title').value = '';
      document.getElementById('act-desc').value = '';
      document.getElementById('act-cost').value = 300;
      document.getElementById('act-duration').value = 2;
      document.getElementById('act-location').value = '';
    }

    global.openModal('activity-modal');
  }

  async function syncMap() {
    if (!global.TripWiseMap) return;
    const destId = Number(document.getElementById('plan-destination').value);
    const dest = destinationsList.find((d) => Number(d.id) === destId);
    if (!dest) return;

    plannerMap = global.TripWiseMap.initMap('planner-map', dest.latitude, dest.longitude, 11);

    let nearbyHotels = [];
    try {
      const hRes = await global.TripWiseAPI.get(`/hotels/search?destinationId=${destId}&limit=4`);
      nearbyHotels = hRes.data || [];
    } catch (_err) {
      // Ignore map hotel overlay error
    }

    global.TripWiseMap.plotLocations(plannerMap, {
      hotels: nearbyHotels,
      itineraryStops: currentItems,
      connectRoute: true
    });
  }

  async function initPlannerPage() {
    const form = document.getElementById('planner-form');
    if (!form) return;

    await global.TripWiseAuth?.readyPromise;
    const ui = global.TripWiseUI;
    const destSelect = document.getElementById('plan-destination');
    const saveBtn = document.getElementById('save-trip-btn');
    const addActBtn = document.getElementById('open-add-activity-btn');

    // Default dates
    const today = new Date();
    const startDefault = new Date(today.getTime() + 10 * 86400000).toISOString().slice(0, 10);
    const endDefault = new Date(today.getTime() + 12 * 86400000).toISOString().slice(0, 10);
    document.getElementById('plan-start').value = startDefault;
    document.getElementById('plan-end').value = endDefault;

    try {
      const destRes = await global.TripWiseAPI.get('/destinations?limit=50');
      destinationsList = destRes.data || [];
      destSelect.innerHTML = destinationsList
        .map((d) => `<option value="${d.id}">${ui.escapeHtml(d.name)} (${ui.escapeHtml(d.country)})</option>`)
        .join('');

      const params = new URLSearchParams(window.location.search);
      const qDestId = params.get('destinationId');
      const qTripId = params.get('tripId');

      if (qDestId) {
        destSelect.value = qDestId;
        const picked = destinationsList.find((d) => String(d.id) === String(qDestId));
        if (picked) document.getElementById('plan-title').value = `${picked.name} Explorer`;
      } else if (destinationsList[0]) {
        document.getElementById('plan-title').value = `${destinationsList[0].name} Getaway`;
      }

      if (qTripId && global.TripWiseAuth?.currentUser) {
        activeTripId = Number(qTripId);
        const tripRes = await global.TripWiseAPI.get(`/trips/${activeTripId}`);
        const t = tripRes.data;
        document.getElementById('plan-title').value = t.title;
        destSelect.value = t.destination_id;
        document.getElementById('plan-start').value = String(t.start_date).slice(0, 10);
        document.getElementById('plan-end').value = String(t.end_date).slice(0, 10);
        document.getElementById('plan-travellers').value = t.travellers;
        document.getElementById('plan-budget').value = t.total_budget;
        document.getElementById('plan-style').value = t.travel_style;
        document.getElementById('plan-pace').value = t.activity_pace;
        currentItems = t.itinerary || [];
        document.getElementById('itinerary-heading').textContent = t.title;
        document.getElementById('itinerary-meta').textContent = 'Loaded saved trip from PostgreSQL.';
        saveBtn.disabled = false;
        addActBtn.disabled = false;
        renderTimeline();
      }

      syncMap();
    } catch (err) {
      ui.showToast(`Failed to initialize planner: ${err.message}`, 'error');
    }

    destSelect.addEventListener('change', () => {
      const picked = destinationsList.find((d) => String(d.id) === String(destSelect.value));
      if (picked && !activeTripId) {
        document.getElementById('plan-title').value = `${picked.name} Explorer`;
      }
      document.getElementById('planner-budget-link').href = `budget.html?destinationId=${destSelect.value}`;
      syncMap();
    });

    document.querySelectorAll('#plan-interest-chips .chip').forEach((chip) => {
      chip.addEventListener('click', () => chip.classList.toggle('active'));
    });

    // Generate Itinerary Handler
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const destId = Number(destSelect.value);
      const start = document.getElementById('plan-start').value;
      const end = document.getElementById('plan-end').value;
      const travellers = Number(document.getElementById('plan-travellers').value) || 2;
      const budget = Number(document.getElementById('plan-budget').value) || 18000;
      const style = document.getElementById('plan-style').value;
      const pace = document.getElementById('plan-pace').value;
      const interests = getSelectedInterests();

      if (new Date(end) < new Date(start)) {
        ui.showToast('End date must be on or after start date.', 'error');
        return;
      }

      const genBtn = document.getElementById('generate-itinerary-btn');
      genBtn.disabled = true;
      genBtn.textContent = 'Building Itinerary...';

      try {
        const endpoint = activeTripId
          ? `/trips/${activeTripId}/generate-itinerary`
          : '/trips/preview/generate-itinerary';

        const res = await global.TripWiseAPI.post(endpoint, {
          destination_id: destId,
          start_date: start,
          end_date: end,
          travellers,
          total_budget: budget,
          interests,
          travel_style: style,
          activity_pace: pace
        });

        currentItems = res.data || [];
        document.getElementById('itinerary-heading').textContent = document.getElementById('plan-title').value;
        document.getElementById('itinerary-meta').textContent =
          `${res.algorithm} • ${res.totalDays} day(s) • Daily activity target: ${ui.formatCurrency(res.dailyActivityBudget)}`;
        saveBtn.disabled = false;
        addActBtn.disabled = false;
        renderTimeline();
        syncMap();
        ui.showToast('Personalized itinerary generated!', 'success');
      } catch (err) {
        ui.showToast(err.message || 'Failed to generate itinerary.', 'error');
      } finally {
        genBtn.disabled = false;
        genBtn.innerHTML = '<i data-lucide="wand-2" style="width:17px;height:17px;"></i> Generate Itinerary';
        ui.refreshIcons();
      }
    });

    // Save Trip & Itinerary to PostgreSQL
    saveBtn.addEventListener('click', async () => {
      if (!global.TripWiseAuth?.currentUser) {
        ui.showToast('Please sign in to save your trip to My Trips.', 'warning');
        setTimeout(() => {
          window.location.href = `login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        }, 900);
        return;
      }

      const payload = {
        destination_id: Number(destSelect.value),
        title: document.getElementById('plan-title').value.trim(),
        start_date: document.getElementById('plan-start').value,
        end_date: document.getElementById('plan-end').value,
        travellers: Number(document.getElementById('plan-travellers').value),
        total_budget: Number(document.getElementById('plan-budget').value),
        travel_style: document.getElementById('plan-style').value,
        activity_pace: document.getElementById('plan-pace').value,
        interests: getSelectedInterests(),
        itinerary_items: currentItems
      };

      try {
        if (activeTripId) {
          await global.TripWiseAPI.put(`/trips/${activeTripId}`, payload);
          ui.showToast('Trip changes saved to PostgreSQL!', 'success');
        } else {
          const res = await global.TripWiseAPI.post('/trips', payload);
          activeTripId = res.data.id;
          ui.showToast('Trip & itinerary saved to My Trips!', 'success');
        }
      } catch (err) {
        ui.showToast(err.message || 'Could not save trip.', 'error');
      }
    });

    addActBtn.addEventListener('click', () => openActivityModal(null));

    const modalForm = document.getElementById('activity-modal-form');
    if (modalForm) {
      modalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const idxVal = document.getElementById('act-index').value;
        const itemData = {
          day_number: Number(document.getElementById('act-day').value) || 1,
          time_slot: document.getElementById('act-slot').value,
          title: document.getElementById('act-title').value.trim(),
          description: document.getElementById('act-desc').value.trim(),
          estimated_cost: Number(document.getElementById('act-cost').value) || 0,
          duration_hours: Number(document.getElementById('act-duration').value) || 2,
          location_name: document.getElementById('act-location').value.trim()
        };

        if (idxVal !== '') {
          const idx = Number(idxVal);
          const existing = currentItems[idx];
          if (activeTripId && existing.id) {
            await global.TripWiseAPI.put(`/itinerary-items/${existing.id}`, itemData);
          }
          currentItems[idx] = { ...existing, ...itemData };
          ui.showToast('Activity updated!', 'success');
        } else {
          let newItem = { ...itemData, sort_order: currentItems.length + 1 };
          if (activeTripId) {
            const res = await global.TripWiseAPI.post('/itinerary-items', { ...newItem, trip_id: activeTripId });
            newItem = res.data;
          }
          currentItems.push(newItem);
          ui.showToast('Custom activity added!', 'success');
        }

        currentItems.sort((a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order);
        global.closeModal('activity-modal');
        renderTimeline();
        syncMap();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', initPlannerPage);
})(window);
