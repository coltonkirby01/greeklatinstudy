import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILTIN_STUDY_DECKS } from "../src/features/study/builtin-study-catalog";
import { resolveBuiltinGreekAsset } from "../supabase/functions/course-audio/builtin-greek-assets";
import { greekToElevenLabsIpa } from "../supabase/functions/course-audio/greek-ipa";
describe("Groton lessons 23–24",()=>{
  it("preserves every Lesson 23 paradigm form while transposing the charts into three genders per family",()=>{
    const cards=JSON.parse(fs.readFileSync("public/data/greek-lesson23-grammar.json","utf8")) as {id:string;category:string;columns:string[];rows:{label:string;cells:string[]}[]}[];
    const expected=[{"id":"lesson23-chart-relative-pronoun-masculine","rows":[["ὅς","οἵ"],["οὗ","ὧν"],["ᾧ","οἷς"],["ὅν","οὕς"]]},{"id":"lesson23-chart-relative-pronoun-feminine","rows":[["ἥ","αἵ"],["ἧς","ὧν"],["ᾗ","αἷς"],["ἥν","ἅς"]]},{"id":"lesson23-chart-relative-pronoun-neuter","rows":[["ὅ","ἅ"],["οὗ","ὧν"],["ᾧ","οἷς"],["ὅ","ἅ"]]},{"id":"lesson23-chart-pas-masculine","rows":[["πᾶς","πάντες"],["παντός","πάντων"],["παντί","πᾶσι(ν)"],["πάντα","πάντας"]]},{"id":"lesson23-chart-pas-feminine","rows":[["πᾶσα","πᾶσαι"],["πάσης","πασῶν"],["πάσῃ","πάσαις"],["πᾶσαν","πάσᾱς"]]},{"id":"lesson23-chart-pas-neuter","rows":[["πᾶν","πάντα"],["παντός","πάντων"],["παντί","πᾶσι(ν)"],["πᾶν","πάντα"]]}];
    expect(cards.map(c=>({id:c.id,rows:c.rows.map(r=>r.cells)}))).toEqual(expected);
    for(const c of cards) {
      expect(c.columns).toEqual(["Singular","Plural"]);
      expect(c.rows.map(r=>r.label)).toEqual(["Nominative","Genitive","Dative","Accusative"]);
      expect(c.category).toMatch(/ — (Masculine|Feminine|Neuter)$/);
    }
  });
  it("registers all decks, stable cards and vertical audio",()=>{
    for(const n of [23,24]) for(const kind of ["vocab","grammar"]){
      expect(BUILTIN_STUDY_DECKS.some(d=>d.id===`alpha-omega-lesson${n}-${kind}`)).toBe(true);
      const cards=JSON.parse(fs.readFileSync(`public/data/greek-lesson${n}-${kind}.json`,"utf8")) as {id:string;columns?:string[];rows?:{cells:string[]}[]}[];
      expect(cards.length).toBe(kind==="vocab"?(n===23?11:10):(n===23?6:10));
      expect(new Set(cards.map(c=>c.id)).size).toBe(cards.length);
      for(const c of cards){const asset=resolveBuiltinGreekAsset(c.id);expect(asset).not.toBeNull();if(c.columns&&c.rows){const rows=c.rows;expect(c.columns).toEqual(n===23?["Singular","Plural"]:["Masculine","Feminine","Neuter"]);expect(rows.length).toBe(4);expect(asset?.ttsText).toBe(c.columns.map((_,i)=>rows.map(r=>greekToElevenLabsIpa(r.cells[i].replace(/\(ν\)/g,"ν").replaceAll(" / ",", ").replaceAll("-","").replace(/[\[\]]/g,""))).filter(Boolean).join(", ")).filter(Boolean).join(" [pause] "));}}
    }
  });
});
