import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { setFilterDisclosuresOpen } from "../src/features/study/study-filter-menu";

describe("card dropdown expansion", () => {
  it("opens and closes only descendant disclosures without affecting selection or siblings", () => {
    const first = { open: false, checked: true };
    const second = { open: true, checked: false };
    const unrelated = { open: false, checked: true };
    const scope = { querySelectorAll(selector: string) {
      expect(selector).toBe("details.filter-disclosure");
      return [first, second];
    }} as unknown as Pick<HTMLElement, "querySelectorAll">;
    setFilterDisclosuresOpen(scope, true);
    expect([first.open, second.open, unrelated.open]).toEqual([true, true, false]);
    setFilterDisclosuresOpen(scope, false);
    expect([first.open, second.open, unrelated.open]).toEqual([false, false, false]);
    expect([first.checked, second.checked, unrelated.checked]).toEqual([true, false, true]);
    setFilterDisclosuresOpen(null, true);
  });
  it("offers global and separately scoped Groton and Kubo controls", () => {
    const shared = fs.readFileSync("src/features/study/study-filter-menu.tsx", "utf8");
    const greek = fs.readFileSync("src/pages/greek-page-v2.tsx", "utf8");
    expect(shared).toContain('scopeLabel="card dropdowns"');
    expect(shared).toContain("expansionControls && <FilterExpansionActions");
    expect(greek).toContain('title="New Testament Vocab (Kubo)" expansionControls');
    expect(greek).toContain('title="Greek Lessons (Groton)" expansionControls');
  });
});
