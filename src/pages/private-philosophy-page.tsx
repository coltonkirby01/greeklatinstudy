import { useEffect, useState } from "react";
import {
  mergePhilosophyCards,
  parsePhilosophyExport,
  refreshSeedQuestions,
  PHILOSOPHY_CARDS_KEY,
  LITERATURE_CARDS_KEY,
  serializePhilosophyCards,
} from "../features/philosophy/philosophy-cards";
import { PhilosophyPage, type PrivateCourse } from "./philosophy-page";

const DECK_DATA = `${import.meta.env.BASE_URL}data/philosophy-collection-v1.json`;
const LITERATURE_DATA = `${import.meta.env.BASE_URL}data/litr485-collection-v1.json`;
const literatureSeedFlag = (revision: number) => `greek-latin-study:russian-literature-seed-v${revision}-loaded`;
const SEED_FLAG = "greek-latin-study:philosophy-seed-v1-loaded";

type EncryptedDeck = { version: number; algorithm: string; compression: string; iv: string; ciphertext: string };
type GateStatus = "opening" | "ready" | "denied";

function base64UrlBytes(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid private key.");
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function openEncryptedDeck(keyString: string, path: string) {
  const rawKey = base64UrlBytes(keyString);
  if (rawKey.length !== 32) throw new Error("Invalid private key.");
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error("The private card collection is unavailable.");
  const encrypted = await response.json() as EncryptedDeck;
  if (encrypted.version !== 1 || encrypted.algorithm !== "AES-256-GCM" || encrypted.compression !== "gzip") {
    throw new Error("Unsupported card collection format.");
  }
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const compressed = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlBytes(encrypted.iv) }, key, base64UrlBytes(encrypted.ciphertext));
  const decompressed = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const plaintext = await new Response(decompressed).text();
  const value = JSON.parse(plaintext) as { previousFronts?: unknown; previousCards?: unknown; previousRevisionCards?: unknown; cardRevisionHistory?: unknown; essentialIds?: unknown; seedRevision?: unknown; previousSeedIds?: unknown; practiceIds?: unknown };
  const cards = parsePhilosophyExport(value);
  const previousFronts = new Map<string, string>();
  if (value.previousFronts && typeof value.previousFronts === "object" && !Array.isArray(value.previousFronts)) {
    for (const [id, front] of Object.entries(value.previousFronts)) {
      if (typeof front === "string") previousFronts.set(id, front);
    }
  }
  const history = Array.isArray(value.cardRevisionHistory) ? value.cardRevisionHistory : [];
  const previousCards = [value.previousCards, value.previousRevisionCards, ...history].flatMap((cards) =>
    cards === undefined ? [] : parsePhilosophyExport({ version: 1, cards }),
  );
  const essentialIds = new Set(Array.isArray(value.essentialIds) ?
    value.essentialIds.filter((id): id is string => typeof id === "string") : []);
  const practiceIds = new Set(Array.isArray(value.practiceIds) ?
    value.practiceIds.filter((id): id is string => typeof id === "string") : []);
  const seedRevision = typeof value.seedRevision === "number" && Number.isSafeInteger(value.seedRevision)
    && value.seedRevision > 1 && value.seedRevision < 1000 ? value.seedRevision : 2;
  const previousSeedIds = new Map<number, Set<string>>();
  if (value.previousSeedIds && typeof value.previousSeedIds === "object") {
    for (const [revision, ids] of Object.entries(value.previousSeedIds)) {
      const number = Number(revision);
      if (Number.isSafeInteger(number) && number > 0 && number < seedRevision && Array.isArray(ids)) {
        previousSeedIds.set(number, new Set(ids.filter((id): id is string => typeof id === "string")));
      }
    }
  }
  if (!previousSeedIds.has(1) && previousCards.length) {
    previousSeedIds.set(1, new Set(previousCards.map(({ id }) => id)));
  }
  return { cards, previousFronts, previousCards, essentialIds, practiceIds, seedRevision, previousSeedIds };
}

