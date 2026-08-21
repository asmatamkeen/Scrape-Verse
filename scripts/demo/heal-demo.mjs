import { fileURLToPath } from "node:url";
import { bdata, bdataLive } from "../lib/bdata.mjs";
import { readJSON, writeJSONAtomic } from "../lib/fsjson.mjs";

const [company, prompt] = process.argv.slice(2);
if (!company || !prompt) {
  console.error('Usage: node scripts/demo/heal-demo.mjs <company> "<what broke>"');
  console.error('Example: node scripts/demo/heal-demo.mjs notion "The description field is empty for several entries — capture the full summary text, not just the title."');
  process.exit(1);
}

const sites = await readJSON(new URL("../../config/sites.json", import.meta.url));
const collectors = await readJSON(new URL("../../data/collectors.json", import.meta.url), {});

const site = sites.find((s) => s.id === company);
if (!site) {
  console.error(`Unknown company "${company}". Options: ${sites.map((s) => s.id).join(", ")}`);
  process.exit(1);
}
const collector = collectors[company];
if (!collector || !collector.collector_id) {
  console.error(`No collector for "${company}" yet. Run "npm run create" first.`);
  process.exit(1);
}

console.log(`Collector for ${site.name}: ${collector.collector_id}`);

console.log("\n--- Step 1: baseline run (before heal) ---");
const preHealPath = new URL(`../../data/tmp/pre-heal-${company}.json`, import.meta.url);
bdata(["scraper", "run", collector.collector_id, site.url, "--json", "-o", fileURLToPath(preHealPath)]);
const preData = await readJSON(preHealPath);
const preRows = Array.isArray(preData) ? preData : preData.data || preData.results || [];
console.log(`Baseline: ${preRows.length} rows.`);
if (preRows[0]) console.log("Sample row:", JSON.stringify(preRows[0], null, 2));

console.log(`\n--- Step 2: heal ("${prompt}") ---`);
bdataLive(["scraper", "heal", collector.collector_id, prompt]);

console.log("\nHeal proposed a fix and is waiting for approval. Review the output above, then run one of:");
console.log(`  npx -p @brightdata/cli bdata scraper approve ${collector.collector_id} --auto-save`);
console.log(`  npx -p @brightdata/cli bdata scraper approve ${collector.collector_id} --reject`);
console.log(`\nIMPORTANT: --auto-save is required — without it, "approve" reports success but does NOT`);
console.log(`persist the fix, and the next scraper run silently uses the old, still-broken template.`);
console.log(`\nAfter approving, run: node scripts/demo/compare-heal-output.mjs ${company}`);
