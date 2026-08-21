(function () {
  const data = window.DASHBOARD_DATA || {
    generated_at: null, companies: [], entries: [], heatmap: {},
    bar_counts: {}, category_counts: {}, meta: {},
  };

  const CATEGORY_ORDER = ["New Feature", "Improvement", "Bug Fix", "Breaking Change"];
  const CATEGORY_META = {
    "New Feature": { cls: "feature", icon: "✦", legendCls: "feat", legendLabel: "Feat", cssVar: "--cat-feature" },
    "Improvement": { cls: "improvement", icon: "▲", legendCls: "imp", legendLabel: "Imp", cssVar: "--cat-improvement" },
    "Bug Fix": { cls: "bugfix", icon: "●", legendCls: "fix", legendLabel: "Fix", cssVar: "--cat-bugfix" },
    "Breaking Change": { cls: "breaking", icon: "✖", legendCls: "break", legendLabel: "Breaking", cssVar: "--cat-breaking" },
  };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function formatDateHeading(iso) {
    if (!iso || iso === "undated") return "Undated";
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

  // ---------- Theme ----------
  function setupTheme() {
    const root = document.documentElement;
    const stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") root.setAttribute("data-theme", stored);

    document.getElementById("themeToggle").addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    });
  }

  // ---------- Header ----------
  function renderHeader() {
    const n = data.companies.length;
    document.getElementById("systemStatusText").textContent = `${n}/${n} Scrapers Active`;
    document.getElementById("lastRunTime").textContent = data.generated_at
      ? `${formatRelative(data.generated_at)} (${new Date(data.generated_at).toLocaleString()})`
      : "No data yet";
  }

  // ---------- Stat cards ----------
  function renderStats() {
    document.getElementById("statTotal").textContent = data.meta.total_entries ?? 0;
    document.getElementById("statNew").textContent = data.meta.total_new_this_run ?? 0;
    document.getElementById("statCompanies").textContent = data.companies.length;

    const now = new Date();
    const thisMonthCount = data.entries.filter((e) => {
      if (!e.date) return false;
      const d = new Date(e.date + "T00:00:00");
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
    document.getElementById("statTotalTrend").textContent = thisMonthCount
      ? `+${thisMonthCount} this month`
      : "";

    const companiesWithNew = data.companies.filter((c) => c.new_since_last_run > 0).length;
    document.getElementById("statNewSub").textContent = companiesWithNew
      ? `Across ${companiesWithNew} compan${companiesWithNew === 1 ? "y" : "ies"}`
      : "No new updates this run";

    const avatars = document.getElementById("companyAvatars");
    avatars.innerHTML = data.companies
      .map((c) => `<span class="c-tag ${c.id}" title="${escapeHtml(c.name)}">${escapeHtml(c.name[0])}</span>`)
      .join("");

    const total = Object.values(data.category_counts).reduce((a, b) => a + b, 0) || 1;
    const bar = document.getElementById("categoryBreakdownBar");
    bar.innerHTML = CATEGORY_ORDER.map((cat) => {
      const count = data.category_counts[cat] || 0;
      if (!count) return "";
      const meta = CATEGORY_META[cat];
      const pct = ((count / total) * 100).toFixed(1);
      return `<div class="bar-seg ${meta.legendCls}" style="width:${pct}%" title="${escapeHtml(cat)}: ${count}"></div>`;
    }).join("");

    const legend = document.getElementById("categoryLegend");
    legend.innerHTML = CATEGORY_ORDER.map((cat) => {
      const meta = CATEGORY_META[cat];
      return `<span><i class="dot ${meta.legendCls}"></i> ${meta.legendLabel}</span>`;
    }).join("");
  }

  // ---------- Heatmap (13 weekly buckets per company) ----------
  function computeWeeklyBuckets(companyId) {
    const counts = data.heatmap[companyId] || {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weeks = [];
    for (let w = 12; w >= 0; w--) {
      const weekEnd = new Date(today);
      weekEnd.setDate(weekEnd.getDate() - w * 7);
      let sum = 0;
      for (let d = 0; d < 7; d++) {
        const day = new Date(weekEnd);
        day.setDate(day.getDate() - d);
        const key = day.toISOString().slice(0, 10);
        sum += counts[key] || 0;
      }
      weeks.push(sum);
    }
    return weeks;
  }

  function renderHeatmap() {
    const labelsEl = document.getElementById("heatmapLabels");
    const gridEl = document.getElementById("heatmapGrid");
    labelsEl.innerHTML = data.companies.map((c) => `<span>${escapeHtml(c.name)}</span>`).join("");

    gridEl.innerHTML = "";
    data.companies.forEach((company) => {
      const weeks = computeWeeklyBuckets(company.id);
      const max = Math.max(1, ...weeks);
      const row = document.createElement("div");
      row.className = "heatmap-row";
      weeks.forEach((count) => {
        const level = count === 0 ? 0 : Math.max(1, Math.ceil((count / max) * 4));
        const cell = document.createElement("div");
        cell.className = `hm-cell level-${level}`;
        cell.title = `${company.name}: ${count} update${count === 1 ? "" : "s"} that week`;
        row.appendChild(cell);
      });
      gridEl.appendChild(row);
    });
  }

  // ---------- Bar chart (share of total volume) ----------
  function renderBarChart() {
    const el = document.getElementById("companyBarChart");
    const total = data.meta.total_entries || 1;
    el.innerHTML = data.companies
      .slice()
      .sort((a, b) => b.total_entries - a.total_entries)
      .map((c) => {
        const pct = ((c.total_entries / total) * 100).toFixed(0);
        return `
          <div class="chart-row">
            <span class="company-name">${escapeHtml(c.name)}</span>
            <div class="bar-track"><div class="bar-fill ${c.id}" style="width:${pct}%"></div></div>
            <span class="count">${c.total_entries}</span>
          </div>`;
      })
      .join("");
  }

  // ---------- Filters ----------
  function setupFilterButtons() {
    const container = document.getElementById("companyFilters");
    data.companies.forEach((c) => {
      const btn = document.createElement("button");
      btn.className = "filter-btn";
      btn.dataset.company = c.id;
      btn.innerHTML = `<span class="indicator ${c.id}"></span>${escapeHtml(c.name)}`;
      container.appendChild(btn);
    });

    container.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      container.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderFeed();
    });

    document.getElementById("categorySelect").addEventListener("change", renderFeed);
    document.getElementById("newOnlyToggle").addEventListener("change", renderFeed);
  }

  function currentFilters() {
    const activeBtn = document.querySelector(".filter-btn.active");
    return {
      company: activeBtn ? activeBtn.dataset.company : "all",
      category: document.getElementById("categorySelect").value,
      newOnly: document.getElementById("newOnlyToggle").checked,
    };
  }

  // ---------- Feed ----------
  function entryCard(entry, companyName) {
    const meta = CATEGORY_META[entry.category] || CATEGORY_META["Improvement"];
    const titleHtml = entry.url
      ? `<a href="${entry.url}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none;">${escapeHtml(entry.title || "(untitled)")}</a>`
      : escapeHtml(entry.title || "(untitled)");

    return `
      <article class="update-card ${entry.company_id}${entry.is_new ? " is-new" : ""}">
        <div>
          <div class="card-top">
            <div class="company-badge ${entry.company_id}">
              <span class="logo-dot"></span> ${escapeHtml(companyName)}
            </div>
            <div class="card-meta">
              <span class="category-tag ${meta.cls}"><span class="icon">${meta.icon}</span> ${escapeHtml(entry.category)}</span>
              ${entry.is_new ? '<span class="new-pill">NEW</span>' : ""}
            </div>
          </div>
          <h4 class="card-title">${titleHtml}</h4>
          <p class="card-desc">${escapeHtml(entry.description || "")}</p>
        </div>
        <div class="card-footer">
          <span class="update-date">${escapeHtml(entry.date_raw || formatDateHeading(entry.date))}</span>
          ${entry.url ? `<a href="${entry.url}" target="_blank" rel="noopener" class="source-link">Source <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg></a>` : ""}
        </div>
      </article>`;
  }

  function renderFeed() {
    const { company, category, newOnly } = currentFilters();
    const feed = document.getElementById("changelogFeed");
    const companyName = (id) => (data.companies.find((c) => c.id === id) || {}).name || id;

    const filtered = data.entries.filter((e) => {
      if (company !== "all" && e.company_id !== company) return false;
      if (category !== "all" && e.category !== category) return false;
      if (newOnly && !e.is_new) return false;
      return true;
    });

    document.getElementById("visibleCount").textContent = filtered.length;

    if (filtered.length === 0) {
      feed.innerHTML = '<div style="text-align:center;padding:48px 16px;color:var(--text-muted);">No updates match these filters.</div>';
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
        const items = groups.get(key);
        const newCount = items.filter((e) => e.is_new).length;
        const cards = items.map((e) => entryCard(e, companyName(e.company_id))).join("");
        return `
          <div class="date-group">
            <div class="date-header">
              <span class="date-title">${formatDateHeading(key)}</span>
              ${newCount ? `<span class="badge-new-count">${newCount} New</span>` : ""}
            </div>
            <div class="cards-grid">${cards}</div>
          </div>`;
      })
      .join("");
  }

  setupTheme();
  renderHeader();
  renderStats();
  renderHeatmap();
  renderBarChart();
  setupFilterButtons();
  renderFeed();
})();
