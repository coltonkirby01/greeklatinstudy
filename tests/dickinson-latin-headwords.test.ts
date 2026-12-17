import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDickinsonLatinHeadword } from "../src/data/dickinson-latin-headwords";
import { latinRowsToCards, loadLatinDeck, parseCsv } from "../src/data/builtin-decks";

afterEach(() => vi.unstubAllGlobals());

describe("Dickinson Latin headword presentation", () => {
  it("completes the abbreviated regular first-conjugation entries", () => {
    expect(formatDickinsonLatinHeadword("amō -āre", "Verb: 1st Conjugation"))
      .toBe("amō, amāre, amāvī, amātum");
    expect(formatDickinsonLatinHeadword("putō -āre", "Verb: 1st Conjugation"))
      .toBe("putō, putāre, putāvī, putātum");
    expect(formatDickinsonLatinHeadword("appellō -pellāre", "Verb: 1st Conjugation"))
      .toBe("appellō, appellāre, appellāvī, appellātum");
    expect(formatDickinsonLatinHeadword("vacō vacāre", "Verb: 1st Conjugation"))
      .toBe("vacō, vacāre, vacāvī, vacātum");
  });

  it("completes the attested fourth-conjugation and deponent verbs", () => {
    expect(formatDickinsonLatinHeadword("dormiō -īre", "Verb: 4th Conjugation"))
      .toBe("dormiō, dormīre, dormīvī, dormītum");
    expect(formatDickinsonLatinHeadword("serviō -īre", "Verb: 4th Conjugation"))
      .toBe("serviō, servīre, servīvī, servītum");
    expect(formatDickinsonLatinHeadword("nesciō -scīre", "Verb: 4th Conjugation"))
      .toBe("nesciō, nescīre, nescīvī, nescītum");
    expect(formatDickinsonLatinHeadword("precor -ārī", "Verb: Deponent"))
      .toBe("precor, precārī, precātus sum");
  });

  it("spells out the abbreviated principal parts seen in the Latin question", () => {
    expect(formatDickinsonLatinHeadword("soleō -ēre -uī -itum", "Verb: 2nd Conjugation"))
      .toBe("soleō, solēre, soluī, solitum");
    expect(formatDickinsonLatinHeadword("accipiō -cipere -cēpī -ceptum", "Verb: 3rd Conjugation -iō"))
      .toBe("accipiō, accipere, accēpī, acceptum");
    expect(formatDickinsonLatinHeadword("dēferō -ferre -tulī -lātum", "Verb: Irregular"))
      .toBe("dēferō, dēferre, dētulī, dēlātum");
    expect(formatDickinsonLatinHeadword("reperiō -perīre -pperī -pertum", "Verb: 4th Conjugation"))
      .toBe("reperiō, reperīre, repperī, repertum");
    expect(formatDickinsonLatinHeadword("cōnsequor -sequī -secūtus sum", "Verb: Deponent"))
      .toBe("cōnsequor, cōnsequī, cōnsecūtus sum");
  });

  it("retains defective verbs and groups compound or alternate perfect parts", () => {
    expect(formatDickinsonLatinHeadword("ōdī ōdisse", "Verb: Irregular")).toBe("ōdī, ōdisse");
    expect(formatDickinsonLatinHeadword("meminī meminisse", "Verb: Irregular")).toBe("meminī, meminisse");
    expect(formatDickinsonLatinHeadword("sum esse fuī futūrum", "Verb: Irregular"))
      .toBe("sum, esse, fuī, futūrum");
    expect(formatDickinsonLatinHeadword("ingredior -gredī -gressus sum:", "Verb: Deponent"))
      .toBe("ingredior, ingredī, ingressus sum");
    expect(formatDickinsonLatinHeadword("libet libēre libuit or libitum est", "Verb: Impersonal"))
      .toBe("libet, libēre, libuit or libitum est");
    expect(formatDickinsonLatinHeadword("inquam, inquis, inquit, inquiunt:", "Verb: Irregular"))
      .toBe("inquam, inquis, inquit, inquiunt");
    expect(formatDickinsonLatinHeadword("pāreō pārēre pāruī", "Verb: 2nd Conjugation"))
      .toBe("pāreō, pārēre, pāruī, pāritum");
    expect(formatDickinsonLatinHeadword("revertō -vertere -vertī", "Verb: 3rd Conjugation -ō"))
      .toBe("revertō, revertere, revertī, reversum");
  });

  it("uses commas with adjective, pronoun, noun, and preposition paradigms", () => {
    expect(formatDickinsonLatinHeadword("bonus -a -um", "Adjective: 1st and 2nd Declension"))
      .toBe("bonus, -a, -um");
    expect(formatDickinsonLatinHeadword("ācer ācris ācre", "Adjective: 3rd Declension"))
      .toBe("ācer, ācris, ācre");
    expect(formatDickinsonLatinHeadword("hic haec hoc", "Pronoun"))
      .toBe("hic, haec, hoc");
    expect(formatDickinsonLatinHeadword("ego meī mihi mē", "Pronoun"))
      .toBe("ego, meī, mihi, mē");
    expect(formatDickinsonLatinHeadword("arma -ōrum n. pl.", "Noun: 2nd Declension"))
      .toBe("arma, -ōrum n. pl.");
    expect(formatDickinsonLatinHeadword("deus -ī m.; dea -ae f.", "Noun: 2nd Declension"))
      .toBe("deus, -ī m.; dea, -ae f.");
    expect(formatDickinsonLatinHeadword("ā ab abs", "Preposition"))
      .toBe("ā, ab, abs");
  });

  it("keeps all published cards and their original IDs and ranks", async () => {
    const csv = fs.readFileSync("public/data/dickinson-latin-core.csv", "utf8");
    const originals = latinRowsToCards(parseCsv(csv));
    vi.stubGlobal("fetch", async () => ({ ok: true, text: async () => csv }));
    const deck = await loadLatinDeck();
    expect(deck.cards).toHaveLength(997);
    expect(deck.cards.map((card) => card.id)).toEqual(originals.map((card) => card.id));
    expect(deck.cards.map((card) => card.rank)).toEqual(originals.map((card) => card.frequencyRank));
    for (const [index, card] of deck.cards.entries()) {
      const original = originals[index];
      const displayed = formatDickinsonLatinHeadword(original.headword, original.partOfSpeech);
      expect(card.front).toBe(displayed);
      expect(card.reverseBack).toBe(displayed);
      expect(card.back).toBeTruthy();
    }
    const abbreviated = originals.filter((card) => card.partOfSpeech.startsWith("Verb") &&
      card.headword.trim().split(/\s+/).length === 2);
    expect(abbreviated).toHaveLength(55);
    const allVerbs = originals.filter((card) => card.partOfSpeech.startsWith("Verb"));
    expect(allVerbs).toHaveLength(315);
    const originalAbbreviated = allVerbs.filter((card) => / -/.test(card.headword));
    expect(originalAbbreviated).toHaveLength(168);
    for (const verb of allVerbs) {
      const shown = formatDickinsonLatinHeadword(verb.headword, verb.partOfSpeech);
      // Hyphenated shorthand such as -ēre or -itum must never reach the question.
      expect(shown, verb.headword).not.toMatch(/(^|[,\s])-\p{L}/u);
      expect(shown, verb.headword).not.toMatch(/:\s*$/);
    }
    for (const original of abbreviated) {
      if (original.partOfSpeech === "Verb: Irregular") continue;
      const parts = formatDickinsonLatinHeadword(original.headword, original.partOfSpeech).split(", ");
      expect(parts).toHaveLength(original.partOfSpeech === "Verb: Deponent" ? 3 : 4);
    }
  });
});
