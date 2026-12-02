import type { ReaderPassage } from "./reader-model";
export const builtinReaderPassages: readonly ReaderPassage[] = [
  {
    id:"aquinas-st-75-2",title:"The nature of the intellect",source:"Thomas Aquinas · Summa theologiae I, q. 75, a. 2",language:"latin",
    segments:[
      {text:"Quod autem",parse:"Substantive relative clause; autem marks the transition.",words:[{word:"Quod",gloss:"whatever; that which",parse:"Rel pron · Nom S N; subject"},{word:"autem",gloss:"but",parse:"Postpositive conjunction"}]},
      {text:"potest cognoscere",parse:"Finite verb with complementary infinitive.",words:[{word:"potest",gloss:"can",parse:"possum · Pres 3S Act Ind"},{word:"cognoscere",gloss:"know",parse:"cognosco · Pres Act Inf"}]},
      {text:"aliqua,",parse:"Direct object of cognoscere.",words:[{word:"aliqua",gloss:"certain things",parse:"Indefinite pronoun · Acc P N"}]},
      {text:"oportet ut",parse:"Impersonal oportet introduces a substantive ut-clause.",words:[{word:"oportet",gloss:"it is necessary",parse:"Pres 3S Act Ind · impersonal"},{word:"ut",gloss:"that",parse:"Subordinating conjunction"}]},
      {text:"nihil eorum",parse:"Object of habeat; partitive genitive.",words:[{word:"nihil",gloss:"none; nothing",parse:"Acc S N · object"},{word:"eorum",gloss:"of them",parse:"is · Gen P N · partitive"}]},
      {text:"habeat",parse:"Subjunctive in the substantive ut-clause.",words:[{word:"habeat",gloss:"have",parse:"habeo · Pres 3S Act Subj"}]},
      {text:"in sua natura,",parse:"In + ablative; sua refers to the knowing subject.",words:[{word:"in",gloss:"in",parse:"Preposition + Abl"},{word:"sua",gloss:"its own",parse:"Possessive adjective · Abl S F"},{word:"natura",gloss:"nature",parse:"1st declension noun · Abl S F"}]},
      {text:"quia illud",parse:"Causal clause; illud is the subject of impediret.",words:[{word:"quia",gloss:"because",parse:"Subordinating conjunction"},{word:"illud",gloss:"that thing",parse:"Demonstrative · Nom S N"}]},
      {text:"quod inesset ei",parse:"Relative clause; insum governs the dative.",words:[{word:"quod",gloss:"which",parse:"Rel pron · Nom S N"},{word:"inesset",gloss:"would be in",parse:"insum · Impf 3S Act Subj"},{word:"ei",gloss:"in it",parse:"is · Dat S N"}]},
      {text:"naturaliter",parse:"Adverb modifying inesset.",words:[{word:"naturaliter",gloss:"naturally",parse:"Adverb"}]},
      {text:"impediret",parse:"Imperfect subjunctive in the hypothetical explanation.",words:[{word:"impediret",gloss:"would hinder",parse:"impedio · Impf 3S Act Subj"}]},
      {text:"cognitionem aliorum.",parse:"Direct object with objective genitive.",words:[{word:"cognitionem",gloss:"knowledge",parse:"cognitio · Acc S F"},{word:"aliorum",gloss:"of other things",parse:"alius · Gen P N"}]},
    ],
    cues:[
      {english:"But whatever",segments:[0]},{english:"can know",segments:[1]},{english:"certain things,",segments:[2]},
      {english:"must have",segments:[3,5]},{english:"none of them",segments:[4]},{english:"in its own nature,",segments:[6]},
      {english:"because anything",segments:[7]},{english:"naturally present in it",segments:[8,9]},{english:"would impede",segments:[10]},{english:"its knowledge of other things.",segments:[11]},
    ],
  },
  {
    id:"aristotle-metaphysics-a1",title:"The desire to know",source:"Aristotle · Metaphysics A.1, 980a21–22",language:"greek",
    segments:[
      {text:"Πάντες ἄνθρωποι",parse:"Subject: adjective agrees with noun.",words:[{word:"Πάντες",gloss:"all",parse:"πᾶς · Nom P M"},{word:"ἄνθρωποι",gloss:"human beings",parse:"2nd declension · Nom P M"}]},
      {text:"τοῦ εἰδέναι",parse:"Articular infinitive in the genitive, governed by ὀρέγονται.",words:[{word:"τοῦ",gloss:"of",parse:"Article · Gen S N"},{word:"εἰδέναι",gloss:"to know",parse:"οἶδα · Perf Act Inf, present meaning"}]},
      {text:"ὀρέγονται",parse:"Middle verb governing a genitive object.",words:[{word:"ὀρέγονται",gloss:"desire",parse:"ὀρέγομαι · Pres 3P Mid Ind"}]},
      {text:"φύσει.",parse:"Dative used adverbially.",words:[{word:"φύσει",gloss:"by nature",parse:"φύσις · Dat S F"}]},
      {text:"σημεῖον δ’",parse:"Predicate noun with implied copula; δέ is postpositive.",words:[{word:"σημεῖον",gloss:"a sign",parse:"2nd declension · Nom S N"},{word:"δ’",gloss:"and; but",parse:"δέ · elided conjunction"}]},
      {text:"ἡ τῶν αἰσθήσεων",parse:"Article introducing ἀγάπη; genitive dependent on ἀγάπη.",words:[{word:"ἡ",gloss:"the",parse:"Article · Nom S F"},{word:"τῶν",gloss:"of the",parse:"Article · Gen P F"},{word:"αἰσθήσεων",gloss:"sense perceptions",parse:"αἴσθησις · Gen P F"}]},
      {text:"ἀγάπη·",parse:"Subject of the implied copula.",words:[{word:"ἀγάπη",gloss:"love; delight",parse:"1st declension · Nom S F"}]},
    ],
    cues:[
      {english:"All human beings",segments:[0]},{english:"by nature",segments:[3]},{english:"desire",segments:[2]},{english:"to know.",segments:[1]},
      {english:"A sign of this is",segments:[4]},{english:"the delight",segments:[6]},{english:"we take in sense perceptions.",segments:[5]},
    ],
  }
];
