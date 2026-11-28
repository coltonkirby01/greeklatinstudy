import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupLatinWords, peekLatinWords, preloadLatinWord } from "../src/features/translation/latin-words-lookup";
const match = {headword:"amo, amare",definition:"love",source:"Whitaker's Words Online",morphology:["verb · present · active · infinitive"]};
beforeEach(() => {vi.stubEnv("VITE_SUPABASE_URL","https://example.invalid");vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY","test");});
afterEach(() => {vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("Latin lookup request optimization",()=>{
  it("coalesces simultaneous normalized forms and reuses successful results",async()=>{
    const fetcher=vi.fn(async()=>new Response(JSON.stringify({matches:[match]})));
    vi.stubGlobal("fetch",fetcher);
    const [a,b]=await Promise.all([lookupLatinWords("Amāre"),lookupLatinWords("amare")]);
    expect(a).toEqual(b);expect(fetcher).toHaveBeenCalledTimes(1);expect(peekLatinWords("AMARE")).toEqual([match]);
    await lookupLatinWords("amare");expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("shares a single bounded preview request with the subsequent foreground lookup", async () => {
    let resolveResponse!: (response: Response) => void;
    const fetcher = vi.fn(() => new Promise<Response>(resolve => { resolveResponse = resolve; }));
    vi.stubGlobal("fetch", fetcher);
    expect(preloadLatinWord("cognoscere")).toBe(true);
    expect(preloadLatinWord("natura")).toBe(false);
    const clicked = lookupLatinWords("cognoscere");
    resolveResponse(new Response(JSON.stringify({ matches:[match] })));
    expect(await clicked).toEqual([match]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("does not persist explicitly incomplete relative-pronoun lookups", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({matches:[match], complete:false})));
    vi.stubGlobal("fetch", fetcher);
    expect(await lookupLatinWords("quod")).toEqual([match]);
    expect(peekLatinWords("quod")).toBeNull();
    await lookupLatinWords("quod");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("does not retain empty or failed responses",async()=>{
    const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({matches:[]}))).mockResolvedValueOnce(new Response(JSON.stringify({error:"temporary"}),{status:502})).mockResolvedValueOnce(new Response(JSON.stringify({matches:[match]})));
    vi.stubGlobal("fetch",fetcher);
    expect(await lookupLatinWords("amaveram")).toEqual([]);
    await expect(lookupLatinWords("amaveram")).rejects.toThrow("temporary");
    expect(await lookupLatinWords("amaveram")).toEqual([match]);expect(fetcher).toHaveBeenCalledTimes(3);
  });
});