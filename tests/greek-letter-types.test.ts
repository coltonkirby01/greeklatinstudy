import fs from "node:fs";
import {describe,it,expect} from "vitest";
describe("Greek Lesson 1 letter types",()=>{
  const cards=JSON.parse(fs.readFileSync("public/data/greek-cards.json","utf8")) as {id:string;category:string;front:string;back_title:string;back:string}[];
  const types=cards.filter(c=>c.category==="Letter types");
  it("retains eight classifications with grouped forms and original card identities",()=>{
    expect(types).toHaveLength(8);
    expect(new Set(cards.map(c=>c.id)).size).toBe(cards.length);
    expect(cards.filter(c=>c.category.startsWith("Alphabet"))).toHaveLength(48);
    expect(cards.filter(c=>c.category==="Punctuation")).toHaveLength(4);
    expect(cards.filter(c=>c.category==="Accent marks" && /^accent-[123]$/.test(c.id))).toHaveLength(3);
    for (const [id, letters] of [
      ["letter-type-liquids", "λ, ρ"],
      ["letter-type-nasals", "μ, ν"],
      ["letter-type-stops", "Labials: π, β, φ\nDentals: τ, δ, θ\nVelars: κ, γ, χ"],
      ["letter-type-unaspirated", "Unaspirated: π, τ, κ\nVoiced: β, δ, γ\nAspirated: φ, θ, χ"],
      ["letter-type-sibilant", "σ, ς"],
      ["letter-type-double", "ζ, ξ, ψ"],
      ["letter-type-vowels", "α, ε, η, ι, ο, υ, ω"],
      ["letter-type-variable", "Short: ε, ο\nLong: η, ω\nVariable: α, ι, υ"],
    ]) expect(types.find(c=>c.id===id)?.back_title).toBe(letters);
  });
  it("registers the cards in Lesson 1 with individual selection and no unregistered audio calls",()=>{
    const page=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8");
    const loader=fs.readFileSync("src/data/builtin-decks.ts","utf8");
    expect(page).toContain('letterTypes: "lesson1-letter-types"');
    expect(page).toContain("keys.punctuation, keys.letterTypes");
    expect(page).toContain('title="Letter types"');
    expect(page).toContain("card.metadata?.audioDisabled");
    expect(loader).toContain("letterType ? {audioDisabled:true}");
  });
});
