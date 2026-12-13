import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { Subscription } from 'rxjs';
import { CampaignResponse } from '../../../../core/models/base.model';
import {
  CampaignService,
  CampaignRequest,
  CampaignTimelinePreviewResponse,
} from '../../../../core/services/campaign.service';
import { ToastService } from '../../../../core/services/toast.service';
import { campaignAcademicYears, CAMPAIGN_SEMESTERS } from '../campaign-management.options';
import { ModalResult } from '../../../../core/models/modal-result.model';

export interface CampaignFormData {
  id: number | null;
  isCreated: boolean;
}

@Component({
  standalone: false,
  selector: 'app-campaign-management-form',
  templateUrl: './campaign-management-form.component.html',
  styleUrls: ['./campaign-management-form.component.scss'],
})
export class CampaignManagementFormComponent implements OnInit, OnDestroy {
  isLoading = false;
  loadError = false;
  private campaignSubscription?: Subscription;
  isSaving = false;
  academicYears = campaignAcademicYears();
  semesters = CAMPAIGN_SEMESTERS;
  // Modal form state
  isEditMode = false;
  editingId: number | null = null;
  formCode = '';
  formName = '';
  formAcademicYear = '';
  formSemester: number | null = null;
  formDescription = '';
  formWeekCount = 10;
  formStartDate = '';
  formEndDate = '';

  // Detailed timeline form state
  formM1StartDate = '';
  formM1Deadline = '';
  formM2StartDate = '';
  formM2Deadline = '';
  formM3StartDate = '';
  formM3Deadline = '';
  formAutoGenerateTimeline = true;
  isTimelineExpanded = false;
  isTimelinePreviewLoading = false;
  private timelineEditedManually = false;
  private isApplyingTimelinePreview = false;
  private timelinePreviewSubscription?: Subscription;

  constructor(
    private toastService: ToastService,
    private campaignService: CampaignService,
    @Inject(NZ_MODAL_DATA) readonly data: CampaignFormData,
    private modalRef: NzModalRef<CampaignManagementFormComponent, ModalResult<CampaignResponse>>
  ) {}

  ngOnInit(): void {
    this.resetForm();
    if (!this.data.isCreated && this.data.id !== null) this.loadCampaign();
  }

  loadCampaign(): void {
    if (this.data.id === null) return;
    this.campaignSubscription?.unsubscribe();
    this.isEditMode = true;
    this.editingId = this.data.id;
    this.isLoading = true;
    this.loadError = false;
    this.campaignSubscription = this.campaignService.getById(this.data.id).subscribe({
      next: (campaign) => {
        this.populateForm(campaign);
        this.isLoading = false;
      },
      error: (error) => {
        this.isLoading = false;
        this.loadError = true;
        this.toastService.error(error?.message || 'Không thể tải thông tin đợt ĐATN');
      },
    });
  }

  ngOnDestroy(): void {
    this.campaignSubscription?.unsubscribe();
    this.cancelTimelinePreview();
  }

  private populateForm(campaign: CampaignResponse): void {
    this.cancelTimelinePreview();
    this.isTimelineExpanded = false;
    this.isEditMode = true;
    this.editingId = campaign.id;
    this.formAutoGenerateTimeline = false;
    this.timelineEditedManually = true;
    this.formCode = campaign.code || '';
    this.formName = campaign.name || '';
    this.formAcademicYear = campaign.academic_year || '';
    this.formSemester = campaign.semester;
    this.formDescription = campaign.description || '';
    // Backend trả "yyyy-MM-dd HH:mm:ss", input[date] cần "yyyy-MM-dd"
    this.formStartDate = campaign.start_date ? campaign.start_date.substring(0, 10) : '';
    this.formEndDate = campaign.end_date ? campaign.end_date.substring(0, 10) : '';
    this.formWeekCount = campaign.week_count || 10;

    this.formM1StartDate = campaign.m1_start_date ? campaign.m1_start_date.substring(0, 10) : '';
    this.formM1Deadline = campaign.m1_deadline ? campaign.m1_deadline.substring(0, 10) : '';
    this.formM2StartDate = campaign.m2_start_date ? campaign.m2_start_date.substring(0, 10) : '';
    this.formM2Deadline = campaign.m2_deadline ? campaign.m2_deadline.substring(0, 10) : '';
    this.formM3StartDate = this.toDateInput(campaign.m3_start_date);
    this.formM3Deadline = this.toDateInput(campaign.m3_deadline);
  }

