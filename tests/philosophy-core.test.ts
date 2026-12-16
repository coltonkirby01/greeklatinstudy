import { describe, expect, it } from "vitest";
import { CORE_PHILOSOPHY_CARD_IDS, inPhilosophyCore } from "../src/features/philosophy/philosophy-core";

describe("philosophy study selection", () => {
  it("keeps exactly 70 existing cards in the essential review selection", () => {
    expect(CORE_PHILOSOPHY_CARD_IDS.size).toBe(70);
    expect(inPhilosophyCore("ph-e929db70-d36b-51")).toBe(true);
    expect(inPhilosophyCore("ph-ce96eb71-3637-5d")).toBe(true);
  });

  it("keeps newly authored cards in the essential selection without automatically including archived source cards", () => {
    expect(inPhilosophyCore("new-user-card-1")).toBe(true);
    expect(inPhilosophyCore("ph-archive-example")).toBe(false);
  });
});
