const RULES = [
  {
    category: "Breaking Change",
    keywords: [
      "breaking change", "breaking:", "deprecat", "removed support", "no longer support",
      "sunset", "end of life", " eol ", "requires migration", "migration required", "incompatib",
    ],
  },
  {
    category: "Bug Fix",
    keywords: [
      "fix", "fixed", "fixes", "bugfix", "hotfix", "patch", "resolved", "regression",
      "crash", "incorrect", "corrupt",
    ],
  },
  {
    category: "New Feature",
    keywords: [
      "introducing", "announcing", "new:", "now available", "now supports", "you can now",
      "now you can", "added support", "general availability", "launch", "debut",
    ],
  },
];

const DEFAULT_CATEGORY = "Improvement";
const DEFAULT_KEYWORDS = [
  "improve", "improved", "improvement", "faster", "performance", "optimi",
  "enhance", "update", "updated", "better", "polish",
];

export function classify(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  for (const rule of RULES) {
    const hit = rule.keywords.find((k) => text.includes(k));
    if (hit) return { category: rule.category, matched: hit };
  }
  const hit = DEFAULT_KEYWORDS.find((k) => text.includes(k));
  return { category: DEFAULT_CATEGORY, matched: hit || "(default fallback)" };
}
