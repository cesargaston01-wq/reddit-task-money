import { describe, expect, it } from "vitest";
import { findLatestCommentAlert } from "./mission-alert-logs";

describe("mission alert history", () => {
  it("does not let a recovery announcement consume the comment daily cap", () => {
    const comment = { sent_at: "2026-12-15T10:00:00Z", mission_ids: ["comment-1"] };
    const recovery = { sent_at: "2026-12-15T12:00:00Z", mission_ids: ["recovery-1"] };

    expect(findLatestCommentAlert([recovery, comment], new Set(["comment-1"]))).toBe(comment);
  });

  it("keeps legacy and mixed comment logs eligible for the daily cap", () => {
    const legacy = { sent_at: "2026-12-15T09:00:00Z", mission_ids: null };
    const mixed = { sent_at: "2026-12-15T11:00:00Z", mission_ids: ["comment-1", "recovery-1"] };

    expect(findLatestCommentAlert([mixed, legacy], new Set(["comment-1"]))).toBe(mixed);
    expect(findLatestCommentAlert([legacy], new Set())).toBe(legacy);
  });

  it("ignores recovery-only history when no comment alert was sent", () => {
    const recovery = { sent_at: "2026-12-15T12:00:00Z", mission_ids: ["recovery-1"] };

    expect(findLatestCommentAlert([recovery], new Set())).toBeUndefined();
  });
});
