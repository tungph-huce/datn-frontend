import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  ManageStudentsViewComponent,
  ManageStudentsViewData,
} from './manage-students-view/manage-students-view.component';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { StudentCampaignResponse } from '../../../core/models/base.model';
import { CampaignService } from '../../../core/services/campaign.service';

@Component({
  standalone: false,
  selector: 'app-manage-students',
  templateUrl: './manage-students.component.html',
  styleUrls: ['./manage-students.component.scss'],
})
export class ManageStudentsComponent implements OnInit, OnDestroy {
  isLoading = true;
  students: StudentCampaignResponse[] = [];

  private studentModal?: NzModalRef<ManageStudentsViewComponent, ModalResult>;
  private destroyed$ = new Subject<void>();

  searchQuery = '';
  selectedStatus = '';
  selectedCampaignId: number | null = null;
  currentPage = 1;
  pageSize = 10;
  totalItems = 0;

  campaigns: any[] = [];
  filteredStudents: StudentCampaignResponse[] = [];
  paginatedStudents: StudentCampaignResponse[] = [];

  columns = [
    { key: 'STT', label: 'STT', width: '64px', align: 'center' },
    { key: 'student_code', label: 'Mã SV', width: '120px' },
    { key: 'full_name', label: 'Họ và tên' },
    { key: 'first_name', label: 'Tên', width: '110px' },
    { key: 'class_name', label: 'Lớp', width: '100px' },
    { key: 'thesis', label: 'Đề tài ĐATN' },
    { key: 'status', label: 'Trạng thái', width: '180px' },
    { key: 'actions', label: 'Hành động', align: 'center', width: '150px' },
  ];

  statusOptions = [
    { value: 'CHUAKHAIBAO', label: 'Chưa khai báo / Đợi duyệt ĐATN-01' },
    { value: 'DANGKY', label: 'Đang nộp/Duyệt kế hoạch' },
    { value: 'THUCHIEN', label: 'Đang thực hiện ĐATN' },
    { value: 'M1', label: 'Đã đánh giá mốc M1' },
    { value: 'M2', label: 'Đã đánh giá mốc M2' },
    { value: 'HOANTHANH', label: 'Hoàn thành' },
    { value: 'SUSPENDED', label: 'Tạm ngưng' },
  ];

  constructor(
    private studentCampaignService: StudentCampaignService,
    private campaignService: CampaignService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}

  ngOnInit(): void {
    this.loadCampaigns();
    this.loadMyStudents();
  }

  loadCampaigns(): void {
    this.campaignService.getCampaignOptions('ACTIVE').subscribe({
      next: (res) => {
        this.campaigns = res || [];
        this.applyFilters();
      },
    });
  }

