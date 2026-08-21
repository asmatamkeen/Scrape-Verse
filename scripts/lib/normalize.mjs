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
 * a nested array (observed keys: "releases", "changelog_entries",
 * "release_notes", ...) that also includes neighboring entries for context.
 * The exact pattern varies by site: some scrapers visit a distinct page per
 * entry (index 0 is that page's "self" entry, matching product_page_url,
 * with 2-3 duplicate neighbors); others re-scrape the same listing page
 * repeatedly (index 0 is identical across every row, but the full array
 * scattered across all rows covers the real set of unique entries).
 * Taking only index 0 loses real entries under the second pattern (observed:
 * Figma returned only 1 of 8 real entries this way), so we take every item
 * in the array instead — downstream deduping (by title+date hash) already
 * collapses the resulting duplicates safely either way. product_page_url is
 * applied to every item from that row; it's exactly right for the
 * "self"-entry pattern and merely a valid same-site link (not the item's own
 * page) for the "repeated listing" pattern, first-seen-wins on dedup.
 */
export function flattenRawRow(row) {
  if (!row || typeof row !== "object") return [];

  const pageUrl = pick(row, ["product_page_url", ...URL_KEYS]);

  const arrayKey = Object.keys(row).find(
    (k) => Array.isArray(row[k]) && row[k].length > 0 && typeof row[k][0] === "object"
  );
  if (arrayKey) {
    return row[arrayKey]
      .map((item) => normalizeEntry(item))
      .filter((e) => e.title || e.description)
      .map((e) => ({ ...e, url: e.url || pageUrl }));
  }

  const direct = normalizeEntry(row);
  if (direct.title || direct.description) {
    return [{ ...direct, url: direct.url || pageUrl }];
  }
  return [];
}
