import { normalizeDictionaryKey, type DictionaryMatch, type TranslationHelperLanguage } from "./dictionary-sources";
import { latinInflectionClass } from "./latin-grammar-display";
import { adjacentWordIndex } from "./reading-navigation";
export type Assistance = "minimal" | "standard" | "advanced";
export type Paradigm = { title:string; note:string; columns:string[]; rows:{label:string;cells:string[]}[] };
const normal=normalizeDictionaryKey;
const latin=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
const tokens=(s:string)=>s.split(",").map(x=>latin(x).match(/^[a-z]+/)?.[0]??"");
const cases=["Nominative","Genitive","Dative","Accusative","Ablative","Vocative"];
function table(title:string,sg:string[],pl:string[],note:string):Paradigm {
  return {title,note,columns:["Singular","Plural"],rows:cases.map((label,i)=>({label,cells:[sg[i],pl[i]]}))};
}
/** Only generate regular patterns from explicit lexical data. Do not extrapolate
 * irregular, defective, i-stem or deponent paradigms from a surface ending. */
export function latinParadigms(match:DictionaryMatch):Paradigm[] {
  const cls=latinInflectionClass(match)?.value??"";
  const pos=match.whitaker?.partOfSpeech;
  const [nom,gen,third,fourth]=tokens(match.headword);
  const details=match.whitaker?.dictionaryDetails??"";
  const gender=details.match(/(?:^|\s)([MFN])(?:\s|$)/u)?.[1];
  const note="Regular model from Whitaker’s headword and class; generated forms are not additional dictionary attestations. Macrons omitted.";
  if(!nom||!gen||!cls||/[/-]/.test(match.headword.split(",")[1]?.trim()??""))return [];
  if(pos==="noun"){
    if(cls==="1st declension"&&nom.endsWith("a")&&gen===nom+"e"){
      const stem=nom.slice(0,-1);return [table("First declension",[nom,gen,gen,stem+"am",nom,nom],[stem+"ae",stem+"arum",stem+"is",stem+"as",stem+"is",stem+"ae"],note)];
    }
    if(cls==="2nd declension"&&gen.endsWith("i")&&["M","F","N"].includes(gender??"")){
      const stem=gen.slice(0,-1),n=gender==="N";
      if(n&&nom!==stem+"um")return [];
      if(!n&&nom!==stem+"us"&&!nom.endsWith("er")&&!nom.endsWith("ir"))return [];
      if(!n&&nom.endsWith("us")&&stem.endsWith("i"))return []; // -ius vocatives vary
      return [table("Second declension",[nom,gen,stem+"o",n?nom:stem+"um",stem+"o",n?nom:nom.endsWith("us")?stem+"e":nom],[stem+(n?"a":"i"),stem+"orum",stem+"is",stem+(n?"a":"os"),stem+"is",stem+(n?"a":"i")],note)];
    }
    if(cls==="3rd declension"&&gen.endsWith("is")&&gender&&nom!==gen){
      // Third-declension stem classes cannot reliably be recovered from a
      // headword alone; show alternatives instead of asserting an i-stem.
      const stem=gen.slice(0,-2),n=gender==="N";
      return [table("Third declension — possible regular endings",[nom,gen,stem+"i",n?nom:stem+"em",stem+"e / "+stem+"i",nom],[stem+(n?"a / "+stem+"ia":"es"),stem+"um / "+stem+"ium",stem+"ibus",stem+(n?"a / "+stem+"ia":"es / "+stem+"is"),stem+"ibus",stem+(n?"a / "+stem+"ia":"es")],"Reference model only: i-stem, consonant-stem and irregular variants are not resolved. Some alternatives may not apply to this noun.")];
    }
    if(cls==="4th declension"&&gen.endsWith("us")&&gender){
      const stem=gen.slice(0,-2),n=gender==="N";
      if(n?nom!==stem+"u":nom!==stem+"us")return [];
      return [table("Fourth declension",[nom,gen,stem+(n?"u":"ui"),n?nom:stem+"um",stem+"u",nom],[stem+(n?"ua":"us"),stem+"uum",stem+"ibus",stem+(n?"ua":"us"),stem+"ibus",stem+(n?"ua":"us")],note+" Dative/ablative plural variants in -ubus are not shown.")];
    }
    if(cls==="5th declension"&&nom.endsWith("es")&&gen.endsWith("ei")){
      const stem=gen.slice(0,-2);return [table("Fifth declension",[nom,gen,gen,stem+"em",stem+"e",nom],[nom,stem+"erum",stem+"ebus",nom,stem+"ebus",nom],note+" Many fifth-declension nouns lack plural forms.")];
    }
  }
  if(pos==="adjective"&&cls==="1st/2nd declension"&&nom.endsWith("us")&&gen===nom.slice(0,-2)+"a"&&third===nom.slice(0,-2)+"um"){
    const stem=nom.slice(0,-2);return [
      table("Masculine",[nom,stem+"i",stem+"o",stem+"um",stem+"o",stem+"e"],[stem+"i",stem+"orum",stem+"is",stem+"os",stem+"is",stem+"i"],note),
      table("Feminine",[stem+"a",stem+"ae",stem+"ae",stem+"am",stem+"a",stem+"a"],[stem+"ae",stem+"arum",stem+"is",stem+"as",stem+"is",stem+"ae"],note),
      table("Neuter",[third,stem+"i",stem+"o",third,stem+"o",third],[stem+"a",stem+"orum",stem+"is",stem+"a",stem+"is",stem+"a"],note)];
  }
  if(pos!=="verb"||!gen.endsWith("re")||/\b(?:DEP|SEMIDEP|IMPERS|DEFECT)\b/i.test(details))return [];
  const c=Number(cls[0]);if(!/^[1-4](?:st|nd|rd|th) conjugation$/.test(cls))return [];
  const root=gen.slice(0,-3),io=c===3&&nom===root+"io";
  if(c===1&&!(gen.endsWith("are")&&nom===root+"o")||c===2&&!(gen.endsWith("ere")&&nom===root+"eo")||c===3&&!(gen.endsWith("ere")&&(nom===root+"o"||io))||c===4&&!(gen.endsWith("ire")&&nom===root+"io"))return [];
  const stem=c===1?root+"a":c===2?root+"e":c===4?root+"i":root;
  const present=c===1?[nom,stem+"s",stem+"t",stem+"mus",stem+"tis",stem+"nt"]:c===2?[nom,stem+"s",stem+"t",stem+"mus",stem+"tis",stem+"nt"]:c===4?[nom,stem+"s",stem+"t",stem+"mus",stem+"tis",root+"iunt"]:[nom,root+"is",root+"it",root+"imus",root+"itis",root+(io?"iunt":"unt")];
  const imperfect=(c===3?root+(io?"ie":"e"):c===4?root+"ie":stem);
  const future=c<=2?["bo","bis","bit","bimus","bitis","bunt"].map(e=>stem+e):["am","es","et","emus","etis","ent"].map(e=>root+(c===4||io?"i":"")+e);
  function finite(title:string,forms:string[]):Paradigm{return {title,note,columns:["Singular","Plural"],rows:["1st person","2nd person","3rd person"].map((label,i)=>({label,cells:[forms[i],forms[i+3]]}))};}
  const result=[finite("Present active indicative",present),finite("Imperfect active indicative",["bam","bas","bat","bamus","batis","bant"].map(e=>imperfect+e)),finite("Future active indicative",future)];
  if(third.endsWith("i")){
    const p=third.slice(0,-1);result.push(finite("Perfect active indicative",["i","isti","it","imus","istis","erunt"].map(e=>p+e)),finite("Pluperfect active indicative",["eram","eras","erat","eramus","eratis","erant"].map(e=>p+e)),finite("Future perfect active indicative",["ero","eris","erit","erimus","eritis","erint"].map(e=>p+e)));
  }
  // Fourth principal part is shown in the headword, not used to guess passive forms.
  void fourth;return result;
}
const reverseCache=new WeakMap<Map<string,DictionaryMatch[]>,Map<string,Paradigm[]>>();
const identity=(m:DictionaryMatch)=>[m.headword,m.definition,m.source].join("\u241f");
export function greekParadigms(index:Map<string,DictionaryMatch[]>|null|undefined,match:DictionaryMatch):Paradigm[]{
  if(!index)return [];
  let cache=reverseCache.get(index);if(!cache){cache=new Map();reverseCache.set(index,cache);}
  const key=identity(match),saved=cache.get(key);if(saved)return saved;
  const groups=new Map<string,Set<string>>();
  for(const [surface,entries] of index)for(const entry of entries){
    if(identity(entry)!==key)continue;
    for(const form of entry.morphology??[]){
      if(form.startsWith("Part of "))continue;
      const list=groups.get(form)??new Set<string>();list.add(surface.replace(/σ$/u,"ς"));groups.set(form,list);
    }
  }
  const rows=[...groups].map(([label,forms])=>({label,cells:[[...forms].sort().join(" / ")]}));
  rows.sort((a,b)=>a.label.localeCompare(b.label));
  const result=rows.length?[{title:"Indexed Greek inflections",note:"Forms already indexed from Groton/Kubo and the course’s morphology rules. Normalized spelling: accents and breathings are omitted. Not a complete independent paradigm.",columns:["Indexed form(s)"],rows}]:[];
  cache.set(key,result);return result;
}
const prep:Record<TranslationHelperLanguage,Record<string,string[]>>={
  latin:{ad:["accusative"],ab:["ablative"],a:["ablative"],ex:["ablative"],e:["ablative"],cum:["ablative"],sine:["ablative"],pro:["ablative"],de:["ablative"],per:["accusative"],inter:["accusative"],ante:["accusative"],post:["accusative"],in:["accusative","ablative"],sub:["accusative","ablative"]},
  greek:{"εισ":["accusative"],"εκ":["genitive"],"εξ":["genitive"],"απο":["genitive"],"ανευ":["genitive"],"προ":["genitive"],"εν":["dative"],"συν":["dative"],"δια":["genitive","accusative"],"μετα":["genitive","accusative"]},
};
export function precedingCaseHint(parts:readonly string[],current:number|null,language:TranslationHelperLanguage,matches:readonly DictionaryMatch[]){
  if(current===null)return null;const prior=adjacentWordIndex(parts,current,-1);if(prior===null||!/^\s+$/u.test(parts.slice(prior+1,current).join("")))return null;
  const expected=prep[language][normal(parts[prior])];if(!expected)return null;
  // Case compatibility is a heuristic, not a syntactic parse. Preserve every analysis.
  const compatible=matches.flatMap(m=>(m.morphology??[]).filter(form=>expected.some(c=>new RegExp("\\b"+c+"\\b","i").test(form))).map(form=>({headword:m.headword,form})));
  return compatible.length?{preposition:parts[prior],cases:expected,compatible:[...new Map(compatible.map(c=>[c.headword+"|"+c.form,c])).values()]}:null;
}
export function phraseBounds(parts:readonly string[],anchor:number|null,selected:number|null):[number,number]|null{
  if(anchor===null||selected===null||anchor===selected||anchor<0||selected<0||anchor>=parts.length||selected>=parts.length)return null;
  return [Math.min(anchor,selected),Math.max(anchor,selected)];
}
