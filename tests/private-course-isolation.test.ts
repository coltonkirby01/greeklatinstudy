import { expect, it } from "vitest";
import { LITERATURE_DECK_ID, PHILOSOPHY_DECK_ID } from "../src/features/philosophy/philosophy-cards";
import { builtinSessionId, builtinSessionNameFromId, deckLanguage, sessionDeckIdsForLanguage } from "../src/features/study/session-management";
import { seedWorkspace, workspaceStorage } from "../src/features/study/study-workspaces";
import { loadCardExclusions, saveCardExclusions } from "../src/features/study/card-exclusions";
import { savedCardRef } from "../src/features/study/saved-cards";

it("retains prior philosophy keys and uses separate literature reviews and built-in sessions", () => {
  expect(deckLanguage(PHILOSOPHY_DECK_ID)).toBe("Philosophy");
  expect(deckLanguage(LITERATURE_DECK_ID)).toBe("Russian Literature");
  expect(sessionDeckIdsForLanguage("Philosophy")).toEqual([PHILOSOPHY_DECK_ID]);
  expect(sessionDeckIdsForLanguage("Russian Literature")).toEqual([LITERATURE_DECK_ID]);
  expect(builtinSessionId("Philosophy", "learner")).toBe("builtin-philosophy-learner");
  expect(builtinSessionId("Russian Literature", "learner")).toBe("builtin-russian-literature-learner");
  expect(builtinSessionNameFromId("builtin-russian-literature-learner")).toBe("Learner");
  expect(sessionDeckIdsForLanguage("Greek")).not.toContain(LITERATURE_DECK_ID);
});

it("keeps each course's filters, exact selections, and legacy workspaces apart", () => {
  const data = new Map<string, string>();
  const target = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
  const theo = workspaceStorage("philosophy", "same-user", "legacy", target);
  const litr = workspaceStorage("litr485", "same-user", "legacy", target);
  const next = workspaceStorage("litr485", "same-user", "duplicate", target);
  theo.setItem("greeklatinstudy:philosophy-filters:v1", '"all"');
  seedWorkspace("litr485", null, litr);
  expect(litr.getItem("greeklatinstudy:litr485-filters:v1")).toBe('"core"');
  expect(litr.getItem("greeklatinstudy:philosophy-filters:v1")).toBeNull();
  expect(data.get("greeklatinstudy:workspaces:v1:same-user:philosophy:legacy:greeklatinstudy:philosophy-filters:v1")).toBe('"all"');
  const theoExclusion = savedCardRef(PHILOSOPHY_DECK_ID, "source-theo");
  const litrExclusion = savedCardRef(LITERATURE_DECK_ID, "source-litr");
  saveCardExclusions("philosophy", new Set([theoExclusion]), theo);
  saveCardExclusions("litr485", new Set([litrExclusion]), litr);
  seedWorkspace("litr485", litr, next);
  expect(loadCardExclusions("litr485", next)).toEqual(new Set([litrExclusion]));
  expect(loadCardExclusions("philosophy", theo)).toEqual(new Set([theoExclusion]));
});
