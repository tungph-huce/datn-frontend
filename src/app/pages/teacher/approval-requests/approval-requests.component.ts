import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  ApprovalRequestsViewComponent,
  ApprovalRequestsViewData,
  ApprovalRequestsRefresh,
} from './approval-requests-view/approval-requests-view.component';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { StudentCampaignResponse } from '../../../core/models/base.model';
import { ApprovalRequest, RequestType } from './approval-requests.models';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { FinalReportService } from '../../../core/services/final-report.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { hasPendingDatnInfo, hasPendingDatnPlan } from '../../../core/utils/teacher-approval';

@Component({
  standalone: false,
  selector: 'app-approval-requests',
  templateUrl: './approval-requests.component.html',
  styleUrls: ['./approval-requests.component.scss'],
})
export class ApprovalRequestsComponent implements OnInit, OnDestroy {
  isLoading = true;
  loadError = false;
  requests: ApprovalRequest[] = [];
  filteredRequests: ApprovalRequest[] = [];

  private requestModal?: NzModalRef<
    ApprovalRequestsViewComponent,
    ModalResult<ApprovalRequestsRefresh>
  >;
  private destroyed$ = new Subject<void>();
  filterType: RequestType | 'ALL' = 'ALL';
  campaigns: any[] = [];
  activeCampaignIds = new Set<number>();
  activeCampaignsLoaded = false;
  activeCampaignsError = false;

  selectedCampaignId: number | null = null;
  searchQuery = '';

  constructor(
    private studentCampaignService: StudentCampaignService,
    private campaignService: CampaignService,
    private weeklyLogService: WeeklyLogService,
    private route: ActivatedRoute,
    private router: Router,
    private finalReportService: FinalReportService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}

  ngOnInit(): void {
    const type = this.route.snapshot.queryParamMap.get('type');
    if (type === 'DATN' || type === 'PLAN' || type === 'WEEKLY_LOG' || type === 'FINAL_REPORT')
      this.filterType = type;
    this.loadCampaigns();
    this.loadRequests();
  }

  loadCampaigns(): void {
    // 1. Lấy tất cả các đợt để hiển thị tên và dropdown bộ lọc
    this.campaignService.getCampaignOptions().subscribe({
      next: (res) => {
        this.campaigns = res || [];
      },
    });

    // 2. Lấy danh sách đợt đang ACTIVE để kiểm tra trạng thái hoạt động
    this.campaignService.getCampaignOptions('ACTIVE').subscribe({
      next: (res) => {
        const activeList = res || [];
        this.activeCampaignIds = new Set(activeList.map((c: any) => Number(c.id)));
        this.activeCampaignsLoaded = true;
      },
      error: () => {
        this.activeCampaignsError = true;
      },
    });
  }

  isCampaignActive(campaignId: number): boolean {
    return this.activeCampaignsLoaded && this.activeCampaignIds.has(Number(campaignId));
  }

  getCampaignName(campaignId?: number): string {
    if (!campaignId) return 'Chưa gán';
    const camp = this.campaigns.find((c) => Number(c.id) === Number(campaignId));
    return camp ? camp.name || camp.code || `Đợt ${campaignId}` : `Đợt ${campaignId}`;
  }

