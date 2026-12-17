import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../auth/auth-context";
import { useSyncedStudySettings, type StudyLanguage } from "./synced-study-settings";

export type StudyWorkspace = { id: string; name: string; startedAt: number; archived?: boolean };
export type WorkspaceStorage = Pick<Storage, "getItem" | "setItem">;
const legacy: StudyWorkspace = { id: "legacy", name: "Existing study", startedAt: 1 };
const catalogKey = (language: StudyLanguage, owner: string) => `greeklatinstudy:workspaces:v1:${owner}:${language}`;
export const workspaceScope = (workspace: StudyWorkspace) => workspace.id === "legacy" ? undefined : workspace.id;
export function workspaceStorage(language: StudyLanguage, owner: string, id: string, target?: WorkspaceStorage): WorkspaceStorage {
  const storage = target ?? localStorage;
  const scoped = (key: string) => id === "legacy" && (language === "greek" || language === "latin") ? key : `${catalogKey(language, owner)}:${id}:${key}`;
  return { getItem: key => storage.getItem(scoped(key)), setItem: (key, value) => storage.setItem(scoped(key), value) };
}
function settingKeys(language: StudyLanguage) {
  return [
    `greeklatinstudy:${language}-filters:v1`,
    `greeklatinstudy:${language}:review-setup:v1`,
    `greeklatinstudy:${language}:card-exclusions:v1`,
    `greeklatinstudy:${language}:include-saved-cards:v1`,
    `greeklatinstudy:${language}:translation-helper-vocab-enabled:v1`,
  ];
}
export function seedWorkspace(language: StudyLanguage, source: WorkspaceStorage | null, destination: WorkspaceStorage) {
  const keys = settingKeys(language);
  const empty = [language === "philosophy" || language === "litr485" ? '"core"' : language === "greek" ? "[]" : JSON.stringify({materials: [], vocabularyParts: null, paradigmCards: null}), JSON.stringify({direction:"forward", reviewMode:"adaptive", adaptiveStrength:2}), "[]", "false", "false"];
  keys.forEach((key, i) => destination.setItem(key, source?.getItem(key) ?? empty[i]));
}
export function parseWorkspaces(value: unknown): StudyWorkspace[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap(item => {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !/^[a-z0-9-]{1,80}$/i.test(item.id) || item.id === "legacy" || seen.has(item.id) || typeof item.name !== "string" || !item.name.trim() || typeof item.startedAt !== "number" || !Number.isFinite(item.startedAt) || item.startedAt <= 0) return [];
    seen.add(item.id);
    return [{id:item.id, name:item.name.trim().slice(0,80), startedAt:item.startedAt, archived:item.archived === true}];
  });
}
function loadCatalog(language: StudyLanguage, owner: string) {
  try { return parseWorkspaces(JSON.parse(localStorage.getItem(catalogKey(language, owner)) ?? "[]")); } catch { return []; }
}
type RenderProps = { workspace: StudyWorkspace; storage: WorkspaceStorage; controls: ReactNode };
export function StudyWorkspaces({language, children}: {language:StudyLanguage; children:(props:RenderProps)=>ReactNode}) {
  const {user, loading} = useAuth();
  if (loading) return <main className="page-shell"><p role="status">Loading study sessions…</p></main>;
  return <WorkspaceManager key={user?.id ?? "guest"} language={language} children={children} />;
}
function WorkspaceManager({language,children}:{language:StudyLanguage;children:(props:RenderProps)=>ReactNode}) {
  const {user} = useAuth(), owner = user?.id ?? "guest";
  const [workspaces,setWorkspaces] = useState(() => loadCatalog(language,owner));
  const [activeId,setActiveId] = useState(() => { try {return sessionStorage.getItem(catalogKey(language,owner)+":active") ?? "legacy";} catch {return "legacy";} });
  const [message,setMessage] = useState("");
  const active = workspaces.find(item=>item.id===activeId&&!item.archived) ?? legacy;
  const storage = useMemo(()=>workspaceStorage(language,owner,active.id),[language,owner,active.id]);
  const catalog = useSyncedStudySettings(language,user,{version:1,workspaces},value=>{
    if (value && typeof value==="object" && "workspaces" in value) setWorkspaces(parseWorkspaces(value.workspaces));
  },"workspace-catalog");
  useEffect(()=>{try{localStorage.setItem(catalogKey(language,owner),JSON.stringify(workspaces));}catch{/* offline storage unavailable */}},[language,owner,workspaces]);
  useEffect(()=>{if(!catalog.ready)return;try{sessionStorage.setItem(catalogKey(language,owner)+":active",active.id);}catch{/* unavailable */}},[language,owner,active.id,catalog.ready]);
  function canSwitch() {
    if (document.querySelector(".flashcard-scene.is-backtracking")) {setMessage("Save the corrected grade before switching sessions.");return false;}
    return true;
  }
  function create(duplicate: boolean) {
    if(!canSwitch()) return;
    const name=window.prompt(duplicate?"Name the duplicate session":"Name the new study session",duplicate?active.name+" copy":"");
    if(!name?.trim())return;
    const item={id:crypto.randomUUID(),name:name.trim().slice(0,80),startedAt:Date.now()};
    try {seedWorkspace(language,duplicate?storage:null,workspaceStorage(language,owner,item.id));} catch {setMessage("Could not create session: browser storage is unavailable.");return;}
    setWorkspaces(current=>[...current,item]);setActiveId(item.id);setMessage("");
  }
  function rename() {
    if(active.id==="legacy")return;
    const name=window.prompt("Rename study session",active.name);
    if(name?.trim())setWorkspaces(current=>current.map(item=>item.id===active.id?{...item,name:name.trim().slice(0,80)}:item));
  }
  function archive() {
    if(active.id==="legacy"||!canSwitch())return;
    setWorkspaces(current=>current.map(item=>item.id===active.id?{...item,archived:true}:item));setActiveId("legacy");
  }
  const controls=<section className="panel-surface" aria-label="Study workspaces" style={{padding:".65rem .8rem",display:"grid",gap:".45rem"}}>
    <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:".5rem"}}>
      <label style={{display:"flex",alignItems:"center",gap:".5rem"}}><strong>Study workspace</strong><select value={active.id} disabled={!catalog.ready} onChange={e=>{if(canSwitch()){setActiveId(e.target.value);setMessage("");}}}><option value="legacy">Existing study</option>{workspaces.filter(item=>!item.archived).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <button className="small-outline-button" type="button" disabled={!catalog.ready} onClick={()=>create(false)}>New session</button>
      <button className="small-outline-button" type="button" disabled={!catalog.ready} onClick={()=>create(true)}>Duplicate</button>
      {active.id!=="legacy"&&<><button className="small-outline-button" type="button" onClick={rename}>Rename</button><button className="small-outline-button" type="button" onClick={archive}>Archive</button></>}
      {workspaces.some(item=>item.archived)&&<label><span className="sr-only">Restore archived session</span><select value="" onChange={e=>{const id=e.target.value;if(id&&canSwitch()){setWorkspaces(current=>current.map(item=>item.id===id?{...item,archived:false}:item));setActiveId(id);}}}><option value="">Restore archived…</option>{workspaces.filter(item=>item.archived).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    </div>
    {message&&<small role="status">{message}</small>}
    {catalog.error&&<small role="status">Workspace list is available locally; account sync is unavailable.</small>}
  </section>;
  if(!catalog.ready)return <main className="page-shell"><p role="status">Loading study sessions…</p></main>;
  return <WorkspaceView key={active.id} children={children} workspace={active} storage={storage} controls={controls}/>;
}
function WorkspaceView({children,...props}:RenderProps & {children:(props:RenderProps)=>ReactNode}) {return <>{children(props)}</>;}
