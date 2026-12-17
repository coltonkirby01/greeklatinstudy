/**
 * Display-only normalization for Dickinson Latin Core Vocabulary.
 * The published CSV headwords remain untouched because historic card IDs
 * include the original source headword.
 */

const SPECIAL_FORMS: Readonly<Record<string, string>> = {
  "dexter -tra -trum": "dexter, dextra, dextrum",
  "pulcher -chra -chrum": "pulcher, pulchra, pulchrum",
  "integer -gra -grum:": "integer, integra, integrum",
  "tener -era -erum": "tener, tenera, tenerum",
  "plērus- plēra- plērumque": "plērusque, plēraque, plērumque",
  "volucer -cris -cre": "volucer, volucris, volucre",
  "prīnceps -cipis": "prīnceps, prīncipis",
  "fēlīx -īcis": "fēlīx, fēlīcis",
  "vōs": "vōs, vestrum/vestrī, vōbīs, vōs",
  "sui sibi sē/sēsē": "suī, sibi, sē/sēsē",
  "ne (enclitic)": "-ne",
  "tālis tāle": "tālis, -e",
  "aliquis -quae -quod": "aliquis, aliquae, aliquod",
  "mīlle (pl.) mīlia": "mīlle, mīlia",
  "necesse (indecl. adj.)": "necesse",
  "adversus (-um)": "adversus, adversum",
  "senex -is": "senex, senis",
  "sanguis -inis": "sanguis, sanguinis",
  "animal -ālis": "animal, animālis",
  "parēns -ntis": "parēns, parentis",
  "frequēns -ntis": "frequēns, frequentis",
  "praesēns -ntis": "praesēns, praesentis",
  "recēns -ntis": "recēns, recentis",
  "sapiēns -ntis": "sapiēns, sapientis",
  "tempestas -tātis": "tempestas, tempestātis",
  "tenebrae -brārum": "tenebrae, tenebrārum",
};

// The original Dickinson categories and headwords stay in the source CSV.
// These few display classifications follow the construction on the card
// (Allen & Greenough, Personal / Possessive Pronouns and Adverbs).
const DISPLAY_PARTS: Readonly<Record<string, string>> = {
  "vōs": "Pronoun",
  "uterque utraque utrumque": "Pronoun",
  "quā": "Adverb",
  "meus -a -um": "Adjective: 1st and 2nd Declension",
  "noster nostra nostrum": "Adjective: 1st and 2nd Declension",
  "quālis -e": "Adjective: 3rd Declension",
  "quantus -a -um": "Adjective: 1st and 2nd Declension",
};

export function dickinsonDisplayPartOfSpeech(headword: string, sourcePart: string) {
  return DISPLAY_PARTS[headword.trim()] ?? sourcePart;
}

function fullNounGenitive(nominative: string, shortened: string): string {
  if (!shortened.startsWith("-")) return shortened;
  const suffix = shortened.slice(1);
  const exact = SPECIAL_FORMS[nominative + " " + shortened];
  if (exact) return exact.split(", ").slice(1).join(", ");

  if (shortened === "-brārum" && nominative === "tenebrae") return "tenebrārum";
  if (shortened === "-is" && nominative === "senex") return "senis";

  if (suffix === "ae" && nominative.endsWith("a")) return nominative.slice(0, -1) + suffix;
  if (suffix === "ārum" && nominative.endsWith("ae")) return nominative.slice(0, -2) + suffix;
  if (suffix === "ōrum" && /[aī]$/.test(nominative)) return nominative.slice(0, -1) + suffix;

  if (suffix === "ī" && /(?:us|um)$/.test(nominative)) return nominative.slice(0, -2) + suffix;
  if (suffix === "iī" && nominative.endsWith("ium")) return nominative.slice(0, -3) + suffix;
  if (suffix === "ūs" && /(?:us|u)$/.test(nominative)) return nominative.slice(0, nominative.endsWith("us") ? -2 : -1) + suffix;

  if (suffix === "is") {
    if (nominative.endsWith("is")) return nominative;
    if (nominative.endsWith("ēs")) return nominative.slice(0, -2) + suffix;
    if (nominative.endsWith("e")) return nominative.slice(0, -1) + suffix;
  }
  if (suffix === "ium" && nominative.endsWith("ia")) return nominative.slice(0, -2) + suffix;
  if (suffix === "ōris" && nominative.endsWith("or")) return nominative.slice(0, -2) + suffix;
  if (suffix === "ōnis" && nominative.endsWith("ō")) return nominative.slice(0, -1) + suffix;
  if (suffix === "īnis" && nominative.endsWith("ō")) return nominative.slice(0, -1) + suffix;
  if (suffix === "inis") {
    if (nominative.endsWith("ō") || nominative.endsWith("o")) return nominative.slice(0, -1) + suffix;
    if (nominative.endsWith("en")) return nominative.slice(0, -2) + suffix;
  }
  if (suffix === "minis" && nominative.endsWith("men")) return nominative.slice(0, -3) + suffix;
  if ((suffix === "ātis" || suffix === "tātis") && nominative.endsWith("ās")) {
    return nominative.slice(0, -2) + "ātis";
  }
  if (suffix === "ūtis" && nominative.endsWith("ūs")) return nominative.slice(0, -2) + suffix;
  if (suffix === "ntis" && nominative.endsWith("ns")) return nominative.slice(0, -2) + suffix;
  if (suffix === "ulis" && nominative.endsWith("ul")) return nominative.slice(0, -2) + suffix;
  if (suffix === "dōtis" && nominative.endsWith("dōs")) return nominative.slice(0, -3) + suffix;
  if (suffix === "itis" && nominative.endsWith("es")) return nominative.slice(0, -2) + suffix;
  if (suffix === "oris" && nominative.endsWith("us")) return nominative.slice(0, -2) + suffix;
  if (suffix === "eris") {
    if (nominative.endsWith("us")) return nominative.slice(0, -2) + suffix;
    if (nominative.endsWith("er")) return nominative.slice(0, -2) + suffix;
  }
  if ((suffix === "ēī" || suffix === "eī") && nominative.endsWith("ēs")) {
    return nominative.slice(0, -2) + suffix;
  }

  // Only the source's original suffix survives if it has not been verified.
  return shortened;
}

