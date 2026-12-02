import fs from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildGreekTranslationIndex, lookupDictionaryWord, normalizeDictionaryKey,
} from "../src/features/translation/dictionary-sources";
import type { DeckDefinition, StudyCard } from "../src/features/study/types";

type Vocab = {
  id: string; greek: string; meaning: string; part_of_speech: string;
  source_ref?: string; third_principal_part?: string;
};
type Grammar = {
  id: string; prompt: string; category: string; rows: { label: string; cells: string[] }[];
  columns: string[]; source_ref?: string;
};
const lessons = Array.from({ length: 22 }, (_, i) => i + 3);
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(p, "utf8")) as T;
const vocabulary = lessons.map((n) => ({
  n, cards: read<Vocab[]>("public/data/greek-lesson" + n + "-vocab.json"),
}));
const grammar = lessons.filter((n) => fs.existsSync("public/data/greek-lesson" + n + "-grammar.json"))
  .map((n) => ({ n, cards: read<Grammar[]>("public/data/greek-lesson" + n + "-grammar.json") }));

function asVocabDeck(n: number, entries: Vocab[]): DeckDefinition {
  const id = "alpha-omega-lesson" + n + "-vocab";
  return {
    id, title: "Groton " + n, eyebrow: "Vocabulary", description: "Source-backed index verification",
    language: "greek", slug: "greek", supportsReverse: true,
    cards: entries.map((entry): StudyCard => ({
      id: entry.id, deckId: id, front: entry.greek, back: entry.meaning,
      source: "From Alpha to Omega, Lesson " + n,
      metadata: {
        partOfSpeech: entry.part_of_speech, sourceRef: entry.source_ref,
        thirdPrincipalPart: entry.third_principal_part,
      },
    })),
  };
}
function asGrammarDeck(n: number, entries: Grammar[]): DeckDefinition {
  const id = "alpha-omega-lesson" + n + "-grammar";
  return {
    id, title: "Groton " + n, eyebrow: "Grammar", description: "Source-backed index verification",
    language: "greek", slug: "greek", supportsReverse: false,
    cards: entries.map((entry): StudyCard => ({
      id: entry.id, deckId: id, front: entry.prompt, back: entry.category,
      source: "From Alpha to Omega, Lesson " + n, category: entry.category,
      metadata: {
        grammarGroup: entry.category, chartColumns: entry.columns,
        chartRows: entry.rows, sourceRef: entry.source_ref,
      },
    })),
  };
}
const index = buildGreekTranslationIndex(
  vocabulary.map(({ n, cards }) => asVocabDeck(n, cards)),
  grammar.map(({ n, cards }) => asGrammarDeck(n, cards)),
);
const byId = new Map(vocabulary.flatMap(({ n, cards }) => cards.map((x) => [x.id, { ...x, n }] as const)));

function matchesVocabulary(word: string, id: string, fragment?: string) {
  const target = byId.get(id);
  expect(target, "missing vocab " + id).toBeDefined();
  return lookupDictionaryWord(index, word).some((candidate) =>
    candidate.headword === target?.greek &&
    candidate.definition === target?.meaning &&
    (!fragment || candidate.morphology?.some((m) => m.includes(fragment))));
}

