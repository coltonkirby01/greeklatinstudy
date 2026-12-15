import { describe, it, expect } from "vitest";
import { parseWorkspaces, seedWorkspace, workspaceScope, workspaceStorage } from "../src/features/study/study-workspaces";
import { emptyShuffleCycle, nextShuffleKey } from "../src/features/study/shuffle-cycle";
const filters = "greeklatinstudy:greek-filters:v1";
const exclusions = "greeklatinstudy:greek:card-exclusions:v1";
function memoryStorage() {
  const values = new Map<string,string>();
  return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
}
describe("study workspaces",()=>{
  it("isolates selections by workspace, account and language without changing legacy keys",()=>{
    const root=memoryStorage();
    const original=workspaceStorage("greek","user","legacy",root);
    original.setItem(filters,'["lesson1"]');
    const a=workspaceStorage("greek","user","a",root), b=workspaceStorage("greek","user","b",root);
    seedWorkspace("greek",original,a);seedWorkspace("greek",null,b);
    a.setItem(filters,'["lesson2"]');a.setItem(exclusions,'["deck|card"]');
    expect(original.getItem(filters)).toBe('["lesson1"]');
    expect(b.getItem(filters)).toBe("[]");expect(b.getItem(exclusions)).toBe("[]");
    expect(workspaceStorage("greek","other","a",root).getItem(filters)).toBeNull();
    expect(workspaceStorage("latin","user","a",root).getItem(filters)).toBeNull();
  });
  it("copies preferences without sharing subsequent edits",()=>{
    const root=memoryStorage(),a=workspaceStorage("greek","user","a",root),b=workspaceStorage("greek","user","b",root);
    seedWorkspace("greek",null,a);a.setItem(filters,'["lesson3"]');
    seedWorkspace("greek",a,b);a.setItem(filters,"[]");
    expect(b.getItem(filters)).toBe('["lesson3"]');
  });
  it("preserves legacy scope and validates catalog entries",()=>{
    const a={id:"a",name:" Exam ",startedAt:10};
    expect(workspaceScope({id:"legacy",name:"Existing",startedAt:1})).toBeUndefined();
    expect(parseWorkspaces([a,a,{id:"legacy",name:"bad",startedAt:1},null])).toEqual([{id:"a",name:"Exam",startedAt:10,archived:false}]);
  });
});