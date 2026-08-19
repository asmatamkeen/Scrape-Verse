import { createHash } from "node:crypto";

export function normalizeText(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function entryId(company, title, dateRaw, description) {
  const key =
    normalizeText(title) || normalizeText(description).slice(0, 120);
  const composite = `${company}|${key}|${normalizeText(dateRaw)}`;
  return createHash("sha1").update(composite).digest("hex").slice(0, 16);
}