function seedCollection(data: Awaited<ReturnType<typeof openEncryptedDeck>>, cardsKey: string, flag: string, latestPriorSeedIds?: ReadonlySet<string>) {
  const saved = localStorage.getItem(cardsKey);
  const localCards = saved ? parsePhilosophyExport(JSON.parse(saved) as unknown) : [];
  const firstLoad = localStorage.getItem(flag) !== "1";
  const refreshed = refreshSeedQuestions(localCards, data.cards, data.previousFronts, data.previousCards);
  if (firstLoad || refreshed !== localCards) {
    const newSeeds = latestPriorSeedIds ? data.cards.filter(({ id }) => !latestPriorSeedIds.has(id)) : data.cards;
    const cards = firstLoad ? mergePhilosophyCards(newSeeds, refreshed) : refreshed;
    localStorage.setItem(cardsKey, serializePhilosophyCards(cards));
  }
  if (firstLoad) localStorage.setItem(flag, "1");
}

export function PrivatePhilosophyPage() {
  const [status, setStatus] = useState<GateStatus>("opening");
  const [message, setMessage] = useState("");
  const [course, setCourse] = useState<PrivateCourse>("philosophy");
  const [literatureSelection, setLiteratureSelection] = useState<{ essentialIds: ReadonlySet<string>; seedIds: ReadonlySet<string>; practiceIds: ReadonlySet<string> } | null>(null);
  const [literatureMessage, setLiteratureMessage] = useState("");
  const [literatureLoading, setLiteratureLoading] = useState(false);

  useEffect(() => {
    const previous = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const robots = previous ?? document.createElement("meta");
    const original = robots.content;
    if (!previous) { robots.name = "robots"; document.head.append(robots); }
    robots.content = "noindex, nofollow, noarchive";
    return () => { if (previous) robots.content = original; else robots.remove(); };
  }, []);

  useEffect(() => {
    let active = true;
    async function open() {
      try {
        const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
        if (!key) throw new Error("The complete private link is required to open this study room.");
        const data = await openEncryptedDeck(key, DECK_DATA);
        if (!active) return;
        seedCollection(data, PHILOSOPHY_CARDS_KEY, SEED_FLAG);
        setStatus("ready");
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "This private link could not be opened.");
        setStatus("denied");
      }
    }
    void open();
    return () => { active = false; };
  }, []);

  async function changeCourse(next: PrivateCourse) {
    if (next === "philosophy" || literatureSelection) { setCourse(next); return; }
    if (literatureLoading) return;
    setLiteratureMessage("");
    setLiteratureLoading(true);
    try {
      const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
      if (!key) throw new Error("The complete private link is required.");
      const data = await openEncryptedDeck(key, LITERATURE_DATA);
      const seedIds = new Set(data.cards.map(card => card.id));
      if (!data.essentialIds.size || [...data.essentialIds].some(id => !seedIds.has(id)) ||
          [...data.practiceIds].some(id => !seedIds.has(id) || data.essentialIds.has(id))) {
        throw new Error("Invalid selection.");
      }
      const previousRevision = [...data.previousSeedIds.keys()].sort((a, b) => b - a)
        .find(revision => localStorage.getItem(literatureSeedFlag(revision)) === "1");
      seedCollection(data, LITERATURE_CARDS_KEY, literatureSeedFlag(data.seedRevision),
        previousRevision === undefined ? undefined : data.previousSeedIds.get(previousRevision));
      setLiteratureSelection({ essentialIds: data.essentialIds, seedIds, practiceIds: data.practiceIds });
      setCourse(next);
    } catch {
      setLiteratureMessage("Russian Literature couldn’t be opened. Choose it again to retry.");
    } finally {
      setLiteratureLoading(false);
    }
  }

  if (status === "ready") return <>
    {(literatureMessage || literatureLoading) && <p role="status" className="page-shell">{literatureMessage || "Opening Russian Literature…"}</p>}
    <PhilosophyPage course={course} onCourseChange={next => void changeCourse(next)} literatureSelection={literatureSelection} />
  </>;
  return <main className="page-shell article-page"><section className="prose-panel panel-surface" role="status">
    <h1>{status === "opening" ? "Opening private study room…" : "Private study room"}</h1>
    <p>{status === "opening" ? "Verifying the private link and loading your philosophy deck." : message}</p>
  </section></main>;
}
