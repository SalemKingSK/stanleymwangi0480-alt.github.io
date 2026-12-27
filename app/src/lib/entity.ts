/**
 * Person or entity? A search can be a person, a nation (country, state, city,
 * historical kingdom…) or an organisation (a football club). Entities are
 * read differently: no gemstones, colours, body or relationship advice, and
 * their precedents come from national milestones, never from individual lives.
 *
 * The kind comes from the vault: records tagged "Entity" are entities, and the
 * subject is matched by name or alias (so a nation typed in by hand, with any
 * of its founding dates, still reads as a nation).
 */
import * as React from "react";
import { famousBirthdays, type FamousPerson } from "@/lib/famous-birthdays";

export type SubjectKind = "person" | "nation" | "organisation";

const ORGANISATION_TAGS = ["Football Club"];

const norm = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

let index: Map<string, FamousPerson> | null = null;
function entityIndex(): Map<string, FamousPerson> {
  if (index) return index;
  index = new Map();
  for (const p of famousBirthdays) {
    if (!p.tags?.includes("Entity")) continue;
    for (const n of [p.name, ...(p.aliases ?? [])]) {
      const k = norm(n);
      if (k && !index.has(k)) index.set(k, p);
    }
  }
  return index;
}

/** The vault entity a name refers to, if any. */
export function entityRecord(name: string | undefined | null): FamousPerson | null {
  if (!name) return null;
  return entityIndex().get(norm(name)) ?? null;
}

export function kindOfRecord(p: Pick<FamousPerson, "tags"> | null | undefined): SubjectKind {
  if (!p?.tags?.includes("Entity")) return "person";
  return p.tags.some((t) => ORGANISATION_TAGS.includes(t)) ? "organisation" : "nation";
}

/** What kind of subject a searched name is. */
export function subjectKindOf(name: string | undefined | null): SubjectKind {
  return kindOfRecord(entityRecord(name));
}

export const isEntityKind = (k: SubjectKind) => k !== "person";

// ── The subject being read right now ─────────────────────────────────────────
// Set by the results screen; pure engines that have no name to hand (daily
// forecast copy, Personal Year precedents) fall back to it.
let activeKind: SubjectKind = "person";
export function setActiveSubjectKind(k: SubjectKind) {
  activeKind = k;
}
export function activeSubjectKind(): SubjectKind {
  return activeKind;
}

export const SubjectContext = React.createContext<SubjectKind>("person");

/** The kind of subject on screen ("person" outside a reading). */
export function useSubjectKind(): SubjectKind {
  return React.useContext(SubjectContext);
}
export function useIsEntity(): boolean {
  return isEntityKind(useSubjectKind());
}
