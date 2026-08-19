import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readJSON, writeJSONAtomic } from "./lib/fsjson.mjs";
import { normalizeEntry } from "./lib/normalize.mjs";
import { entryId } from "./lib/hash.mjs";
import { classify } from "./lib/classify.mjs";

const SITES_PATH = new URL("../config/sites.json", import.meta.url);
const STATE_PATH = new URL("../data/state.json", import.meta.url);
const SNAP_DIR = new URL("../data/snapshots/", import.meta.url);
const ENTRIES_DIR = new URL("../data/entries/", import.meta.url);
const DIFFS_DIR = new URL("../data/diffs/", import.meta.url);

const sites = await readJSON(SITES_PATH);
const state = await readJSON(STATE_PATH, {
  firstRunCompletedAt: null,
  lastRunAt: null,
  previousRunAt: null,
});

const runTs = new Date().toISOString();
const isFirstRun = !state.firstRunCompletedAt;

async function latestSnapshotFile(companyId) {
  const dirUrl = new URL(`${companyId}/`, SNAP_DIR);
  const dirPath = fileURLToPath(dirUrl);
  let files;
  try {
    files = (await readdir(dirPath)).filter((f) => f.endsWith(".json"));
  } catch {
    return null;
  }
  if (files.length === 0) return null;
  files.sort();
  return new URL(files[files.length - 1], dirUrl);
}

for (const site of sites) {
  const snapFile = await latestSnapshotFile(site.id);
  if (!snapFile) {
    console.log(`[skip] ${site.name}: no snapshot yet.`);
    continue;
  }
  const snapshot = await readJSON(snapFile);
  const normalized = snapshot.raw.map(normalizeEntry).filter((e) => e.title || e.description);

  const masterPath = new URL(`${site.id}.json`, ENTRIES_DIR);
  const master = await readJSON(masterPath, { company: site.id, entries: [] });
  const existingIds = new Set(master.entries.map((e) => e.id));

  const newEntries = [];
  for (const e of normalized) {
    const id = entryId(site.id, e.title, e.date_raw, e.description);
    if (existingIds.has(id)) continue;
    const { category, matched } = classify(e.title, e.description);
    const entry = {
      id,
      ...e,
      category,
      category_matched: matched,
      first_seen_run: runTs,
      is_first_run_entry: isFirstRun,
    };
    master.entries.push(entry);
    existingIds.add(id);
    newEntries.push(entry);
  }

  master.entries.sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.date && !b.date) return -1;
    if (!a.date && b.date) return 1;
    return (a.first_seen_run || "") < (b.first_seen_run || "") ? 1 : -1;
  });

  master.company = site.id;
  master.url = site.url;
  master.last_scraped = snapshot.scraped_at;
  await writeJSONAtomic(masterPath, master);

  const diffPath = new URL(`${site.id}/${runTs.replace(/[:.]/g, "-")}.json`, DIFFS_DIR);
  await writeJSONAtomic(diffPath, {
    company: site.id,
    run_at: runTs,
    previous_count: master.entries.length - newEntries.length,
    current_count: master.entries.length,
    new_count: newEntries.length,
    new_entries: newEntries,
  });

  console.log(`[diff] ${site.name}: ${newEntries.length} new / ${master.entries.length} total`);
}

state.previousRunAt = state.lastRunAt;
state.lastRunAt = runTs;
if (isFirstRun) state.firstRunCompletedAt = runTs;
await writeJSONAtomic(STATE_PATH, state);

console.log("Diff + classify complete.");
