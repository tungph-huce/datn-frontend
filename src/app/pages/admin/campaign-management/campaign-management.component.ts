import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { Subject, takeUntil } from 'rxjs';
import { ModalResult } from '../../../core/models/modal-result.model';
import { CampaignResponse, PaginationRequest } from '../../../core/models/base.model';
import { CampaignService } from '../../../core/services/campaign.service';
import { ToastService } from '../../../core/services/toast.service';
import { campaignAcademicYears, CAMPAIGN_SEMESTERS } from './campaign-management.options';
import {
  CampaignManagementFormComponent,
  CampaignFormData,
} from './campaign-management-form/campaign-management-form.component';
import { CampaignManagementUnlockFormComponent } from './campaign-management-unlock-form/campaign-management-unlock-form.component';

@Component({
  standalone: false,
  selector: 'app-campaign-management',
  templateUrl: './campaign-management.component.html',
  styleUrls: ['./campaign-management.component.scss'],
})
export class CampaignManagementComponent implements OnInit, OnDestroy {
  private readonly destroyed$ = new Subject<void>();
  private readonly modalRefs = new Set<NzModalRef>();
  isLoading = false;
  currentPage = 1;
  pageSize = 10;
  totalItems = 0;
  campaigns: CampaignResponse[] = [];
  academicYears = campaignAcademicYears();
  semesters = CAMPAIGN_SEMESTERS;
  searchQuery = '';
  selectedStatus = '';
  selectedAcademicYear = '';

  constructor(
    private toastService: ToastService,
    private campaignService: CampaignService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}

  ngOnInit(): void {
    this.loadCampaigns();
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
    this.modalRefs.forEach((modal) => modal.destroy());
    this.modalRefs.clear();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadCampaigns();
  }

  loadCampaigns(): void {
    this.isLoading = true;
    const request: PaginationRequest = {
      page: this.currentPage,
      limit: this.pageSize,
      searchText: this.searchQuery ? this.searchQuery.trim() : undefined,
    };

    this.campaignService
      .getCampaigns(
        request,
        this.selectedStatus || undefined,
        this.selectedAcademicYear || undefined
      )
      .subscribe({
        next: (pagination) => {
          this.campaigns = pagination.data || [];
          this.totalItems = pagination.total || 0;
          this.currentPage = pagination.current_page || 1;
          this.isLoading = false;
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Không thể tải danh sách đợt ĐATN');
          this.isLoading = false;
        },
      });
  }

  onAddOrUpdate(id: number | null = null, isCreated = id === null): void {
    if (this.modalRefs.size) return;
    const modal = this.modalService.create<
      CampaignManagementFormComponent,
      CampaignFormData,
      ModalResult<CampaignResponse>
    >({
      nzTitle: '',
      nzContent: CampaignManagementFormComponent,
      nzViewContainerRef: this.viewContainerRef,
      nzData: { id, isCreated },
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzOnCancel: (form) => {
        form.closeModal();
        return false;
      },
    });
    this.modalRefs.add(modal);
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.modalRefs.delete(modal);
      if (result?.Success) this.loadCampaigns();
    });
  }

  openUnlockModal(campaign: CampaignResponse): void {
    if (this.modalRefs.size) return;
    const modal = this.modalService.create<
      CampaignManagementUnlockFormComponent,
      CampaignResponse,
      ModalResult
    >({
      nzTitle: '',
      nzContent: CampaignManagementUnlockFormComponent,
      nzViewContainerRef: this.viewContainerRef,
      nzData: campaign,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzOnCancel: (form) => {
        form.closeUnlockModal();
        return false;
      },
    });
    this.modalRefs.add(modal);
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.modalRefs.delete(modal);
      if (result?.Success) this.loadCampaigns();
    });
  }

  toggleStatus(campaign: CampaignResponse): void {
    this.campaignService.toggleStatus(campaign.id).subscribe({
      next: () => {
        this.loadCampaigns();
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Đổi trạng thái thất bại');
      },
    });
  }

  deleteCampaign(campaign: CampaignResponse): void {
    if ((campaign.student_count || 0) > 0) {
      this.toastService.error('Chỉ được xóa đợt ĐATN khi chưa có sinh viên nào trong đợt.');
      return;
    }
    const confirmed = window.confirm(
      `Xóa đợt ĐATN "${campaign.name}"? Thao tác này không thể hoàn tác.`
    );
    if (!confirmed) {
      return;
    }

    this.campaignService.delete(campaign.id).subscribe({
      next: () => {
        this.toastService.success('Đã xóa đợt ĐATN');
        this.loadCampaigns();
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Xóa đợt ĐATN thất bại');
      },
    });
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadCampaigns();
  }

  // ── Helpers ───────────────────────────────────

  formatDate(dateStr: string): string {
    if (!dateStr) return '—';
    const parts = dateStr.substring(0, 10).split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  getStatusLabel(status: string): string {
    return status === 'ACTIVE' ? 'Đang hoạt động' : 'Kết thúc';
  }

  getSemesterLabel(semester: number | null): string {
    if (!semester) return '—';
    const found = this.semesters.find((s) => s.value === semester);
    return found ? found.label : `HK${semester}`;
  }
}
