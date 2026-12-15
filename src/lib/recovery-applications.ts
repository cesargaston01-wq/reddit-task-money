export const MAX_RECOVERY_APPLICATIONS = 10;

export type RecoveryReviewStatus = "pending" | "approved" | "rejected" | undefined;

/** Community recovery uses admin selection; comments keep their timed reservation. */
export function canAccessMissionBrief(
  type: "post" | "comment",
  applicationStatus: RecoveryReviewStatus,
  hasActiveReservation: boolean,
) {
  if (type === "comment") return hasActiveReservation;
  return applicationStatus === "approved";
}

export function recoveryApplicationSlotsRemaining(applicationCount: number) {
  return Math.max(0, MAX_RECOVERY_APPLICATIONS - applicationCount);
}
