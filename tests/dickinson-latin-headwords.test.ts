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
      .toBe("libet, libēre, libuit / libitum est");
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
      .toBe("arma, armōrum");
    expect(formatDickinsonLatinHeadword("deus -ī m.; dea -ae f.", "Noun: 2nd Declension"))
      .toBe("deus, deī; dea, deae");
    expect(formatDickinsonLatinHeadword("ā ab abs", "Preposition"))
      .toBe("ā, ab, abs");
  });

  it("expands adjectives and pronouns rather than showing dictionary suffixes", () => {
    const examples: Array<[string, string, string]> = [
      ["adversus -a -um", "Adjective: 1st and 2nd Declension", "adversus, -a, -um"],
      ["aeger aegra aegrum", "Adjective: 1st and 2nd Declension", "aeger, aegra, aegrum"],
      ["pulcher -chra -chrum", "Adjective: 1st and 2nd Declension", "pulcher, pulchra, pulchrum"],
      ["dexter -tra -trum", "Adjective: 1st and 2nd Declension", "dexter, dextra, dextrum"],
      ["integer -gra -grum:", "Adjective: 1st and 2nd Declension", "integer, integra, integrum"],
      ["tener -era -erum", "Adjective: 1st and 2nd Declension", "tener, tenera, tenerum"],
      ["plērus- plēra- plērumque", "Adjective: 1st and 2nd Declension", "plērusque, plēraque, plērumque"],
      ["paucī -ae -a", "Adjective: 1st and 2nd Declension", "paucī, -ae, -a"],
      ["brevis -e", "Adjective: 3rd Declension", "brevis, -e"],
      ["celer -is -e", "Adjective: 3rd Declension", "celer, celeris, celere"],
      ["volucer -cris -cre", "Adjective: 3rd Declension", "volucer, volucris, volucre"],
      ["fēlīx -īcis", "Adjective: 3rd Declension", "fēlīx, fēlīcis"],
      ["pauper -eris", "Adjective: 3rd Declension", "pauper, pauperis"],
      ["frequēns -ntis", "Adjective: 3rd Declension", "frequēns, frequentis"],
      ["praesēns -ntis", "Adjective: 3rd Declension", "praesēns, praesentis"],
      ["sapiēns -ntis", "Adjective: 3rd Declension", "sapiēns, sapientis"],
      ["aliquis -quae -quod", "Pronoun", "aliquis, aliquae, aliquod"],
      ["meus -a -um", "Pronoun", "meus, -a, -um"],
      ["quālis -e", "Pronoun", "quālis, -e"],
      ["mīlle (pl.) mīlia", "Adjective: Numeral", "mīlle, mīlia"],
      ["necesse (indecl. adj.)", "Adjective: Indeclinable", "necesse"],
      ["adversus (-um)", "Adverb", "adversus, adversum"],
    ];
    for (const [source, partOfSpeech, expected] of examples) {
      expect(formatDickinsonLatinHeadword(source, partOfSpeech)).toBe(expected);
    }
  });

  it("expands noun genitives without leaking grammatical tags to the question", () => {
    const examples: Array<[string, string]> = [
      ["amīcitia -ae f.", "amīcitia, amīcitiae"],
      ["bellum -ī n.", "bellum, bellī"],
      ["convīvium -iī n.", "convīvium, convīviī"],
      ["āgmen -minis n.", "āgmen, āgminis"],
      ["aetās -tātis f.", "aetās, aetātis"],
      ["necessitās -tātis f.", "necessitās, necessitātis"],
      ["cīvitās -ātis f.", "cīvitās, cīvitātis"],
      ["salūs -ūtis f.", "salūs, salūtis"],
      ["sacerdōs -dōtis m./f.", "sacerdōs, sacerdōtis"],
      ["tempus -oris n.", "tempus, temporis"],
      ["senex -is m.", "senex, senis"],
      ["parēns -ntis m./f.", "parēns, parentis"],
      ["dīvitiae -ārum f. pl.", "dīvitiae, dīvitiārum"],
      ["tenebrae -brārum f. pl.", "tenebrae, tenebrārum"],
      ["moenia -ium n. pl.", "moenia, moenium"],
      ["aciēs -ēī f.", "aciēs, aciēī"],
      ["vīs f.", "vīs"],
      ["nefās n. indecl.", "nefās"],
      ["nihil, nīl", "nihil, nīl"],
    ];
    for (const [source, expected] of examples) {
      expect(formatDickinsonLatinHeadword(source, "Noun: 3rd Declension")).toBe(expected);
    }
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
    const nouns = originals.filter((card) => card.partOfSpeech.startsWith("Noun"));
    const suffixLeaks = nouns.filter((card) =>
      /(?:^|[,;]\s*)-\p{L}/u.test(formatDickinsonLatinHeadword(card.headword, card.partOfSpeech)))
      .map((card) => card.headword + " => " + formatDickinsonLatinHeadword(card.headword, card.partOfSpeech));
    const nounGenderLeaks = nouns.filter((card) =>
      /(?:^|[\s,;])(?:m\.|f\.|n\.|pl\.|indecl\.)/.test(formatDickinsonLatinHeadword(card.headword, card.partOfSpeech)))
      .map((card) => card.headword);
    expect(suffixLeaks).toEqual([]);
    expect(nounGenderLeaks).toEqual([]);
    // Professional Latin dictionary entries abbreviate predictable adjective
    // endings, with commas; no such suffixes are dropped or fully expanded.
    const regularShortAdjectives = originals.filter((card) =>
      card.partOfSpeech.startsWith("Adjective") &&
      /^(?:\S+) -(?:a|ae) -(?:um|ud|a):?$/.test(card.headword));
    for (const adjective of regularShortAdjectives) {
      expect(formatDickinsonLatinHeadword(adjective.headword, adjective.partOfSpeech))
        .toBe(adjective.headword.replace(/:$/, "").replace(/\s+/g, ", "));
    }
    const twoEndingAdjectives = originals.filter((card) =>
      card.partOfSpeech.startsWith("Adjective") &&
      /^\S+ -e$/.test(card.headword));
    for (const adjective of twoEndingAdjectives) {
      expect(formatDickinsonLatinHeadword(adjective.headword, adjective.partOfSpeech))
        .toBe(adjective.headword.replace(/\s+/g, ", "));
    }
    for (const [index, card] of deck.cards.entries()) {
      const original = originals[index];
      if (card.category.startsWith("Noun")) {
        expect(card.notes).toContain("Gender / number:");
      }
    }
    const at = (rank: number) => deck.cards.find(card => card.rank === rank)!;
    expect(at(130)).toMatchObject({
      front: "vōs, vestrum/vestrī, vōbīs, vōs", category: "Pronoun",
      metadata: { sourcePartOfSpeech: "Adjective: 1st and 2nd Declension" },
    });
    expect(at(243)).toMatchObject({ front: "uterque, utraque, utrumque", category: "Pronoun" });
    expect(at(336)).toMatchObject({ front: "quā", category: "Adverb" });
    expect(at(41)).toMatchObject({ front: "meus, -a, -um", category: "Adjective: 1st and 2nd Declension" });
    expect(at(52)).toMatchObject({ front: "noster, nostra, nostrum", category: "Adjective: 1st and 2nd Declension" });
    expect(at(203).front).toBe("tālis, -e");
    expect(at(56).front).toBe("tum, tunc");
    expect(at(61).front).toBe("nam, namque");
    expect(at(115).notes).toContain("accusative vim, ablative vī; plural vīrēs");
    expect(at(238).front).toBe("-ne");
    expect(at(238).notes).toContain("Enclitic question particle");
    expect(deck.cards.every(card => !card.front.endsWith(":") && !/\sor\s/u.test(card.front))).toBe(true);
    expect(deck.cards.map(card => card.reverseFront)).toEqual(deck.cards.map(card => card.back));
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
