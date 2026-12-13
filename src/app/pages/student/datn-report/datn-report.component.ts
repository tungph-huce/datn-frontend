import { Component, HostListener, OnInit } from '@angular/core';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { ActivatedRoute } from '@angular/router';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { FinalReportService } from '../../../core/services/final-report.service';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { WeeklyLogScheduleResponse } from '../../../core/models/base.model';

@Component({
  standalone: false,
  selector: 'app-datn-report',
  templateUrl: './datn-report.component.html',
  styleUrls: ['./datn-report.component.scss'],
})
export class DatnReportComponent implements OnInit {
  isLoading = true;
  campaign: any = null;
  weeklyLogs: any[] = [];
  finalReports: any[] = [];
  weeklySchedule: WeeklyLogScheduleResponse | null = null;
  isRefreshing = false;
  workflowLoadError = false;

  // Các bước có thể: 'ĐATN-01', 'KE_HOACH', 'ĐATN-02', 'BAO_CAO'
  currentStep: string = 'ĐATN-01';
  maxUnlockedStep: string = 'ĐATN-01';
  private requestedStep: string | null = null;

  constructor(
    private campaignService: StudentCampaignService,
    private route: ActivatedRoute,
    private weeklyLogService: WeeklyLogService,
    private finalReportService: FinalReportService
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.requestedStep = params['step'] || null;
      this.applyRequestedStep();
    });
    this.loadCampaign();
  }

  loadCampaign(background = false) {
    if (this.isRefreshing) return;
    this.isRefreshing = true;
    this.workflowLoadError = false;
    if (!background) this.isLoading = true;
    this.campaignService.getMyCampaigns().subscribe({
      next: (res) => {
        const campaigns = Array.isArray(res) ? res : res.data || res.payload || [];
        if (campaigns.length > 0) {
          this.campaign = campaigns[0];
          this.loadWorkflowArtifacts(background);
        } else {
          this.isRefreshing = false;
          this.isLoading = false;
        }
      },
      error: () => {
        this.workflowLoadError = true;
        this.isRefreshing = false;
        this.isLoading = false;
      },
    });
  }

  loadWorkflowArtifacts(background = false): void {
    if (!this.campaign) return;
    const previousStep = this.currentStep;
    forkJoin({
      schedule: this.weeklyLogService.getSchedule(this.campaign.id),
      weeklyLogs: this.weeklyLogService
        .findByStudentCampaign(this.campaign.id)
        .pipe(catchError(() => of([]))),
      finalReports: this.finalReportService
        .getFinalReports(this.campaign.id)
        .pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ schedule, weeklyLogs, finalReports }) => {
        this.weeklySchedule = schedule;
        this.weeklyLogs = this.unwrapList(weeklyLogs);
        this.finalReports = this.unwrapList(finalReports);
        this.workflowLoadError = false;
        this.determineUnlock();
        if (background && this.isUnlocked(previousStep)) this.currentStep = previousStep;
        else this.applyRequestedStep();
        this.isRefreshing = false;
        this.isLoading = false;
      },
      error: () => {
        this.workflowLoadError = true;
        if (!background) {
          this.weeklySchedule = null;
          this.determineUnlock();
          this.applyRequestedStep();
        }
        this.isRefreshing = false;
        this.isLoading = false;
      },
    });
  }

  @HostListener('window:focus')
  refreshOnFocus(): void {
    if (!this.isLoading && this.campaign) this.refreshWorkflow();
  }

  refreshWorkflow(): void {
    this.loadCampaign(true);
  }

  get reportLockReason(): string {
    if (this.workflowLoadError)
      return 'Không thể kiểm tra điều kiện nộp báo cáo. Vui lòng cập nhật lại trạng thái.';
    if (!this.isDatn01Approved()) return 'Bạn cần được duyệt Nhiệm vụ ĐATN trước khi nộp báo cáo.';
    if (!this.isDatn02Approved()) return 'Bạn cần có kế hoạch ĐATN được GVHD phê duyệt đầy đủ.';
    return (
      this.weeklySchedule?.report_block_reason ||
      'Cần GVHD xác nhận đủ các nhật ký theo kế hoạch trước khi nộp báo cáo.'
    );
  }

  determineUnlock() {
    if (!this.isDatn01Approved()) {
      this.maxUnlockedStep = 'ĐATN-01';
      this.currentStep = 'ĐATN-01';
    } else if (!this.hasDatn02Plan() || !this.isDatn02Approved()) {
      this.maxUnlockedStep = 'KE_HOACH';
      this.currentStep = 'KE_HOACH';
    } else if (!this.isDatn03Approved()) {
      this.maxUnlockedStep = 'ĐATN-02';
      this.currentStep = 'ĐATN-02';
    } else {
      this.maxUnlockedStep = 'BAO_CAO';
      this.currentStep = 'BAO_CAO';
    }
  }

  setStep(step: string) {
    // Chỉ cho phép chuyển tới bước nếu nó <= maxUnlockedStep
    const steps = ['ĐATN-01', 'KE_HOACH', 'ĐATN-02', 'BAO_CAO'];
    const reqIdx = steps.indexOf(step);
    const maxIdx = steps.indexOf(this.maxUnlockedStep);

    if (reqIdx <= maxIdx) {
      this.currentStep = step;
    }
  }

  isUnlocked(step: string): boolean {
    const steps = ['ĐATN-01', 'KE_HOACH', 'ĐATN-02', 'BAO_CAO'];
    return steps.indexOf(step) <= steps.indexOf(this.maxUnlockedStep);
  }

  getDatn01Status(): string {
    if (!this.campaign) return 'Chưa gửi';
    if (this.isDatn01Approved()) return 'Đã duyệt';
    const s = this.campaign.status;
    if (s === 'IMPORTED' || s === 'ACTIVE') return 'Chưa kê khai';
    if (s === 'DATN_DECLARED') return 'Chờ duyệt';
    if (s === 'DRAFT') return 'Chưa kê khai';
    if (s === 'DATN_REJECTED') return 'Bị từ chối';
    return 'Đã duyệt'; // DATN_APPROVED and beyond
  }

  getDatn02Status(): string {
    if (!this.campaign) return '';
    if (!this.hasDatn02Plan()) return 'Chưa lập';
    if (this.isDatn02Approved()) return 'Đã duyệt';
    return 'Chờ duyệt';
  }

  getDatn03Status(): string {
    if (!this.campaign) return '';
    if (this.isDatn03Approved()) return 'Đủ nhật ký đến hạn';
    if (this.weeklyLogs.some((log) => log.submitted_at && log.supervisor_status === 'PENDING'))
      return 'Chờ xác nhận';
    if (this.weeklyLogs.length > 0) return 'Đang ghi nhận';
    return 'Chưa nhập';
  }

  private applyRequestedStep(): void {
    if (this.requestedStep && this.isUnlocked(this.requestedStep)) {
      this.currentStep = this.requestedStep;
    }
  }

  private isDatn01Approved(): boolean {
    return this.campaign?.datn_info?.datn_status === 'APPROVED';
  }

  private hasDatn02Plan(): boolean {
    return Array.isArray(this.campaign?.datn_plans) && this.campaign.datn_plans.length > 0;
  }

  private isDatn02Approved(): boolean {
    return (
      this.hasDatn02Plan() &&
      this.campaign.datn_plans.every((plan: any) => plan.gvhd_status === 'APPROVED')
    );
  }

  private isDatn03Approved(): boolean {
    return this.weeklySchedule?.required_logs_approved === true;
  }

  private unwrapList(value: any): any[] {
    return Array.isArray(value) ? value : value?.data || value?.payload || [];
  }
}
