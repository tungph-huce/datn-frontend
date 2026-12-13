import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { StudentCampaignService } from '../../../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../../../core/services/weekly-log.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ApprovalRequest, RequestType } from '../approval-requests.models';

export interface ApprovalRequestsViewData {
  request: ApprovalRequest;
  requestType: RequestType;
  campaignName: string;
  activeCampaignIds: Set<number>;
  activeCampaignsLoaded: boolean;
  activeCampaignsError: boolean;
}

export interface ApprovalRequestsRefresh {
  reload: boolean;
}

@Component({
  standalone: false,
  selector: 'app-approval-requests-view',
  templateUrl: './approval-requests-view.component.html',
  styleUrls: ['./approval-requests-view.component.scss'],
})
export class ApprovalRequestsViewComponent implements OnInit, OnDestroy {
  selectedRequest: ApprovalRequest;
  requestType: RequestType;
  campaignName: string;
  activeCampaignIds: Set<number>;
  activeCampaignsLoaded: boolean;
  activeCampaignsError: boolean;
  supervisorComment = '';
  isProcessing = false;
  isExporting = false;
  private destroyed$ = new Subject<void>();

  constructor(
    private studentCampaignService: StudentCampaignService,
    private weeklyLogService: WeeklyLogService,
    private toastService: ToastService,
    @Inject(NZ_MODAL_DATA) data: ApprovalRequestsViewData,
    private modalRef: NzModalRef<
      ApprovalRequestsViewComponent,
      ModalResult<ApprovalRequestsRefresh>
    >
  ) {
    this.selectedRequest = data.request;
    this.requestType = data.requestType;
    this.campaignName = data.campaignName;
    this.activeCampaignIds = data.activeCampaignIds;
    this.activeCampaignsLoaded = data.activeCampaignsLoaded;
    this.activeCampaignsError = data.activeCampaignsError;
  }

  ngOnInit(): void {
    this.supervisorComment = this.selectedRequest.weekly_log?.supervisor_comment || '';
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
  }

  isCampaignActive(campaignId: number): boolean {
    return this.activeCampaignsLoaded && this.activeCampaignIds.has(Number(campaignId));
  }

  closeModal(): void {
    if (!this.isProcessing) this.modalRef.destroy();
  }

  approve() {
    if (
      !this.selectedRequest ||
      !this.requestType ||
      this.isProcessing ||
      !this.isCampaignActive(this.selectedRequest.campaign_id)
    )
      return;
    if (this.requestType === 'FINAL_REPORT') return;

    this.isProcessing = true;
    const selected = this.selectedRequest;
    const type = this.requestType;
    const approval =
      type === 'WEEKLY_LOG' && selected.weekly_log
        ? selected.weekly_log.revision == null
          ? this.weeklyLogService.approveWeeklyLog(
              selected.weekly_log.id,
              this.supervisorComment.trim()
            )
          : this.weeklyLogService.approveWeeklyLog(
              selected.weekly_log.id,
              this.supervisorComment.trim(),
              selected.weekly_log.revision
            )
        : type === 'PLAN'
          ? this.studentCampaignService.approveDatnPlan(this.selectedRequest.id)
          : this.studentCampaignService.approveDatnInfo(this.selectedRequest.id);
    approval.pipe(takeUntil(this.destroyed$)).subscribe({
      next: () => {
        this.toastService.success(
          type === 'WEEKLY_LOG'
            ? 'Đã xác nhận nhật ký tuần ' + selected.weekly_log!.week_number
            : type === 'PLAN'
              ? 'Đã duyệt kế hoạch thực hiện ĐATN thành công!'
              : 'Đã duyệt Nhiệm vụ ĐATN (ĐATN-01) thành công!'
        );
        this.isProcessing = false;

        this.modalRef.destroy({ Success: true });
      },
      error: (err) => {
        const msg = err.error?.message || err.message || 'Có lỗi xảy ra khi phê duyệt.';
        this.toastService.error(msg);
        this.isProcessing = false;
        if (type === 'WEEKLY_LOG' && err.status === 409) {
          this.modalRef.destroy({ Success: false, data: { reload: true } });
        }
      },
    });
  }

  exportWeeklyLog(): void {
    if (!this.selectedRequest || this.isExporting) return;
    const selected = this.selectedRequest;
    this.isExporting = true;
    this.weeklyLogService
      .exportDocx(selected.id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `DATN-02-${selected.student_code}.docx`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
          this.isExporting = false;
        },
        error: () => {
          this.isExporting = false;
          this.toastService.error('Không thể xuất Mẫu ĐATN-02.');
        },
      });
  }

  reject() {
    // Backend chưa hỗ trợ reject, tạm thời chỉ báo lỗi UI
    const msg = 'Tính năng từ chối đang được phát triển.';
    this.toastService.warning(msg);
  }
}
