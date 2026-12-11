import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { primaryNavLinks } from "../src/config/site";

describe("Profile navigation", () => {
  it("links Stats from the profile page, not the header or a dropdown", () => {
    expect(primaryNavLinks.map((link) => String(link.href))).not.toContain("/stats");
    const layout = fs.readFileSync("src/components/site-layout.tsx", "utf8");
    expect(layout).not.toContain('to="/stats"');
    expect(layout).not.toContain("profile-menu");
    expect(layout).toContain('to="/account"');
    const account = fs.readFileSync("src/pages/account-page.tsx", "utf8");
    expect(account).toContain('to="/stats"');
    expect(account).toContain("<StatsLink />");
    expect(account).toContain("<StatsLink guest />");
    expect(fs.readFileSync("src/app.tsx", "utf8")).toContain('path="stats"');
  });
});