  loadMyStudents(): void {
    this.isLoading = true;
    this.studentCampaignService.getMyGuidedStudents().subscribe({
      next: (res) => {
        const data = Array.isArray(res) ? res : res.data || res.payload || [];
        this.students = data.sort((a: StudentCampaignResponse, b: StudentCampaignResponse) =>
          this.compareStudentsByName(a, b)
        );
        this.applyFilters();
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  applyFilters(): void {
    let result = [...this.students];

    if (this.selectedCampaignId !== null) {
      result = result.filter((s) => Number(s.campaign_id) === Number(this.selectedCampaignId));
    } else if (this.campaigns.length > 0) {
      const activeCampaignIds = new Set(this.campaigns.map((c) => Number(c.id)));
      result = result.filter((s) => activeCampaignIds.has(Number(s.campaign_id)));
    }

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase().trim();
      result = result.filter(
        (s) =>
          (s.full_name && s.full_name.toLowerCase().includes(query)) ||
          this.getStudentFirstName(s).toLowerCase().includes(query) ||
          (s.student_code && s.student_code.toLowerCase().includes(query)) ||
          (s.class_name && s.class_name.toLowerCase().includes(query)) ||
          (s.datn_info?.thesis_title && s.datn_info.thesis_title.toLowerCase().includes(query))
      );
    }

    if (this.selectedStatus) {
      switch (this.selectedStatus) {
        case 'CHUAKHAIBAO':
          result = result.filter((s) => ['IMPORTED', 'DATN_DECLARED'].includes(s.status));
          break;
        case 'DANGKY':
          result = result.filter((s) => ['DATN_APPROVED'].includes(s.status));
          break;
        case 'THUCHIEN':
          result = result.filter((s) => ['IN_PROGRESS', 'DATN_APPROVED'].includes(s.status));
          break;
        case 'M1':
          result = result.filter((s) => s.status === 'M1_EVALUATED');
          break;
        case 'M2':
          result = result.filter((s) => s.status === 'M2_EVALUATED');
          break;
        case 'HOANTHANH':
          result = result.filter((s) => s.status === 'COMPLETED');
          break;
        case 'SUSPENDED':
          result = result.filter((s) => s.status === 'SUSPENDED');
          break;
      }
    }

    result = result.sort((a, b) => this.compareStudentsByName(a, b));

    this.filteredStudents = result;
    this.totalItems = result.length;

    const totalPages = Math.ceil(this.totalItems / this.pageSize) || 1;
    if (this.currentPage > totalPages) {
      this.currentPage = totalPages;
    }

    this.paginate();
  }

  isCampaignActive(campaignId: number): boolean {
    if (!campaignId) return true;
    if (this.campaigns.length > 0) {
      return this.campaigns.some((c) => Number(c.id) === Number(campaignId));
    }
    return true;
  }

  paginate(): void {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    this.paginatedStudents = this.filteredStudents.slice(startIndex, endIndex);
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.applyFilters();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.paginate();
  }

  getStudentFirstName(student: StudentCampaignResponse): string {
    if (student.first_name) return student.first_name;
    return this.splitFullName(student.full_name || '').firstName;
  }

  private getStudentLastName(student: StudentCampaignResponse): string {
    if (student.last_name) return student.last_name;
    return this.splitFullName(student.full_name || '').lastName;
  }

  private compareStudentsByName(a: StudentCampaignResponse, b: StudentCampaignResponse): number {
    const firstNameCompare = this.getStudentFirstName(a).localeCompare(
      this.getStudentFirstName(b),
      'vi',
      { sensitivity: 'base' }
    );
    if (firstNameCompare !== 0) return firstNameCompare;

    const lastNameCompare = this.getStudentLastName(a).localeCompare(
      this.getStudentLastName(b),
      'vi',
      { sensitivity: 'base' }
    );
    if (lastNameCompare !== 0) return lastNameCompare;

    return (a.student_code || '').localeCompare(b.student_code || '', 'vi', { numeric: true });
  }

  private splitFullName(fullName: string): { lastName: string; firstName: string } {
    const normalized = (fullName || '').trim().replace(/\s+/g, ' ');
    if (!normalized) return { lastName: '', firstName: '' };
    const lastSpace = normalized.lastIndexOf(' ');
    if (lastSpace < 0) return { lastName: '', firstName: normalized };
    return {
      lastName: normalized.slice(0, lastSpace).trim(),
      firstName: normalized.slice(lastSpace + 1).trim(),
    };
  }

  openReviewModal(student: StudentCampaignResponse): void {
    if (this.studentModal) return;
    const modal = this.modalService.create<
      ManageStudentsViewComponent,
      ManageStudentsViewData,
      ModalResult
    >({
      nzTitle: '',
      nzContent: ManageStudentsViewComponent,
      nzData: { student, campaignActive: this.isCampaignActive(student.campaign_id) },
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
        if (!instance.isApproving) instance.closeModal();
        return false;
      },
    });
    this.studentModal = modal;
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.studentModal = undefined;
      if (result?.Success) this.loadMyStudents();
    });
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
    this.studentModal?.destroy();
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'IMPORTED':
        return 'bg-slate-100 text-slate-600';
      case 'DATN_DECLARED':
        return 'bg-amber-100 text-amber-700';
      case 'DATN_APPROVED':
        return 'bg-blue-100 text-blue-700';
      case 'IN_PROGRESS':
        return 'bg-emerald-100 text-[#008A5E] border border-emerald-200';
      case 'M1_EVALUATED':
        return 'bg-indigo-100 text-indigo-700';
      case 'M2_EVALUATED':
        return 'bg-cyan-100 text-cyan-700';
      case 'COMPLETED':
        return 'bg-green-100 text-green-700';
      case 'SUSPENDED':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'IMPORTED':
        return 'Chưa kê khai';
      case 'DATN_DECLARED':
        return 'Chờ duyệt ĐATN-01';
      case 'DATN_APPROVED':
        return 'Đã duyệt ĐATN-01';
      case 'IN_PROGRESS':
        return 'Đang thực hiện ĐATN';
      case 'M1_EVALUATED':
        return 'Đã đánh giá M1';
      case 'M2_EVALUATED':
        return 'Đã đánh giá M2';
      case 'COMPLETED':
        return 'Hoàn thành';
      case 'SUSPENDED':
        return 'Tạm ngưng';
      default:
        return status;
    }
  }
}
