import type { User } from "@supabase/supabase-js";
import { afterEach, expect, it, vi } from "vitest";
import { PHILOSOPHY_DECK_ID } from "../src/features/philosophy/philosophy-cards";
import { createEnvelope } from "../src/features/study/engine";
import { loadLocalEnvelope, saveLocalEnvelope } from "../src/features/study/progress-repository";

afterEach(() => vi.unstubAllGlobals());

it("retains preexisting guest philosophy progress without seeding a different account", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  const personA = { id: "a" } as User, personB = { id: "b" } as User;
  const guest = createEnvelope(PHILOSOPHY_DECK_ID, 10);
  const signedIn = createEnvelope(PHILOSOPHY_DECK_ID, 20);

  data.set("greek-latin-study:deck:personal-philosophy-v1:v2", JSON.stringify(guest));
  expect(loadLocalEnvelope(PHILOSOPHY_DECK_ID, personA)).toBeNull();
  saveLocalEnvelope(signedIn, personA);
  expect(loadLocalEnvelope(PHILOSOPHY_DECK_ID, personA)?.updatedAt).toBe(20);
  expect(loadLocalEnvelope(PHILOSOPHY_DECK_ID, personB)).toBeNull();
  expect(loadLocalEnvelope(PHILOSOPHY_DECK_ID)?.updatedAt).toBe(10);
});
