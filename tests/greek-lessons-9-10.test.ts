function originalGreek(card: { greek: string; third_principal_part?: string; fourth_principal_part?: string }) {
  // Validate the original printed headword while retaining the newly taught
  // third and fourth principal parts on the actual study card.
  const beforeFourth = card.fourth_principal_part
    ? card.greek.slice(0, -(`, ${card.fourth_principal_part}`).length)
    : card.greek;
  return card.third_principal_part
    ? beforeFourth.slice(0, -(`, ${card.third_principal_part}`).length)
    : beforeFourth;
}

import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { loadGreekLesson10GrammarDeck } from "../src/data/greek-lessons-9-10";
import { hasAmbiguousGreekTonos } from "../src/features/greek/greek-orthography";
import { resolveBuiltinGreekAsset } from "../supabase/functions/course-audio/builtin-greek-assets";

type VocabCard = {
  id: string;
  greek: string;
  meaning: string;
  part_of_speech: string;
  lesson: number;
  source_ref?: string;
};

type GrammarCard = {
  id: string;
  category: string;
  prompt: string;
  columns: string[];
  rows: Array<{ label: string; cells: string[] }>;
  source_ref?: string;
};

const readJson = <T>(path: string) => JSON.parse(fs.readFileSync(path, "utf8")) as T;

