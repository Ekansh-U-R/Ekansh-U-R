/**
 * TripWise Smart Budget Optimizer Module
 *
 * Interactive live budget calculator with Chart.js visualizations
 * (Doughnut expense distribution + Bar daily projection), over-budget alerts,
 * and PostgreSQL lower-cost hotel swap recommendations.
 */

(function attachBudgetModule(global) {
  let doughnutChart = null;
  let barChart = null;
  let userTrips = [];

  function renderCharts(result) {
    if (!global.Chart) return;

    const cats = result.categories;
    const labels = ['Accommodation', 'Food', 'Transport', 'Activities', 'Shopping', 'Misc', 'Contingency'];
    const values = [
      cats.accommodation,
      cats.food,
      cats.transport,
      cats.activities,
      cats.shopping,
      cats.miscellaneous,
      cats.contingency
    ];
    const colors = ['#142D2A', '#287C70', '#E8B978', '#4F9A8F', '#9BB7B2', '#77827E', '#C9964D'];

    const doughnutCtx = document.getElementById('budget-doughnut-chart');
    if (doughnutCtx) {
      if (doughnutChart) doughnutChart.destroy();
      doughnutChart = new global.Chart(doughnutCtx, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#FFFFFF' }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }

    const barCtx = document.getElementById('budget-bar-chart');
    if (barCtx) {
      if (barChart) barChart.destroy();
      barChart = new global.Chart(barCtx, {
        type: 'bar',
        data: {
          labels: result.dailyBreakdown.map((d) => d.label),
          datasets: [
            {
              label: 'Accommodation (₹)',
              data: result.dailyBreakdown.map((d) => d.accommodation),
              backgroundColor: '#142D2A',
              borderRadius: 6
            },
            {
              label: 'Daily Activities & Living (₹)',
              data: result.dailyBreakdown.map((d) => d.otherExpenses),
              backgroundColor: '#287C70',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { stacked: true },
            y: { stacked: true, beginAtZero: true }
          },
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }
  }

  async function recalculateBudget() {
    const ui = global.TripWiseUI;
    const payload = {
      destination_id: document.getElementById('bud-destination').value || null,
      total_budget: Number(document.getElementById('bud-total').value) || 0,
      travellers: Number(document.getElementById('bud-travellers').value) || 1,
      days: Number(document.getElementById('bud-days').value) || 3,
      accommodation: Number(document.getElementById('bud-accommodation').value) || 0,
      food: Number(document.getElementById('bud-food').value) || 0,
      transport: Number(document.getElementById('bud-transport').value) || 0,
      activities: Number(document.getElementById('bud-activities').value) || 0,
      shopping: Number(document.getElementById('bud-shopping').value) || 0,
      miscellaneous: Number(document.getElementById('bud-misc').value) || 0,
      contingency: Number(document.getElementById('bud-contingency').value) || 0
    };

    try {
      const res = await global.TripWiseAPI.post('/budget/calculate', payload);
      const data = res.data;

      document.getElementById('kpi-total-budget').textContent = ui.formatCurrency(data.totalBudget);
      document.getElementById('kpi-estimated').textContent = ui.formatCurrency(data.totalEstimatedCost);
      const remEl = document.getElementById('kpi-remaining');
      remEl.textContent = ui.formatCurrency(data.remainingBudget);
      remEl.style.color = data.remainingBudget < 0 ? 'var(--danger)' : 'var(--success)';
      document.getElementById('kpi-per-person').textContent = ui.formatCurrency(data.costPerPerson);
      document.getElementById('kpi-daily-avg').textContent = ui.formatCurrency(data.dailyAverageExpense);

      const alertBanner = document.getElementById('budget-alert-banner');
      if (data.isOverBudget) {
        alertBanner.style.display = 'block';
        alertBanner.innerHTML = `
          <div class="demo-notice" style="background:var(--danger-bg);border-color:var(--danger);color:var(--danger);">
            <i data-lucide="alert-triangle" style="width:18px;height:18px;flex-shrink:0;"></i>
            <span><strong>Budget Exceeded by ${ui.formatCurrency(data.overageAmount)}:</strong> Try adjusting shopping/miscellaneous costs or applying a lower-cost stay below.</span>
          </div>`;
      } else {
        alertBanner.style.display = 'none';
      }

      const altContainer = document.getElementById('budget-alternatives-list');
      if (data.hotelAlternatives && data.hotelAlternatives.length > 0) {
        altContainer.innerHTML = data.hotelAlternatives
          .map(
            (h) => `
          <div class="stat-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
            <div>
              <span class="badge badge-success" style="margin-bottom:6px;">Save ${ui.formatCurrency(h.potential_savings)}</span>
              <h4 style="margin-bottom:4px;">${ui.escapeHtml(h.name)}</h4>
              <p style="font-size:0.84rem;color:var(--muted-grey);margin:0;">${ui.escapeHtml(h.location_area)} &bull; ${h.demo_rating}&#9733;</p>
              <p style="font-size:0.86rem;margin:6px 0 0;"><strong>${ui.formatCurrency(h.projected_accommodation_cost)}</strong> for ${data.nights} night(s)</p>
            </div>
            <button type="button" class="btn btn-sm btn-primary" data-apply-stay-cost="${h.projected_accommodation_cost}">Apply Stay Cost</button>
          </div>`
          )
          .join('');

        altContainer.querySelectorAll('[data-apply-stay-cost]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.getElementById('bud-accommodation').value = btn.getAttribute('data-apply-stay-cost');
            recalculateBudget();
            ui.showToast('Updated accommodation estimate with selected stay!', 'success');
          });
        });
      } else {
        altContainer.innerHTML = `<p style="color:var(--muted-grey);grid-column:1/-1;margin:0;">Your current accommodation estimate is already among the lowest demo rates for this destination.</p>`;
      }

      renderCharts(data);
      ui.refreshIcons();
    } catch (err) {
      ui.showToast(err.message || 'Could not calculate budget.', 'error');
    }
  }

  async function initBudgetPage() {
    const destSelect = document.getElementById('bud-destination');
    if (!destSelect) return;

    await global.TripWiseAuth?.readyPromise;
    const ui = global.TripWiseUI;
    const tripSelect = document.getElementById('bud-trip-select');
    const saveBtn = document.getElementById('save-budget-trip-btn');

    try {
      const destRes = await global.TripWiseAPI.get('/destinations?limit=50');
      const dests = destRes.data || [];
      destSelect.innerHTML = dests
        .map((d) => `<option value="${d.id}">${ui.escapeHtml(d.name)} (${ui.escapeHtml(d.country)})</option>`)
        .join('');

      const qDestId = new URLSearchParams(window.location.search).get('destinationId');
      if (qDestId) destSelect.value = qDestId;

      if (global.TripWiseAuth?.currentUser) {
        const tripsRes = await global.TripWiseAPI.get('/trips');
        userTrips = tripsRes.data || [];
        userTrips.forEach((t) => {
          const opt = document.createElement('option');
          opt.value = t.id;
          opt.textContent = `${t.title} (${t.destination_name})`;
          tripSelect.appendChild(opt);
        });

        const qTripId = new URLSearchParams(window.location.search).get('tripId');
        if (qTripId) {
          tripSelect.value = qTripId;
          loadSelectedTripIntoForm(qTripId);
        }
      }
    } catch (_err) {
      // Non-blocking
    }

    function loadSelectedTripIntoForm(tripId) {
      const trip = userTrips.find((t) => String(t.id) === String(tripId));
      if (!trip) {
        saveBtn.style.display = 'none';
        return;
      }
      saveBtn.style.display = 'inline-flex';
      destSelect.value = trip.destination_id;
      document.getElementById('bud-total').value = trip.total_budget;
      document.getElementById('bud-travellers').value = trip.travellers;
      const days = Math.max(
        1,
        Math.round((new Date(trip.end_date) - new Date(trip.start_date)) / 86400000) + 1
      );
      document.getElementById('bud-days').value = days;
      const b = trip.budget_breakdown || {};
      if (b.accommodation !== undefined) document.getElementById('bud-accommodation').value = b.accommodation;
      if (b.food !== undefined) document.getElementById('bud-food').value = b.food;
      if (b.transport !== undefined) document.getElementById('bud-transport').value = b.transport;
      if (b.activities !== undefined) document.getElementById('bud-activities').value = b.activities;
      if (b.shopping !== undefined) document.getElementById('bud-shopping').value = b.shopping;
      if (b.miscellaneous !== undefined) document.getElementById('bud-misc').value = b.miscellaneous;
      if (b.contingency !== undefined) document.getElementById('bud-contingency').value = b.contingency;
    }

    tripSelect.addEventListener('change', () => {
      loadSelectedTripIntoForm(tripSelect.value);
      recalculateBudget();
    });

    let debounce;
    document.querySelectorAll('.budget-input, #bud-total, #bud-travellers, #bud-days, #bud-destination').forEach((el) => {
      el.addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(recalculateBudget, 180);
      });
      el.addEventListener('change', recalculateBudget);
    });

    saveBtn.addEventListener('click', async () => {
      const tripId = tripSelect.value;
      if (!tripId) return;
      try {
        await global.TripWiseAPI.put(`/trips/${tripId}`, {
          total_budget: Number(document.getElementById('bud-total').value) || 0,
          budget_breakdown: {
            accommodation: Number(document.getElementById('bud-accommodation').value) || 0,
            food: Number(document.getElementById('bud-food').value) || 0,
            transport: Number(document.getElementById('bud-transport').value) || 0,
            activities: Number(document.getElementById('bud-activities').value) || 0,
            shopping: Number(document.getElementById('bud-shopping').value) || 0,
            miscellaneous: Number(document.getElementById('bud-misc').value) || 0,
            contingency: Number(document.getElementById('bud-contingency').value) || 0
          }
        });
        ui.showToast('Budget breakdown saved to your trip!', 'success');
      } catch (err) {
        ui.showToast(err.message || 'Could not save budget.', 'error');
      }
    });

    recalculateBudget();
  }

  document.addEventListener('DOMContentLoaded', initBudgetPage);
})(window);
