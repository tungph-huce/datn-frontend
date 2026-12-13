export interface BaseResponse<T = any> {
  status: number;
  message: string;
  payload: T;
}

/**
 * Khớp với backend BasePagination.java
 * Backend trả: { current_page, last_page, total, data }
 */
export interface BasePagination<T> {
  current_page: number;
  last_page: number;
  total: number;
  data: T[];
}

/**
 * Khớp với backend PaginationRequest.java
 * Backend nhận query params: page, limit, searchText, orderBy
 */
export interface PaginationRequest {
  page: number;
  limit: number;
  searchText?: string;
  orderBy?: string; // format: "field:ASC" hoặc "field:DESC"
}

/**
 * Khớp với backend LoginResponse.java
 */
export interface LoginResponse {
  roles?: string[];
  permissions?: string[];
  password_change_required?: boolean;
  token: string;
  user_id: number;
  email: string;
  full_name: string;
  role: string;
  department_id: number | null;
}

/**
 * Thông tin user đang đăng nhập (lưu trong localStorage)
 */
export interface UserInfo {
  roles?: string[];
  permissions?: string[];
  passwordChangeRequired?: boolean;
  userId: number;
  email: string;
  fullName: string;
  role: string;
  departmentId: number | null;
}

/**
 * Khớp với backend CampaignResponse.java
 */
export interface CampaignResponse {
  m3_start_date?: string;
  m3_deadline?: string;
  week_count?: number;
  id: number;
  code: string;
  name: string;
  academic_year: string;
  semester: number | null;
  description: string | null;
  start_date: string; // "yyyy-MM-dd HH:mm:ss"
  end_date: string;
  m1_start_date?: string;
  m1_deadline?: string;
  m2_start_date?: string;
  m2_deadline?: string;
  status: string; // "ACTIVE" | "INACTIVE"
  student_count: number;
  created_at: string;
}

/**
 * Khớp với backend DepartmentResponse.java
 * parentId = null → Khoa (top-level)
 * parentId != null → Bộ môn (sub-department)
 */
export interface DepartmentResponse {
  id: number;
  parent_id: number | null;
  parent_name: string | null;
  code: string;
  name: string;
  status: string; // "ACTIVE" | "INACTIVE"
  children_count: number;
  children?: DepartmentResponse[];
  created_at: string;
}

/**
 * Khớp với backend UserResponse.java
 */
export interface UserResponse {
  student_campaign?: StudentEnrollment | null;
  enrollment_conflict?: boolean;
  student_campaigns?: StudentEnrollment[];
  student_code?: string | null;
  class_name?: string | null;
  id: number;
  email: string;
  full_name: string;
  role: string;
  department_id: number | null;
  department_name: string | null;
  status: string; // "ACTIVE" | "INACTIVE"
  phone?: string;
  academic_degree?: string | null;
  external_supervisor?: boolean;
  created_at: string;
}

export interface StudentEnrollment {
  student_campaign_id: number;
  campaign_id: number;
  campaign_name: string;
  campaign_status: string | null;
  department_id: number;
  department_name: string | null;
  faculty_id: number | null;
  major_id: number | null;
  major_name: string | null;
  cohort: string | null;
}

/**
 * Khớp với backend SystemSettingResponse.java
 */
export interface SystemSettingResponse {
  settingKey: string;
  settingValue: string;
  description: string;
  createdAt: string;
}

export interface DatnInfoResponse {
  thesis_title: string;
  objectives?: string;
  scope?: string;
  deliverables?: string;
  inputs?: string;
  expected_results?: string;
  datn_status?: string;
}

export interface DatnPlanResponse {
  id: number;
  week: number;
  task: string;
  expected_result: string;
  evidence_form: string;
  clo_mapped: string;
  gvhd_status: string;
}

export interface WeeklyLogResponse {
  next_work?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  work_mode?: 'INDIVIDUAL' | 'GROUP' | 'MIXED' | null;
  work_hours?: number | null;
  knowledge_skills?: string | null;
  adjustments?: string | null;
  self_assessment?: string | null;
  revision?: number | null;
  confirmed_by?: number | null;
  confirmed_by_name?: string | null;
  confirmed_at?: string | null;
  updated_at?: string | null;
  evidence?: WeeklyLogEvidence[];
  id: number;
  student_campaign_id: number;
  week_number: number;
  content: string;
  results: string;
  completion_percentage: number;
  supervisor_status: string;
  supervisor_comment?: string | null;
  submitted_at?: string | null;
}

export interface WeeklyLogScheduleResponse {
  week_count: number;
  start_date: string | null;
  end_date: string | null;
  plan_approved: boolean;
  required_log_weeks: number[];
  required_logs_approved: boolean;
  missing_log_weeks?: number[];
  report_block_reason?: string | null;
}

export interface WeeklyLogEvidence {
  kind: 'FILE' | 'LINK';
  url: string;
  name?: string;
  file_size?: number;
  file_type?: string;
}

export interface WeeklyLogEventResponse {
  id: number;
  revision: number;
  event_type: 'DRAFT_SAVED' | 'SUBMITTED' | 'APPROVED' | 'LEGACY_IMPORTED';
  actor_id?: number | null;
  actor_name?: string | null;
  occurred_at: string;
  snapshot: WeeklyLogResponse;
}

export interface WeeklyLogApprovalResponse {
  student_campaign_id: number;
  student_code: string;
  full_name: string;
  class_name: string;
  campaign_id: number;
  department_id: number;
  thesis_title?: string | null;
  weekly_log: WeeklyLogResponse;
}

export interface StudentCampaignResponse {
  primary_gvhd_id?: number | null;
  primary_gvhd_name?: string;
  supervisors?: Array<{ id: number; full_name: string; primary: boolean }>;
  m2_reviewer_id?: number;
  m2_gvhd_weight?: number;
  m2_reviewer_weight?: number;
  major_id?: number;
  major_name?: string;
  cohort?: string;
  clo_set_id?: number;
  id: number;
  student_code: string;
  full_name: string;
  last_name?: string;
  first_name?: string;
  class_name: string;
  status: string;
  campaign_id: number;
  department_id: number;
  gvhd_ids?: number[];
  gvhd_name?: string;
  committee_id?: number;
  datn_info?: DatnInfoResponse;
  datn_plans?: DatnPlanResponse[];
  campaign_group_config_id?: number;
  group_config?: any;
  created_at?: string;
}

export interface FinalReportResponse {
  id: number;
  student_campaign_id: number;
  file_name: string;
  file_url: string;
  file_size: number;
  file_type: string;
  created_at: string;
}

export type ReportReviewStatus = 'PENDING' | 'APPROVED' | 'REVISION_REQUIRED';
export interface ReportSubmissionResponse {
  id: number;
  student_campaign_id: number;
  revision: number;
  review_status: ReportReviewStatus;
  submitted_at: string;
  reviewed_at?: string | null;
  reviewed_by?: number | null;
  reviewer_name?: string | null;
  supervisor_comment?: string | null;
  files: FinalReportResponse[];
}
export interface ReportReviewRow {
  student_campaign_id: number;
  student_code: string;
  full_name: string;
  class_name: string;
  campaign_id: number;
  department_id: number;
  thesis_title?: string | null;
  campaign_name: string;
  can_review: boolean;
  submission: ReportSubmissionResponse;
}

export interface CampaignOptionResponse {
  id: number;
  name: string;
}
