import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readJSON } from "./lib/fsjson.mjs";

const SITES_PATH = new URL("../config/sites.json", import.meta.url);
const STATE_PATH = new URL("../data/state.json", import.meta.url);
const ENTRIES_DIR = new URL("../data/entries/", import.meta.url);
const HEAL_LOG_PATH = new URL("../data/heal-log.json", import.meta.url);
const OUT_PATH = new URL("../dashboard/data.js", import.meta.url);

const sites = await readJSON(SITES_PATH);
const state = await readJSON(STATE_PATH, { lastRunAt: null });
const healLog = await readJSON(HEAL_LOG_PATH, []);

const companies = [];
const allEntries = [];
const heatmap = {};
const barCounts = {};
const categoryCounts = {};

for (const site of sites) {
  const masterPath = new URL(`${site.id}.json`, ENTRIES_DIR);
  const master = await readJSON(masterPath, { entries: [] });
  const entries = master.entries || [];

  barCounts[site.id] = entries.length;
  heatmap[site.id] = {};

  let newSinceLastRun = 0;
  for (const e of entries) {
    const isNew = e.first_seen_run === state.lastRunAt && !e.is_first_run_entry;
    if (isNew) newSinceLastRun++;
    categoryCounts[e.category] = (categoryCounts[e.category] || 0) + 1;
    if (e.date) heatmap[site.id][e.date] = (heatmap[site.id][e.date] || 0) + 1;
    allEntries.push({
      id: e.id,
      company_id: site.id,
      date: e.date,
      date_raw: e.date_raw,
      title: e.title,
      description: e.description,
      url: e.url,
      category: e.category,
      category_matched: e.category_matched,
      is_new: isNew,
    });
  }

  companies.push({
    id: site.id,
    name: site.name,
    color: site.color,
    color_dark: site.color_dark,
    url: site.url,
    total_entries: entries.length,
    new_since_last_run: newSinceLastRun,
  });
}

allEntries.sort((a, b) => {
  if (a.date && b.date && a.date !== b.date) return a.date < b.date ? 1 : -1;
  return 0;
});

const totalNewThisRun = companies.reduce((sum, c) => sum + c.new_since_last_run, 0);

const data = {
  generated_at: new Date().toISOString(),
  companies,
  entries: allEntries,
  heatmap,
  bar_counts: barCounts,
  category_counts: categoryCounts,
  heal_log: healLog,
  meta: {
    total_entries: allEntries.length,
    total_new_this_run: totalNewThisRun,
    last_run_at: state.lastRunAt,
  },
};

const outPath = fileURLToPath(OUT_PATH);
await writeFile(outPath, `window.DASHBOARD_DATA = ${JSON.stringify(data, null, 2)};\n`, "utf-8");

console.log(`Dashboard data written: ${allEntries.length} entries across ${companies.length} companies.`);
