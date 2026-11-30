import type { DictionaryMatch } from "./dictionary-sources";

const cases = [["nominative","Nom"],["genitive","Gen"],["dative","Dat"],["accusative","Acc"],["vocative","Voc"]] as const;
const tenses = [["pluperfect","Plup"],["future perfect","Fut Perf"],["imperfect","Impf"],["second aorist","2 Aor"],["first aorist","1 Aor"],["aorist","Aor"],["present","Pres"],["future","Fut"],["perfect","Perf"]] as const;
const moods = [["indicative","Ind"],["subjunctive","Sub"],["optative","Opt"],["imperative","Imp"],["infinitive","Inf"],["participle","Ptc"]] as const;
const word = (text: string, term: string) => new RegExp("\\b" + term + "\\b","iu").test(text);

function formatForm(raw: string, lexicalGender?: string) {
  if (raw.startsWith("Part of ")) return null;
  const form = raw.toLowerCase();
  const grammaticalCases = cases.filter(([key])=>word(form,key)).map(([,label])=>label);
  // The specific row/column fields take precedence over a group title
  // containing multiple numbers or genders.
  const fields = form.split("·").map(field=>field.trim());
  const lastNumber = [...fields].reverse().find(field=>/\b(singular|plural|dual)\b/u.test(field));
  const numbers = lastNumber ? ["singular","plural","dual"].filter(n=>word(lastNumber,n)) : [];
  const number = numbers.length === 1 ? {singular:"S",plural:"P",dual:"D"}[numbers[0] as "singular"|"plural"|"dual"] : null;
  const lastGender = [...fields].reverse().find(field=>/\b(masculine|feminine|neuter)\b|\([mfn]\.?(?:\/[mf]\.?)?\)/u.test(field));
  const genderText = lastGender || lexicalGender || "";
  const genders = [
    /\bmasculine\b|\(m\./u.test(genderText) ? "M" : "",
    /\bfeminine\b|f\.\)/u.test(genderText) ? "F" : "",
    /\bneuter\b|\(n\./u.test(genderText) ? "N" : "",
  ].filter(Boolean).join("/");
  const tense = tenses.find(([key])=>word(form,key))?.[1];
  const mood = moods.find(([key])=>word(form,key))?.[1];
  const voice = /middle\s*(?:\/|or|and)\s*passive/u.test(form) ? "Mid/Pass" : word(form,"passive") ? "Pass" : word(form,"middle") ? "Mid" : word(form,"active") ? "Act" : null;
  const person = form.match(/\b([123])(?:st|nd|rd)(?:[- ]person)?\b/u)?.[1]
    ?? (/\bfirst[- ]person\b/u.test(form) ? "1" : /\bsecond[- ]person\b/u.test(form) ? "2" : /\bthird[- ]person\b/u.test(form) ? "3" : undefined);
  const kind = ["relative","interrogative","indefinite","reflexive","personal","demonstrative","possessive"].find(k=>word(form,k));
  if (tense || mood || voice) {
    return [tense, mood === "Ptc" ? null : person ? person+(number??"") : number && !grammaticalCases.length ? number : null, voice, mood, grammaticalCases.join("/"), mood === "Ptc" ? number : null, grammaticalCases.length ? genders : null].filter(Boolean).join(" ");
  }
  if (!grammaticalCases.length && !number) return null;
  return [kind ? kind[0].toUpperCase()+kind.slice(1) : null,grammaticalCases.join("/"),number,genders,kind==="personal"||kind==="reflexive" ? person ? person+" pers" : null : null].filter(Boolean).join(" ");
}

export function greekGrammaticalPreview(match: Pick<DictionaryMatch,"morphology"|"greek">) {
  const forms = [...new Set((match.morphology ?? []).map(form=>formatForm(form,match.greek?.gender)).filter((form):form is string=>Boolean(form)))];
  return forms.length ? forms.slice(0,3).join(" / ")+(forms.length>3 ? " / +"+(forms.length-3)+" more" : "") : null;
}

export function greekPartOfSpeech(match: DictionaryMatch) {
  if (match.greek?.partOfSpeech) return match.greek.partOfSpeech;
  const forms = (match.morphology ?? []).join(" ").toLowerCase();
  if (forms.includes("definite article")) return "article";
  if (/\bpronoun\b/u.test(forms)) return "pronoun";
  if (/\badjective\b/u.test(forms)) return "adjective";
  if (/\b(indicative|infinitive|imperative|participle|optative|subjunctive)\b/u.test(forms)) return "verb";
  if (/\bdeclension\b/u.test(forms)) return "noun";
  return undefined;
}

export function greekInflectionClass(match: DictionaryMatch): {label:"Declension"|"Conjugation";value:string}|null {
  const forms = (match.morphology ?? []).join(" ").toLowerCase();
  const classes = new Set<string>();
  if (/first\/second declension/u.test(forms)) classes.add("1st/2nd");
  else {
    if (/\b(first|1st) declension\b/u.test(forms)) classes.add("1st");
    if (/\b(second|2nd) declension\b/u.test(forms)) classes.add("2nd");
  }
  if (/\b(third|3rd) declension\b/u.test(forms)) classes.add("3rd");
  if (classes.size) return {label:"Declension",value:[...classes].join(" / ")+" declension"};
  if (match.greek?.conjugation) return {label:"Conjugation",value:match.greek.conjugation};
  return null;
}
