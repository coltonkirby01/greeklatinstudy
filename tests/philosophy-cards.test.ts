import { describe, expect, it } from "vitest";
import { mergePhilosophyCards, parsePhilosophyExport, refreshSeedQuestions, serializePhilosophyCards } from "../src/features/philosophy/philosophy-cards";

const first = { id: "ph-a", front: "What is substance?", back: "A metaphysical category.", category: "Aristotle", source: "", notes: "" };
const second = { id: "ph-b", front: "What is essence?", back: "What a thing is.", category: "Aquinas", source: "", notes: "" };

describe("private philosophy cards", () => {
  it("round-trips exported cards with stable IDs and categories", () => {
    expect(parsePhilosophyExport(JSON.parse(serializePhilosophyCards([first, second])))).toEqual([first, second]);
  });

  it("merges existing IDs without destroying unrelated cards", () => {
    expect(mergePhilosophyCards([first, second], [{ ...first, back: "Revised" }])).toEqual([{ ...first, back: "Revised" }, second]);
  });

  it("updates untouched seed questions while preserving notes, IDs, edits, and removed cards", () => {
    const revised = { ...first, front: "What is substance for Aristotle?" };
    const another = { ...second, front: "What is essence for Aquinas?" };
    const previous = new Map([[first.id, first.front], [second.id, second.front]]);
    const customCard = { ...second, id: "custom", front: "My custom question" };
    const existing = [{ ...first, notes: "Keep this", back: "My annotated answer" }, customCard];
    expect(refreshSeedQuestions(existing, [revised, another], previous)).toEqual([
      { ...existing[0], front: revised.front }, customCard,
    ]);
    const edited = [{ ...first, front: "My edited question" }];
    expect(refreshSeedQuestions(edited, [revised, another], previous)).toBe(edited);
  });

  it("rejects malformed or duplicate cards rather than silently losing data", () => {
    expect(() => parsePhilosophyExport({ version: 1, cards: [{ ...first }, { ...first }] })).toThrow("duplicate");
    expect(() => parsePhilosophyExport({ version: 1, cards: [{ id: "x", front: "Question" }] })).toThrow();
  });
});
