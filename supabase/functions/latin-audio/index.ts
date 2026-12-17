import catalog from "./catalog.json" with { type: "json" };

const cards: Record<string, string[][]> = catalog;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const model = "eleven_v3";
const json = (payload: unknown, status = 200) => new Response(JSON.stringify(payload), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
type Manifest = { groups: string[][] };
type Clip = { digest: string; path: string; text: string };
type Progress = { path: string; columnEnd: boolean };
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

class ProviderBusy extends Error {}
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));


function configuredKey(bag: string, legacy: string): string | undefined {
  try {
    const keys = JSON.parse(Deno.env.get(bag) || "{}") as { default?: unknown };
    if (typeof keys.default === "string" && keys.default.trim()) return keys.default.trim();
  } catch { /* older projects use a legacy JWT key */ }
  return Deno.env.get(legacy)?.trim();
}

async function hexSha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const authorization = request.headers.get("Authorization") ?? "";
  if (!/^Bearer \S+$/u.test(authorization)) return json({ error: "Sign in to generate a recording." }, 401);

  const url = Deno.env.get("SUPABASE_URL")?.trim();
  const anon = configuredKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const service = configuredKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Latin recording service is not configured." }, 503);
  const serviceHeaders = {
    apikey: service, "Content-Type": "application/json",
    ...(!service.startsWith("sb_secret_") ? { Authorization: `Bearer ${service}` } : {}),
  };

  async function db<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      ...init,
      headers: { ...serviceHeaders, ...init.headers },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Audio catalog or job storage unavailable.");
    if (response.status === 204 || response.headers.get("Content-Length") === "0") return undefined as T;
    const body = await response.text();
    return body ? JSON.parse(body) as T : undefined as T;
  }

  const eq = (value: string) => `eq.${encodeURIComponent(value)}`;
  const cached = (id: string) => db<Manifest[]>(`latin_audio_manifests?asset_id=${eq(id)}&select=groups&limit=1`);
  let job: string | null = null;
  async function finish(status: "done" | "failed") {
    if (!job) return;
    await db(`latin_audio_jobs?id=${eq(job)}&status=eq.pending`, {
      method: "PATCH", body: JSON.stringify({ status }),
    });
    job = null;
  }

  try {
    const authentication = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: authorization },
      signal: AbortSignal.timeout(10000),
    });
    if (!authentication.ok) return json({ error: "Sign in again to generate a recording." }, 401);
    const user = await authentication.json() as { id?: string };
    if (!user.id || !/^[0-9a-f-]{36}$/iu.test(user.id)) return json({ error: "Sign in to generate a recording." }, 401);
    const members = await db<unknown[]>(`admin_users?user_id=${eq(user.id)}&select=user_id&limit=1`);
    if (!members.length) return json({ error: "Only the site owner can generate a new recording." }, 403);

    const text = await request.text();
    if (text.length > 1024) return json({ error: "Invalid Latin card request." }, 400);
    let data: { assetId?: unknown };
    try { data = JSON.parse(text); } catch { return json({ error: "Invalid Latin card request." }, 400); }
    const id = data?.assetId;
    if (typeof id !== "string" || !Object.hasOwn(cards, id)) return json({ error: "This card has no prepared Latin pronunciation." }, 404);
    const [[existing], [savedRecording]] = await Promise.all([
      cached(id),
      db<{ storage_path: string }[]>(`course_audio_assets?id=${eq(id)}&storage_path=not.is.null&select=storage_path&limit=1`),
    ]);
    if (savedRecording) return json({ groups: [[savedRecording.storage_path]] });
    if (existing) return json(existing);

    const key = Deno.env.get("ELEVENLABS_API_KEY")?.trim();
    // The recordings identify the exact previously approved voice, even if the
    // older prewarm function's Latin-generation setting has since been locked.
    const samples = await db<{ engine: string }[]>(
      "course_audio_assets?id=in.(latin-passive-indicative-present-1st,latin-active-indicative-present-1st)&select=engine",
    );
    const recordedEngine = samples[0]?.engine;
    const voice = /^ElevenLabs eleven_v3 · voice ([A-Za-z0-9_-]+)$/u.exec(recordedEngine ?? "")?.[1];
    if (!key || !voice || samples.length !== 2 || samples.some(sample => sample.engine !== recordedEngine)) {
      return json({ error: "The approved Medieval Latin voice is not available. No credits were used." }, 503);
    }

    const phrases = [...new Set(cards[id].flat())];
    const clipEntries = await Promise.all(phrases.map(async (phrase): Promise<Clip> => {
      const digest = await hexSha256(`medieval-latin-form-v1\0${model}\0${voice}\0${phrase}`);
      return { digest, path: `latin-form-v1/${digest}.mp3`, text: phrase };
    }));
    const clipByText = new Map(clipEntries.map(clip => [clip.text, clip]));
    const ids = clipEntries.map(clip => clip.digest).join(",");
    async function findExistingClips() {
      return new Set((await db<Array<{ digest: string }>>(`latin_audio_clips?digest=in.(${ids})&select=digest`)).map(row => row.digest));
    }
    const registered = await findExistingClips();
    const missing = clipEntries.filter(clip => !registered.has(clip.digest));
    const groups = cards[id].map(group => group.map(phrase => clipByText.get(phrase)!.path));
    async function storeManifest() {
      await db("latin_audio_manifests?on_conflict=asset_id", {
        method: "POST", headers: { Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({ asset_id: id, groups, engine: recordedEngine }),
      });
      return { groups };
    }
    if (!missing.length) return json(await storeManifest());
    const characters = missing.reduce((total, clip) => total + [...clip.text].length, 0);
    const claim = await db<{ status: string; id?: string }>("rpc/claim_latin_audio", {
      method: "POST", body: JSON.stringify({ p_asset_id: id, p_characters: characters }),
    });
    if (claim.status === "pending") return json({ error: "A Latin recording is already being made. Press A again shortly." }, 409);
    if (claim.status === "limit") return json({ error: "Today’s Latin audio generation limit has been reached." }, 429);
    if (claim.status !== "claimed" || !claim.id) return json({ error: "Could not reserve this recording." }, 503);
    job = claim.id;

    const raceWinner = (await cached(id))[0];
    if (raceWinner) {
      await finish("done");
      return json(raceWinner);
    }
    const current = await findExistingClips();
    const unresolved = missing.filter(clip => !current.has(clip.digest));

    async function generate(clip: Clip) {
      const clipUrl = `${url}/storage/v1/object`;
      const publicPath = `${clipUrl}/public/course-audio/${clip.path}`;
      const existingBlob = await fetch(publicPath, { method: "HEAD", signal: AbortSignal.timeout(10000) });
      if (!existingBlob.ok) {
        if (existingBlob.status !== 404 && existingBlob.status !== 400) throw new Error("Unable to check the shared audio cache.");
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice!)}?output_format=mp3_44100_128`, {
          method: "POST",
          headers: { "xi-api-key": key!, "Content-Type": "application/json", Accept: "audio/mpeg" },
          body: JSON.stringify({ model_id: model, text: clip.text }),
          signal: AbortSignal.timeout(28000),
        });
        if (response.status === 429) throw new ProviderBusy("Latin voice provider was busy.");
        if (!response.ok || !response.headers.get("Content-Type")?.includes("audio/")) {
          console.warn("Latin voice provider rejected request:", response.status);
          throw new Error("Latin voice provider unavailable.");
        }
        const audio = await response.arrayBuffer();
        if (!audio.byteLength) throw new Error("Empty Latin recording.");
        const uploaded = await fetch(`${clipUrl}/course-audio/${clip.path}`, {
          method: "POST",
          headers: { ...serviceHeaders, "Content-Type": "audio/mpeg", "Cache-Control": "max-age=31536000", "x-upsert": "false" },
          body: audio, signal: AbortSignal.timeout(20000),
        });
        if (!uploaded.ok) throw new Error("Could not save the Latin recording.");
      }
      await db("latin_audio_clips?on_conflict=digest", {
        method: "POST", headers: { Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({ digest: clip.digest, storage_path: clip.path }),
      });
    }
    const order = cards[id].flatMap(group => group.map((phrase, index) => ({
      clip: clipByText.get(phrase)!, columnEnd: index === group.length - 1,
    })));
    async function complete(emit?: (prefix: Progress[]) => void) {
      let sent = 0;
      function publishReady() {
        let end = sent;
        while (end < order.length && current.has(order[end].clip.digest)) end++;
        if (end > sent) {
          sent = end;
          emit?.(order.slice(0, end).map(({ clip, columnEnd }) => ({ path: clip.path, columnEnd })));
        }
      }
      publishReady();
      // Start the next form as soon as a worker finishes. Two workers avoid
      // many plan concurrency rejections; send playable forms in card order.
      const busy: Clip[] = [];
      const failures: unknown[] = [];
      let next = 0;
      async function worker() {
        while (next < unresolved.length) {
          const clip = unresolved[next++];
          try {
            await generate(clip);
            current.add(clip.digest);
            publishReady();
          } catch (error) {
            if (error instanceof ProviderBusy) busy.push(clip);
            else failures.push(error);
          }
        }
      }
      await Promise.all([worker(), worker()]);
      // Retry only explicit 429 rejections. An ambiguous timeout may have been
      // billed, so never automatically retry it.
      for (const clip of busy) {
        try {
          await wait(400);
          await generate(clip);
          current.add(clip.digest);
          publishReady();
        } catch (error) { failures.push(error); }
      }
      if (failures.length) throw new Error("One or more Latin forms could not be recorded.");
      const result = await storeManifest();
      await finish("done");
      return result;
    }

    if (!(request.headers.get("accept") ?? "").includes("application/x-ndjson")) {
      return json(await complete());
    }
    const encoder = new TextEncoder();
    let closed = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        function send(event: unknown) {
          if (!closed) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        }
        const task = (async () => {
          try {
            send({ type: "begin" });
            const result = await complete(clips => send({ type: "progress", clips }));
            send({ type: "ready", ...result });
          } catch {
            if (job) await finish("failed").catch(() => undefined);
            send({ type: "error", error: "Couldn’t finish this Latin recording. Any completed forms were kept. Press A to retry." });
          } finally {
            if (!closed) controller.close();
          }
        })();
        if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(task);
      },
      cancel() { closed = true; },
    });
    return new Response(body, {
      headers: { ...cors, "Content-Type": "application/x-ndjson", "Cache-Control": "no-store, no-transform" },
    });
  } catch {
    if (job) await finish("failed").catch(() => undefined);
    return json({ error: "Couldn’t finish this Latin recording. Any completed forms were kept. Press A to retry." }, 502);
  }
});
