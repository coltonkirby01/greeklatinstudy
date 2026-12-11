import fs from "node:fs";
import {describe,expect,it} from "vitest";
import {lesson6LetterChangeCards} from "../src/data/builtin-decks";
describe("Groton §38 result-to-source cards",()=>{
  it("groups every equation of the existing reference chart by the three results",()=>{
    const source=JSON.parse(fs.readFileSync("public/data/greek-lesson6-grammar.json","utf8"));
    const cards=lesson6LetterChangeCards(source);
    expect(cards.map(c=>[c.front,c.back])).toEqual([
      ["ψ","Stem ending in a labial\n(π, β, φ) + σ\n\nStem ending in πτ\nπτ + σ = πτσ (τ drops out); π + σ"],
      ["ξ","Stem ending in a palatal\n(κ, γ, χ) + σ\n\nStem ending in ττ\nττ + σ"],
      ["σ","Stem ending in a dental\n(τ, δ, θ) + σ = σσ (one σ drops out)"],
    ]);
    expect(cards.every(c=>c.metadata?.audioDisabled===true&&c.metadata?.sourceRef==="Groton 6.38, p. 32")).toBe(true);
    expect(cards.map(c=>c.id)).toEqual(["lesson6-letter-change-psi","lesson6-letter-change-xi","lesson6-letter-change-sigma"]);
    expect(source).toHaveLength(5);
  });
  it("registers the independently selectable group and plain multiline answers",()=>{
    const page=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8");
    expect(page).toContain('[keys.lesson6LetterChanges, "Letter Change Results"]');
    expect(page).toContain('title="Letter Changes"');
    expect(page).toContain('card.metadata?.studySource === "letter-change-rule"');
    expect(page).toContain('copy.answer.split("\\n\\n")');
  });
});
