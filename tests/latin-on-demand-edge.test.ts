import { afterEach, expect, it, vi } from "vitest";
import catalog from "../supabase/functions/latin-audio/catalog.json";
type Handler = (request: Request) => Promise<Response>;
const asset = "latin-active-indicative-present-1st";
const env: Record<string,string> = {
  SUPABASE_URL: "https://example.supabase.test",
  SUPABASE_ANON_KEY: "anon-fixture",
  SUPABASE_SERVICE_ROLE_KEY: "service-fixture",
  ELEVENLABS_API_KEY: "voice-api-fixture",
  ELEVENLABS_MEDIEVAL_LATIN_VOICE_ID: "approved",
};
const req = () => new Request("https://example.supabase.test/functions/v1/latin-audio", {
  method: "POST", headers: { Authorization: "Bearer fixture-session" },
  body: JSON.stringify({assetId:asset}),
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
async function install(scenario: "guest" | "cached" | "old" | "owned" | "changed-voice" | "locked") {
  let handler!: Handler, produced: string[] = [], clips: string[] = [];
  let stored: string[][] | null = null;
  vi.stubGlobal("Deno", { env:{get:(name:string)=>env[name]}, serve:(fn:Handler)=>{handler=fn;} });
  vi.stubGlobal("fetch", vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input), route = url.pathname, method = init.method ?? "GET";
    if (route === "/auth/v1/user") return Response.json({id:"eba1c950-9959-4d57-a57d-baeeed614338"});
    if (route.endsWith("/admin_users")) return Response.json(scenario === "guest" ? [] : [{}]);
    if (route.endsWith("/latin_audio_manifests")) {
      if (method === "POST") { stored=JSON.parse(init.body as string).groups; return new Response(null,{status:204}); }
      return Response.json(scenario==="cached" ? [{groups:[["saved/cached.mp3"]]}] : stored ? [{groups:stored}] : []);
    }
    if (route.endsWith("/course_audio_assets")) {
      if (url.searchParams.get("select")==="engine") return Response.json([{engine:"ElevenLabs eleven_v3 · voice approved"},{engine:`ElevenLabs eleven_v3 · voice ${scenario==="changed-voice"?"different":"approved"}`}]);
      return Response.json(scenario==="old" ? [{ storage_path:"saved/legacy.mp3" }] : []);
    }
    if (route.endsWith("/claim_latin_audio")) return Response.json(scenario === "locked" ? { status:"pending" } : {status:"claimed",id:"reserved"});
    if (route.endsWith("/latin_audio_jobs")) return new Response(null,{status:204});
    if (route.endsWith("/latin_audio_clips")) {
      if(method==="POST") {clips.push(JSON.parse(init.body as string).storage_path);return new Response(null,{status:204});}
      return Response.json([]);
    }
    if (route.includes("/storage/v1/object/public/course-audio/")) return new Response(null,{status:404});
    if (route.includes("/storage/v1/object/course-audio/")) return new Response(null,{status:201});
    if (url.hostname==="api.elevenlabs.io") {
      expect(route).toContain("/approved");
      expect(JSON.parse(init.body as string).model_id).toBe("eleven_v3");
      produced.push(JSON.parse(init.body as string).text);
      return new Response(new Uint8Array([1,2,3]),{headers:{"Content-Type":"audio/mpeg"}});
    }
    throw Error("Unexpected mock call");
  }));
  await import("../supabase/functions/latin-audio/index");
  return { handler, produced, clips };
}

it("rejects unauthenticated and non-owner calls before synthesis", async ()=>{
  const f=await install("guest");
  expect((await f.handler(new Request("https://example.test",{method:"POST"}))).status).toBe(401);
  expect((await f.handler(req())).status).toBe(403);
  expect(f.produced).toEqual([]);
});
it.each(["cached","old","changed-voice","locked"] as const)("does not purchase audio on %s", async scenario=>{
  const f=await install(scenario),response=await f.handler(req());
  expect(response.status).toBe(scenario==="changed-voice"?503:scenario==="locked"?409:200);
  expect(f.produced).toEqual([]);
});
it("generates full forms only on the owner request, then reuses the shared manifest", async ()=>{
  const f=await install("owned");
  expect(f.produced).toEqual([]);
  const response=await f.handler(req());
  expect(response.status).toBe(200);
  const m=await response.json();
  expect(m.groups.map((x:string[])=>x.length)).toEqual([3,3]);
  expect(f.produced).toEqual(catalog[asset].flat());
  expect(f.clips).toHaveLength(6);
  const again=await f.handler(req());
  expect(await again.json()).toEqual(m);
  expect(f.produced).toHaveLength(6);
});

it("streams playable forms before the final saved manifest", async ()=>{
  const f=await install("owned");
  const response=await f.handler(new Request("https://example.test", {
    method:"POST", headers:{Authorization:"Bearer fixture",Accept:"application/x-ndjson"},
    body:JSON.stringify({assetId:asset}),
  }));
  expect(response.headers.get("Content-Type")).toBe("application/x-ndjson");
  const events=(await response.text()).trim().split("\n").map(line=>JSON.parse(line));
  expect(events[0]).toMatchObject({type:"begin"});
  expect(events[1].type).toBe("progress");
  expect(events[1].clips.length).toBeLessThan(6);
  expect(events.at(-2)).toMatchObject({type:"progress",clips:new Array(6).fill(expect.objectContaining({path:expect.stringMatching(/\.mp3$/)}))});
  expect(events.at(-1).type).toBe("ready");
  expect(f.produced).toHaveLength(6);
});