  loadRequests(): void {
    this.isLoading = true;
    this.loadError = false;
    forkJoin({
      students: this.studentCampaignService.getMyAssignedStudents(),
      logs: this.weeklyLogService.getPending(),
      reports: this.finalReportService.getPending(),
    }).subscribe({
      next: ({ students: res, logs, reports }) => {
        const allStudents = Array.isArray(res) ? res : res.data || res.payload || [];
        this.requests = allStudents.filter(
          (s: StudentCampaignResponse) => hasPendingDatnInfo(s) || hasPendingDatnPlan(s)
        );
        this.requests.push(
          ...logs.map((entry) => ({
            id: entry.student_campaign_id,
            student_code: entry.student_code,
            full_name: entry.full_name,
            class_name: entry.class_name,
            campaign_id: entry.campaign_id,
            department_id: entry.department_id,
            status: '',
            datn_info: { thesis_title: entry.thesis_title || '' },
            weekly_log: entry.weekly_log,
          }))
        );
        this.requests.push(
          ...reports.map((entry) => ({
            id: entry.student_campaign_id,
            student_code: entry.student_code,
            full_name: entry.full_name,
            class_name: entry.class_name,
            campaign_id: entry.campaign_id,
            department_id: entry.department_id,
            status: '',
            datn_info: { thesis_title: entry.thesis_title || '' },
            report_submission: entry.submission,
          }))
        );
        this.applyFilters();
        this.isLoading = false;
      },
      error: () => {
        this.loadError = true;
        this.isLoading = false;
      },
    });
  }

  applyFilters(): void {
    let result = [...this.requests];
    if (this.filterType !== 'ALL')
      result = result.filter((r) => this.getRequestType(r) === this.filterType);

    if (this.selectedCampaignId !== null) {
      result = result.filter((r) => Number(r.campaign_id) === Number(this.selectedCampaignId));
    }

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase().trim();
      result = result.filter(
        (r) =>
          (r.full_name && r.full_name.toLowerCase().includes(query)) ||
          (r.student_code && r.student_code.toLowerCase().includes(query)) ||
          (r.class_name && r.class_name.toLowerCase().includes(query)) ||
          (r.weekly_log?.content && r.weekly_log.content.toLowerCase().includes(query)) ||
          (r.datn_info?.thesis_title && r.datn_info.thesis_title.toLowerCase().includes(query))
      );
    }

    this.filteredRequests = result;
  }

  openRequest(request: ApprovalRequest): void {
    if (this.requestModal) return;
    if (request.report_submission) {
      this.router.navigate(['/teacher/report-reviews'], {
        queryParams: { submission_id: request.report_submission.id },
      });
      return;
    }
    const modal = this.modalService.create<
      ApprovalRequestsViewComponent,
      ApprovalRequestsViewData,
      ModalResult<ApprovalRequestsRefresh>
    >({
      nzTitle: '',
      nzContent: ApprovalRequestsViewComponent,
      nzData: {
        request,
        requestType: this.getRequestType(request),
        campaignName: this.getCampaignName(request.campaign_id),
        activeCampaignIds: this.activeCampaignIds,
        activeCampaignsLoaded: this.activeCampaignsLoaded,
        activeCampaignsError: this.activeCampaignsError,
      },
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzBodyStyle: { padding: '0' },
      nzWidth: 672,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzOnCancel: (instance) => {
        if (!instance.isProcessing) instance.closeModal();
        return false;
      },
    });
    this.requestModal = modal;
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.requestModal = undefined;
      if (result?.Success || result?.data?.reload) this.loadRequests();
    });
  }

  getRequestType(req: ApprovalRequest): RequestType {
    return req.report_submission
      ? 'FINAL_REPORT'
      : req.weekly_log
        ? 'WEEKLY_LOG'
        : hasPendingDatnInfo(req)
          ? 'DATN'
          : 'PLAN';
  }

  getRequestLabel(req: ApprovalRequest): string {
    if (req.report_submission) return `Báo cáo ĐATN — Lần ${req.report_submission.revision}`;
    return req.weekly_log
      ? `Nhật ký ĐATN-02 — Tuần ${req.weekly_log.week_number}`
      : this.isPlanRequest(req)
        ? 'Kế hoạch thực hiện ĐATN'
        : 'ĐATN-01 (Nhiệm vụ ĐATN)';
  }

  isPlanRequest(req: ApprovalRequest): boolean {
    if (req.weekly_log || req.report_submission) return false;
    return !hasPendingDatnInfo(req) && hasPendingDatnPlan(req);
  }

  closeModal(): void {
    this.requestModal?.getContentComponent().closeModal();
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
    this.requestModal?.destroy();
  }
}
