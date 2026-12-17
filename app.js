(() => {
  const $ = (id) => document.getElementById(id);
  const form = $("advisory-form");
  const locationEl = $("location");
  const cropEl = $("crop");
  const sowingEl = $("sowing_date");
  const metaBox = $("meta-box");
  const contextLine = $("context-line");
  const stagePill = $("stage-pill");
  const topActions = $("top-actions");
  const forecastEl = $("forecast");
  const errorEl = $("error");
  const disclaimerEl = $("disclaimer");

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDate(iso) {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.classList.toggle("hidden", !msg);
  }

  function setLoading(on) {
    const btn = form.querySelector("button");
    btn.disabled = on;
    btn.textContent = on ? "Generating advisory..." : "Get advisory";
  }

  function priorityLabel(p) {
    const v = (p || "low").toLowerCase();
    return `<span class="tag ${esc(v)}">${esc(v)} priority</span>`;
  }

  async function loadMeta() {
    const res = await fetch("/api/meta");
    const meta = await res.json();
    locationEl.innerHTML = meta.locations.map(l => `<option value="${esc(l.key)}">${esc(l.name)}</option>`).join("");
    cropEl.innerHTML = meta.crops.map(c => `<option value="${esc(c.key)}">${esc(c.name)}</option>`).join("");

    // sensible defaults for demo
    locationEl.value = "anantapur";
    cropEl.value = "cotton";
    const base = new Date((meta.forecast_start_date || new Date().toISOString().slice(0, 10)) + "T00:00:00");
    base.setDate(base.getDate() - 35);
    const yyyy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, "0");
    const dd = String(base.getDate()).padStart(2, "0");
    sowingEl.value = `${yyyy}-${mm}-${dd}`;

    metaBox.textContent =
      `Data source: ${meta.source}\n` +
      `Locations: ${meta.locations.map(l => l.name).join(", ")}\n` +
      `Crops configured: ${meta.crops.map(c => c.name).join(", ")}\n` +
      `Note: This is a prototype. Real deployment should use live IMD API/bulletins and validated local rules.`;
  }

  function renderTopActions(items) {
    if (!items || items.length === 0) {
      topActions.className = "cards empty-state";
      topActions.innerHTML = "No specific risk/action triggered for the next 3 days. Continue routine monitoring and check updated forecast.";
      return;
    }
    topActions.className = "cards";
    topActions.innerHTML = items.map(it => `
      <article class="card priority-${esc(it.priority)}">
        <div class="card-top">
          ${priorityLabel(it.priority)}
          <span class="card-cat">${esc(it.category)}</span>
        </div>
        <h4>${esc(it.action)}</h4>
        <p>${esc(it.message)}</p>
        <div class="reason"><strong>Why:</strong> ${esc(it.reason)}${it.trigger && it.trigger.warning ? ` (Warning: ${esc(it.trigger.warning)})` : ""}</div>
        <div class="when">When: ${esc(fmtDate(it.date))}</div>
      </article>
    `).join("");
  }

  function renderForecast(days) {
    if (!days || days.length === 0) {
      forecastEl.className = "forecast-list empty-state";
      forecastEl.innerHTML = "No forecast data.";
      return;
    }
    forecastEl.className = "forecast-list";
    forecastEl.innerHTML = days.map(day => {
      const w = day.weather || {};
      const advisories = day.advisories || [];
      const warningChip = w.warning ? `<span class="chip warn">⚠ ${esc(w.warning)}</span>` : "";
      return `
        <div class="day">
          <div class="day-header">
            <div>
              <div class="day-date">${esc(fmtDate(day.date))} <span class="muted">(${esc(day.date)})</span></div>
              <div class="day-stage">Crop stage: ${esc(day.stage.label)} (day ${esc(day.stage.daySinceSowing)})</div>
            </div>
            <div class="weather-chips">
              <span class="chip">🌡 ${esc(w.tmin_c)}–${esc(w.tmax_c)}°C</span>
              <span class="chip rain">🌧 Rain ${esc(w.rain_mm)} mm</span>
              <span class="chip">💧 RH ${esc(w.rh_morning_pct)}%</span>
              <span class="chip">💨 Wind ${esc(w.wind_kmph)} km/h</span>
              <span class="chip">Next 3d rain: ${esc(day.rain_next3_mm)} mm</span>
              ${warningChip}
            </div>
          </div>
          <div class="day-advice">
            ${advisories.length ? advisories.map(a => `
              <div class="advice-row ${esc(a.priority)}">
                <div class="advice-head">
                  ${priorityLabel(a.priority)}
                  <span class="card-cat">${esc(a.category)}</span>
                  <span class="advice-action">${esc(a.action)}</span>
                </div>
                <div class="advice-msg">${esc(a.message)}</div>
                <div class="advice-why"><strong>Why:</strong> ${esc(a.reason)}</div>
              </div>
            `).join("") : `<div class="no-advice">No specific advisory triggered by rules for this day. Follow routine crop management.</div>`}
          </div>
        </div>
      `;
    }).join("");
  }

  function render(result) {
    const m = result.meta;
    contextLine.textContent = `${m.crop.name} • ${m.location.name} • Sowing ${m.sowing_date} • Forecast issued ${m.location.issued_at}`;
    const stageNote = m.current_stage.note ? ` — ${m.current_stage.note}` : "";
    stagePill.textContent = `Current stage: ${m.current_stage.label} (day ${m.current_stage.daySinceSowing})${stageNote}`;
    stagePill.classList.remove("hidden");
    renderTopActions(result.top_actions || []);
    renderForecast(result.forecast || []);
    disclaimerEl.textContent = m.disclaimer;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    setLoading(true);
    try {
      const params = new URLSearchParams({
        location: locationEl.value,
        crop: cropEl.value,
        sowing_date: sowingEl.value,
      });
      const res = await fetch(`/api/advisory?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to get advisory");
      render(data);
    } catch (err) {
      showError(err.message || String(err));
    } finally {
      setLoading(false);
    }
  });

  loadMeta()
    .then(() => form.dispatchEvent(new Event("submit")))
    .catch((err) => {
      metaBox.textContent = "Failed to load metadata.";
      showError(err.message || String(err));
    });
})();
