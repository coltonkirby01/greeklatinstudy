import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("Groton foundation breathing and accent cards", () => {
  it("preserves original marks and adds individually selectable sourced rules", () => {
    const cards = JSON.parse(fs.readFileSync("public/data/greek-cards.json", "utf8")) as Array<{id:string; category:string; source_ref?:string; audio_disabled?:boolean}>;
    const breathings = cards.filter(card => card.category === "Breathings");
    const accents = cards.filter(card => card.id.startsWith("accent-rule-"));
    expect(breathings.map(card => card.id)).toEqual(["breathing-rough", "breathing-smooth", "breathing-initial-vowel"]);
    expect(accents.map(card => card.id)).toEqual(["accent-rule-limit", "accent-rule-antepenult-short", "accent-rule-penult-circumflex", "accent-rule-grave-replacement"]);
    expect(cards.filter(card => card.category === "Accent marks").map(card => card.id)).toEqual(["accent-1", "accent-2", "accent-3"]);
    expect(cards.filter(card => card.category === "Accent rules").map(card => card.id)).toEqual(accents.map(card => card.id));
    expect(cards.filter(card => /^accent-[123]$/.test(card.id))).toHaveLength(3);
    expect(new Set(cards.map(card => card.id)).size).toBe(cards.length);
    expect([...breathings, ...accents].every(card => card.audio_disabled && card.source_ref)).toBe(true);
    const page = fs.readFileSync("src/pages/greek-page-v2.tsx", "utf8");
    expect(page).toContain('title="Breathings"');
    expect(page).toContain('title="Accent marks"');
    expect(page).toContain('title="Accent rules"');
    expect(page).toContain('const lesson2Keys = [keys.accents, keys.accentRules]');
    expect(page).toContain('if (card.category === categories.breathings) return keys.breathings');
    for (const category of ["breathings", "accents", "accentRules"]) {
      expect(page).toContain(`card.category===categories.${category}).map(card=><FilterCheckbox`);
    }
    expect(fs.readFileSync("src/data/builtin-decks.ts", "utf8")).toContain('fetchText("data/greek-cards.json", "no-store")');
  });
});
