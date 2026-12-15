import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canAccessMissionBrief,
  MAX_RECOVERY_APPLICATIONS,
  recoveryApplicationSlotsRemaining,
} from "./recovery-applications";

const initialMigration = readFileSync(
  new URL("../../drizzle/migrations/0009_community_recovery_applications.sql", import.meta.url),
  "utf8",
);
const migration = readFileSync(
  new URL("../../drizzle/migrations/0012_increase_recovery_application_limit.sql", import.meta.url),
  "utf8",
);

describe("community recovery applications", () => {
  it("allows at most ten accounts to apply to one mission", () => {
    expect(MAX_RECOVERY_APPLICATIONS).toBe(10);
    expect(recoveryApplicationSlotsRemaining(9)).toBe(1);
    expect(recoveryApplicationSlotsRemaining(10)).toBe(0);
    expect(recoveryApplicationSlotsRemaining(11)).toBe(0);
    expect(migration).toContain("WHERE a.mission_id = _mission_id) >= 10");
  });

  it("allows only one selected account per recovery mission", () => {
    expect(migration).toContain("WHERE a.mission_id = _mission_id AND a.status = 'approved'");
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
    expect(initialMigration).toContain("AND m.type = 'comment'");
  });
});
