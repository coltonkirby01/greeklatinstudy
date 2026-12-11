import type { DeckDefinition } from "../features/study/types";

// Supplementary quiz review and Groton case-use rules; explanations are paraphrases.
const rules: readonly (readonly [number, string, string, string, string])[] = [
  [
    4,
    "possessive-article",
    "Possessive use of the definite article",
    "The definite article can stand in place of a possessive adjective when the possessor is clear from context, especially with body parts or personal belongings.",
    "Quiz 3, question 4"
  ],
  [
    8,
    "adjective-position",
    "Attributive vs. predicate position",
    "Attributive: adjective inside the article–noun group, or with a repeated article; τὸ ἀγαθὸν τέκνον = the good child.\nPredicate: adjective outside the article–noun group; τὸ τέκνον ἀγαθόν = the child is good.",
    "Quiz 5, question 4"
  ],
  [
    9,
    "substantive-adjective",
    "Substantive adjective",
    "An adjective used as a noun, often with an article; the understood noun is omitted. Example: οἱ ἀγαθοί = the good people.",
    "Quiz 6, question 2"
  ],
  [
    10,
    "correlatives",
    "Correlatives: μέν and δέ",
    "μέν alone: indeed, certainly (often untranslated).\nδέ: and, but.\nμὲν … δέ: on the one hand … on the other hand, or a contrast/balance between clauses.\nBoth are postpositive: they do not normally stand first in their clause. καὶ … καί = both … and.",
    "Quiz 6, question 4"
  ],
  [
    12,
    "dative-possession",
    "Dative of possession",
    "With a form of εἰμί, the thing possessed is nominative and the possessor is dative. Example: ἔστι μοι βιβλίον = I have a book (literally, a book exists for me).",
    "Groton 14.88; Greek I, Quiz 8, question 2"
  ],
  [
    14,
    "autos-uses",
    "Three uses of αὐτός",
    "Attributive position (ὁ αὐτὸς ἀνήρ): the same man.\nPredicate position (αὐτὸς ὁ ἀνήρ): the man himself (intensive).\nAlone in oblique cases: him, her, it, them (personal pronoun).",
    "Quiz 8, question 4"
  ],
  [
    18,
    "aoristic-aspect",
    "Aoristic aspect; first and second aorist",
    "Aoristic aspect presents an occurrence as a whole, rather than as ongoing or repeated action. Past time is characteristic of the aorist indicative, not inherent in every aorist form.\nFirst aorist: usually sigmatic (weak), with -σα-; some stems have non-sigmatic first aorists. Second aorist: asigmatic (strong), with a distinct aorist stem and thematic endings.",
    "Quiz 10, question 1; Quiz 11, question 1"
  ],
  [
    20,
    "perfect-reduplication",
    "Perfect reduplication",
    "Most single initial consonants: repeat the consonant + ε (παιδεύω → πε-; γράφω → γε-).\nInitial aspirate: reduplicate with its unaspirated counterpart (φ → π, θ → τ, χ → κ).\nInitial vowel: lengthen as in temporal augment (ἐρωτάω → ἠ-).\nInitial ρ: add ε and double ρ (ῥίπτω → ἐρρ-).\nInitial ζ, ξ, ψ and most consonant clusters: use ε instead of ordinary reduplication (ζητέω → ἐ-). Stop + liquid often takes ordinary reduplication.",
    "Quiz 11, question 3"
  ],
  [
    23,
    "relative-clause",
    "Relative clauses and antecedents",
    "A relative clause modifies a noun or pronoun, functioning like an attributive adjective. The modified noun or pronoun is its antecedent. The relative pronoun agrees with the antecedent in gender and number; its case depends on its function in the relative clause.",
    "Quiz 13, question 1"
  ],
  [
    23,
    "pas-substantive",
    "Substantive uses of πᾶς",
    "πᾶς (masculine singular): everyone / each person.\nπάντες (masculine plural): all people / everyone.\nπάντα (neuter plural): all things / everything.",
    "Quiz 13, question 4"
  ],
  [
    24,
    "participle-nature",
    "Nature of a participle",
    "A participle is a verbal adjective. As a verb it has tense/aspect and voice, can take objects, and can be modified by adverbs. As an adjective it agrees in gender, number and case with its noun, or functions substantivally. It is not by itself a finite main verb.",
    "Quiz 14, questions 1–2"
  ],
  [
    24,
    "participle-uses",
    "Uses of participles",
    "Attributive: modifies a noun, often following the article (the person doing X).\nCircumstantial: supplies background such as time, cause, manner, condition or concession, often in predicate position.\nFuture participle: often expresses purpose or intention. Particles such as καίπερ (although), ἅτε (because) and ὡς (as if, alleged reason or intended purpose) clarify the participial relationship.",
    "Quiz 14, question 5"
  ]
  ,
  [4,"genitive-source","Genitive of source","Origin or motion from a place, e.g. ἐκ + genitive.","Groton 4.28, 4.32"],
  [4,"dative-location","Dative of location","Position or location, e.g. ἐν + dative.","Groton 4.28, 4.32"],
  [4,"accusative-destination","Accusative of destination","Motion toward a goal, e.g. εἰς + accusative.","Groton 4.31, 4.32"],
  [4,"dative-indirect-object","Dative of indirect object","The recipient or beneficiary of an action, often translated 'to' or 'for'.","Groton 4.31"],
  [5,"genitive-object","Genitive object of ἀκούω","Genitive of the person heard; accusative of the sound heard.","Groton 5.36"],
  [5,"accusative-infinitive-subject","Accusative subject of an infinitive","With κελεύω, accusative identifies the doer of the commanded action; dative identifies its recipient.","Groton 5.36"],
  [7,"dative-means","Dative of means","Instrument of an action ('by' or 'with'); no preposition required.","Groton 7.46"],
  [7,"dative-manner","Dative of manner","Way an action is performed ('with' or an adverb); no preposition required.","Groton 7.46"],
  [9,"genitive-possession","Genitive of possession","Identifies the possessor; translate with 'of' or a possessive.","Groton 9.62"],
  [11,"genitive-agent","Genitive of personal agent","ὑπό + genitive identifies the agent of a passive verb, rather than its instrument.","Groton 11.74"],
  [18,"genitive-value","Genitive of value (price)","Indicates worth or purchase price.","Groton 18.111"],
  [18,"double-accusative","Double accusative","With ἐρωτάω, both person questioned and question asked take accusative.","Groton 18.112"],
  [19,"genitive-possession-pronouns","Genitive of possession — pronouns","Reflexive and demonstrative possessors have attributive position; personal pronoun possessors have predicate position.","Groton 19.117"],
  [19,"genitive-accompaniment","Genitive of accompaniment","μετά + genitive: with, together with.","Groton 19.118"],
  [19,"dative-accompaniment","Dative of accompaniment","σύν + dative: with, together with.","Groton 19.118"],
  [22,"dative-agent","Dative of personal agent","Bare dative often identifies the agent with perfect or pluperfect passive verbs.","Groton 22.137"],
  [23,"genitive-time-within","Genitive of time within which","An event occurs at some point during a period.","Groton 23.142"],
  [23,"dative-time-when","Dative of time when","Specifies when an event occurs; may take ἐν.","Groton 23.142"],
  [23,"accusative-duration","Accusative of extent of time","Indicates how long an action lasts.","Groton 23.142"]
];
// Preserve the existing dative-of-possession ID while displaying it in its source lesson.
const displayLesson = (lesson:number,key:string) => key==="dative-possession" ? 14 : lesson;
export const greekGrammarRuleLessons = [...new Set(rules.map(([lesson,key]) => displayLesson(lesson,key)))].sort((a,b)=>a-b);
export const greekGrammarRuleKey = (lesson: number) => `lesson${lesson}-grammar-rules`;
export async function loadGreekGrammarRulesDeck(): Promise<DeckDefinition> {
  const id = "alpha-omega-quiz-grammar-rules";
  return { id, slug: "greek", title: "Greek Grammar Rules", eyebrow: "Greek I quiz review", description: "Compact supplementary grammar rules aligned with the Groton lessons.", language: "greek", supportsReverse: false, sourceNote: "Greek I quizzes 3–14 and Groton case uses through Lesson 24; supplementary explanations.", cards: rules.map(([lesson, key, front, back, ref], index) => ({ id: `lesson${lesson}-rule-${key}`, deckId: id, front, back, category: "Grammar rules", rank: index + 1, source: ref.startsWith("Groton") ? "Groton, From Alpha to Omega" : "Greek I quiz review", metadata: { lesson: displayLesson(lesson,key), studySource: "quiz-grammar-rule", sourceRef: ref.startsWith("Groton") ? ref : `Greek I, ${ref}`, textRule: true, audioDisabled: true } })) };
}
