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
