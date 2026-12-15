import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canAccessMissionBrief,
  recoveryApplicationSlotsRemaining,
} from "./recovery-applications";

const migration = readFileSync(
  new URL("../../drizzle/migrations/0009_community_recovery_applications.sql", import.meta.url),
  "utf8",
);

describe("community recovery applications", () => {
  it("allows at most five accounts to apply to one mission", () => {
    expect(recoveryApplicationSlotsRemaining(4)).toBe(1);
    expect(recoveryApplicationSlotsRemaining(5)).toBe(0);
    expect(migration).toContain("WHERE a.mission_id = _mission_id) >= 5");
  });

  it("allows only one selected account per recovery mission", () => {
    expect(migration).toContain("CREATE UNIQUE INDEX recovery_applications_one_selected");
    expect(migration).toContain("WHERE status = 'approved'");
  });

  it("unlocks recovery instructions only for the selected account", () => {
    expect(canAccessMissionBrief("post", "approved", false)).toBe(true);
    expect(canAccessMissionBrief("post", "pending", true)).toBe(false);
    expect(canAccessMissionBrief("post", "rejected", true)).toBe(false);
    expect(canAccessMissionBrief("post", undefined, true)).toBe(false);
  });

  it("keeps comment missions on their existing active reservation", () => {
    expect(canAccessMissionBrief("comment", undefined, true)).toBe(true);
    expect(canAccessMissionBrief("comment", "approved", false)).toBe(false);
    expect(migration).toContain("AND m.type = 'comment'");
  });
});
