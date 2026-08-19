import { fileURLToPath } from "node:url";
import { bdata } from "./lib/bdata.mjs";
import { readJSON, writeJSONAtomic } from "./lib/fsjson.mjs";

const SITES_PATH = new URL("../config/sites.json", import.meta.url);
const COLLECTORS_PATH = new URL("../data/collectors.json", import.meta.url);
const TMP_DIR = new URL("../data/tmp/", import.meta.url);
const SNAP_DIR = new URL("../data/snapshots/", import.meta.url);

const sites = await readJSON(SITES_PATH);
const collectors = await readJSON(COLLECTORS_PATH, {});

function tsSlug() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

for (const site of sites) {
  const collector = collectors[site.id];
  if (!collector || !collector.collector_id) {
    console.error(`[skip] ${site.name}: no collector_id yet. Run "npm run create" first.`);
    continue;
  }

  console.log(`[run] ${site.name}: scraping ${site.url}...`);
  const ts = tsSlug();
  const tmpPath = new URL(`run-${site.id}.json`, TMP_DIR);
  const tmpFsPath = fileURLToPath(tmpPath);

  try {
    bdata([
      "scraper", "run", collector.collector_id, site.url,
      "--json", "-o", tmpFsPath,
    ]);
    const rawData = await readJSON(tmpPath);
    const rows = Array.isArray(rawData) ? rawData : rawData.data || rawData.results || [];
    const snapshot = {
      company: site.id,
      collector_id: collector.collector_id,
      url: site.url,
      scraped_at: new Date().toISOString(),
      raw_count: rows.length,
      raw: rows,
    };
    const snapPath = new URL(`${site.id}/${ts}.json`, SNAP_DIR);
    await writeJSONAtomic(snapPath, snapshot);
    console.log(`[done] ${site.name}: ${rows.length} rows -> data/snapshots/${site.id}/${ts}.json`);
  } catch (err) {
    console.error(`[fail] ${site.name}: ${err.message}`);
  }
}

console.log("Scrape run complete.");
