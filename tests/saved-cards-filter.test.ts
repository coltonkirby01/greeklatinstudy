import { describe, expect, it } from "vitest";
import { savedCardRef, parseSavedCardRef } from "../src/features/study/saved-cards";
import { groupSavedCards, savedCardCategory, togglePendingSavedCardRemoval } from "../src/features/study/saved-cards-filter";

describe("Saved Cards menu removal", () => {
  it("round-trips the stable deck/card reference used for a deferred removal", () => {
    const ref = savedCardRef("alpha-omega-lesson10-vocab", "lesson10-v4");
    expect(parseSavedCardRef(ref)).toEqual({ deckId: "alpha-omega-lesson10-vocab", cardId: "lesson10-v4" });
  });

  it("keeps a deselected saved card pending until the user reselects it or closes the menu", () => {
    const ref = savedCardRef("dickinson-latin-core", "amo");
    const pending = togglePendingSavedCardRemoval(new Set(), ref);
    expect([...pending]).toEqual([ref]);

    const reselected = togglePendingSavedCardRemoval(pending, ref);
    expect([...reselected]).toEqual([]);
  });
});


describe("Saved card grouping", () => {
  it("uses explicit morphology and keeps unknown vocabulary unclassified", () => {
    const card = { id: "1", deckId: "d", front: "λόγος", back: "word" };
    expect(savedCardCategory({ ...card, metadata: { partOfSpeech: "noun" } })).toBe("Nouns");
    expect(savedCardCategory({ ...card, category: "Verb" })).toBe("Verbs");
    expect(savedCardCategory({ ...card, category: "Translation Helper Vocabulary" })).toBe("Other / unclassified");
  });
  it("counts selected cards by category without modifying the input", () => {
    const items = [{key:"a", label:"a", checked:true, category:"Nouns"}, {key:"b", label:"b", checked:false, category:"Nouns"}, {key:"c", label:"c", checked:true, category:"Verbs"}];
    expect(groupSavedCards(items).map(group => [group.category, group.cards.length, group.selected])).toEqual([["Nouns",2,1],["Verbs",1,1]]);
  });
});
