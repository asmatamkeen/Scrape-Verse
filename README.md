# Changelog Radar

A self-healing changelog tracker built on [Bright Data Scraper Studio](https://brightdata.com) for the Scrape-Verse Hackathon.

Tracks product changelog/release-note pages for **Notion, Supabase, Linear, and Figma**, detects what's new since the last run, classifies each update (New Feature / Bug Fix / Improvement / Breaking Change), and renders it as a static dashboard — no server, no database, no external AI API key.

The centerpiece: when a target site's page structure changes and the scraper breaks, `bdata scraper heal` fixes it in place, without touching any downstream code.

## Setup

```bash
npm install
npx -p @brightdata/cli bdata login   # opens a browser to authenticate
```

## Pipeline

```bash
npm run create      # one-time: builds a scraper for each of the 4 sites (5-10 min each)
npm run pipeline     # scrape -> diff/classify -> rebuild dashboard data
```

Then open `dashboard/index.html` directly in a browser (double-click — no dev server needed).

Individual steps, if you need to run them separately:

```bash
npm run scrape       # bdata scraper run for all 4 collectors
npm run diff          # dedupe, classify, update data/entries/<company>.json
npm run dashboard    # rebuild dashboard/data.js from data/entries
```

## Live demo: self-healing

This is the part that matters for judging — it proves the scraper repairs itself instead of requiring a rewrite when a site changes.

```bash
# 1. Baseline run + trigger the heal (stops at an approval gate so you can review the fix)
node scripts/demo/heal-demo.mjs <company> "<what broke, be specific>"

# 2. Review the proposed fix printed above, then approve (or reject and retry with a sharper prompt)
npx -p @brightdata/cli bdata scraper approve <collector_id> --auto-save
npx -p @brightdata/cli bdata scraper approve <collector_id> --reject   # to discard instead
# --auto-save is required: without it, approve reports success but does NOT persist the fix,
# and the next scraper run silently uses the old, still-broken template. Verified this the hard way.

# 3. Re-run and compare before/after
node scripts/demo/compare-heal-output.mjs <company>

# 4. Refresh the dashboard with the healed data
npm run pipeline
```

`<company>` is one of `notion`, `supabase`, `linear`, `figma`. Collector IDs live in `data/collectors.json`.

## Project structure

- `config/sites.json` — the 4 tracked sites, their AI-scraper descriptions, and brand colors
- `data/collectors.json` — Bright Data collector IDs per site
- `data/snapshots/<company>/` — raw scrape output per run (audit trail)
- `data/entries/<company>.json` — cumulative deduped, classified master list
- `data/diffs/<company>/` — what was new in each run
- `scripts/` — pipeline scripts (`01`-`04`) and `demo/` heal helpers
- `dashboard/` — static HTML/CSS/JS dashboard, reads `dashboard/data.js` (generated)
