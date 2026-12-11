import {describe,it,expect} from "vitest";
import {latinParadigms,greekParadigms,precedingCaseHint,phraseBounds} from "../src/features/translation/reading-assistance";
import {tokenizeTranslationText,type DictionaryMatch} from "../src/features/translation/dictionary-sources";
const noun:DictionaryMatch={headword:"ratio, rationis",definition:"reason",source:"Whitaker",whitaker:{partOfSpeech:"noun",dictionaryDetails:"(3rd) F"}};
describe("Reading assistance",()=>{
  it("shows conservative third declension models rather than asserting a stem class",()=>{
    const p=latinParadigms(noun)[0];expect(p.rows.find(r=>r.label==="Dative")?.cells).toEqual(["rationi","rationibus"]);expect(p.note).toContain("alternatives");
  });
  it("constructs regular active indicative forms from explicit principal parts",()=>{
    const m:DictionaryMatch={headword:"amo, amare, amavi, amatus",definition:"love",source:"Whitaker",whitaker:{partOfSpeech:"verb",dictionaryDetails:"(1st) TRANS"}};
    const p=latinParadigms(m);expect(p[0].rows[0].cells).toEqual(["amo","amamus"]);expect(p[2].rows[2].cells).toEqual(["amabit","amabunt"]);expect(p[3].rows[0].cells).toEqual(["amavi","amavimus"]);
    expect(latinParadigms({...m,headword:"sum, esse, fui"})).toEqual([]);
  });
  it("uses only indexed Greek forms for the same lexical entry",()=>{
    const a:DictionaryMatch={headword:"λόγος",definition:"word",source:"Groton",morphology:["Second Declension · Dative · Plural"]};
    const b={...a,definition:"different"};
    const p=greekParadigms(new Map([["λογοισ",[a]],["λογων",[b]]]),a);
    expect(p[0].rows).toEqual([{label:a.morphology![0],cells:["λογοις"]}]);
  });
  it("gives a bounded preposition hint without dropping other analyses",()=>{
    const forms={...noun,morphology:["noun · ablative · plural · feminine","noun · dative · plural · feminine"]};
    const parts=tokenizeTranslationText("cum rationibus");
    expect(precedingCaseHint(parts,2,"latin",[forms])?.compatible).toHaveLength(1);
    expect(precedingCaseHint(tokenizeTranslationText("cum. rationibus"),2,"latin",[forms])).toBeNull();
    expect(phraseBounds(parts,2,0)).toEqual([0,2]);expect(phraseBounds(parts,2,2)).toBeNull();
  });
});
