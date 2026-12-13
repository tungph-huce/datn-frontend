export interface SupervisorAssignment {
  primary_gvhd_id?: number | null;
  gvhd_ids?: number[];
}

export function primarySupervisorId(
  student: SupervisorAssignment | null | undefined
): number | null {
  const ids = student?.gvhd_ids || [];
  if (ids.length === 0 || ids.length > 3) return null;
  if (student?.primary_gvhd_id != null)
    return ids.includes(student.primary_gvhd_id) ? student.primary_gvhd_id : null;
  return ids.length === 1 ? ids[0] : null;
}

export function isPrimarySupervisor(
  student: SupervisorAssignment | null | undefined,
  userId: number | null | undefined
): boolean {
  return userId != null && primarySupervisorId(student) === Number(userId);
}
