import { useMemo } from "react";
import type { DictionaryMatch, TranslationHelperLanguage } from "./dictionary-sources";
import { normalizeDictionaryKey } from "./dictionary-sources";
import { greekParadigms, latinParadigms } from "./reading-assistance";
export function ParadigmPreview({language,match,surface,index}:{language:TranslationHelperLanguage;match:DictionaryMatch;surface:string;index?:Map<string,DictionaryMatch[]>|null}){
  const paradigms=useMemo(()=>language==="latin"?latinParadigms(match):greekParadigms(index,match),[language,match,index]);
  const key=normalizeDictionaryKey(surface);
  const ordered=[...paradigms].sort((a,b)=>Number(b.rows.some(r=>r.cells.some(c=>c.split(" / ").some(x=>normalizeDictionaryKey(x)===key))))-Number(a.rows.some(r=>r.cells.some(c=>c.split(" / ").some(x=>normalizeDictionaryKey(x)===key)))));
  return <details className="translation-paradigm"><summary>Inflection reference</summary>
    {!ordered.length&&<p>No reliable paradigm available for this entry. Use the source forms and headword above.</p>}
    {ordered.map(p=><details key={p.title} className="translation-paradigm-table" open={ordered.length===1||undefined}><summary>{p.title}</summary><p>{p.note}</p><div style={{overflowX:"auto"}}><table><thead><tr><th>Form</th>{p.columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{p.rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th>{r.cells.map((c,i)=><td key={i}>{c.split(" / ").map((v,j)=><span key={j}>{j>0?" / ":""}<span className={normalizeDictionaryKey(v)===key?"translation-paradigm-current":undefined}>{v}</span></span>)}</td>)}</tr>)}</tbody></table></div></details>)}
  </details>;
}
