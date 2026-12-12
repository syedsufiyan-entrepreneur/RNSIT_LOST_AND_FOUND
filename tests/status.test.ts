import { describe, it, expect } from "vitest";
import { canTransition, statusLabel, TRANSITIONS, ReportStatus } from "@/lib/status";
describe("status transitions", () => {
  it("follows the happy path", () => {
    const path: ReportStatus[] = ["searching", "match_found", "connection_requested", "connection_accepted", "verification", "ready_for_handover", "recovered", "closed"];
    for (let i = 0; i < path.length - 1; i++) expect(canTransition(path[i], path[i + 1])).toBe(true);
  });
  it("blocks skipping steps and leaving closed", () => {
    expect(canTransition("searching", "recovered")).toBe(false);
    expect(canTransition("connection_requested", "ready_for_handover")).toBe(false);
    expect(TRANSITIONS.closed).toEqual([]);
  });
  it("labels lost and found initial states", () => {
    expect(statusLabel("searching", "lost")).toBe("Lost — Searching");
    expect(statusLabel("searching", "found")).toBe("Found — Awaiting Owner");
  });
});
