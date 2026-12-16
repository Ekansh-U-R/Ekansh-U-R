/**
 * TripWise Interactive Map Module (Leaflet.js + OpenStreetMap)
 *
 * Plots destinations, attractions, hotels, and itinerary route lines
 * with distinct markers, popups, and automatic viewport bounds fitting.
 */

(function attachMapModule(global) {
  function createPinIcon(color, labelText = '') {
    if (!global.L) return null;
    return global.L.divIcon({
      className: 'tw-custom-pin',
      html: `<div style="
        background:${color};
        color:#FFFFFF;
        width:28px;
        height:28px;
        border-radius:50%;
        border:2px solid #FFFFFF;
        box-shadow:0 3px 8px rgba(0,0,0,0.28);
        display:flex;
        align-items:center;
        justify-content:center;
        font-family:Inter,sans-serif;
        font-size:11px;
        font-weight:700;
      ">${labelText}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14]
    });
  }

  function initMap(containerId, centerLat, centerLng, zoom = 12) {
    const el = document.getElementById(containerId);
    if (!el || !global.L) return null;

    // Clean up existing Leaflet instance if re-rendering on the same container
    if (el._tripwiseMap) {
      el._tripwiseMap.remove();
      el._tripwiseMap = null;
    }

    const map = global.L.map(el, { scrollWheelZoom: false }).setView([centerLat, centerLng], zoom);
    global.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(map);

    el._tripwiseMap = map;
    setTimeout(() => map.invalidateSize(), 150);
    return map;
  }

  function plotLocations(map, { attractions = [], hotels = [], itineraryStops = [], connectRoute = false } = {}) {
    if (!map || !global.L) return;
    const boundsPoints = [];
    const ui = global.TripWiseUI;

    // Attractions (Travel Teal)
    attractions.forEach((a) => {
      if (!a.latitude || !a.longitude) return;
      const lat = Number(a.latitude);
      const lng = Number(a.longitude);
      boundsPoints.push([lat, lng]);
      const marker = global.L.marker([lat, lng], { icon: createPinIcon('#287C70', 'A') }).addTo(map);
      marker.bindPopup(`
        <strong>${ui.escapeHtml(a.name)}</strong><br/>
        <span style="color:#77827E;">${ui.escapeHtml(a.category || 'Attraction')}</span><br/>
        Est. Entry/Cost: ${ui.formatCurrency(a.estimated_cost || 0)}
      `);
    });

    // Hotels (Sand Gold)
    hotels.forEach((h) => {
      if (!h.latitude || !h.longitude) return;
      const lat = Number(h.latitude);
      const lng = Number(h.longitude);
      boundsPoints.push([lat, lng]);
      const marker = global.L.marker([lat, lng], { icon: createPinIcon('#C9964D', 'H') }).addTo(map);
      marker.bindPopup(`
        <strong>${ui.escapeHtml(h.name)}</strong><br/>
        <span style="color:#77827E;">${ui.escapeHtml(h.location_area || 'Stay')}</span><br/>
        Demo Rate: ${ui.formatCurrency(h.price_per_night)}/night
      `);
    });

    // Numbered Itinerary Stops
    const routeCoords = [];
    itineraryStops.forEach((stop, idx) => {
      if (!stop.latitude || !stop.longitude) return;
      const lat = Number(stop.latitude);
      const lng = Number(stop.longitude);
      boundsPoints.push([lat, lng]);
      routeCoords.push([lat, lng]);

      const marker = global.L.marker([lat, lng], { icon: createPinIcon('#142D2A', String(idx + 1)) }).addTo(map);
      marker.bindPopup(`
        <strong>Stop ${idx + 1}: ${ui.escapeHtml(stop.title)}</strong><br/>
        Day ${stop.day_number} &bull; ${ui.escapeHtml(stop.time_slot)}<br/>
        ${ui.escapeHtml(stop.location_name || '')}
      `);
    });

    if (connectRoute && routeCoords.length > 1) {
      global.L.polyline(routeCoords, {
        color: '#287C70',
        weight: 3,
        opacity: 0.78,
        dashArray: '6, 8'
      }).addTo(map);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [34, 34] });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    }
  }

  global.TripWiseMap = {
    initMap,
    plotLocations
  };
})(window);
