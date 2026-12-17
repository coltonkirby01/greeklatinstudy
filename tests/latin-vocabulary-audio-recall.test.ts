import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { latinVocabularySpokenForms } from "../src/data/dickinson-latin-speech";

describe("Latin vocabulary audio recall", () => {
  it("speaks complete forms behind conventional abbreviated dictionary prompts", () => {
    expect(latinVocabularySpokenForms("bonus, -a, -um", "Adjective: 1st and 2nd Declension"))
      .toBe("bonus, bona, bonum");
    expect(latinVocabularySpokenForms("paucī, -ae, -a", "Adjective: 1st and 2nd Declension"))
      .toBe("paucī, paucae, pauca");
    expect(latinVocabularySpokenForms("brevis, -e", "Adjective: 3rd Declension"))
      .toBe("brevis, breve");
    expect(latinVocabularySpokenForms("meus, -a, -um", "Pronoun"))
      .toBe("meus, mea, meum");
    expect(latinVocabularySpokenForms("alius, -a, -ud", "Adjective: 1st and 2nd Declension"))
      .toBe("alius, alia, aliud");
    expect(latinVocabularySpokenForms("soleō, solēre, soluī, solitum", "Verb: 2nd Conjugation"))
      .toBe("soleō, solēre, soluī, solitum");
    expect(latinVocabularySpokenForms("bellum, bellī", "Noun: 2nd Declension"))
      .toBe("bellum, bellī");
  });

  it("offers Greek-style A play/pause on the Latin side of vocabulary cards", () => {
    const page = fs.readFileSync("src/pages/latin-page.tsx", "utf8");
    const front = page.slice(page.indexOf("renderFront={(card, copy, source)"), page.indexOf("renderBack={(card, copy, source)"));
    const back = page.slice(page.indexOf("renderBack={(card, copy, source)"));
    expect(front).toContain('source.direction === "forward"');
    expect(front).toContain('<MedievalLatinAudio assetId={card.id}');
    expect(back).toContain('<MedievalLatinAudio assetId={card.id}');

    const player = fs.readFileSync("src/features/latin/medieval-latin-audio.tsx", "utf8");
    expect(player).toContain('aria-keyshortcuts="A"');
    expect(player).toContain('data-study-control="audio"');
    expect(player).toContain('onKeyDownCapture={preventReservedStudyKeys}');
    expect(player).not.toContain("speechSynthesis");
  });

  it("only requests generation from explicit playback, and never through Greek prewarming", () => {
    const player = fs.readFileSync("src/features/latin/medieval-latin-audio.tsx", "utf8");
    const workflow = fs.readFileSync(".github/workflows/prewarm-greek-audio.yml", "utf8");
    const effect = player.slice(player.indexOf("  useEffect(() =>"), player.indexOf("  const available"));
    const toggle = player.slice(player.indexOf("  function toggle()"), player.indexOf("  useEffect(() =>"));
    expect(effect).toContain("loadRecording(assetId)");
    expect(effect).not.toContain("requestRecording");
    expect(toggle.indexOf("if (!canGenerate")).toBeLessThan(toggle.indexOf("requestRecording"));
    expect(toggle.indexOf("if (recording)")).toBeLessThan(toggle.indexOf("requestRecording"));
    expect(player).toContain("event.repeat");
    expect(workflow).not.toContain("functions/v1/latin-audio");
    expect(player).not.toContain("/functions/v1/course-audio");
  });
});
