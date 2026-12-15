export type MissionAlertLog = {
  sent_at: string;
  mission_ids: string[] | null;
};

/** Recovery announcements have their own cadence and never consume the comment cap. */
export function findLatestCommentAlert<T extends MissionAlertLog>(
  logs: T[],
  commentMissionIds: ReadonlySet<string>,
) {
  return logs.find((log) =>
    !log.mission_ids?.length
    || log.mission_ids.some((missionId) => commentMissionIds.has(missionId)),
  );
}
