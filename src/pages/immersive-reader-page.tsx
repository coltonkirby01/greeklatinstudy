import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Copy, Headphones, Pause, Play, RotateCcw, Square, Upload, X } from "lucide-react";
import { builtinReaderPassages } from "../features/immersive/reader-passages";
import { cueForSegment, parseReaderImport, preparationPrompt, validateReaderPassage, type ReaderPassage, type ReaderWord } from "../features/immersive/reader-model";
import { browserReaderSpeech, createReaderPlayback, type ReaderPlaybackState } from "../features/immersive/reader-playback";
const libraryKey="greeklatinstudy:immersive-library:v1";
const positionKey="greeklatinstudy:immersive-position:v1";
function readLibrary():ReaderPassage[]{try{const data=JSON.parse(localStorage.getItem(libraryKey)??"[]");return Array.isArray(data)?data.slice(0,40).flatMap(v=>{try{return [validateReaderPassage(v)];}catch{return [];}}):[];}catch{return [];}}
function readPosition():{id:string;index:number}{try{const p=JSON.parse(localStorage.getItem(positionKey)??"null");if(p&&typeof p.id==="string"&&Number.isInteger(p.index)&&p.index>=0)return p;}catch{}return {id:builtinReaderPassages[0].id,index:0};}
const css=`
.immersive-page{max-width:1040px;display:grid;gap:1rem}
.immersive-heading h1{font-family:var(--font-serif);font-size:clamp(2rem,5vw,3.15rem);letter-spacing:-.035em;margin:.1rem 0;font-weight:600}
.immersive-heading p:last-child{color:var(--muted-foreground);margin:.25rem 0}
.immersive-toolbar,.immersive-settings,.immersive-controls{display:flex;align-items:center;flex-wrap:wrap;gap:.65rem}
.immersive-toolbar{justify-content:space-between}.immersive-toolbar label{display:flex;gap:.55rem;align-items:center;flex-wrap:wrap}
.immersive-page select,.immersive-page textarea{background:var(--panel);color:inherit;border:1px solid var(--border);border-radius:.55rem;padding:.48rem .6rem;font:inherit;max-width:100%}
.immersive-page button{font:inherit;cursor:pointer}.immersive-page button:disabled{opacity:.45;cursor:not-allowed}
.immersive-button{display:inline-flex;align-items:center;justify-content:center;gap:.45rem;border:1px solid var(--border);background:var(--panel);color:inherit;border-radius:.6rem;min-height:40px;padding:.45rem .7rem;font-size:.88rem!important}
.immersive-button svg{width:1rem;height:1rem}.immersive-button.is-primary{background:var(--primary);color:var(--primary-foreground);border-color:var(--primary);min-width:90px;font-weight:700}
.immersive-book{padding:clamp(1.1rem,4vw,3rem);min-height:300px;display:grid;gap:1rem}
.immersive-book-header{border-bottom:1px solid var(--border);padding-bottom:.75rem}.immersive-book-header h2{font-family:var(--font-serif);font-weight:600;font-size:1.45rem;margin:.2rem 0}
.immersive-source{font-size:.8rem;color:var(--muted-foreground);margin:0}.immersive-original{font-family:var(--font-serif);font-size:clamp(1.3rem,3.25vw,2.05rem);line-height:1.95;white-space:pre-wrap;margin:.25rem 0}
.immersive-segment{display:inline;border-radius:.2em;padding:.11em .02em;box-decoration-break:clone;-webkit-box-decoration-break:clone;transition:background-color .12s}
.immersive-segment.is-current{background:color-mix(in srgb,#c99b3b 32%,var(--panel));color:var(--foreground);box-shadow:inset 0 -2px 0 color-mix(in srgb,#a77925 65%,transparent)}
.immersive-word{display:inline;background:transparent;border:0;color:inherit;padding:0;font:inherit!important;text-align:left;border-radius:.15em;cursor:pointer;line-height:inherit}
.immersive-word:hover{text-decoration:underline;text-underline-offset:.15em}.immersive-word:focus-visible{outline-offset:1px}
.immersive-annotation{border-top:1px solid var(--border);padding-top:.8rem;min-height:4rem}.immersive-english{font-family:var(--font-serif);font-size:1.15rem;margin:0 0 .45rem}.immersive-parse{font-size:.88rem;color:var(--muted-foreground);line-height:1.55;margin:.2rem 0}.immersive-word-detail{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;font-size:.85rem;margin-top:.6rem;border-left:2px solid var(--primary);padding-left:.6rem}.immersive-word-detail strong{font-family:var(--font-serif);font-size:1.1rem}
.immersive-controls-panel{padding:1rem;display:grid;gap:.75rem;position:sticky;bottom:.5rem;z-index:5}.immersive-controls{justify-content:center}.immersive-progress{flex:1;min-width:120px;max-width:420px;accent-color:var(--primary)}.immersive-settings{justify-content:center;font-size:.82rem;color:var(--muted-foreground)}.immersive-settings label{display:inline-flex;align-items:center;gap:.35rem}.immersive-settings input{accent-color:var(--primary)}.immersive-error{color:var(--destructive);font-size:.9rem}
.immersive-import{padding:1rem}.immersive-import summary{cursor:pointer;font-weight:700}.immersive-import p{font-size:.85rem;color:var(--muted-foreground)}.immersive-import textarea{width:100%;min-height:12rem;resize:vertical;font-family:monospace;font-size:.78rem}.immersive-import-actions{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.65rem}.immersive-import pre{font-size:.76rem;white-space:pre-wrap;overflow-wrap:anywhere;max-height:12rem;overflow:auto}
.immersive-cue-label{color:var(--muted-foreground);font-size:.75rem;white-space:nowrap}
@media(max-width:640px){.immersive-original{line-height:1.8}.immersive-book{min-height:0}.immersive-controls-panel{bottom:0}.immersive-toolbar label{width:100%}.immersive-toolbar select{width:100%}.immersive-progress{max-width:none}.immersive-settings{justify-content:flex-start}}
@media(prefers-reduced-motion:reduce){.immersive-segment{transition:none}}
`;
function wordParts(text:string){return text.split(/([\p{L}\p{M}]+(?:[’'᾽][\p{L}\p{M}]*)?)/u);}
function keyWord(text:string){return text.normalize("NFC").toLocaleLowerCase().replace(/[’'᾽]+$/u,"");}
export function ImmersiveReaderPage(){
  const [library,setLibrary]=useState(readLibrary);
  const passages=useMemo(()=>[...builtinReaderPassages,...library], [library]);
  const [initial]=useState(readPosition);
  const [passageId,setPassageId]=useState(initial.id);
  const passage=passages.find(p=>p.id===passageId)??passages[0];
  const [state,setState]=useState<ReaderPlaybackState>({index:0,playing:false,status:"idle"});
  const [rate,setRate]=useState(.9);
  const [voiceURI,setVoiceURI]=useState("");
  const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
  const [showEnglish,setShowEnglish]=useState(true);
  const [showParse,setShowParse]=useState(true);
  const [selected,setSelected]=useState<{segment:number;word:ReaderWord}|null>(null);
  const [raw,setRaw]=useState("");
  const [importError,setImportError]=useState("");
  const [copyStatus,setCopyStatus]=useState("");
  const [storageError,setStorageError]=useState("");
  const controller=useMemo(()=>createReaderPlayback(browserReaderSpeech(),setState),[]);
  const loaded=useRef(false);
  const activeElement=useRef<HTMLSpanElement|null>(null);
  const cue=passage.cues[state.index]??passage.cues[0];
  useEffect(()=>{
    controller.setPassage(passage.cues,!loaded.current&&passage.id===initial.id?initial.index:0);
    loaded.current=true;setSelected(null);
    return ()=>controller.dispose();
  },[controller,passage,initial]);
  useEffect(()=>{controller.setSettings(rate,voiceURI);},[controller,rate,voiceURI]);
  useEffect(()=>{
    if(!window.speechSynthesis)return;
    const load=()=>setVoices(window.speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith("en")));
    load();window.speechSynthesis.addEventListener("voiceschanged",load);
    return ()=>window.speechSynthesis.removeEventListener("voiceschanged",load);
  },[]);
  useEffect(()=>{try{localStorage.setItem(positionKey,JSON.stringify({id:passage.id,index:state.index}));}catch{}},[passage.id,state.index]);
  useEffect(()=>{if(!state.playing||!activeElement.current)return;const r=activeElement.current.getBoundingClientRect();if(r.top<100||r.bottom>window.innerHeight-180)activeElement.current.scrollIntoView({block:"center",behavior:"auto"});},[state.index,state.playing]);
  function go(index:number,resume=false){setSelected(null);controller.seek(index,resume);}
  function selectWord(segment:number,word:string){
    const idx=cueForSegment(passage,segment,state.index);
    if(idx>=0)go(idx,false);
    const analysis=passage.segments[segment].words?.find(w=>keyWord(w.word)===keyWord(word));
    setSelected({segment,word:analysis??{word,gloss:"",parse:passage.segments[segment].parse||"No prepared word-level analysis."}});
  }
  function saveLibrary(next:ReaderPassage[]){
    setLibrary(next);setStorageError("");
    try{localStorage.setItem(libraryKey,JSON.stringify(next));}catch{setStorageError("Browser storage is full or unavailable. Export your passage JSON before leaving; changes may not persist.");}
  }
  function importPassage(){
    try{
      const next=parseReaderImport(raw);
      if(builtinReaderPassages.some(p=>p.id===next.id))throw new Error("Choose a different id; that id belongs to a built-in passage.");
      const updated=[...library.filter(p=>p.id!==next.id),next];
      if(updated.length>40)throw new Error("The local library holds up to 40 passages. Remove one first.");
      controller.pause();saveLibrary(updated);setPassageId(next.id);setRaw("");setImportError("");
    }catch(e){setImportError(e instanceof Error?e.message:"Import failed.");}
  }
  function removePassage(){
    if(!library.some(p=>p.id===passage.id))return;
    if(!window.confirm("Remove this imported passage from this browser?"))return;
    controller.stop();saveLibrary(library.filter(p=>p.id!==passage.id));setPassageId(builtinReaderPassages[0].id);
  }
  async function copyPrompt(){try{await navigator.clipboard.writeText(preparationPrompt);setCopyStatus("Preparation prompt copied.");}catch{setCopyStatus("Copy the prompt from the expanded instructions below.");}}
  async function copyPassage(){try{await navigator.clipboard.writeText(JSON.stringify(passage,null,2));setCopyStatus("Passage JSON copied.");}catch{setRaw(JSON.stringify(passage,null,2));setCopyStatus("Passage JSON placed in the import field for manual copying.");}}
  const supported=typeof window!=="undefined"&&Boolean(window.speechSynthesis)&&typeof SpeechSynthesisUtterance!=="undefined";
  return <main className="page-shell immersive-page">
    <style>{css}</style>
    <header className="immersive-heading"><p className="eyebrow">Listen · follow · understand</p><h1>Immersive Reader</h1><p>Hear a faithful English translation while following the original text. Select any phrase or word to inspect its contextual grammar.</p></header>
    <div className="immersive-toolbar">
      <label><BookOpen size={18}/> <span className="sr-only">Passage</span><select value={passage.id} onChange={e=>{controller.pause();setPassageId(e.target.value);}}>
        <optgroup label="Prepared passages">{builtinReaderPassages.map(p=><option key={p.id} value={p.id}>{p.language==="latin"?"Latin":"Greek"} · {p.title}</option>)}</optgroup>
        {library.length>0&&<optgroup label="My passages">{library.map(p=><option key={p.id} value={p.id}>{p.language==="latin"?"Latin":"Greek"} · {p.title}</option>)}</optgroup>}
      </select></label>
      {library.some(p=>p.id===passage.id)&&<button className="immersive-button" onClick={removePassage}><X/> Remove passage</button>}
    </div>
    <article className="immersive-book panel-surface">
      <header className="immersive-book-header"><p className="eyebrow">{passage.language==="latin"?"Latin":"Ancient Greek"}</p><h2>{passage.title}</h2><p className="immersive-source">{passage.source}</p></header>
      <p className="immersive-original" lang={passage.language==="latin"?"la":"grc"}>
        {passage.segments.map((segment,i)=>{const active=cue.segments.includes(i);return <span key={i} ref={active&&i===Math.min(...cue.segments)?activeElement:undefined} className={"immersive-segment"+(active?" is-current":"")} aria-current={active?"true":undefined}>{wordParts(segment.text).map((part,j)=>/[\p{L}]/u.test(part)?<button type="button" key={j} className="immersive-word" onClick={()=>selectWord(i,part)} aria-label={part}>{part}</button>:part)}{" "}</span>;})}
      </p>
      {(showEnglish||showParse)&&<div className="immersive-annotation">
        {showEnglish&&<p className="immersive-english">{cue.english}</p>}
        {showParse&&cue.segments.map(i=><p className="immersive-parse" key={i}><strong>{passage.segments[i].text}</strong> — {passage.segments[i].parse||"No prepared analysis."}</p>)}
        {showParse&&selected&&<div className="immersive-word-detail"><strong>{selected.word.word}</strong>{selected.word.gloss&&<span>{selected.word.gloss}</span>}<span>{selected.word.parse}</span><button className="immersive-button" onClick={()=>setSelected(null)} aria-label="Close word analysis"><X/></button></div>}
      </div>}
    </article>
    <section className="immersive-controls-panel panel-surface" aria-label="Narration controls">
      <div className="immersive-controls">
        <button className="immersive-button" disabled={state.index===0} aria-label="Previous phrase" onClick={()=>go(state.index-1,state.playing)}><ChevronLeft/></button>
        <button className="immersive-button is-primary" disabled={!supported} onClick={()=>{setSelected(null);state.playing?controller.pause():controller.play();}}>{state.playing?<Pause/>:<Play/>}{state.playing?"Pause":"Play"}</button>
        <button className="immersive-button" aria-label="Replay current phrase" disabled={!supported} onClick={()=>go(state.index,true)}><RotateCcw/></button>
        <button className="immersive-button" aria-label="Stop and return to start" onClick={()=>{setSelected(null);controller.stop();}}><Square/></button>
        <button className="immersive-button" disabled={state.index>=passage.cues.length-1} aria-label="Next phrase" onClick={()=>go(state.index+1,state.playing)}><ChevronRight/></button>
        <input className="immersive-progress" type="range" min={0} max={passage.cues.length-1} value={Math.min(state.index,passage.cues.length-1)} onChange={e=>go(Number(e.target.value))} aria-label="Seek to phrase"/>
        <span className="immersive-cue-label">{Math.min(state.index+1,passage.cues.length)} / {passage.cues.length}</span>
      </div>
      <div className="immersive-settings">
        <label><Headphones size={15}/> Voice <select value={voiceURI} onChange={e=>setVoiceURI(e.target.value)}><option value="">Device default (English)</option>{voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang}){v.localService?" · local":""}</option>)}</select></label>
        <label>Speed <select value={rate} onChange={e=>setRate(Number(e.target.value))}>{[.6,.75,.9,1,1.15,1.3].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>
        <label><input type="checkbox" checked={showEnglish} onChange={e=>setShowEnglish(e.target.checked)}/> English text</label>
        <label><input type="checkbox" checked={showParse} onChange={e=>setShowParse(e.target.checked)}/> Parsing</label>
      </div>
      {!supported&&<p className="immersive-error">This browser does not support speech synthesis. You can still read and inspect the passage.</p>}
      {state.error&&<p className="immersive-error" role="alert">{state.error}</p>}
      <span className="immersive-cue-label" role="status">{state.status==="starting"?"Starting narration…":state.status==="speaking"?"Narrating English":state.status==="complete"?"Passage complete":state.status==="paused"?"Paused · Play restarts this phrase":""}</span>
    </section>
    <details className="immersive-import panel-surface">
      <summary>Import your own aligned passage</summary>
      <p>Paste prepared JSON containing the original-language segments, contextual parsing and English narration cues. The preparation prompt can be used with ChatGPT to create this format from your text. Import validates the alignment; it does not independently verify translation accuracy. Imported passages remain on this device. Device voices may process narration through the voice provider.</p>
      <div className="immersive-import-actions"><button className="immersive-button" onClick={copyPrompt}><Copy/> Copy preparation prompt</button><button className="immersive-button" onClick={copyPassage}><Copy/> Copy current passage JSON</button></div>
      <details><summary>Preparation prompt and format</summary><pre>{preparationPrompt}</pre></details>
      <label className="sr-only" htmlFor="immersive-json">Aligned passage JSON</label><textarea id="immersive-json" value={raw} onChange={e=>setRaw(e.target.value)} placeholder='{"id":"my-passage","title":"...","source":"...","language":"latin","segments":[...],"cues":[...]}'/>
      <div className="immersive-import-actions"><button className="immersive-button is-primary" disabled={!raw.trim()} onClick={importPassage}><Upload/> Import passage</button></div>
      {importError&&<p role="alert" className="immersive-error">{importError}</p>}{copyStatus&&<p role="status">{copyStatus}</p>}{storageError&&<p role="alert" className="immersive-error">{storageError}</p>}
    </details>
  </main>;
}
