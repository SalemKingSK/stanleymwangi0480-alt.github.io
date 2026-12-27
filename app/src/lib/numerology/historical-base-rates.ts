/**
 * Historical base rates: what actually happened, in the case library, to
 * people living a given Personal Year or Personal Day.
 *
 * These replace the old formula-driven "Lucky Day / Lucky Date / Power Window"
 * badges. A badge said "favourable" whatever history said; a base rate shows
 * the recorded mix of expansions, legacies, transitions, mixed years and
 * crises, with the count behind it, so a number is read in proportion.
 *
 * The library holds famous individual lives (recorded because something
 * notable happened), so it leans towards success stories, and it holds no
 * national or organisational cases: for those subjects there is no rate.
 */
import { HISTORICAL_CASE_LIBRARY, type HistoricalCase } from "@/lib/numerology/personal-year-synthesis";
import type { SubjectKind } from "@/lib/entity";

export type BaseRateBucket = "expansion" | "legacy" | "transition" | "mixed" | "crisis";

export const BASE_RATE_ORDER: BaseRateBucket[] = ["expansion", "legacy", "transition", "mixed", "crisis"];

export const BASE_RATE_LABEL: Record<BaseRateBucket, string> = {
  expansion: "expansion",
  legacy: "legacy",
  transition: "transition",
  mixed: "mixed / neutral",
  crisis: "crisis or reversal",
};

const BUCKET_OF: Record<HistoricalCase["outcome"], BaseRateBucket> = {
  triumph: "expansion",
  legacy: "legacy",
  transition: "transition",
  mixed: "mixed",
  loss: "crisis",
};

export interface HistoricalBaseRate {
  basis: "Personal Year" | "Personal Day";
  number: number;
  /** Cases counted (0 when there is nothing comparable). */
  n: number;
  counts: Record<BaseRateBucket, number>;
  /** Whole-number percentages of n (they may not sum to exactly 100). */
  percent: Record<BaseRateBucket, number>;
  /** One plain sentence, ready to show or read aloud. */
  summary: string;
}

const NO_ENTITY_PRECEDENT =
  "No national or organisational precedents in the library yet, so there is no historical base rate for this subject.";

/** Master numbers are pooled with their root (11→2, 22→4, 33→6). */
export function rootOf(n: number): number {
  let v = Math.abs(n);
  while (v > 9) v = String(v).split("").reduce((a, d) => a + +d, 0);
  return v || 9;
}

const emptyCounts = (): Record<BaseRateBucket, number> => ({ expansion: 0, legacy: 0, transition: 0, mixed: 0, crisis: 0 });

function rate(basis: HistoricalBaseRate["basis"], number: number, cases: HistoricalCase[]): HistoricalBaseRate {
  const counts = emptyCounts();
  for (const c of cases) counts[BUCKET_OF[c.outcome]] += 1;
  const n = cases.length;
  const percent = emptyCounts();
  for (const k of BASE_RATE_ORDER) percent[k] = n ? Math.round((counts[k] / n) * 100) : 0;
  const parts = BASE_RATE_ORDER.filter((k) => counts[k]).map((k) => `${percent[k]}% ${BASE_RATE_LABEL[k]}`);
  const all = libraryMix(basis);
  const summary = n
    ? `In the case library, ${n} recorded ${basis === "Personal Year" ? "years" : "events"} fell in a ${basis} ${number}: ${parts.join(", ")}. Across all ${all.n} ${basis === "Personal Year" ? "years" : "dated events"}: ${all.percent.expansion}% expansion, ${all.percent.crisis}% crisis. A record of famous lives, not a forecast.`
    : `No recorded case falls in a ${basis} ${number} yet.`;
  return { basis, number, n, counts, percent, summary };
}

let mixCache: Partial<Record<HistoricalBaseRate["basis"], { n: number; percent: Record<BaseRateBucket, number> }>> = {};
function libraryMix(basis: HistoricalBaseRate["basis"]) {
  const hit = mixCache[basis];
  if (hit) return hit;
  const pool = basis === "Personal Year"
    ? HISTORICAL_CASE_LIBRARY
    : HISTORICAL_CASE_LIBRARY.filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.eventDate ?? ""));
  const counts = emptyCounts();
  for (const c of pool) counts[BUCKET_OF[c.outcome]] += 1;
  const percent = emptyCounts();
  for (const k of BASE_RATE_ORDER) percent[k] = pool.length ? Math.round((counts[k] / pool.length) * 100) : 0;
  mixCache = { ...mixCache, [basis]: { n: pool.length, percent } };
  return mixCache[basis]!;
}

const yearCache = new Map<number, HistoricalCase[]>();
const dayCache = new Map<number, HistoricalCase[]>();

function casesForYear(root: number): HistoricalCase[] {
  if (!yearCache.size) {
    for (const c of HISTORICAL_CASE_LIBRARY) {
      const r = rootOf(c.directReduced);
      yearCache.set(r, [...(yearCache.get(r) ?? []), c]);
    }
  }
  return yearCache.get(root) ?? [];
}

function casesForDay(root: number): HistoricalCase[] {
  if (!dayCache.size) {
    for (const c of HISTORICAL_CASE_LIBRARY) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.eventDate ?? "");
      if (!m) continue;
      // Personal Day = Personal Year + calendar month + calendar day.
      const r = rootOf(rootOf(c.directReduced) + Number(m[2]) + Number(m[3]));
      dayCache.set(r, [...(dayCache.get(r) ?? []), c]);
    }
  }
  return dayCache.get(root) ?? [];
}

/** How library cases in this Personal Year turned out (null for entities). */
export function personalYearBaseRate(py: number, kind: SubjectKind = "person"): HistoricalBaseRate | null {
  if (kind !== "person") return null;
  const root = rootOf(py);
  return rate("Personal Year", root, casesForYear(root));
}

/** How dated library events on this Personal Day turned out (null for entities). */
export function personalDayBaseRate(pd: number, kind: SubjectKind = "person"): HistoricalBaseRate | null {
  if (kind !== "person") return null;
  const root = rootOf(pd);
  return rate("Personal Day", root, casesForDay(root));
}

/** The sentence to show when a subject has no comparable precedents. */
export function noPrecedentNote(kind: SubjectKind): string | null {
  return kind === "person" ? null : NO_ENTITY_PRECEDENT;
}
