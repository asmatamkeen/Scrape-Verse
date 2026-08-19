import { parseDate } from "./dates.mjs";

const TITLE_KEYS = ["title", "heading", "name", "headline"];
const DATE_KEYS = ["date", "published_at", "published_date", "updated_at", "pubDate", "publish_date"];
const DESC_KEYS = ["description", "summary", "body", "content", "text"];
const URL_KEYS = ["url", "link", "href"];

function pick(obj, keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== "") {
      return String(obj[k]).trim();
    }
  }
  return "";
}

export function normalizeEntry(raw) {
  const title = pick(raw, TITLE_KEYS);
  const date_raw = pick(raw, DATE_KEYS);
  const description = pick(raw, DESC_KEYS);
  const url = pick(raw, URL_KEYS);
  return { title, date_raw, date: parseDate(date_raw), description, url };
}

/**
 * The AI-generated scrapers for these sites don't return a flat list of
 * entries — each raw row is "the page it visited," which wraps the entry in
 * a nested array (observed keys: "releases", "changelog_entries", ...) that
 * also includes a few neighboring entries for context. The nested array's
 * FIRST item is always the entry that page is actually about (confirmed:
 * its date/title matches the row's product_page_url slug); the rest are
 * duplicates of entries that get their own row elsewhere in the snapshot.
 * So: take only index 0 of any nested array, and use product_page_url as
 * that entry's link. Falls back to treating the row itself as a flat entry
 * if no nested array is found, so this stays robust if a site's scraper
 * happens to return already-flat rows.
 */
export function flattenRawRow(row) {
  if (!row || typeof row !== "object") return [];

  const pageUrl = pick(row, ["product_page_url", ...URL_KEYS]);

  const arrayKey = Object.keys(row).find(
    (k) => Array.isArray(row[k]) && row[k].length > 0 && typeof row[k][0] === "object"
  );
  if (arrayKey) {
    const first = normalizeEntry(row[arrayKey][0]);
    if (first.title || first.description) {
      return [{ ...first, url: first.url || pageUrl }];
    }
    return [];
  }

  const direct = normalizeEntry(row);
  if (direct.title || direct.description) {
    return [{ ...direct, url: direct.url || pageUrl }];
  }
  return [];
}
