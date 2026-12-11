/** Presentation-only grouping. Never change a category key or a study card ID. */
export type GreekGrammarMenuEntry = { key: string; category: string };
export type GreekGrammarMenuGroup = { title: string; entries: (GreekGrammarMenuEntry & { label: string })[]; family: boolean };
type Rule = { pattern: RegExp; title: string; label: string };
const rules: Record<number, Rule[]> = {
  4: [
    {pattern:/^First Declension Feminine Endings — (.+)$/u,title:"First Declension Feminine Endings",label:"$1"},
    {pattern:/^Feminine Definite Article — (.+)$/u,title:"Feminine Definite Article",label:"$1"},
  ],
  7: [{pattern:/^Masculine Definite Article — (.+)$/u,title:"Masculine Definite Article",label:"$1"}],
  8: [
    {pattern:/^Neuter Definite Article — (.+)$/u,title:"Neuter Definite Article",label:"$1"},
    {pattern:/^First\/Second Declension Adjective Endings — (.+)$/u,title:"First/Second Declension Adjective Endings",label:"$1"},
  ],
  11: [
    {pattern:/^Present Middle\/Passive (.+) Endings$/u,title:"Present Middle/Passive Endings",label:"$1"},
    {pattern:/^Future Middle (.+) Endings$/u,title:"Future Middle Endings",label:"$1"},
  ],
  12: [
    {pattern:/^εἰμ[ίί] — Present (.+) Forms?$/u,title:"εἰμί — Present",label:"$1"},
    {pattern:/^εἰμ[ίί] — Future (.+) Forms?$/u,title:"εἰμί — Future",label:"$1"},
  ],
  13: [
    {pattern:/^(ὅδε|οὗτος|ἐκεῖνος) — (Singular|Plural) Demonstrative Forms$/u,title:"$1",label:"$2"},
  ],
  17: [
    {pattern:/^3rd Declension (?!Adjective)(.+)$/u,title:"Third Declension Noun Stems",label:"$1"},
    {pattern:/^3rd Declension Adjective — nasal stem (.+)$/u,title:"Third Declension Adjectives — Nasal Stems",label:"$1"},
    {pattern:/^3rd Declension Adjective — εσ-stem (.+)$/u,title:"Third Declension Adjectives — Sigma Stems",label:"$1"},
  ],
  18: [
    {pattern:/^First Aorist (Active|Middle) (.+) Endings$/u,title:"First Aorist $1 Endings",label:"$2"},
  ],
  19: [
    {pattern:/^Second Aorist (Active|Middle) (.+) Endings$/u,title:"Second Aorist $1 Endings",label:"$2"},
    {pattern:/^(First|Second|Third)-Person Reflexive Pronoun Forms — (.+)$/u,title:"$1-Person Reflexive Pronoun",label:"$2"},
  ],
  20: [{pattern:/^Perfect Active (.+) Endings$/u,title:"Perfect Active Endings",label:"$1"}],
  21: [{pattern:/^Interrogative & Indefinite Pronoun Forms — (.+)$/u,title:"Interrogative & Indefinite Pronouns",label:"$1"}],
  22: [{pattern:/^Perfect Middle\/Passive (.+) Endings$/u,title:"Perfect Middle/Passive Endings",label:"$1"}],
  23: [{pattern:/^(Relative Pronoun Forms|πᾶς Forms) — (.+)$/u,title:"$1",label:"$2"}],
  24: [{pattern:/^(.+ Participle(?: Endings)?(?: of εἰμ[ίί])?) — (Singular|Plural)$/u,title:"$1",label:"$2"}],
};
export function greekGrammarMenuGroups(lesson:number, entries:readonly GreekGrammarMenuEntry[]):GreekGrammarMenuGroup[] {
  const groups=new Map<string,GreekGrammarMenuGroup>();
  for(const entry of entries){
    const rule=rules[lesson]?.find(r=>r.pattern.test(entry.category));
    const title=rule?entry.category.replace(rule.pattern,rule.title):entry.category;
    const label=rule?entry.category.replace(rule.pattern,rule.label):entry.category;
    const id=rule?"family:"+title:"category:"+entry.key;
    let group=groups.get(id);
    if(!group){group={title,entries:[],family:Boolean(rule)};groups.set(id,group);}
    group.entries.push({...entry,label});
  }
  return [...groups.values()].map(group=>group.entries.length===1?{title:group.entries[0].category,entries:group.entries,family:false}:group);
}
