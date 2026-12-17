import type { OptionalSelection } from "./latin-study-filters";

export type LatinMaterial = "vocabulary" | "active-indicative-paradigms" | "active-subjunctive-paradigms" | "passive-indicative-paradigms" | "passive-subjunctive-paradigms" | "adjective-paradigms" | "participles" | "principal-parts";
export type LatinFilterPreferences = {
  materials: Set<LatinMaterial>;
  vocabularyParts: OptionalSelection;
  paradigmCards: OptionalSelection;
};

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const GREEK_FILTER_KEY = "greeklatinstudy:greek-filters:v1";
const LATIN_FILTER_KEY = "greeklatinstudy:latin-filters:v1";
const LATIN_MATERIALS = new Set<LatinMaterial>(["vocabulary", "active-indicative-paradigms", "active-subjunctive-paradigms", "passive-indicative-paradigms", "passive-subjunctive-paradigms", "adjective-paradigms", "participles", "principal-parts"]);

// This migration runs only once for legacy saved selections. A user who
// deliberately unchecks either new adjective after this update stays unchecked.
const ADJECTIVE_SELECTION_VERSION = 2;
const NEW_ADJECTIVE_CARD_IDS = ["latin-adjective-3rd-acer", "latin-adjective-3rd-diligens"] as const;

const SUBJUNCTIVE_SELECTION_VERSION = 2;
const SUBJUNCTIVE_SELECTION_MIGRATIONS = [
  { survivor: "latin-active-subjunctive-perfect-1st", retired: ["latin-active-subjunctive-perfect-2nd", "latin-active-subjunctive-perfect-3rd", "latin-active-subjunctive-perfect-4th"] },
  { survivor: "latin-active-subjunctive-pluperfect-1st", retired: ["latin-active-subjunctive-pluperfect-2nd", "latin-active-subjunctive-pluperfect-3rd", "latin-active-subjunctive-pluperfect-4th"] },
  { survivor: "latin-passive-subjunctive-perfect-1st", retired: ["latin-passive-subjunctive-perfect-2nd", "latin-passive-subjunctive-perfect-3rd", "latin-passive-subjunctive-perfect-4th"] },
  { survivor: "latin-passive-subjunctive-pluperfect-1st", retired: ["latin-passive-subjunctive-pluperfect-2nd", "latin-passive-subjunctive-pluperfect-3rd", "latin-passive-subjunctive-pluperfect-4th"] },
] as const;

function availableStorage(storage?: StorageLike | null) {
  if (storage !== undefined) return storage;
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function restoreOptionalSelection(value: unknown): OptionalSelection {
  if (value === undefined || value === null) return null;
  return new Set(stringArray(value));
}

function storeOptionalSelection(selection: OptionalSelection | undefined) {
  return selection == null ? null : [...selection];
}

// Preserve a selection of either former pronoun card when combining the pair.
export function migrateGreekPronounSelection(keys: readonly string[]) {
  return [...new Set(keys.flatMap(key => {
    if (key === "lesson12-grammar-rules") return ["lesson14-grammar-rules"];
    if (key === "lesson2-accents") return ["lesson2-accent-marks", "lesson2-accent-rules"];
    if (key === "lesson21-indefinite-pronoun") return ["lesson21-interrogative-pronoun"];
    if (key === "lesson21-indefinite-pronoun-plural") return ["lesson21-interrogative-pronoun-plural"];
    const oldLesson23 = key.match(/^lesson23-(relative-pronoun|pas)-(singular|plural)$/u);
    if (oldLesson23) return ["masculine","feminine","neuter"].map(gender => `lesson23-${oldLesson23[1]}-${gender}`);
    return [key];
  }))];
}

export function loadGreekFilterSelection(defaultKeys: readonly string[], storage?: StorageLike | null, allowedKeys: readonly string[] = defaultKeys) {
  const target = availableStorage(storage);
  if (!target) return new Set(defaultKeys);
  try {
    const raw = target.getItem(GREEK_FILTER_KEY);
    if (raw === null) return new Set(defaultKeys);
    const allowed = new Set(allowedKeys);
    return new Set(migrateGreekPronounSelection(stringArray(JSON.parse(raw))).filter((key) => allowed.has(key)));
  } catch {
    return new Set(defaultKeys);
  }
}

export function saveGreekFilterSelection(selected: ReadonlySet<string>, storage?: StorageLike | null) {
  const target = availableStorage(storage);
  if (!target) return;
  try { target.setItem(GREEK_FILTER_KEY, JSON.stringify([...selected])); } catch { /* Ignore unavailable browser storage. */ }
}

export function loadLatinFilterPreferences(storage?: StorageLike | null): LatinFilterPreferences {
  const fallback = (): LatinFilterPreferences => ({
    materials: new Set<LatinMaterial>(["vocabulary"]),
    vocabularyParts: null,
    paradigmCards: null,
  });
  const target = availableStorage(storage);
  if (!target) return fallback();
  try {
    const raw = target.getItem(LATIN_FILTER_KEY);
    if (raw === null) return fallback();
    const stored = JSON.parse(raw) as Record<string, unknown>;
    const materials = new Set(
      stringArray(stored.materials).filter((value): value is LatinMaterial => LATIN_MATERIALS.has(value as LatinMaterial)),
    );
    const savedParadigmCards = restoreOptionalSelection(stored.paradigmCards);
    const paradigmCards = savedParadigmCards === null ? null : new Set(savedParadigmCards);
    if (stored.adjectiveSelectionVersion !== ADJECTIVE_SELECTION_VERSION &&
      materials.has("adjective-paradigms") && paradigmCards !== null &&
      paradigmCards.has("latin-adjective-3rd-gravis")) {
      for (const id of NEW_ADJECTIVE_CARD_IDS) paradigmCards.add(id);
    }
    if (stored.subjunctiveSelectionVersion !== SUBJUNCTIVE_SELECTION_VERSION && paradigmCards !== null) {
      for (const migration of SUBJUNCTIVE_SELECTION_MIGRATIONS) {
        const selectedBeforeMerge = paradigmCards.has(migration.survivor) || migration.retired.some((id) => paradigmCards.has(id));
        for (const id of migration.retired) paradigmCards.delete(id);
        if (selectedBeforeMerge) paradigmCards.add(migration.survivor);
      }
    }
    return {
      materials,
      vocabularyParts: restoreOptionalSelection(stored.vocabularyParts),
      paradigmCards,
    };
  } catch {
    return fallback();
  }
}

export function saveLatinFilterPreferences(preferences: LatinFilterPreferences, storage?: StorageLike | null) {
  const target = availableStorage(storage);
  if (!target) return;
  try {
    target.setItem(LATIN_FILTER_KEY, JSON.stringify({
      materials: [...preferences.materials],
      vocabularyParts: storeOptionalSelection(preferences.vocabularyParts),
      paradigmCards: storeOptionalSelection(preferences.paradigmCards),
      adjectiveSelectionVersion: ADJECTIVE_SELECTION_VERSION,
      subjunctiveSelectionVersion: SUBJUNCTIVE_SELECTION_VERSION,
    }));
  } catch { /* Ignore unavailable browser storage. */ }
}
