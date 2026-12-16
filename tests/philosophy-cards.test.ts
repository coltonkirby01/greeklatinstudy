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

  it("refreshes intact question-answer pairs across both seed revisions without restoring deleted cards", () => {
    const latest = { ...first, front: "How does Aristotle classify substance?", back: "A revised answer.", notes: "New source note" };
    const ancient = { ...first, front: "A pre-author-tag question", notes: "My notes" };
    const previous = new Map([[first.id, ancient.front]]);
    expect(refreshSeedQuestions([first], [latest, second], previous, [first, second])).toEqual([latest]);
    expect(refreshSeedQuestions([ancient], [latest], previous, [first])).toEqual([{ ...latest, notes: "My notes" }]);
    const editedFront = [{ ...first, front: "My question" }];
    const editedBack = [{ ...first, back: "My answer" }];
    expect(refreshSeedQuestions(editedFront, [latest], previous, [first])).toBe(editedFront);
    expect(refreshSeedQuestions(editedBack, [latest], previous, [first])).toBe(editedBack);
    const current = [latest];
    expect(refreshSeedQuestions(current, [latest], previous, [first])).toBe(current);
  });

  it("recognizes earlier complete revisions without accepting a mix of versions", () => {
    const prior = { ...first, front: "Aristotle’s idea of substance?", back: "The second answer." };
    const latest = { ...first, front: "Aristotle on substance?", back: "The third answer." };
    const legacy = new Map([[first.id, "Pre-attribution question"]]);
    const versions = [first, prior];
    expect(refreshSeedQuestions([first, second], [latest, second], legacy, versions)).toEqual([latest, second]);
    expect(refreshSeedQuestions([prior], [latest], legacy, versions)).toEqual([latest]);
    const mixed = [{ ...prior, back: first.back }];
    expect(refreshSeedQuestions(mixed, [latest], legacy, versions)).toBe(mixed);
  });

  it("rejects malformed or duplicate cards rather than silently losing data", () => {
    expect(() => parsePhilosophyExport({ version: 1, cards: [{ ...first }, { ...first }] })).toThrow("duplicate");
    expect(() => parsePhilosophyExport({ version: 1, cards: [{ id: "x", front: "Question" }] })).toThrow();
  });
});
