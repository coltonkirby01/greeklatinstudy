import { beforeAll, afterAll, afterEach, describe, expect, it, vi } from "vitest";

let parser: typeof import("../supabase/functions/latin-lookup/index");

beforeAll(async () => {
  // Import the actual deployed Edge Function source without starting a server.
  vi.stubGlobal("Deno", { env: { get: () => null }, serve: () => {} });
  parser = await import("../supabase/functions/latin-lookup/index");
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => vi.unstubAllGlobals());

function page(output: string) {
  return `<html><body><h1>Whitaker's Words Online</h1><pre>${output}</pre></body></html>`;
}
function reply(text: string, status = 200) { return { status, ok: status >= 200 && status < 300, text: async () => text }; }

const pronounOutput = `quicquid             PRON   1 0 NOM S N
quicquid  X   [XXXBX]
quicquid             PRON   1 0 ACC S N
whatever, whatsoever; everything which; each one; each; everything; anything;`;
const quidOutput = `qu.id                PRON   1 0 NOM S N
qu  PACK   [XXXAX]
qu.id                PRON   1 0 ACC S N
what? something; anything;`;

describe("Whitaker lookup pronoun and empty-result recovery", () => {
  it("retains Whitaker X-coded special pronouns and all analyses on both sides of the headword", () => {
    const matches = parser.toMatches(pronounOutput);
    expect(matches).toHaveLength(1);
    expect(matches[0].headword).toBe("quicquid");
    expect(matches[0].definition).toContain("whatever");
    expect(matches[0].whitaker?.partOfSpeech).toBe("pronoun");
    expect(matches[0].morphology).toContain("pronoun · nominative · singular · neuter");
    expect(matches[0].morphology).toContain("pronoun · accusative · singular · neuter");
    expect(matches[0].whitaker?.rawAnalyses).toHaveLength(2);
  });

  it("recovers quid from the same online source when its short-word page is empty, excluding companion meanings", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(String(url));
      if (calls.length === 1) return reply(page(""));
      if (calls.length === 2) return reply(page(`qu.am                PRON  1 0 ACC S F
qu  PACK   [XXXAX]
which, how;
${quidOutput}`));
      return reply(page(""));
    });
    const matches = await parser.fetchLatinWords("quid");
    expect(calls).toHaveLength(3);
    expect(calls[0]).toContain("/word/latin/quid");
    expect(calls[1]).toContain("/word/latin/quamquid");
    expect(matches).toHaveLength(1);
    expect(matches[0].definition).toContain("what?");
    expect(matches[0].definition).not.toContain("which, how");
    expect(matches[0].morphology).toContain("pronoun · accusative · singular · neuter");
    expect(matches[0].morphology).not.toContain("pronoun · accusative · singular · feminine");
    expect(matches[0].whitaker?.rawAnalyses?.every((analysis) => analysis.startsWith("qu.id"))).toBe(true);
  });

  it("supplements a conjunction-only quod result with all exact-surface relative forms", async () => {
    // Synthetic fixtures in the source's documented output format, not a live transcript.
    const conj = `quod                 CONJ
quod  CONJ   [XXXAX]
because; that;`;
    const nom = `qu.od                PRON   1 0 NOM S N REL
qui, quae, quod  PRON REL [XXXAX]
who, which, that;`;
    const acc = `qu.od                PRON   1 0 ACC S N REL
qui, quae, quod  PRON REL [XXXAX]
who, which, that;`;
    const companion = `sanguin.e            N      3 1 ABL S M
sanguis, sanguinis  N (3rd) M [XXXAX]
blood;`;
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(String(url));
      if (String(url).endsWith("/quod")) return reply(page(conj));
      if (String(url).endsWith("/quamquod")) return reply(page(nom));
      return reply(page(acc + "\n" + companion));
    });
    const matches = await parser.fetchLatinWords("quod");
    expect(calls).toHaveLength(3);
    expect(matches.some(m=>m.whitaker?.partOfSpeech === "conjunction")).toBe(true);
    const relative = matches.find(m=>m.whitaker?.partOfSpeech === "pronoun");
    expect(relative?.morphology).toContain("pronoun · nominative · singular · neuter · relative");
    expect(relative?.morphology).toContain("pronoun · accusative · singular · neuter · relative");
    expect(matches.some(m=>m.definition.includes("blood"))).toBe(false);
  });
  it("does not repeat a complete relative pronoun lookup", async () => {
    const fetcher = vi.fn(async () => reply(page(`qu.od                PRON   1 0 NOM S N
qu.od                PRON   1 0 ACC S N
qui, quae, quod  PRON REL [XXXAX]
who, which, that;`)));
    vi.stubGlobal("fetch", fetcher);
    const matches = await parser.fetchLatinWords("quod");
    expect(matches[0].morphology).toHaveLength(2);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("recognizes a unique pronoun header before its analyses", () => {
    const matches = parser.toMatches(`quod  X [XXXAX]
qu.od                PRON   1 0 NOM S N
qu.od                PRON   1 0 ACC S N
who, which, that;`);
    expect(matches[0].whitaker?.partOfSpeech).toBe("pronoun");
    expect(matches[0].morphology).toHaveLength(2);
  });
  it("returns a valid short-word recovery without waiting for the slower companion and cancels it", async () => {
    let slowSignal: AbortSignal | undefined;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
      if (String(url).endsWith("/quid")) return Promise.resolve(reply(page("")));
      if (String(url).endsWith("/quamquid")) {
        slowSignal = init?.signal ?? undefined;
        return new Promise((_, reject) => slowSignal?.addEventListener("abort", () => reject(new Error("aborted")), {once:true}));
      }
      return Promise.resolve(reply(page(quidOutput)));
    });
    const matches = await parser.fetchLatinWords("quid");
    expect(matches[0].definition).toContain("what?");
    expect(slowSignal?.aborted).toBe(true);
  });
  it("parses actual Whitaker-style anonymous personal pronoun headers", () => {
    const matches = parser.toMatches(`t.e                  PRON   5 2 ABL S C
t.e                  PRON   5 2 ACC S C
 [XXXAX]
you (sing.);`);
    expect(matches).toHaveLength(1);
    expect(matches[0].headword).toBe("te");
    expect(matches[0].whitaker?.partOfSpeech).toBe("pronoun");
    expect(matches[0].whitaker?.code).toBe("XXXAX");
    expect(matches[0].morphology).toContain("pronoun · ablative · singular · common gender");
    expect(matches[0].morphology).toContain("pronoun · accusative · singular · common gender");
  });
  it("recovers te after the direct short-word lookup is unavailable and rejects companion meanings", async () => {
    const calls:string[]=[];
    vi.stubGlobal("fetch",async (url:string)=>{
      calls.push(String(url));
      if(String(url).endsWith("/te")) return reply("",404);
      if(String(url).endsWith("/temio")) return reply(page(`mi.o                 V      1 1 PRES ACTIVE IND 1 S
mio, miare, miavi, miatus  V (1st) [XXXDX]
companion gloss;
t.e                  PRON   5 2 ABL S C
t.e                  PRON   5 2 ACC S C
 [XXXAX]
you (sing.);`));
      return reply(page(""));
    });
    const matches=await parser.fetchLatinWords("te");
    expect(calls.some(url=>url.endsWith("/temio"))).toBe(true);
    expect(matches).toHaveLength(1);
    expect(matches[0].headword).toBe("te");
    expect(matches[0].morphology).toHaveLength(2);
    expect(matches[0].definition).not.toContain("companion");
  });
  it("recognizes other code-only personal pronoun entries and all cases",()=>{
    for(const [surface,code] of [["m.e","1"],["s.e","3"]]){
      const matches=parser.toMatches(`${surface}   PRON   5 ${code} ACC S C
${surface}   PRON   5 ${code} ABL S C
 [XXXAX]
source gloss;`);
      expect(matches).toHaveLength(1);
      expect(matches[0].morphology).toHaveLength(2);
    }
    const matches=parser.toMatches(`ego                  PRON   5 1 NOM S C
 [XXXAX]
I, me;`);
    expect(matches[0].whitaker?.partOfSpeech).toBe("pronoun");
  });
  it("retries se without manufacturing a definition when no Whitaker output is supplied", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(String(url));
      return reply("<html><body>Please only look up longer words.</body></html>");
    });
    await expect(parser.fetchLatinWords("se")).rejects.toThrow("no usable analysis");
    expect(calls).toHaveLength(3);
    expect(calls[1]).toContain("quamse");
    expect(calls[2]).toContain("sesanguine");
  });

  it("preserves normal inflection lookup and does not retry when the direct result is valid", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(String(url));
      return reply(page(`am.o                 V      1 1 PRES ACTIVE IND 1 S
amo, amare, amavi, amatus  V (1st)  [XXXAX]
love, like; be fond of;`));
    });
    const matches = await parser.fetchLatinWords("amo");
    expect(matches).toHaveLength(1);
    expect(matches[0].definition).toContain("love");
    expect(matches[0].morphology?.[0]).toContain("1st person");
    expect(urls).toHaveLength(1);
  });

  it("does not mistake conjugation or variant numbers for an infinitive's person", () => {
    const matches = parser.toMatches(`am.are               V      1 1 PRES ACTIVE INF 0 X
amo, amare, amavi, amatus  V (1st)  [XXXAX]
love, like;`);
    expect(matches[0].morphology).toEqual(["verb · present · active · infinitive"]);
  });

  it("returns a genuine no-match only for an explicit source 404", async () => {
    vi.stubGlobal("fetch", async () => reply("", 404));
    expect(await parser.fetchLatinWords("zzyxqw")).toEqual([]);
  });
});