describe("Groton through Lesson 24",()=>{
  it("indexes every vocabulary lemma and all supplied principal parts through lesson 24",()=>{
    expect(vocabulary.map(x=>x.n)).toEqual(lessons);
    for(const {cards} of vocabulary) for(const card of cards){
      const words=card.part_of_speech==="verb"?card.greek.split(",").flatMap(part=>part.match(/[\p{Script=Greek}\p{M}]+/gu)??[]):[card.greek.match(/[\p{Script=Greek}\p{M}]+/u)?.[0]??""];
      for(const word of words) if(word) expect(matchesVocabulary(word,card.id),card.id+" "+word).toBe(true);
    }
  });
  it("indexes missing lesson 23/24 exercise and paradigm forms with meaningful grammar",()=>{
    const samples=[
      ["ἀναξίῳ","lesson9-v7","Dative"],["ἡμέρας","lesson23-v3","Accusative"],["νυκτί","lesson23-v4","Dative"],
      ["ἔτη","lesson23-v2","Plural"],["ἐλπίδων","lesson24-v3","Genitive"],
      ["ἑώρα","lesson23-v1","Imperfect"],["ὁρᾶσθαι","lesson23-v1","Infinitive"],["ὄψεσθε","lesson23-v1","Future"],
      ["βέβλαπται","lesson5-v2","Perfect Middle/Passive"],["ἐρρίφεσαν","lesson20-v2","Pluperfect"],
      ["λελύκασιν","lesson12-v2","Perfect Active"],["παντί","lesson23-v7","Dative"],["ᾗ","lesson23-v6","Dative"],
      ["παιδεύοντες","lesson3-v5","Present Active Participle"],["παιδεύσαντες","lesson3-v5","First Aorist Active Participle"],
      ["λαβόντων","lesson19-v1","Second Aorist Active Participle"],["λελυκότος","lesson12-v2","Perfect Active Participle"],
      ["ποιοῦντες","lesson16-v1","Present Active Participle"],["καλοῦντες","lesson24-v1","Present Active Participle"],
      ["ἰδών","lesson23-v1","Second Aorist Active Participle"],["ἡμέρᾳ","lesson23-v3","Dative"],
    ];
    for(const [word,id,grammar] of samples) expect(matchesVocabulary(word,id,grammar),word+" "+grammar).toBe(true);
  });
  it("preserves gender, number and case in every transposed Lesson 23 chart cell",()=>{
    const lesson=grammar.find(x=>x.n===23)!;
    for(const card of lesson.cards) {
      const gender=card.category.split(" — ")[1];
      const id=card.id.includes("relative-pronoun")?"lesson23-v6":"lesson23-v7";
      for(const row of card.rows) row.cells.forEach((word,i)=>{
        const expected=[card.category,row.label,card.columns[i]].join(" · ");
        expect(matchesVocabulary(word.replace("(ν)","ν"),id,expected),word+" "+gender+" "+expected).toBe(true);
      });
    }
  });
  it("has a dictionary result for each word in the supplied Lesson 23 exercise text",()=>{
    const text="μηδὲ πείθου τούτῳ τῷ ἀναξίῳ ἀγγέλῳ μηδὲ πράττε πάντα ἃ κελεύει πάντες οἱ ἀμφὶ σὲ καὶ σὺ αὐτός ὦ Σώκρατες ὄψεσθε τὸν ἐμὸν θησαυρὸν ὃς ἄξιός ἐστιν ὁρᾶσθαι οἳ τὴν ἀληθῆ εἰρήνην εὑρήκασιν οἵδ᾽ οἱ ἄνθρωποι εὐδαίμονές εἰσιν πολλὰς ἡμέρας ἐζητήκαμεν τὰ ζῷα ἃ ὁ ἡμέτερος δεσπότης ἐθέλει ἔχειν τί εἶδες ἐπεὶ ἐτρέψω εἰς τὴν ἀγοράν εἰπέ μοι τὸν πάντα λόγον ἕως ἀκούω ἕως με ἑώρα αὕτη ᾗ δουλεύω οὐκ εἶχον αὐτῇ κλέψαι ὀβολούς τινας ὀλίγου χρόνου ἐρρίφεσαν εἰς τὴν ἅμαξαν πάντα τὰ γέρα ἃ τότ᾽ αὐτῷ ἦν κατ᾽ ἐμοῦ τε καὶ σοῦ αἰτίαι τινὲς τήμερον λέγονται ὑπὸ τούτου τοῦ ῥήτορος ὃς ἡμῖν βέβλαπται ἀνὰ πᾶν ἔτος λελύκασιν οἱ πολέμιοι τὴν γῆν ὑμῶν ὦ Ἕλληνες ἀλλ᾽ οὐ μέλλετε ἀπολείψειν τὴν Ἑλλάδα τῇ αὐτῇ νυκτὶ παρὰ τοὺς νόμους ἤγαγον τὰ ἑαυτῶν τέκνα ἐκ τῶν οἰκιῶν καὶ τοῖς ἵπποις ἔφυγον κατὰ τὸν ποταμόν";
    const misses=text.split(" ").filter(word=>!lookupDictionaryWord(index,word).length);
    expect(misses).toEqual([]);
  });
});