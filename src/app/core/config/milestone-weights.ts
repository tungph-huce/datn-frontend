/** Trọng số cố định theo Điều 27.2b Quyết định 483/QĐ-ĐHXDHN. */
export const MILESTONE_WEIGHTS = { m1: 20, m2: 30, m3: 50 } as const;

export function hasRequiredMilestoneWeights(
  m1: number | null | undefined,
  m2: number | null | undefined,
  m3: number | null | undefined
): boolean {
  return m1 === MILESTONE_WEIGHTS.m1 && m2 === MILESTONE_WEIGHTS.m2 && m3 === MILESTONE_WEIGHTS.m3;
}