  closeModal(): void {
    if (this.isSaving) return;
    this.cancelTimelinePreview();
    this.modalRef.destroy();
  }

  resetForm(): void {
    this.cancelTimelinePreview();
    this.formCode = '';
    this.formName = '';
    this.formAcademicYear = this.academicYears[0] || '';
    this.formSemester = 1;
    this.formDescription = '';
    this.formStartDate = '';
    this.formEndDate = '';
    this.formWeekCount = 10;

    this.formM1StartDate = '';
    this.formM1Deadline = '';
    this.formM2StartDate = '';
    this.formM2Deadline = '';
    this.formM3StartDate = '';
    this.formM3Deadline = '';
    this.formAutoGenerateTimeline = true;
    this.isTimelineExpanded = false;
    this.timelineEditedManually = false;
    this.isTimelinePreviewLoading = false;
  }

  onCampaignDateChange(): void {
    this.cancelTimelinePreview();
    this.formEndDate = this.calculateEndDate();
    if (this.formAutoGenerateTimeline && !this.timelineEditedManually) {
      this.formM1StartDate = '';
      this.formM1Deadline = '';
      this.formM2StartDate = '';
      this.formM2Deadline = '';
      this.formM3StartDate = '';
      this.formM3Deadline = '';
      if (this.formEndDate) {
        this.fillTimelineFromDates(false);
      }
    }
  }

