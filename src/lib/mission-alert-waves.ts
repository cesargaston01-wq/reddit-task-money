/** Members with at most this many submissions (rejected ones included) are alerted first. */
export const PRIORITY_MAX_SUBMISSIONS = 2;
/** Everyone else is alerted this long after the first wave, if missions are still free. */
export const SECOND_WAVE_DELAY_HOURS = 3;

export function isPriorityMember(submissionCount: number) {
  return submissionCount <= PRIORITY_MAX_SUBMISSIONS;
}

export function secondWaveDueAt(firstWaveSentAt: Date) {
  return new Date(firstWaveSentAt.getTime() + SECOND_WAVE_DELAY_HOURS * 3600 * 1000);
}
