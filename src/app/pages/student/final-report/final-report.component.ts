import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { FinalReportService } from '../../../core/services/final-report.service';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import {
  FinalReportResponse,
  StudentCampaignResponse,
  ReportSubmissionResponse,
} from '../../../core/models/base.model';

@Component({
  standalone: false,
  selector: 'app-final-report',
  templateUrl: './final-report.component.html',
  styleUrls: ['./final-report.component.scss'],
})
export class FinalReportComponent implements OnInit {
  isLoading = false;

  studentCampaign: StudentCampaignResponse | null = null;

  attachedFiles: FinalReportResponse[] = [];

  submissions: ReportSubmissionResponse[] = [];

  reportLoadError = false;

  canAccess = false;

  accessMessage = '';
  formBusy = false;
  hasDraftChanges = false;
  constructor(
    private studentCampaignService: StudentCampaignService,
    private finalReportService: FinalReportService,
    private weeklyLogService: WeeklyLogService
  ) {}
  ngOnInit(): void {
    this.loadMyCampaign();
  }

  loadMyCampaign(): void {
    this.isLoading = true;
    this.studentCampaignService.getMyCampaigns().subscribe({
      next: (res) => {
        const campaigns = Array.isArray(res) ? res : res.data || res.payload || [];
        if (campaigns.length > 0) {
          this.studentCampaign = campaigns[0];
          const plans = this.studentCampaign!.datn_plans || [];
          const planApproved =
            plans.length > 0 && plans.every((plan: any) => plan.gvhd_status === 'APPROVED');
          if (!planApproved) {
            this.canAccess = false;
            this.accessMessage = 'Bạn cần có kế hoạch ĐATN được GVHD phê duyệt đầy đủ.';
            this.isLoading = false;
            return;
          }
          this.loadAccessAndReports();
        } else {
          this.isLoading = false;
        }
      },
      error: () => {
        this.accessMessage = 'Không thể tải hồ sơ ĐATN. Vui lòng thử lại.';
        this.isLoading = false;
      },
    });
  }

  loadAccessAndReports(): void {
    if (!this.studentCampaign) return;

    this.weeklyLogService.getSchedule(this.studentCampaign.id).subscribe({
      next: (schedule) => {
        this.canAccess = schedule.required_logs_approved;
        this.accessMessage =
          schedule.report_block_reason ||
          'Cần GVHD xác nhận đủ các nhật ký theo kế hoạch trước khi nộp báo cáo.';
        this.loadFinalReports();
      },
      error: () => {
        this.canAccess = false;
        this.accessMessage = 'Không thể kiểm tra điều kiện nộp báo cáo. Vui lòng thử lại.';
        this.isLoading = false;
      },
    });
  }

  loadFinalReports(): void {
    if (!this.studentCampaign) return;
    this.isLoading = true;
    this.reportLoadError = false;

    forkJoin({
      files: this.finalReportService.getFinalReports(this.studentCampaign.id),
      submissions: this.finalReportService.getSubmissions(this.studentCampaign.id),
    }).subscribe({
      next: ({ files, submissions }) => {
        this.submissions = [...submissions].sort((a, b) => b.revision - a.revision);
        this.attachedFiles = [...(this.latestSubmission?.files || this.unwrapList(files))];
        this.isLoading = false;
      },
      error: () => {
        this.reportLoadError = true;
        this.isLoading = false;
      },
    });
  }

  get latestSubmission(): ReportSubmissionResponse | null {
    return this.submissions[0] || null;
  }

  get isReadOnly(): boolean {
    return (
      this.reportLoadError ||
      this.isLoading ||
      this.latestSubmission?.review_status === 'PENDING' ||
      ['M3_EVALUATED', 'COMPLETED'].includes(this.studentCampaign?.status || '')
    );
  }

  get submissionLockReason(): string {
    if (this.reportLoadError)
      return 'Không thể tải trạng thái báo cáo. Vui lòng tải lại trước khi chỉnh sửa.';
    return ['M3_EVALUATED', 'COMPLETED'].includes(this.studentCampaign?.status || '')
      ? 'Hồ sơ đã được dùng chấm bảo vệ hoặc công nhận hoàn thành. Bạn có thể xem lại các tệp và phản hồi.'
      : 'Báo cáo đang chờ GVHD xem xét. Bạn sẽ nhận được thông báo khi GVHD phản hồi.';
  }

  private unwrapList(value: any): FinalReportResponse[] {
    return Array.isArray(value) ? value : value?.data || value?.payload || [];
  }

  hasSubmittedReport(): boolean {
    return this.attachedFiles.some((file) => file.id > 0);
  }
  onDraftStateChange(state: { busy: boolean; pending: boolean }): void {
    this.formBusy = state.busy;
    this.hasDraftChanges = state.pending;
  }
  onReportSaved(): void {
    this.formBusy = false;
    this.hasDraftChanges = false;
    this.loadFinalReports();
  }
}
