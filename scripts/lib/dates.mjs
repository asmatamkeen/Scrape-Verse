const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Permissive date parser. Returns "YYYY-MM-DD" or null if unparseable.
 * Tries native Date.parse first, then a "Month DD, YYYY" / "DD Month" regex fallback.
 */
export function parseDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();

  // Use local getters (not toISOString) to read back the same calendar date
  // the parser constructed at local midnight — toISOString() converts to
  // UTC first, which rolls the day backward for any timezone ahead of UTC.
  const native = new Date(s);
  if (!Number.isNaN(native.getTime()) && /\d{4}/.test(s)) {
    const y = native.getFullYear();
    const m = String(native.getMonth() + 1).padStart(2, "0");
    const d = String(native.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const m1 = s.match(/([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m1) {
    const mon = MONTHS[m1[1].slice(0, 3).toLowerCase()];
    if (mon) {
      const day = String(m1[2]).padStart(2, "0");
      const month = String(mon).padStart(2, "0");
      return `${m1[3]}-${month}-${day}`;
    }
  }

  const m2 = s.match(/(\d{1,2})\s+([A-Za-z]{3,})\.?,?\s*(\d{4})?/);
  if (m2) {
    const mon = MONTHS[m2[2].slice(0, 3).toLowerCase()];
    if (mon) {
      const day = String(m2[1]).padStart(2, "0");
      const month = String(mon).padStart(2, "0");
      const year = m2[3] || String(new Date().getFullYear());
      return `${year}-${month}-${day}`;
    }
  }

  return null;
}
