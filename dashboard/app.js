(function () {
  const data = window.DASHBOARD_DATA || {
    generated_at: null, companies: [], entries: [], heatmap: {},
    bar_counts: {}, category_counts: {}, meta: {},
  };

  const CATEGORY_META = {
    "New Feature": { varName: "--status-good", icon: "✨" },
    "Bug Fix": { varName: "--status-warning", icon: "🔧" },
    "Breaking Change": { varName: "--status-critical", icon: "⚠" },
    "Improvement": { varName: "--status-neutral", icon: "⬆" },
  };

  function isDarkMode() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark") return true;
    if (attr === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function companyColor(companyId) {
    const c = data.companies.find((c) => c.id === companyId);
    if (!c) return "#898781";
    return isDarkMode() ? c.color_dark || c.color : c.color;
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function formatDate(iso) {
    if (!iso) return "Undated";
    const d = new Date(iso + "T00:00:00");
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  }

  function formatRelative(iso) {
    if (!iso) return "never";
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const mins = Math.round(diffMs / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.round(hrs / 24);
    return `${days}d ago`;
  }

  // ---------- Stat tiles ----------
  function renderStats() {
    const el = document.getElementById("stats");
    const categoryDots = Object.entries(data.category_counts || {})
      .map(([cat, count]) => {
        const meta = CATEGORY_META[cat] || { varName: "--status-neutral" };
        return `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px;font-size:12.5px;color:var(--text-secondary);">
          <span style="width:8px;height:8px;border-radius:50%;background:var(${meta.varName});display:inline-block;"></span>${cat} (${count})
        </span>`;
      })
      .join("");

    el.innerHTML = `
      <div class="stat-tile">
        <div class="label">Total updates tracked</div>
        <div class="value">${data.meta.total_entries ?? 0}</div>
      </div>
      <div class="stat-tile">
        <div class="label">New this run</div>
        <div class="value">${data.meta.total_new_this_run ?? 0}</div>
      </div>
      <div class="stat-tile">
        <div class="label">Companies tracked</div>
        <div class="value">${data.companies.length}</div>
      </div>
      <div class="stat-tile">
        <div class="label">By category</div>
        <div style="margin-top:8px; display:flex; flex-wrap:wrap;">${categoryDots || '<span style="color:var(--muted);font-size:12.5px;">No data yet</span>'}</div>
      </div>
    `;
  }

  // ---------- Bar chart ----------
  let barChartInstance = null;
  const valueLabelPlugin = {
    id: "valueLabel",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      chart.data.datasets.forEach((dataset, di) => {
        const meta = chart.getDatasetMeta(di);
        meta.data.forEach((bar, i) => {
          const value = dataset.data[i];
          ctx.save();
          ctx.fillStyle = cssVar("--text-primary");
          ctx.font = "600 12px system-ui, -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(String(value), bar.x, bar.y - 8);
          ctx.restore();
        });
      });
    },
  };

  function renderBarChart() {
    const ctx = document.getElementById("barChart");
    const labels = data.companies.map((c) => c.name);
    const values = data.companies.map((c) => data.bar_counts[c.id] || 0);
    const colors = data.companies.map((c) => companyColor(c.id));

    if (barChartInstance) barChartInstance.destroy();
    if (!window.Chart) return;

    barChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{ data: values, backgroundColor: colors, borderRadius: 4, maxBarThickness: 44 }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: (item) => ` ${item.formattedValue} updates tracked` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: cssVar("--text-secondary") } },
          y: {
            beginAtZero: true,
            grid: { color: cssVar("--gridline") },
            ticks: { color: cssVar("--muted"), precision: 0 },
          },
        },
      },
      plugins: [valueLabelPlugin],
    });
  }

  // ---------- Heatmaps ----------
  function buildHeatmapDays(numWeeks) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const totalDays = numWeeks * 7;
    const start = new Date(today);
    start.setDate(start.getDate() - (totalDays - 1));
    start.setDate(start.getDate() - start.getDay());
    const days = [];
    const cur = new Date(start);
    while (cur <= today) {
      days.push(cur.toISOString().slice(0, 10));
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }

  function bucketFor(count) {
    if (!count) return 0;
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count <= 4) return 3;
    return 4;
  }

  const BUCKET_MIX = [0, 30, 50, 75, 100];

  function renderHeatmaps() {
    const container = document.getElementById("heatmaps");
    const days = buildHeatmapDays(13);
    container.innerHTML = "";

    data.companies.forEach((company) => {
      const counts = data.heatmap[company.id] || {};
      const color = companyColor(company.id);

      const group = document.createElement("div");
      group.className = "heatmap-group";

      const header = document.createElement("div");
      header.className = "heatmap-header";
      header.innerHTML = `<span class="heatmap-swatch" style="background:${color}"></span><span>${company.name}</span>`;
      group.appendChild(header);

      const grid = document.createElement("div");
      grid.className = "heatmap-grid";

      days.forEach((day) => {
        const count = counts[day] || 0;
        const b = bucketFor(count);
        const cell = document.createElement("div");
        cell.className = "heatmap-cell";
        cell.title = `${formatDate(day)}: ${count} update${count === 1 ? "" : "s"}`;
        if (b > 0) {
          cell.style.background = `color-mix(in oklab, ${color} ${BUCKET_MIX[b]}%, var(--surface-1))`;
        }
        grid.appendChild(cell);
      });

      group.appendChild(grid);
      container.appendChild(group);
    });
  }

  // ---------- Feed ----------
  function categoryChip(category, matched) {
    const meta = CATEGORY_META[category] || { varName: "--status-neutral", icon: "•" };
    return `<span class="category-chip" title="Matched keyword: ${matched || "n/a"}"
      style="background: color-mix(in oklab, var(${meta.varName}) 14%, var(--surface-1)); border-left-color: var(${meta.varName});">
      ${meta.icon} ${category}
    </span>`;
  }

  function entryCard(entry) {
    const color = companyColor(entry.company_id);
    const companyName = (data.companies.find((c) => c.id === entry.company_id) || {}).name || entry.company_id;
    const titleHtml = entry.url
      ? `<a href="${entry.url}" target="_blank" rel="noopener">${escapeHtml(entry.title || "(untitled)")}</a>`
      : escapeHtml(entry.title || "(untitled)");

    return `
      <div class="entry-card">
        <div class="entry-top">
          <span class="company-badge"><span class="company-dot" style="background:${color}"></span>${companyName}</span>
          ${entry.is_new ? '<span class="new-ribbon">NEW</span>' : ""}
        </div>
        <p class="entry-title">${titleHtml}</p>
        ${entry.description ? `<p class="entry-desc" onclick="this.classList.toggle('expanded')">${escapeHtml(entry.description)}</p>` : ""}
        <div class="entry-bottom">
          ${categoryChip(entry.category, entry.category_matched)}
          <span class="entry-date">${entry.date_raw || formatDate(entry.date)}</span>
        </div>
      </div>
    `;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function currentFilters() {
    return {
      company: document.getElementById("filter-company").value,
      category: document.getElementById("filter-category").value,
      newOnly: document.getElementById("filter-new").checked,
    };
  }

  function renderFeed() {
    const { company, category, newOnly } = currentFilters();
    const feed = document.getElementById("feed");

    const filtered = data.entries.filter((e) => {
      if (company !== "all" && e.company_id !== company) return false;
      if (category !== "all" && e.category !== category) return false;
      if (newOnly && !e.is_new) return false;
      return true;
    });

    document.getElementById("filter-count").textContent =
      `${filtered.length} of ${data.entries.length} updates`;

    if (filtered.length === 0) {
      feed.innerHTML = '<div class="empty-state">No updates match these filters yet.</div>';
      return;
    }

    const groups = new Map();
    filtered.forEach((e) => {
      const key = e.date || "undated";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    });

    const sortedKeys = Array.from(groups.keys()).sort((a, b) => (a < b ? 1 : -1));
    feed.innerHTML = sortedKeys
      .map((key) => {
        const heading = key === "undated" ? "Undated" : formatDate(key);
        const cards = groups.get(key).map(entryCard).join("");
        return `<div class="date-group"><h3 class="date-heading">${heading}</h3><div class="entry-grid">${cards}</div></div>`;
      })
      .join("");
  }

  // ---------- Filter setup ----------
  function setupFilters() {
    const companySelect = document.getElementById("filter-company");
    data.companies.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.name;
      companySelect.appendChild(opt);
    });

    ["filter-company", "filter-category", "filter-new"].forEach((id) => {
      document.getElementById(id).addEventListener("change", renderFeed);
    });
  }

  // ---------- Theme ----------
  function setupTheme() {
    const root = document.documentElement;
    const icon = document.getElementById("theme-icon");
    const stored = localStorage.getItem("theme");
    if (stored) root.setAttribute("data-theme", stored);
    icon.textContent = isDarkMode() ? "☀️" : "🌙";

    document.getElementById("theme-toggle").addEventListener("click", () => {
      const next = isDarkMode() ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
      icon.textContent = next === "dark" ? "☀️" : "🌙";
      renderBarChart();
      renderHeatmaps();
      renderFeed();
    });
  }

  function renderHeader() {
    document.getElementById("last-updated").textContent = data.generated_at
      ? `Updated ${formatRelative(data.generated_at)}`
      : "No data yet — run the pipeline";
    document.getElementById("footer-generated").textContent = data.generated_at
      ? `Generated ${new Date(data.generated_at).toLocaleString()}`
      : "No data generated yet";
  }

  setupTheme();
  setupFilters();
  renderHeader();
  renderStats();
  renderBarChart();
  renderHeatmaps();
  renderFeed();
})();
