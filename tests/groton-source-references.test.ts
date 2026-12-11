import fs from "node:fs";
import {describe,it,expect} from "vitest";
import {grotonSourceReference} from "../src/features/greek/groton-source-reference";
describe("Groton section attribution",()=>{
 it("has a numbered source reference for every stored Groton card",()=>{
   const paths=fs.readdirSync("public/data").filter(p=>p==="greek-cards.json"||/^greek-lesson\d+-(vocab|grammar|contractions|temporal-augments)\.json$/.test(p));
   for(const path of paths){
     const cards=JSON.parse(fs.readFileSync("public/data/"+path,"utf8")) as {id:string;source_ref?:string;category?:string}[];
     for(const card of cards){
       const lesson=Number(path.match(/lesson(\d+)/)?.[1]??(card.category==="Accent marks"?2:1));
       expect(card.source_ref,card.id).toBeTruthy();
       const ref=grotonSourceReference(card.source_ref??"",lesson);
       expect(ref?.label,card.id).toMatch(/^Groton \d+\.\d+/);
     }
   }
 });
 it("preserves confirmed references, ranges, and unresolved print provenance",()=>{
   expect(grotonSourceReference("Groton 6.38, p. 32",6)?.label).toBe("Groton 6.38");
   expect(grotonSourceReference("Groton §92, Contractions Found in Contract Verbs",15)?.label).toBe("Groton 15.92");
   const raw="Groton, From Alpha to Omega (4th ed.), Lesson 21, §§126–127, pp. 131–132; independently reconstructed forms";
   expect(grotonSourceReference(raw,21)).toEqual({label:"Groton 21.126–127",qualifier:"Section confirmed; Greek transcription not fully checked against print",full:raw});
   expect(grotonSourceReference("Groton 1.3, 1.7 (supplementary classification)",1)?.qualifier).toBe("Supplementary classification");
   expect(grotonSourceReference("Kubo",1)).toBeNull();
 });
 it("renders the shared footer after answer audio and charts",()=>{
   const page=fs.readFileSync("src/pages/greek-page-v2.tsx","utf8");
   expect(page).toContain("function GreekSourceFooter");
   expect(page).toContain("<GreekCardAudio card={card} />}<GreekSourceFooter card={card} />");
   const chart = page.slice(page.indexOf("function GreekEndingChart"), page.indexOf("function GreekCardAudio"));
   expect(chart).toContain('label={card.category ?? "Greek endings"} />');
   expect(chart).toContain("card.metadata?.usageNote");
   expect(chart.indexOf("<GreekSourceFooter card={card} />")).toBeGreaterThan(chart.indexOf("card.metadata?.usageNote"));
   expect(page).not.toContain("sourceRef(card)");
 });
});
