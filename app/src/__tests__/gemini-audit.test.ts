/**
 * The Gemini audit fixes: no formula-driven Lucky / Power badges (history
 * instead), neutral cycle copy, nations kept apart from personal readings,
 * month-length clamping and a duplicate-free vault.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { generateAlerts } from "@/components/profile-generator/results-display";
import { generateDailyForecast, generateMonthlyBreakdown } from "@/lib/temporal-prediction-engine-v2";
import { personalYearBaseRate, personalDayBaseRate, BASE_RATE_ORDER, noPrecedentNote } from "@/lib/numerology/historical-base-rates";
import { getPersonalYearAnalysis } from "@/lib/numerology/personal-year-full";
import { HISTORICAL_CASE_LIBRARY } from "@/lib/numerology/personal-year-synthesis";
import { famousBirthdays, dedupeVault } from "@/lib/famous-birthdays";
import { subjectKindOf } from "@/lib/entity";
import { setFocusDay } from "@/lib/time/focus";

const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const numerology = (d: number, m: number, y: number) => ({ birthDay: d, birthMonth: m, birthYear: y, numberCounts: { "8": 1 } }) as never;

afterEach(() => {
  setFocusDay(null);
  vi.useRealTimers();
});

describe("historical base rates replace the lucky badges", () => {
  it("count every library case once per Personal Year, with n and percentages", () => {
    let total = 0;
    for (let py = 1; py <= 9; py++) {
      const r = personalYearBaseRate(py)!;
      expect(r.n).toBeGreaterThan(20);
      expect(BASE_RATE_ORDER.reduce((t, k) => t + r.counts[k], 0)).toBe(r.n);
      expect(r.summary).toContain(`${r.n} recorded years`);
      total += r.n;
    }
    expect(total).toBe(HISTORICAL_CASE_LIBRARY.length);
    expect(personalDayBaseRate(8)!.n).toBeGreaterThan(10);
  });

  it("give no rate for nations or clubs (no national cases in the library)", () => {
    expect(personalYearBaseRate(7, "nation")).toBeNull();
    expect(personalDayBaseRate(7, "organisation")).toBeNull();
    expect(noPrecedentNote("nation")).toMatch(/No national/);
  });

  it("the daily forecast has no Lucky / Power fields and never says 'close deals' under a warning", () => {
    for (let i = 0; i < 60; i++) {
      const f = generateDailyForecast(4, 7, 1776, new Date(2008, 8, 1 + i)) as unknown as Record<string, unknown>;
      expect(f).not.toHaveProperty("isLuckyDay");
      expect(f).not.toHaveProperty("isPowerWindow");
      const text = `${f.focus} ${f.shortNarrative} ${f.notificationAlert ?? ""}`;
      expect(text).not.toMatch(/close deals|Power Window|lucky|Seize/i);
      if (f.personalDay === 8) expect(f.avoidMajorDecisions).toBe(true);
    }
  });

  it("US on 15 Sep 2008 and Kenya on 30 Dec 2007 get no Lucky / Favourable alert", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const [n, day] of [[numerology(4, 7, 1776), { year: 2008, month: 9, day: 15 }], [numerology(1, 6, 1963), { year: 2007, month: 12, day: 30 }], [numerology(4, 7, 1776), { year: 1963, month: 11, day: 22 }]] as const) {
      setFocusDay(day);
      const alerts = generateAlerts(n, "nation");
      const all = alerts.map((a) => `${a.id} ${a.title} ${a.message}`).join(" | ");
      expect(all).not.toMatch(/lucky|favourable day|double power|power dates|jewel|magnetism|colours/i);
      expect(alerts.find((a) => a.id === "base-rate")?.title).toBe("No National Precedents Yet");
    }
  });

  it("persons get the base-rate alert instead", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    setFocusDay({ year: 2026, month: 3, day: 9 });
    const a = generateAlerts(numerology(12, 9, 1981)).find((x) => x.id === "base-rate")!;
    expect(a.title).toMatch(/^History of Personal Year \d — n = \d+$/);
  });
});

describe("month-length clamp", () => {
  it("never proposes a date past the end of the month", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const [year, month, last] of [[2026, 2, 28], [2028, 2, 29], [2026, 4, 30], [2026, 11, 30]]) {
      for (let d = 1; d <= 28; d += 3) {
        setFocusDay({ year, month, day: d });
        for (const birthDay of [3, 4, 9, 12, 22, 30]) {
          const msg = generateAlerts(numerology(birthDay, 1, 1980)).find((a) => a.id === "number-dates")?.message ?? "";
          const dates = [...msg.matchAll(/(\d+)(?:st|nd|rd|th)/g)].map((m) => Number(m[1]));
          for (const n of dates) {
            expect(n).toBeLessThanOrEqual(last);
            expect(n).toBeGreaterThan(d + 1);
          }
        }
      }
    }
    for (const m of generateMonthlyBreakdown(13, 4, 1990, 2026)) {
      const last = new Date(2026, m.month, 0).getDate();
      expect(Math.max(0, ...m.luckyDatesThisMonth)).toBeLessThanOrEqual(last);
    }
  });
});

describe("neutral cycle copy", () => {
  it("PY 7 is scrutiny, not 'retreat & sacrifice'; PY 9 is closure", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Find a focus year that gives PY 7 and one that gives PY 9 for 12 Sep.
    const pyFor = (y: number) => getPersonalYearAnalysis(12, 9, 1981, y).year;
    const y7 = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034].find((y) => pyFor(y) === 7)!;
    const y9 = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034].find((y) => pyFor(y) === 9)!;
    setFocusDay({ year: y7, month: 6, day: 15 });
    const a7 = generateAlerts(numerology(12, 9, 1981)).find((a) => a.id === "py7")!;
    expect(a7.title).toBe("Personal Year 7 — Scrutiny & Internal Reckoning");
    expect(a7.message).not.toMatch(/cosmos|retreat/i);
    setFocusDay({ year: y9, month: 6, day: 15 });
    expect(generateAlerts(numerology(12, 9, 1981)).find((a) => a.id === "py9")!.title).toBe("Personal Year 9 — Closure & Finality");
  });
});

describe("entities and persons are kept apart", () => {
  it("knows a nation from a person, whatever founding date is typed", () => {
    expect(subjectKindOf("Kenya")).toBe("nation");
    expect(subjectKindOf("United States")).toBe("nation");
    expect(subjectKindOf("Gor Mahia")).toBe("organisation");
    expect(subjectKindOf("Taylor Swift")).toBe("person"); // tagged "Country" (music), not an entity
    expect(subjectKindOf("Someone Unknown")).toBe("person");
  });

  it("never shows individual lives as a nation's precedents", () => {
    const pyNation = getPersonalYearAnalysis(4, 7, 1776, 2008, { subjectKind: "nation" });
    const L = pyNation.dualEssence.precedentLedger;
    expect(L.cases).toHaveLength(0);
    expect(L.note).toMatch(/No national precedents/);
    const people = new Set(HISTORICAL_CASE_LIBRARY.map((c) => c.person));
    for (const p of people) expect(pyNation.dualEssence.wovenSynthesis).not.toContain(`${p} in `);
    const pyPerson = getPersonalYearAnalysis(4, 7, 1976, 2008);
    expect(pyPerson.dualEssence.precedentLedger.cases.length).toBeGreaterThan(0);
    expect(pyPerson.dualEssence.precedentLedger.note).toBeNull();
  });
});

describe("vault", () => {
  it("has one record per normalised name + date", () => {
    const seen = new Map<string, string>();
    for (const p of famousBirthdays) {
      const k = `${norm(p.name)}|${p.day}|${p.month}|${p.year}`;
      expect(seen.has(k), `duplicate: ${p.name}`).toBe(false);
      seen.set(k, p.name);
    }
    expect(famousBirthdays.filter((p) => p.name === "Jomo Kenyatta")).toHaveLength(1);
  });

  it("folds duplicates into one record, keeping every tag and alias", () => {
    const merged = dedupeVault([
      { name: "Jomo Kenyatta", day: 20, month: 10, year: 1897, gender: "male", tags: ["Kenya", "Politics"] },
      { name: "Jomo  Kenyatta", day: 20, month: 10, year: 1897, gender: "male", tags: ["Heads of State", "Kenya"], aliases: ["Mzee"] },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].tags).toEqual(["Kenya", "Politics", "Heads of State"]);
    expect(merged[0].aliases).toEqual(["Mzee"]);
  });

  it("the Hamilton 2008 case reads cleanly", () => {
    const c = HISTORICAL_CASE_LIBRARY.find((x) => x.id === "hamilton-2008")!;
    expect(c.narrative).toContain("$100 million fine");
    expect(c.narrative).not.toMatch(/record Young|championship\.00/);
  });
});
