import { ReportReviewRow, ReportSubmissionResponse } from '../../../core/models/base.model';

export interface ReportReviewSaved {
  row: ReportReviewRow;
  submission: ReportSubmissionResponse;
}