  private calculateEndDate(): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.formStartDate)) {
      return '';
    }
    const endDate = new Date(`${this.formStartDate}T00:00:00Z`);
    if (Number.isNaN(endDate.getTime())) {
      return '';
    }
    // Include the start date, matching the backend's final day of week 10/15.
    endDate.setUTCDate(endDate.getUTCDate() + this.formWeekCount * 7 - 1);
    return endDate.toISOString().substring(0, 10);
  }

  private cancelTimelinePreview(): void {
    this.timelinePreviewSubscription?.unsubscribe();
    this.isTimelinePreviewLoading = false;
  }

  onAutoGenerateTimelineChange(): void {
    this.cancelTimelinePreview();
    if (this.formAutoGenerateTimeline) {
      this.timelineEditedManually = false;
      this.fillTimelineFromDates(true);
    }
  }

  markTimelineEdited(): void {
    if (this.isApplyingTimelinePreview) {
      return;
    }
    this.cancelTimelinePreview();
    this.timelineEditedManually = true;
    this.formAutoGenerateTimeline = false;
  }

  fillTimelineFromDates(showError: boolean = true): void {
    this.cancelTimelinePreview();
    if (!this.formStartDate || !this.formEndDate) {
      if (showError) {
        this.toastService.error('Vui lòng chọn ngày bắt đầu và ngày kết thúc trước');
      }
      return;
    }
    if (this.formStartDate >= this.formEndDate) {
      if (showError) {
        this.toastService.error('Ngày kết thúc phải sau ngày bắt đầu');
      }
      return;
    }
    if (!this.isAtLeastOneMonthRange(this.formStartDate, this.formEndDate)) {
      if (showError) {
        this.toastService.error('Thời gian đợt ĐATN phải tối thiểu 1 tháng');
      }
      return;
    }

    this.isTimelinePreviewLoading = true;
    this.timelinePreviewSubscription = this.campaignService
      .previewTimeline({
        start_date: this.formStartDate + 'T00:00:00',
        end_date: this.formEndDate + 'T23:59:59',
        week_count: this.formWeekCount,
      })
      .subscribe({
        next: (timeline) => {
          this.applyTimelinePreview(timeline);
          this.isTimelinePreviewLoading = false;
          if (showError) {
            this.toastService.success('Đã tự động chia timeline các mốc M1, M2 theo tuần');
          }
        },
        error: (err) => {
          this.isTimelinePreviewLoading = false;
          if (showError) {
            this.toastService.error(err?.message || 'Không thể tự động chia timeline');
          }
        },
      });
  }

  private applyTimelinePreview(timeline: CampaignTimelinePreviewResponse): void {
    this.isApplyingTimelinePreview = true;
    this.formM1StartDate = this.toDateInput(timeline.m1_start_date);
    this.formM1Deadline = this.toDateInput(timeline.m1_deadline);
    this.formM2StartDate = this.toDateInput(timeline.m2_start_date);
    this.formM2Deadline = this.toDateInput(timeline.m2_deadline);
    this.formM3StartDate = this.toDateInput(timeline.m3_start_date);
    this.formM3Deadline = this.toDateInput(timeline.m3_deadline);
    this.isApplyingTimelinePreview = false;
  }

  private toDateInput(value?: string | null): string {
    return value ? value.substring(0, 10) : '';
  }

  private isAtLeastOneMonthRange(startDate: string, endDate: string): boolean {
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T23:59:59`);
    const minimumEnd = new Date(start);
    minimumEnd.setMonth(minimumEnd.getMonth() + 1);
    return end >= minimumEnd;
  }

  saveCampaign(): void {
    if (this.isSaving || this.isLoading || this.loadError) return;
    // Validate
    if (!this.formName.trim()) {
      this.toastService.error('Vui lòng nhập tên đợt ĐATN');
      return;
    }
    if (!this.formStartDate) {
      this.toastService.error('Vui lòng chọn ngày bắt đầu');
      return;
    }
    if (!this.formEndDate) {
      this.toastService.error('Vui lòng chọn ngày kết thúc');
      return;
    }
    if (this.formStartDate >= this.formEndDate) {
      this.toastService.error('Ngày kết thúc phải sau ngày bắt đầu');
      return;
    }
    if (!this.isAtLeastOneMonthRange(this.formStartDate, this.formEndDate)) {
      this.toastService.error('Thời gian đợt ĐATN phải tối thiểu 1 tháng');
      return;
    }
    const request: CampaignRequest = {
      code: this.formCode.trim() || undefined,
      name: this.formName.trim(),
      academic_year: this.formAcademicYear || undefined,
      semester: this.formSemester,
      description: this.formDescription.trim() || undefined,
      start_date: this.formStartDate + 'T00:00:00',
      end_date: this.formEndDate + 'T23:59:59',
      week_count: this.formWeekCount,
      m1_start_date: this.formM1StartDate ? this.formM1StartDate + 'T00:00:00' : undefined,
      m1_deadline: this.formM1Deadline ? this.formM1Deadline + 'T23:59:59' : undefined,
      m2_start_date: this.formM2StartDate ? this.formM2StartDate + 'T00:00:00' : undefined,
      m2_deadline: this.formM2Deadline ? this.formM2Deadline + 'T23:59:59' : undefined,
      m3_start_date: this.formM3StartDate ? this.formM3StartDate + 'T00:00:00' : undefined,
      m3_deadline: this.formM3Deadline ? this.formM3Deadline + 'T23:59:59' : undefined,
    };

    this.isSaving = true;

    if (this.isEditMode && this.editingId) {
      this.campaignService.update(this.editingId, request).subscribe({
        next: (campaign) => {
          this.isSaving = false;
          this.modalRef.destroy({ Success: true, data: campaign });
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Cập nhật thất bại');
          this.isSaving = false;
        },
      });
    } else {
      this.campaignService.create(request).subscribe({
        next: (campaign) => {
          this.isSaving = false;
          this.modalRef.destroy({ Success: true, data: campaign });
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Tạo mới thất bại');
          this.isSaving = false;
        },
      });
    }
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '—';
    const parts = dateStr.substring(0, 10).split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
}
