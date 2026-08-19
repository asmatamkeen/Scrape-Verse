import { fileURLToPath } from "node:url";
import { bdata } from "../lib/bdata.mjs";
import { readJSON } from "../lib/fsjson.mjs";

const [company] = process.argv.slice(2);
if (!company) {
  console.error("Usage: node scripts/demo/compare-heal-output.mjs <company>");
  process.exit(1);
}

const sites = await readJSON(new URL("../../config/sites.json", import.meta.url));
const collectors = await readJSON(new URL("../../data/collectors.json", import.meta.url), {});

const site = sites.find((s) => s.id === company);
const collector = collectors[company];
if (!site || !collector) {
  console.error(`Unknown or uncreated company "${company}".`);
  process.exit(1);
}

console.log("--- Step 3: post-heal run ---");
const postHealPath = new URL(`../../data/tmp/post-heal-${company}.json`, import.meta.url);
bdata(["scraper", "run", collector.collector_id, site.url, "--json", "-o", fileURLToPath(postHealPath)]);
const postData = await readJSON(postHealPath);
const postRows = Array.isArray(postData) ? postData : postData.data || postData.results || [];

const preHealPath = new URL(`../../data/tmp/pre-heal-${company}.json`, import.meta.url);
const preData = await readJSON(preHealPath, null);
const preRows = preData ? (Array.isArray(preData) ? preData : preData.data || preData.results || []) : null;

console.log(`\nBefore heal: ${preRows ? preRows.length : "unknown"} rows`);
console.log(`After heal:  ${postRows.length} rows`);
if (preRows && preRows[0]) console.log("\nSample row BEFORE:", JSON.stringify(preRows[0], null, 2));
if (postRows[0]) console.log("\nSample row AFTER:", JSON.stringify(postRows[0], null, 2));

console.log("\nNow run: npm run pipeline   (to refresh the dashboard with the healed data)");
