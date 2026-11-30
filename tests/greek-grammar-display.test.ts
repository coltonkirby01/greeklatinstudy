import { describe, expect, it } from "vitest";
import { greekGrammaticalPreview, greekInflectionClass, greekPartOfSpeech } from "../src/features/translation/greek-grammar-display";
import type { DictionaryMatch } from "../src/features/translation/dictionary-sources";
const base: DictionaryMatch = {headword:"ὅς, ἥ, ὅ",definition:"who, which, that",source:"Groton"};
describe("Greek grammar display",()=>{
  it("retains separate relative analyses and avoids combining unrelated fields",()=>{
    const match={...base,greek:{partOfSpeech:"pronoun"},morphology:["Relative Pronoun Forms — Singular · Dative · Feminine","Relative Pronoun Forms — Plural · Genitive · Masculine"]};
    expect(greekGrammaticalPreview(match)).toBe("Relative Dat S F / Relative Gen P M");
    expect(greekPartOfSpeech(match)).toBe("pronoun");
  });
  it("shows Greek verb tense, person, voice and mood",()=>{
    expect(greekGrammaticalPreview({morphology:["Present Active Indicative Endings · 2nd person · Plural","Perfect Middle/Passive Indicative · 3rd singular"]})).toBe("Pres 2P Act Ind / Perf 3S Mid/Pass Ind");
  });
  it("shows participle features and explicit declension groups",()=>{
    expect(greekGrammaticalPreview({morphology:["Perfect Active Participle · Genitive · Plural · Neuter"]})).toBe("Perf Act Ptc Gen P N");
    const match={...base,greek:{partOfSpeech:"noun",gender:"feminine"},morphology:["Third Declension · Dative · Singular"]};
    expect(greekGrammaticalPreview(match)).toBe("Dat S F");
    expect(greekInflectionClass(match)).toEqual({label:"Declension",value:"3rd declension"});
    expect(greekInflectionClass({...base,greek:{conjugation:"ε-contract ω-verb"}})).toEqual({label:"Conjugation",value:"ε-contract ω-verb"});
  });
  it("does not fabricate absent features or class",()=>{
    expect(greekGrammaticalPreview({morphology:[]})).toBeNull();
    expect(greekInflectionClass(base)).toBeNull();
  });
});