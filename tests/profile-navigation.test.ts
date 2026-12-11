import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { primaryNavLinks } from "../src/config/site";

describe("Profile navigation", () => {
  it("places Stats under Profile instead of the primary navigation, including for guests", () => {
    expect(primaryNavLinks.map((link) => String(link.href))).not.toContain("/stats");
    const layout = fs.readFileSync("src/components/site-layout.tsx", "utf8");
    const menu = layout.match(/<nav className="profile-links"[\s\S]*?<\/nav>/)?.[0];
    expect(menu).toContain('to="/stats"');
    expect(menu).toContain('to="/account"');
    expect(menu).not.toContain("user &&");
    expect(fs.readFileSync("src/app.tsx", "utf8")).toContain('path="stats"');
  });
});
