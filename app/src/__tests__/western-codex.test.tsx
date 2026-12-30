// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import data from "@/lib/codex/western-data.json";
import { CODEX_SIGNS, SIGN_BODY, codexSign, codexSignFor, codexSignKey } from "@/lib/codex";
import { SubjectContext } from "@/lib/entity";
import { FIELD_BY_ID, K } from "@/lib/curriculum/catalogue";
import plan from "@/lib/curriculum/plan.json";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// The test DOM can't run web animations: render framer-motion as plain elements.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  const strip = ({ variants, initial, animate, exit, transition, layout, whileHover, whileTap, ...rest }: Record<string, unknown>) => {
    void variants; void initial; void animate; void exit; void transition; void layout; void whileHover; void whileTap;
    return rest;
  };
  const motion = new Proxy({}, { get: (_t, tag: string) => (p: Record<string, unknown>) => React.createElement(tag, strip(p)) });
  return { motion, AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children) };
});

describe("Western Sign Codex data", () => {
  it("never names its source publicly", () => {
    const blob = JSON.stringify(data);
    expect(blob).not.toMatch(/GG33|Gary|Numbers Guy/i);
    expect(blob).not.toMatch(/\bsources?\b/i);
    expect(blob).not.toMatch(/Would you like|up next|whenever you|That completes|Here is (everything|the complete)/);
    expect(blob).not.toMatch(/\\\(|\\rightarrow|=====PAGE/);
  });

  it("holds all twelve signs, each opening with At a Glance and closing with the Matrix and the Body Map", () => {
    expect(Object.keys((data as { signs: object }).signs)).toEqual([...CODEX_SIGNS]);
    for (const s of CODEX_SIGNS) {
      const e = codexSign(s)!;
      expect(e.layers.length).toBeGreaterThanOrEqual(8);
      expect(e.layers[0].title).toBe("At a Glance");
      expect(e.layers.at(-2)!.matrix).toBe(true);
      expect(e.layers.at(-1)!.bodyMap).toBe(true);
      for (const l of e.layers) expect(l.text.length).toBeGreaterThan(80);
      expect(new Set(e.layers.map((l) => l.id)).size).toBe(e.layers.length);
      expect(SIGN_BODY[s]).toBeTruthy();
    }
  });

  it("carries the material verbatim", () => {
    const cap = codexSign("Capricorn")!.layers.map((l) => l.text).join("\n");
    expect(cap).toContain("Capricorn is the **10th sign** of the Western Zodiac");
    expect(codexSign("Capricorn")!.layers.some((l) => l.title === "The Founding Numerologist's Alignment")).toBe(true);
    const sag = codexSign("Sagittarius")!.layers.map((l) => l.title);
    expect(sag[1]).toBe("Western Equivalent of the Tiger");
    expect(codexSign("Aries")!.layers.some((l) => l.title === "Astrological Cusps & Nuances")).toBe(true);
  });

  it("accepts the symbols and glyphs", () => {
    expect(codexSignKey("Sea Goat")).toBe("Capricorn");
    expect(codexSignKey("♓")).toBe("Pisces");
    expect(codexSignKey("scales")).toBe("Libra");
    expect(codexSignKey("Ophiuchus")).toBeNull();
  });

  it("leaves relationship, body and motherhood layers out for nations", () => {
    const person = codexSignFor("Leo", false)!;
    const nation = codexSignFor("Leo", true)!;
    expect(nation.layers.length).toBeLessThan(person.layers.length);
    expect(nation.layers.some((l) => /Fidelity|Motherhood|Physical/.test(l.title))).toBe(false);
    expect(person.layers[0].text.length).toBeGreaterThan(nation.layers[0].text.length);
  });
});

describe("Western Sign Codex in the Curriculum", () => {
  it("is an astrology field, one passage per layer, with a case for every sign", () => {
    const f = FIELD_BY_ID.get("astro.codex.western")!;
    expect(f.module).toBe("astro");
    const parts = typeof f.parts === "function" ? f.parts(K.codexSign("Taurus")) : [];
    expect(parts.length).toBe(codexSign("Taurus")!.layers.length);
    const fields = (plan as { fields: Record<string, Record<string, unknown>> }).fields;
    expect(Object.keys(fields["astro.codex.western"]).sort()).toEqual(CODEX_SIGNS.map(K.codexSign).sort());
  });
});

describe("The Western Sign Codex panel", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it("opens on the Sun sign, offers the cusp and every other sign, and draws the wheel", async () => {
    const { WesternCodexPanel } = await import("@/components/codex/codex-panel");
    const root = createRoot(document.getElementById("app")!);
    await act(async () => root.render(<WesternCodexPanel sign="Aries" cusp="Taurus" />));
    expect(document.body.textContent).toContain("your Sun sign");
    expect(document.body.textContent).toContain("your cusp");
    expect(document.body.textContent).toContain("Layer 1");
    expect(document.body.textContent).toContain("The 1st sign of the Western Zodiac");
    const explore = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Explore every sign")!;
    await act(async () => explore.click());
    const pisces = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes("Pisces"))!;
    await act(async () => pisces.click());
    expect(document.body.textContent).toContain("The 12th Western sign");
    const layers = Array.from(document.querySelectorAll<HTMLButtonElement>("button[aria-expanded][data-study-open]"));
    await act(async () => layers.at(-1)!.click());
    expect(document.querySelector("[aria-label='The Body Map']")!.textContent).toContain("Feet");
    expect(document.body.textContent).not.toMatch(/GG33|Gary/);
    await act(async () => root.unmount());
  }, 20_000);

  it("keeps the personal layers out when the subject is a nation", async () => {
    const { WesternCodexPanel } = await import("@/components/codex/codex-panel");
    const root = createRoot(document.getElementById("app")!);
    await act(async () =>
      root.render(
        <SubjectContext.Provider value="nation">
          <WesternCodexPanel sign="Leo" />
        </SubjectContext.Provider>,
      ),
    );
    expect(document.body.textContent).toContain("kept for people");
    expect(document.body.textContent).not.toContain("Motherhood Style");
    await act(async () => root.unmount());
  });
});
