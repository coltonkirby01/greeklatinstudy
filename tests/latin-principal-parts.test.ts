import { expect, it } from "vitest";
import { latinPrincipalPartsDeck } from "../src/data/latin-principal-parts";
import { builtinSessionDeckIds } from "../src/features/study/builtin-study-catalog";

it("provides one independently identifiable Henle card for each principal part", () => {
  expect(latinPrincipalPartsDeck.cards.map(card => card.id)).toEqual(
    [1,2,3,4].map(part => `henle-principal-part-${part}`),
  );
  expect(latinPrincipalPartsDeck.cards[1].notes).toContain("short e");
  expect(latinPrincipalPartsDeck.cards[2].notes).toContain("dedī");
  expect(latinPrincipalPartsDeck.cards[3].front).toContain("-um");
});

it("registers the deck for the same Latin learner and reviewer sessions as the existing decks", () => {
  expect(builtinSessionDeckIds("Latin")).toContain(latinPrincipalPartsDeck.id);
  expect(builtinSessionDeckIds("Greek")).not.toContain(latinPrincipalPartsDeck.id);
});
