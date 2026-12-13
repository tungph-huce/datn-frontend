import { ReportReviewStatus } from '../models/base.model';

export function reportReviewLabel(status?: ReportReviewStatus): string {
  return status === 'APPROVED'
    ? 'GVHD đã xác nhận'
    : status === 'REVISION_REQUIRED'
      ? 'Cần chỉnh sửa'
      : 'Chờ GVHD xem xét';
}
