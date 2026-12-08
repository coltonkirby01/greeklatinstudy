import { describe, expect, it } from "vitest";
import { tokenizeTranslationText } from "../src/features/translation/dictionary-sources";
import { adjacentWordIndex, isWord, readingArrowDirection } from "../src/features/translation/reading-navigation";
import fs from "node:fs";
describe("Translation Helper keyboard reading", () => {
  it("moves through Latin in reading order across punctuation, line breaks and paragraphs", () => {
    const parts = tokenizeTranslationText("Quod autem, potest.\n\nCognoscere aliqua.");
    const indices = parts.flatMap((word,i)=>isWord(word)?[i]:[]);
    let current = indices[0];
    const visited = [parts[current]];
    for (let i=1;i<indices.length;i++) {
      current=adjacentWordIndex(parts,current,1)!;
      expect(current).toBe(indices[i]);
      visited.push(parts[current]);
    }
    expect(visited).toEqual(["Quod","autem","potest","Cognoscere","aliqua"]);
    expect(adjacentWordIndex(parts,current,1)).toBeNull();
    for(let i=indices.length-2;i>=0;i--) {
      current=adjacentWordIndex(parts,current,-1)!;
      expect(current).toBe(indices[i]);
    }
    expect(adjacentWordIndex(parts,current,-1)).toBeNull();
  });
  it("handles Greek, repeated spellings, and individual word occurrences", () => {
    const parts=tokenizeTranslationText("καὶ ὁ θεός,\nκαὶ ὁ λόγος");
    const indices=parts.flatMap((word,i)=>isWord(word)?[i]:[]);
    expect(parts[indices[0]]).toBe(parts[indices[3]]);
    expect(adjacentWordIndex(parts,indices[2],1)).toBe(indices[3]);
    expect(adjacentWordIndex(parts,indices[3],-1)).toBe(indices[2]);
    expect(adjacentWordIndex(parts,indices[3],1)).toBe(indices[4]);
    expect(adjacentWordIndex(parts,-1,1)).toBeNull();
  });
  it("preserves modified arrow shortcuts and IME composition", () => {
    const base={key:"ArrowRight",altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,isComposing:false};
    expect(readingArrowDirection(base)).toBe(1);
    expect(readingArrowDirection({...base,key:"ArrowLeft"})).toBe(-1);
    expect(readingArrowDirection({...base,key:"ArrowDown"})).toBeNull();
    for(const key of ["altKey","ctrlKey","metaKey","shiftKey","isComposing"] as const) expect(readingArrowDirection({...base,[key]:true})).toBeNull();
  });
  it("wires both pointer selection and keyboard navigation to the same lookup path",()=>{
    const source=fs.readFileSync("src/pages/translation-helper-page.tsx","utf8");
    expect(source).toContain("onClick={() => chooseWord(index)}");
    expect(source).toContain("chooseWord(next)");
    expect(source).toContain("selectedWordIndex === index");
    expect(source).toContain("window.addEventListener(\"keydown\", onReadingKeyDown)");
    expect(source).toContain('button?.scrollIntoView({ block: "nearest", inline: "nearest" })');
    expect(source).toContain("lookupLatinWords(latinKey)");
    expect(source).toContain("lookupDictionaryWord(dictionary, selectedWord)");
  });
});
