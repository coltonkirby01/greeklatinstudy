import type { DeckDefinition } from "../features/study/types";

export const PRINCIPAL_PARTS_DECK_ID = "latin-henle-principal-parts";
const deckId = PRINCIPAL_PARTS_DECK_ID;
export const latinPrincipalPartsDeck: DeckDefinition = {
  id: deckId, slug: deckId, title: "Principal Parts", eyebrow: "Grammar (Henle)",
  description: "Four formation rules across the five regular verb classes.",
  language: "latin", supportsReverse: true,
  cards: [
    { id: "henle-principal-part-1", deckId, category: "Principal Parts",
      front: "How do you form the first principal part, and what does it tell you?",
      back: "Present active indicative, first-person singular (‘I …’). The first and second parts together identify the conjugation.",
      notes: "1st -ō (am-ō); 2nd -eō (mon-eō); 3rd -ō (reg-ō); 3rd-iō -iō (cap-iō); 4th -iō (aud-iō). The first part alone cannot distinguish 1st from 3rd or 3rd-iō from 4th." },
    { id: "henle-principal-part-2", deckId, category: "Principal Parts",
      front: "How do you form the second principal part and identify the conjugation?",
      back: "Present active infinitive (‘to …’). Compare the infinitive vowel and the first part.",
      notes: "1st -āre (am-āre, long ā); 2nd -ēre (mon-ēre, long ē); 3rd -ere (reg-ere, short e); 3rd-iō -ere (cap-ere, short e with -iō in the first part); 4th -īre (aud-īre, long ī). In regular verbs, remove -re to find the present stem; for 3rd-iō note the alternating i/e." },
    { id: "henle-principal-part-3", deckId, category: "Principal Parts",
      front: "How do you form the third principal part, and what does it build?",
      back: "Perfect active indicative, first-person singular (‘I did / I have done’). Drop final -ī to get the perfect active stem, used for the perfect, pluperfect, and future perfect active systems.",
      notes: "Typical: 1st -āvī (am-āvī); 2nd -uī (mon-uī); 4th -īvī (aud-īvī). 3rd varies (rēx-ī); 3rd-iō varies (cēp-ī). Even regular conjugations need memorized exceptions: 1st dō → dedī; 4th veniō → vēnī." },
    { id: "henle-principal-part-4", deckId, category: "Principal Parts",
      front: "How do you form the fourth principal part, and why do some books end it in -um rather than -us?",
      back: "It supplies the participial/supine stem. In Henle’s -us notation it is the masculine nominative perfect passive participle; -um in a dictionary can instead be the supine. The participle agrees with its noun; with forms of sum it makes the perfect passive system.",
      notes: "Typical: 1st -ātus (am-ātus); 2nd -itus (mon-itus); 4th -ītus (aud-ītus). 3rd varies (rēct-us); 3rd-iō varies (capt-us). Some 2nd-conjugation forms also vary (doceō → doctus). Compare amātus, amāta, amātum (PPP) with the supine amātum." },
  ],
};
export async function loadLatinPrincipalPartsDeck() { return latinPrincipalPartsDeck; }
