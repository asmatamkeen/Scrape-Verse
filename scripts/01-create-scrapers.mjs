import { fileURLToPath } from "node:url";
import { bdata } from "./lib/bdata.mjs";
import { readJSON, writeJSONAtomic } from "./lib/fsjson.mjs";

const SITES_PATH = new URL("../config/sites.json", import.meta.url);
const COLLECTORS_PATH = new URL("../data/collectors.json", import.meta.url);
const TMP_DIR = new URL("../data/tmp/", import.meta.url);

const sites = await readJSON(SITES_PATH);
const collectors = await readJSON(COLLECTORS_PATH, {});

for (const site of sites) {
  const existing = collectors[site.id];
  if (existing && existing.status && existing.status !== "failed") {
    console.log(`[skip] ${site.name}: already have collector ${existing.collector_id}`);
    continue;
  }

  console.log(`[create] ${site.name}: building scraper for ${site.url} (this can take 5-10 min)...`);
  const start = Date.now();
  const tmpPath = new URL(`create-${site.id}.json`, TMP_DIR);
  const tmpFsPath = fileURLToPath(tmpPath);

  try {
    bdata([
      "scraper", "create", site.url, site.description,
      "--name", `changelog-${site.id}`,
      "--json", "--pretty", "-o", tmpFsPath,
    ]);
    const result = await readJSON(tmpPath);
    collectors[site.id] = {
      collector_id: result.collector_id,
      url: site.url,
      status: result.status || "active",
      created_at: new Date().toISOString(),
    };
    await writeJSONAtomic(COLLECTORS_PATH, collectors);
    const elapsedSec = ((Date.now() - start) / 1000).toFixed(0);
    console.log(`[done] ${site.name}: collector_id=${collectors[site.id].collector_id} (${elapsedSec}s)`);
  } catch (err) {
    console.error(`[fail] ${site.name}: ${err.message}`);
    collectors[site.id] = { ...(collectors[site.id] || {}), url: site.url, status: "failed" };
    await writeJSONAtomic(COLLECTORS_PATH, collectors);
  }
}

console.log("All done. See data/collectors.json");
