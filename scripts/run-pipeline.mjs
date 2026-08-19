import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const steps = ["02-run-scrape.mjs", "03-diff-and-classify.mjs", "04-build-dashboard-data.mjs"];

for (const step of steps) {
  const scriptPath = fileURLToPath(new URL(step, import.meta.url));
  console.log(`\n=== ${step} ===`);
  execFileSync(process.execPath, [scriptPath], { stdio: "inherit" });
}

console.log("\nPipeline complete. Open dashboard/index.html to view results.");
