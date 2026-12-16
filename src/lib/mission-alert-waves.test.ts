import { describe, expect, it } from "vitest";
import { isPriorityMember, secondWaveDueAt } from "./mission-alert-waves";

describe("mission alert waves", () => {
  it("alerts members with at most two submissions first", () => {
    expect(isPriorityMember(0)).toBe(true);
    expect(isPriorityMember(2)).toBe(true);
    expect(isPriorityMember(3)).toBe(false);
  });

  it("alerts everyone else three hours after the first wave", () => {
    expect(secondWaveDueAt(new Date("2026-12-16T13:00:00Z")).toISOString()).toBe("2026-12-16T16:00:00.000Z");
  });
});