describe("Groton Lessons 9–10 expansion", () => {
  it("adds the Lesson 9 vocabulary list as eleven stable source cards", () => {
    const cards = readJson<VocabCard[]>("public/data/greek-lesson9-vocab.json");
    expect(cards).toHaveLength(11);
    expect(cards.every((card) => card.lesson === 9 && card.source_ref === "Groton 9.63")).toBe(true);
    expect(cards.map((card) => card.id)).toEqual(Array.from({ length: 11 }, (_, index) => `lesson9-v${index + 1}`));
    expect(cards.map((card) => originalGreek(card))).toEqual([
      "δουλεύω, δουλεύσω",
      "δεσπότης, -ου, ὁ",
      "μαθητής, -οῦ, ὁ",
      "νεᾱνίᾱς, -ου, ὁ",
      "οἰκέτης, -ου, ὁ",
      "ἀθάνατος, -ον",
      "ἀνάξιος, -ον",
      "δοῦλος, -η, -ον",
      "ἐλεύθερος, -ᾱ, -ον",
      "κακός, -ή, -όν",
      "πρότερος, -ᾱ, -ον",
    ]);
  });

  it("adds first-declension masculine endings and the two Lesson 9 model paradigms", () => {
    const cards = readJson<GrammarCard[]>("public/data/greek-lesson9-grammar.json");
    expect(cards).toHaveLength(3);

    expect(cards.find((card) => card.id === "lesson9-chart-first-declension-masculine-endings")?.rows).toEqual([
      { label: "Nominative", cells: ["-ης", "-ᾱς", "-αι"] },
      { label: "Genitive", cells: ["-ου", "-ου", "-ων"] },
      { label: "Dative", cells: ["-ῃ", "-ᾳ", "-αις"] },
      { label: "Accusative", cells: ["-ην", "-ᾱν", "-ᾱς"] },
      { label: "Vocative", cells: ["-α/-η", "-ᾱ", "-αι"] },
    ]);

    expect(cards.find((card) => card.id === "lesson9-chart-first-declension-mathetes")?.rows).toEqual([
      { label: "Nominative", cells: ["μαθητής", "μαθηταί"] },
      { label: "Genitive", cells: ["μαθητοῦ", "μαθητῶν"] },
      { label: "Dative", cells: ["μαθητῇ", "μαθηταῖς"] },
      { label: "Accusative", cells: ["μαθητήν", "μαθητᾱ́ς"] },
      { label: "Vocative", cells: ["μαθητά", "μαθηταί"] },
    ]);
    expect(cards.find((card) => card.id === "lesson9-chart-first-declension-neanias")?.rows).toEqual([
      { label: "Nominative", cells: ["νεᾱνίᾱς", "νεᾱνίαι"] },
      { label: "Genitive", cells: ["νεᾱνίου", "νεᾱνιῶν"] },
      { label: "Dative", cells: ["νεᾱνίᾳ", "νεᾱνίαις"] },
      { label: "Accusative", cells: ["νεᾱνίᾱν", "νεᾱνίᾱς"] },
      { label: "Vocative", cells: ["νεᾱνίᾱ", "νεᾱνίαι"] },
    ]);
  });

  it("adds the Lesson 10 vocabulary list and imperfect active indicative", () => {
    const vocabulary = readJson<VocabCard[]>("public/data/greek-lesson10-vocab.json");
    const grammar = readJson<GrammarCard[]>("public/data/greek-lesson10-grammar.json");

    expect(vocabulary).toHaveLength(12);
    expect(vocabulary.every((card) => card.lesson === 10 && card.source_ref === "Groton 10.69")).toBe(true);
    expect(vocabulary.map((card) => card.id)).toEqual(Array.from({ length: 12 }, (_, index) => `lesson10-v${index + 1}`));
    expect(vocabulary[0]?.greek).toBe("λέγω, ἐρῶ/λέξω, εἶπον/ἔλεξα, εἴρηκα");
    expect(originalGreek(vocabulary[1])).toBe("πρᾱ́ττω, πρᾱ́ξω");
    expect(vocabulary[2]?.greek).toBe("φεύγω, φεύξομαι, ἔφυγον, πέφευγα");
    expect(vocabulary.at(-1)?.greek).toBe("οὖν");

    expect(grammar).toHaveLength(2);
    expect(grammar.find((card) => card.id === "lesson10-chart-imperfect-active-indicative-endings")?.rows).toEqual([
      { label: "1st person", cells: ["-ον", "-ομεν"] },
      { label: "2nd person", cells: ["-ες", "-ετε"] },
      { label: "3rd person", cells: ["-ε(ν)", "-ον"] },
    ]);
    expect(grammar.find((card) => card.id === "lesson10-chart-imperfect-active-indicative")?.rows).toEqual([
      { label: "1st person", cells: ["ἐπαίδευον", "ἐπαιδεύομεν"] },
      { label: "2nd person", cells: ["ἐπαίδευες", "ἐπαιδεύετε"] },
      { label: "3rd person", cells: ["ἐπαίδευε(ν)", "ἐπαίδευον"] },
    ]);
  });

  it("adds seven result-to-source temporal augment cards to the existing Lesson 10 grammar deck", async () => {
    const data = readJson<Array<{ id: string; result: string; inputs: string[]; note?: string; source_ref: string }>>("public/data/greek-lesson10-temporal-augments.json");
    expect(data.map(card => card.result)).toEqual(["η", "ῑ", "ῡ", "ω", "ῃ", "ηυ", "ῳ"]);
    expect(data.map(card => card.inputs)).toEqual([["α", "ε"], ["ι"], ["υ"], ["ο"], ["αι", "ει"], ["αυ", "ευ"], ["οι"]]);
    expect(new Set(data.map(card => card.id)).size).toBe(7);
    expect(data.every(card => card.source_ref === "Groton 10.67")).toBe(true);
    vi.stubGlobal("fetch", async (url: string) => ({ ok: true, text: async () => fs.readFileSync("public/data/" + url.split("/").at(-1), "utf8") }));
    try {
      const deck = await loadGreekLesson10GrammarDeck();
      expect(deck.cards).toHaveLength(9);
      const augments = deck.cards.filter(card => card.category === "Temporal Augments");
      expect(augments.map(card => card.front)).toEqual(data.map(card => card.result));
      expect(augments.map(card => card.back)).toEqual(data.map(card => card.inputs.join("\n")));
      expect(augments.map(card => card.notes)).toEqual(data.map(card => card.note));
      expect(augments.map(card => card.notes).filter(Boolean)).toEqual(["ει sometimes remains ει.", "αυ and ευ sometimes remain unchanged."]);
      expect(augments.every(card => !card.back.includes("sometimes"))).toBe(true);
      expect(augments.every(card => card.metadata?.audioDisabled === true)).toBe(true);
      const activePage = fs.readFileSync("src/pages/greek-page-v2.tsx", "utf8");
      expect(activePage).toContain('endingKeys: [keys.imperfectActiveIndicativeEndings]');
      expect(activePage).toContain('config.lesson === 10 && grammarDeck && exactGroup(grammarDeck,"Temporal Augments",keys.temporalAugments');
      expect(activePage).toContain('keys.lesson6LetterChanges, keys.temporalAugments, ...greekGrammarRuleLessons.map(greekGrammarRuleKey)];');
      expect(activePage).toContain('...(config.lesson === 10 ? [keys.temporalAugments] : [])');
      expect(activePage).toContain('[keys.temporalAugments, "Temporal Augments"]');
      expect(activePage).toContain("return exactGroup(grammarDeck,category,key,cards");
      expect(activePage).toContain("exactCardSelected(sourceDeck,card)");
      expect(activePage).toContain("changeExactCard(sourceDeck,card,checked)");
    } finally { vi.unstubAllGlobals(); }
  });

  it("keeps new source data polytonic and registers audio definitions without paid prewarming", () => {
    const paths = [
      "public/data/greek-lesson9-vocab.json",
      "public/data/greek-lesson9-grammar.json",
      "public/data/greek-lesson10-vocab.json",
      "public/data/greek-lesson10-grammar.json",
    ];
    for (const path of paths) expect(hasAmbiguousGreekTonos(fs.readFileSync(path, "utf8")), path).toBe(false);

    const vocabulary = [
      ...readJson<VocabCard[]>("public/data/greek-lesson9-vocab.json"),
      ...readJson<VocabCard[]>("public/data/greek-lesson10-vocab.json"),
    ];
    const grammar = [
      ...readJson<GrammarCard[]>("public/data/greek-lesson9-grammar.json"),
      ...readJson<GrammarCard[]>("public/data/greek-lesson10-grammar.json"),
    ];
    for (const card of [...vocabulary, ...grammar]) {
      const asset = resolveBuiltinGreekAsset(card.id);
      expect(asset, card.id).not.toBeNull();
      expect(asset?.canonicalIpa, card.id).toBeTruthy();
      expect(asset?.ttsText, card.id).toBeTruthy();
    }

    const prewarm = fs.readFileSync(".github/workflows/prewarm-greek-audio.yml", "utf8");
    expect(prewarm).not.toContain("lesson9-v1");
    expect(prewarm).not.toContain("lesson10-v1");
  });

  it("wires Lessons 9 and 10 into the Greek selector and built-in Stats registry", () => {
    const page = fs.readFileSync("src/pages/greek-page.tsx", "utf8");
    const catalog = fs.readFileSync("src/features/study/builtin-study-catalog.ts", "utf8");

    expect(page).toContain('title="Lesson 9"');
    expect(page).toContain('title="Lesson 10"');
    expect(page).toContain("decks.lesson9Vocabulary");
    expect(page).toContain("decks.lesson9Grammar");
    expect(page).toContain("decks.lesson10Vocabulary");
    expect(page).toContain("decks.lesson10Grammar");
    expect(page).toContain("firstDeclensionMasculineEndings");
    expect(page).toContain("imperfectActiveIndicativeEndings");
    expect(catalog).toContain('id: "alpha-omega-lesson9-vocab"');
    expect(catalog).toContain('id: "alpha-omega-lesson9-grammar"');
    expect(catalog).toContain('id: "alpha-omega-lesson10-vocab"');
    expect(catalog).toContain('id: "alpha-omega-lesson10-grammar"');
  });
});
