import { spawnSync } from "node:child_process";

// On Windows, npx resolves to npx.cmd, which requires shell:true to execute.
// With shell:true, Node does NOT quote array args for us (see the DEP0190
// warning) — it just joins them with spaces, so any argument containing a
// space (like our natural-language descriptions) gets split into multiple
// argv entries by cmd.exe. We build the full command string ourselves with
// explicit quoting instead of passing args as an array.
function needsQuoting(s) {
  return /[\s"()^&|<>]/.test(s);
}

function quoteArg(arg) {
  const s = String(arg);
  if (!needsQuoting(s)) return s;
  return `"${s.replace(/"/g, '\\"')}"`;
}

function buildCommand(args) {
  return ["npx", "-p", "@brightdata/cli", "bdata", ...args].map(quoteArg).join(" ");
}

export function bdata(args, { timeout } = {}) {
  const command = buildCommand(args);
  const result = spawnSync(command, {
    shell: true,
    encoding: "utf-8",
    maxBuffer: 50 * 1024 * 1024,
    timeout,
  });
  if (result.error) {
    throw new Error(`bdata ${args.join(" ")} failed to spawn: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `bdata ${args.join(" ")} exited with code ${result.status}\n${result.stderr || result.stdout}`
    );
  }
  return result.stdout;
}

/**
 * Same as bdata() but streams stdout/stderr live (stdio:"inherit") instead of
 * capturing it. Use this for demo scripts where a human is watching the CLI
 * output in real time (e.g. `scraper heal`). Returns the exit code.
 */
export function bdataLive(args, { timeout } = {}) {
  const command = buildCommand(args);
  const result = spawnSync(command, {
    shell: true,
    stdio: "inherit",
    timeout,
  });
  if (result.error) {
    throw new Error(`bdata ${args.join(" ")} failed to spawn: ${result.error.message}`);
  }
  return result.status;
}
