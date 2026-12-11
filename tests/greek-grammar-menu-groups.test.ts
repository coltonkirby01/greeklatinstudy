import fs from "node:fs";
import {describe,it,expect} from "vitest";
import {greekGrammarMenuGroups} from "../src/features/greek/grammar-menu-groups";
function entries(lesson:number) {
  const source=JSON.parse(fs.readFileSync(`public/data/greek-lesson${lesson}-grammar.json`,"utf8")) as {category:string;id:string}[];
  return source.map(card=>({key:card.id,category:card.category}));
}
describe("Greek grammar menu families",()=>{
  it("groups Lesson 4's definite article and feminine declension separately",()=>{
    const groups=greekGrammarMenuGroups(4,entries(4).filter(e=>e.category.includes("Endings")||e.category.includes("Definite Article")));
    expect(groups.map(g=>[g.title,g.entries.map(e=>e.label)])).toEqual([
      ["First Declension Feminine Endings",["α-type","η-type"]],
      ["Feminine Definite Article",["Singular","Plural"]],
    ]);
  });
  it("groups other definite articles, adjective genders, demonstratives and participles",()=>{
    const titles=(lesson:number)=>greekGrammarMenuGroups(lesson,entries(lesson)).filter(g=>g.family).map(g=>[g.title,g.entries.length]);
    expect(titles(7)).toContainEqual(["Masculine Definite Article",2]);
    expect(titles(8)).toEqual([["Neuter Definite Article",2],["First/Second Declension Adjective Endings",3]]);
    expect(titles(13)).toEqual([["ὅδε",2],["οὗτος",2],["ἐκεῖνος",2]]);
    expect(titles(24)).toHaveLength(5);
    expect(titles(24).every(([,count])=>count===2)).toBe(true);
  });
  it("retains every category key exactly once across all grouped lessons",()=>{
    for(const lesson of [4,7,8,11,12,13,17,18,19,20,21,22,23,24]){
      const source=entries(lesson),groups=greekGrammarMenuGroups(lesson,source);
      expect(groups.flatMap(g=>g.entries.map(e=>e.key)).sort()).toEqual(source.map(e=>e.key).sort());
    }
  });
  it("uses the same grouping in the two menus and exact-card actions in each family",()=>{
    const page=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8");
    expect(page).toContain("renderGrammarGroups(config,sourceDeck)");
    expect(page).toContain("renderGrammarGroups(config,grammarDeck)");
    expect(page).toContain("onCheckedChange={checked=>changeGroups(groupKeys,checked)}");
    expect(page).toContain("onChange={checked=>changeExactCard(grammarDeck,card,checked)}");
  });
});
