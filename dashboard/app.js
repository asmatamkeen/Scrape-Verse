(function () {
  const data = window.DASHBOARD_DATA || {
    generated_at: null, companies: [], entries: [], heatmap: {},
    bar_counts: {}, category_counts: {}, meta: {},
  };

  const CATEGORY_ORDER = ["New Feature", "Improvement", "Bug Fix", "Breaking Change"];
  const CATEGORY_META = {
    "New Feature": { cls: "feature", icon: "✦", legendCls: "feat" },
    "Improvement": { cls: "improvement", icon: "▲", legendCls: "imp" },
    "Bug Fix": { cls: "bugfix", icon: "●", legendCls: "fix" },
    "Breaking Change": { cls: "breaking", icon: "✖", legendCls: "break" },
  };

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    document.getElementById("systemStatusText").textContent = `${n}/${n} Active`;
    const lastUpdated = document.getElementById("lastUpdated");
    if (data.generated_at) {
      lastUpdated.textContent = `Updated ${formatRelative(data.generated_at)}`;
      lastUpdated.title = new Date(data.generated_at).toLocaleString();
    } else {
      lastUpdated.textContent = "No data yet";
    }
  }

  // ---------- Counters ----------
  function animateCounter(el) {
    const target = Number(el.dataset.target) || 0;
    if (reduceMotion || target === 0) {
      el.textContent = String(target);
      return;
    }
    const duration = 1200;
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
    }
    setTimeout(() => requestAnimationFrame(tick), 200);
  }

  // ---------- Stat cards ----------
  function renderStats() {
    const totalEl = document.getElementById("statTotal");
    totalEl.dataset.target = data.meta.total_entries ?? 0;
    animateCounter(totalEl);

    const newEl = document.getElementById("statNew");
    newEl.dataset.target = data.meta.total_new_this_run ?? 0;
    animateCounter(newEl);

    const total = Object.values(data.category_counts).reduce((a, b) => a + b, 0) || 1;
    const bar = document.getElementById("categoryBreakdownBar");
    bar.innerHTML = CATEGORY_ORDER.map((cat) => {
      const count = data.category_counts[cat] || 0;
      if (!count) return "";
      const meta = CATEGORY_META[cat];
      const pct = ((count / total) * 100).toFixed(1);
      return `<div class="bar-seg ${meta.legendCls}" data-width="${pct}%" title="${escapeHtml(cat)}: ${count}"></div>`;
    }).join("");

    const legend = document.getElementById("categoryLegend");
    legend.innerHTML = CATEGORY_ORDER.map((cat) => {
      const meta = CATEGORY_META[cat];
      const label = cat === "Breaking Change" ? "Break" : cat.split(" ")[0];
      return `<span><i class="dot ${meta.legendCls}"></i> ${label}</span>`;
    }).join("");

    requestAnimationFrame(() => {
      setTimeout(() => {
        document.querySelectorAll(".bar-seg[data-width]").forEach((el) => {
          el.style.width = el.dataset.width;
        });
      }, 300);
    });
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
    data.companies.forEach((company, rowIndex) => {
      const weeks = computeWeeklyBuckets(company.id);
      const max = Math.max(1, ...weeks);
      const row = document.createElement("div");
      row.className = "heatmap-row";
      weeks.forEach((count, colIndex) => {
        const level = count === 0 ? 0 : Math.max(1, Math.ceil((count / max) * 4));
        const cell = document.createElement("div");
        cell.className = `hm-cell level-${level}`;
        cell.title = `${company.name}: ${count} update${count === 1 ? "" : "s"} that week`;
        cell.style.animationDelay = reduceMotion ? "0s" : `${colIndex * 0.03 + rowIndex * 0.08}s`;
        row.appendChild(cell);
      });
      gridEl.appendChild(row);
    });
  }

  // ---------- Vertical bar chart (per-company volume) ----------
  function renderBarChart() {
    const el = document.getElementById("companyBarChart");
    const maxCount = Math.max(1, ...data.companies.map((c) => c.total_entries));

    el.innerHTML = data.companies
      .slice()
      .sort((a, b) => b.total_entries - a.total_entries)
      .map((c) => `
        <div class="vbar-col">
          <span class="vbar-value counter" data-target="${c.total_entries}">0</span>
          <div class="vbar-fill ${c.id}" data-height-pct="${(c.total_entries / maxCount) * 100}"></div>
          <span class="vbar-label ${c.id}-text">${escapeHtml(c.name)}</span>
        </div>`)
      .join("");

    setTimeout(() => {
      el.querySelectorAll(".vbar-fill").forEach((bar) => {
        bar.style.height = `${bar.dataset.heightPct}%`;
      });
      el.querySelectorAll(".counter").forEach(animateCounter);
    }, 300);
  }

  // ---------- Filters ----------
  function setupFilterButtons() {
    const container = document.getElementById("companyFilters");
    data.companies.forEach((c) => {
      const btn = document.createElement("button");
      btn.className = "filter-btn";
      btn.dataset.filter = c.id;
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
  }

  function currentFilter() {
    const activeBtn = document.querySelector(".filter-btn.active");
    return activeBtn ? activeBtn.dataset.filter : "all";
  }

  // ---------- Cursor-tracking glow (metric/analytics cards use px, feed cards use %) ----------
  function setupCardGlow() {
    document.addEventListener("mousemove", (e) => {
      const spotlight = e.target.closest(".spotlight-card");
      if (spotlight) {
        const rect = spotlight.getBoundingClientRect();
        spotlight.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
        spotlight.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
      }
      const card = e.target.closest(".update-card");
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mouse-x", `${((e.clientX - rect.left) / rect.width) * 100}%`);
        card.style.setProperty("--mouse-y", `${((e.clientY - rect.top) / rect.height) * 100}%`);
      }
    });
  }

  // ---------- Feed ----------
  function entryCard(entry, companyName) {
    const meta = CATEGORY_META[entry.category] || CATEGORY_META["Improvement"];
    const tag = entry.url ? "a" : "div";
    const hrefAttr = entry.url ? `href="${entry.url}" target="_blank" rel="noopener"` : "";

    return `
      <${tag} class="update-card spotlight-card${entry.is_new ? " is-new" : ""}" data-company="${entry.company_id}" ${hrefAttr}>
        <div class="card-glow"></div>
        <div class="card-border-glow ${entry.company_id}"></div>
        <div class="card-content">
          <div class="card-top">
            <div class="company-badge"><span class="logo-dot ${entry.company_id}-bg"></span> ${escapeHtml(companyName)}</div>
            <div class="card-meta">
              <span class="category-tag ${meta.cls}">${meta.icon} ${escapeHtml(entry.category)}</span>
              ${entry.is_new ? '<span class="new-pill">NEW</span>' : ""}
            </div>
          </div>
          <h4 class="card-title">${escapeHtml(entry.title || "(untitled)")}</h4>
          <p class="card-desc">${escapeHtml(entry.description || "")}</p>
        </div>
      </${tag}>`;
  }

  function renderFeed() {
    const filter = currentFilter();
    const feed = document.getElementById("changelogFeed");
    const companyName = (id) => (data.companies.find((c) => c.id === id) || {}).name || id;

    const filtered = data.entries.filter((e) => filter === "all" || e.company_id === filter);

    document.getElementById("resultsCount").textContent = `${filtered.length} entries synced`;

    if (filtered.length === 0) {
      feed.innerHTML = '<div class="empty-state">No updates match this filter.</div>';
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
              <div class="line-divider"></div>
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
  setupCardGlow();
  renderFeed();
})();
