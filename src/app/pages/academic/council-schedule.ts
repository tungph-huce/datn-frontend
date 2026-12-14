/** Điều 15.4: lịch bảo vệ phải công bố trước tối thiểu 5 ngày — BE chặn bổ sung SV khi còn dưới 5 ngày. */
export const COUNCIL_NOTICE_DAYS = 5;

export type CouncilScheduleState = 'open' | 'soon' | 'past' | 'unscheduled';

export function parseCouncilDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(String(value).replace(' ', 'T'));
  return isNaN(d.getTime()) ? null : d;
}

export function councilScheduleState(council: any, now: Date = new Date()): CouncilScheduleState {
  const date = parseCouncilDate(council?.evaluation_date);
  if (!date) return 'unscheduled';
  if (date.getTime() <= now.getTime()) return 'past';
  const days = (date.getTime() - now.getTime()) / 86_400_000;
  return days < COUNCIL_NOTICE_DAYS ? 'soon' : 'open';
}

/** Hội đồng không thể nhận thêm SV cho tới khi đổi lịch. */
export function councilLocked(council: any, now: Date = new Date()): boolean {
  const state = councilScheduleState(council, now);
  return state === 'past' || state === 'soon';
}

export function councilScheduleNote(council: any, now: Date = new Date()): string | null {
  switch (councilScheduleState(council, now)) {
    case 'past':
      return 'Đã qua lịch bảo vệ — đổi lịch để bổ sung SV';
    case 'soon':
      return `Còn dưới ${COUNCIL_NOTICE_DAYS} ngày — đổi lịch để bổ sung SV`;
    default:
      return null;
  }
}