function nounGroups(headword: string) {
  return headword.replace(/:\s*$/, "").split(/;\s*/).map((group) => {
    const tokens = group.trim().split(/\s+/);
    if (group.includes(",")) return { forms: group.trim(), label: "" };
    const [nom, second] = tokens;
    const isGenitive = Boolean(second && (second.startsWith("-") || !/^(?:[mfn]\.?|indecl\.)$/.test(second)));
    const gen = isGenitive ? fullNounGenitive(nom, second) : null;
    const notes = tokens.slice(isGenitive ? 2 : 1).join(" ");
    return { forms: gen ? nom + ", " + gen : nom, label: notes ? nom + ": " + notes : "" };
  });
}

function formatAdjective(headword: string): string {
  const exact = SPECIAL_FORMS[headword];
  if (exact) return exact;
  const words = headword.replace(/:\s*$/, "").split(/\s+/);
  const [first, second, third] = words;

  // Standard dictionary convention: abbreviate predictable regular
  // feminine/neuter endings, but retain whole forms for irregular stems.
  if (words.length === 3 && second === "-a" && (third === "-um" || third === "-ud") && first.endsWith("us")) {
    return [first, second, third].join(", ");
  }
  if (words.length === 3 && second === "-ae" && third === "-a" && first.endsWith("ī")) {
    return [first, second, third].join(", ");
  }
  if (words.length === 3 && first === "celer" && second === "-is" && third === "-e") {
    return "celer, celeris, celere";
  }
  if (words.length === 2 && second === "-e" && first.endsWith("is")) {
    return first + ", -e";
  }
  if (words.length === 2 && second === "-ntis" && first.endsWith("ns")) {
    return first + ", " + first.slice(0, -2) + "ntis";
  }
  if (words.length === 2 && second === "-eris" && first.endsWith("er")) {
    return first + ", " + first.slice(0, -2) + "eris";
  }
  return words.join(", ");
}

function formatPronoun(headword: string): string {
  const exact = SPECIAL_FORMS[headword];
  if (exact) return exact;
  const words = headword.trim().split(/\s+/);
  if (words.length === 3 && words[1] === "-a" && words[2] === "-um" && words[0].endsWith("us")) {
    return words.join(", ");
  }
  if (words.length === 2 && words[1] === "-e" && words[0].endsWith("is")) {
    return words.join(", ");
  }
  return headword.includes(", ") ? headword : words.join(", ");
}

export function formatDickinsonOtherHeadword(headword: string, partOfSpeech: string): string {
  const original = headword.trim();
  const displayPart = dickinsonDisplayPartOfSpeech(original, partOfSpeech);
  const exact = SPECIAL_FORMS[original];
  if (exact && !displayPart.startsWith("Noun")) return exact;
  if (displayPart.startsWith("Noun")) return nounGroups(original).map((group) => group.forms).join("; ");
  if (displayPart.startsWith("Adjective")) return formatAdjective(original);
  if (displayPart.startsWith("Pronoun")) return formatPronoun(original);
  const cleaned = original.replace(/:\s*$/u, "");
  if (displayPart === "Preposition") return cleaned.includes(", ") ? cleaned : cleaned.split(/\s+/).join(", ");
  if (displayPart === "Adverb" || displayPart === "Conjunction") return cleaned.replace(/\s+or\s+/gu, ", ");
  return cleaned;
}

export function dickinsonNounGenderNote(headword: string, partOfSpeech: string): string | undefined {
  if (!partOfSpeech.startsWith("Noun")) return undefined;
  if (headword === "nihil, nīl") return "Gender / number: neuter, indeclinable";
  const labels = nounGroups(headword).map((group) => group.label).filter(Boolean);
  return labels.length ? "Gender / number: " + labels.join("; ") : undefined;
}

export function dickinsonOtherGrammarNote(headword: string, partOfSpeech: string): string | undefined {
  if (partOfSpeech === "Adjective: Indeclinable" && headword.includes("indecl.")) return "Indeclinable adjective";
  if (headword === "mīlle (pl.) mīlia") return "mīlia: plural";
  if (headword === "ne (enclitic)") return "Enclitic question particle";
  if (headword === "vīs f.") return "Irregular: accusative vim, ablative vī; plural vīrēs.";
  return undefined;
}
