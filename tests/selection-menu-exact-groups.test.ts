import fs from "node:fs";
import {describe,it,expect} from "vitest";
import {isRedundantCardGroup} from "../src/features/study/study-filter-menu";
describe("expandable exact-card groups",()=>{
 const greek=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8"),latin=fs.readFileSync("src/pages/latin-page.tsx","utf8"),shared=fs.readFileSync("src/features/study/study-filter-menu.tsx","utf8");
 it("expands alphabet, punctuation, quick selections and meaningful ending groups",()=>{
  for(const label of ["Uppercase","Lowercase","Punctuation"]) expect(greek).toContain('exactGroup(decks.foundation,"'+label+'"');
  expect(greek).toContain('title="All Lesson Vocabulary"');expect(greek).toContain('title="All Endings"');
  expect(greek).toContain("return exactGroup(grammarDeck,category,key,cards");
  expect(greek).not.toContain("if (cards.length > 1)");
  expect(greek).toContain("selectedCardCount === cards.length");
 });
 it("flattens only headings duplicating their sole card",()=>{
  const lesson3=JSON.parse(fs.readFileSync("public/data/greek-lesson3-grammar.json","utf8")) as {category:string;prompt:string}[];
  for(const card of lesson3.filter(c=>c.category.endsWith("Endings"))) expect(isRedundantCardGroup(card.category,[{front:card.prompt}])).toBe(true);
  expect(isRedundantCardGroup("Feminine Definite Article",[{front:"Singular"},{front:"Plural"}])).toBe(false);
  expect(isRedundantCardGroup("Vocabulary",[{front:"λόγος"}])).toBe(false);
  expect(isRedundantCardGroup("Empty",[])).toBe(false);
  expect(shared).toContain("if(isRedundantCardGroup(title,cards))");
  expect(shared).toContain("onChange={checked=>onCardChange(card,checked)}");
 });
 it("uses scoped rank groups and preserves exact Dickinson card selection",()=>{
  const rankSelector = fs.readFileSync("src/features/latin/dickinson-rank-selection.tsx", "utf8");
  expect(latin).toContain("<DickinsonRankSelection key={family}");
  expect(latin).toContain("<DickinsonRankSelection key={item.value}");
  expect(latin).toContain('cards={familyCards.filter(card => vocabularyPart(card) === item.value)}');
  expect(rankSelector).toContain('onCardsChange([card], checked)');
  expect(rankSelector).toContain('onCardsChange(band.cards, checked)');
  expect(shared).toContain("export function ExactCardGroup");
  expect(shared).toContain("<ExactCardSelection cards={cards}");
 });
});
