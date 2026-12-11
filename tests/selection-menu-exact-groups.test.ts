import fs from "node:fs";
import {describe,it,expect} from "vitest";
describe("expandable exact-card groups",()=>{
 const greek=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8"),latin=fs.readFileSync("src/pages/latin-page.tsx","utf8"),shared=fs.readFileSync("src/features/study/study-filter-menu.tsx","utf8");
 it("expands alphabet, punctuation, quick selections and even single-card ending groups",()=>{
  for(const label of ["Uppercase","Lowercase","Punctuation"]) expect(greek).toContain('exactGroup(decks.foundation,"'+label+'"');
  expect(greek).toContain('title="All Lesson Vocabulary"');expect(greek).toContain('title="All Endings"');
  expect(greek).toContain("return exactGroup(grammarDeck,category,key,cards");
  expect(greek).not.toContain("if (cards.length > 1)");
  expect(greek).toContain("selectedCardCount === cards.length");
 });
 it("uses exact Dickinson card selection for both categories and subtypes",()=>{
  expect(latin).toContain("<ExactCardGroup key={family}");expect(latin).toContain("<ExactCardGroup key={item.value}");
  expect(latin.match(/onCardChange=\{\(card,checked\)=>changeDickinsonCards\(\[card\],checked\)\}/g)).toHaveLength(2);
  expect(shared).toContain("export function ExactCardGroup");expect(shared).toContain("cards.filter(isSelected).length");expect(shared).toContain("<ExactCardSelection cards={cards}");
 });
});
