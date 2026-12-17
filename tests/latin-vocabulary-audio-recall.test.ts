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
    expect(page).toContain("latinVocabularySpokenForms(card.front, card.category ?? \"\")");

    const player = fs.readFileSync("src/features/latin/medieval-latin-audio.tsx", "utf8");
    expect(player).toContain('aria-keyshortcuts="A"');
    expect(player).toContain('A · {playing ? "Pause" : "Play"}');
    expect(player).toContain('data-study-control="audio"');
    expect(player).toContain("stopBrowserSpeech();");
    expect(player).toContain('if (audio.ended) audio.currentTime = 0;');
    expect(player).toContain("onKeyDownCapture={preventReservedStudyKeys}");
    expect(player).toContain("new SpeechSynthesisUtterance(speechWords)");
    expect(player).toContain("window.speechSynthesis.speak(utterance)");
  });

  it("never starts paid Latin audio generation or Greek prewarming", () => {
    const player = fs.readFileSync("src/features/latin/medieval-latin-audio.tsx", "utf8");
    const workflow = fs.readFileSync(".github/workflows/prewarm-greek-audio.yml", "utf8");
    expect(player).toContain("course_audio_assets");
    expect(player).not.toContain("/functions/v1/course-audio");
    expect(workflow).not.toContain("latin-vocab");
    expect(player).toContain('aria-label={`${src ? "Medieval Latin audio" : "Approximate browser Latin pronunciation"} for ${label}`}');
  });
});
