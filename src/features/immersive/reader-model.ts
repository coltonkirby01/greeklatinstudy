/** The original text remains in source order, while English narration may
 * reference multiple (even nonadjacent) segments or change their order. */
export type ReaderWord = { word: string; gloss: string; parse: string };
export type ReaderSegment = { text: string; parse: string; words?: ReaderWord[] };
export type ReaderCue = { english: string; segments: number[] };
export type ReaderPassage = {
  id: string; title: string; source: string; language: "latin" | "greek";
  segments: ReaderSegment[]; cues: ReaderCue[];
};
const string = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;
function record(v: unknown): v is Record<string,unknown> {return Boolean(v && typeof v === "object" && !Array.isArray(v));}
export function validateReaderPassage(value: unknown): ReaderPassage {
  if(!record(value) || !string(value.id,120) || !/^[a-z0-9][a-z0-9_-]*$/i.test(value.id) || !string(value.title,180) || !string(value.source,400) || (value.language!=="latin" && value.language!=="greek")) throw new Error("Supply a unique id, title, source and language (latin or greek).");
  if(!Array.isArray(value.segments) || !value.segments.length || value.segments.length>500 || !Array.isArray(value.cues) || !value.cues.length || value.cues.length>500) throw new Error("Use between 1 and 500 source segments and narration cues.");
  const segments: ReaderSegment[]=value.segments.map((s,i)=>{
    if(!record(s)||!string(s.text,2000)||typeof s.parse!=="string"||s.parse.length>1500) throw new Error("Invalid source segment "+(i+1)+".");
    const result:ReaderSegment={text:s.text,parse:s.parse};
    if(s.words!==undefined){
      if(!Array.isArray(s.words)||s.words.length>100) throw new Error("Invalid word analyses in segment "+(i+1)+".");
      result.words=s.words.map(w=>{
        if(!record(w)||!string(w.word,120)||typeof w.gloss!=="string"||w.gloss.length>400||typeof w.parse!=="string"||w.parse.length>400) throw new Error("Invalid word analysis in segment "+(i+1)+".");
        // A contextual annotation must be attached to a word in the actual segment.
        if(!s.text || !(s.text as string).normalize("NFC").includes(w.word.normalize("NFC"))) throw new Error("Word "+w.word+" is not present in source segment "+(i+1)+".");
        return {word:w.word,gloss:w.gloss,parse:w.parse};
      });
    }
    return result;
  });
  const covered=new Set<number>();
  const cues:ReaderCue[]=value.cues.map((c,i)=>{
    if(!record(c)||!string(c.english,1000)||!Array.isArray(c.segments)||!c.segments.length||c.segments.some(n=>!Number.isInteger(n)||n<0||n>=segments.length)) throw new Error("Invalid alignment in narration cue "+(i+1)+".");
    const ids=[...new Set(c.segments as number[])];
    ids.forEach(n=>covered.add(n));
    return {english:c.english,segments:ids};
  });
  if(covered.size!==segments.length) throw new Error("Every source segment must be linked to at least one English narration cue.");
  if(segments.reduce((n,s)=>n+s.text.length,0)>60000 || cues.reduce((n,c)=>n+c.english.length,0)>60000) throw new Error("Split longer texts into smaller passages.");
  return {id:value.id,title:value.title,source:value.source,language:value.language,segments,cues};
}
export function cueForSegment(passage:ReaderPassage,segment:number,current:number) {
  return passage.cues[current]?.segments.includes(segment)?current:passage.cues.findIndex(c=>c.segments.includes(segment));
}
export function parseReaderImport(raw:string):ReaderPassage {
  if(raw.length>750000) throw new Error("This passage is too large. Import a shorter passage.");
  let cleaned=raw.trim();
  if(cleaned.startsWith("```")) cleaned=cleaned.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  let data:unknown;
  try{data=JSON.parse(cleaned);}catch{throw new Error("Invalid JSON. Use the aligned passage format shown in the import instructions.");}
  return validateReaderPassage(data);
}
export const preparationPrompt = `Prepare my Latin or ancient Greek passage for an immersive bilingual reader. Preserve every original word, accent, spelling and punctuation mark, in source order. Provide a faithful, natural English translation; divide the original into short meaningful segments, each with a compact contextual grammatical/syntactic note and optional word-level analyses (lemma/gloss and case/number/gender or tense/person/voice/mood). Arrange English cues in natural English narration order, each pointing to zero-based indices of the original segments it translates. A cue can point to nonadjacent segments to accommodate different word orders. Every segment must be referenced. Do not fabricate a parsing or translation; flag genuinely ambiguous readings. Return only valid JSON using this schema:
{"id":"unique-slug","title":"Passage title","source":"Author, work and location","language":"latin","segments":[{"text":"Original phrase","parse":"Compact syntax note","words":[{"word":"Original","gloss":"Meaning in context","parse":"Grammatical form"}]}],"cues":[{"english":"Faithful English phrase","segments":[0]}]}
Use language "greek" for ancient Greek. Here is the source text:
`;
