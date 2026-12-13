import {
  StudentCampaignResponse,
  WeeklyLogResponse,
  ReportSubmissionResponse,
} from '../../../core/models/base.model';

export type RequestType = 'DATN' | 'PLAN' | 'WEEKLY_LOG' | 'FINAL_REPORT';
export interface ApprovalRequest extends StudentCampaignResponse {
  weekly_log?: WeeklyLogResponse;
  report_submission?: ReportSubmissionResponse;
}
