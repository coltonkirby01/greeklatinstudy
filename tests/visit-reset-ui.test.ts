import fs from "node:fs";
import { describe, it, expect } from "vitest";
describe("account-synced visit reset", () => {
  const ui = fs.readFileSync("src/features/study/study-session-ui.tsx","utf8");
  const session = fs.readFileSync("src/features/study/multi-source-study-session.tsx","utf8");
  it("places the reset in the sidebar heading and sync status after priority review", () => {
    expect(ui).toContain("Reset current page visit");
    expect(ui).toContain("<RotateCcw");
    expect(ui.indexOf("{syncStatus &&")).toBeGreaterThan(ui.indexOf("Highest-Priority Review"));
    expect(session).toContain("onResetVisit={resetCurrentVisit}");
  });
  it("resets visit-local state but does not delete historical grades", () => {
    const reset = session.slice(session.indexOf("function resetCurrentVisit()"),session.indexOf("function startTiming()"));
    expect(reset).toContain("setVisitStartedAt");
    expect(reset).toContain("emptyShuffleCycle()");
    expect(reset).toContain("clearForcedNext()");
    expect(reset).toContain("setMarkedFlashRun(null)");
    expect(reset).toContain("setWarmup(null)");
    expect(reset).not.toContain("deleteReviewEvent");
    expect(reset).not.toContain("createEnvelope");
  });
});
