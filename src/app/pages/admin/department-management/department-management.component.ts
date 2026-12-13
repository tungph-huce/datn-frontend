import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  DepartmentManagementFormComponent,
  DepartmentManagementFormData,
} from './department-management-form/department-management-form.component';
import {
  DepartmentTeacherFormComponent,
  DepartmentTeacherFormData,
} from './department-teacher-form/department-teacher-form.component';
import {
  DepartmentTeacherViewComponent,
  DepartmentTeacherViewData,
} from './department-teacher-view/department-teacher-view.component';
import { Subject, Subscription } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { DepartmentService } from '../../../core/services/department.service';
import {
  DepartmentResponse,
  PaginationRequest,
  UserResponse,
} from '../../../core/models/base.model';

@Component({
  standalone: false,
  selector: 'app-department-management',
  templateUrl: './department-management.component.html',
  styleUrls: ['./department-management.component.scss'],
})
export class DepartmentManagementComponent implements OnInit, OnDestroy {
  private readonly ownedModals = new Set<NzModalRef>();
  private readonly modalTeardown$ = new Subject<void>();
  isLoading = false;

  private facultyLoad?: Subscription;

  private subDepartmentLoad?: Subscription;

  private deleteRequest?: Subscription;

  faculties: DepartmentResponse[] = [];

  totalFaculties = 0;

  currentPage = 1;

  pageSize = 20;

  selectedFaculty: DepartmentResponse | null = null;

  subDepartments: DepartmentResponse[] = [];

  isLoadingSubs = false;

  deletingDepartment: DepartmentResponse | null = null;

  isDeleting = false;

  get deletingDepartmentLabel(): string {
    return this.deletingDepartment?.parent_id == null ? 'Khoa' : 'Bộ môn';
  }
  constructor(
    private toastService: ToastService,
    private departmentService: DepartmentService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}
  ngOnInit(): void {
    this.loadFaculties();
  }

  ngOnDestroy(): void {
    this.closeOwnedModals();
    this.modalTeardown$.complete();
    this.facultyLoad?.unsubscribe();
    this.subDepartmentLoad?.unsubscribe();
    this.deleteRequest?.unsubscribe();
  }

  loadFaculties(): void {
    this.facultyLoad?.unsubscribe();
    this.isLoading = true;
    const req: PaginationRequest = { page: this.currentPage, limit: this.pageSize };

    this.facultyLoad = this.departmentService.getDepartments(req).subscribe({
      next: (pagination) => {
        this.faculties = pagination.data || [];
        this.totalFaculties = pagination.total || 0;
        this.currentPage = pagination.current_page || 1;
        this.isLoading = false;

        if (this.selectedFaculty) {
          this.selectedFaculty =
            this.faculties.find((faculty) => faculty.id === this.selectedFaculty!.id) ||
            this.selectedFaculty;
        }

        // Auto-select first faculty if none selected
        if (!this.selectedFaculty && this.faculties.length > 0) {
          this.selectFaculty(this.faculties[0]);
        }
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Không thể tải danh sách khoa');
        this.isLoading = false;
      },
    });
  }

  selectFaculty(faculty: DepartmentResponse): void {
    this.selectedFaculty = faculty;
    this.loadSubDepartments(faculty.id);
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadFaculties();
  }

  loadSubDepartments(facultyId: number): void {
    this.subDepartmentLoad?.unsubscribe();
    this.isLoadingSubs = true;
    this.subDepartmentLoad = this.departmentService.getChildren(facultyId).subscribe({
      next: (res) => {
        this.subDepartments = Array.isArray(res) ? res : [];
        this.isLoadingSubs = false;
      },
      error: () => {
        this.subDepartments = [];
        this.isLoadingSubs = false;
      },
    });
  }
  openCreateFacultyModal(): void {
    this.openDepartmentForm(null, 'faculty');
  }
  openCreateSubModal(): void {
    if (!this.selectedFaculty) {
      this.showError('Vui lòng chọn Khoa trước khi thêm Bộ môn.');
      return;
    }
    this.openDepartmentForm(null, 'sub');
  }
  openEditModal(department: DepartmentResponse, type: 'faculty' | 'sub'): void {
    this.openDepartmentForm(department, type);
  }
  refreshAfterSave(): void {
    this.loadFaculties();
    if (this.selectedFaculty) {
      this.loadSubDepartments(this.selectedFaculty.id);
    }
  }

  openDeleteModal(department: DepartmentResponse): void {
    if (!this.isDeleting) this.deletingDepartment = department;
  }

  closeDeleteModal(): void {
    if (!this.isDeleting) this.deletingDepartment = null;
  }

  deleteDepartment(): void {
    if (!this.deletingDepartment || this.isDeleting) return;
    const department = this.deletingDepartment;
    const label = this.deletingDepartmentLabel;
    this.isDeleting = true;
    this.deleteRequest = this.departmentService.delete(department.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.deletingDepartment = null;
        this.showSuccess(`Xóa ${label} thành công.`);

        if (department.parent_id == null) {
          if (this.selectedFaculty?.id === department.id) {
            this.subDepartmentLoad?.unsubscribe();
            this.selectedFaculty = null;
            this.subDepartments = [];
            this.isLoadingSubs = false;
          }
          if (
            this.faculties.length === 1 &&
            this.faculties[0].id === department.id &&
            this.currentPage > 1
          ) {
            this.currentPage--;
          }
        } else if (this.selectedFaculty?.id === department.parent_id) {
          this.loadSubDepartments(department.parent_id);
        }
        this.loadFaculties();
      },
      error: (err) => {
        this.isDeleting = false;
        this.showError(err?.message || `Không thể xóa ${label}. Vui lòng thử lại.`);
      },
    });
  }

  toggleFacultyStatus(dept: DepartmentResponse): void {
    this.departmentService.toggleStatus(dept.id).subscribe({
      next: () => {
        this.showSuccess('Đã cập nhật trạng thái.');
        this.loadFaculties();
      },
      error: (err) => this.showError(err?.message || 'Đổi trạng thái thất bại'),
    });
  }

  toggleSubStatus(dept: DepartmentResponse): void {
    this.departmentService.toggleStatus(dept.id).subscribe({
      next: () => {
        this.showSuccess('Đã cập nhật trạng thái.');
        if (this.selectedFaculty) {
          this.loadSubDepartments(this.selectedFaculty.id);
        }
      },
      error: (err) => this.showError(err?.message || 'Đổi trạng thái thất bại'),
    });
  }
  openAddTeacherModal(department: DepartmentResponse): void {
    const modal = this.modalService.create<
      DepartmentTeacherFormComponent,
      DepartmentTeacherFormData,
      ModalResult<UserResponse>
    >({
      nzTitle: '',
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzWidth: 672,
      nzContent: DepartmentTeacherFormComponent,
      nzData: { department },
      nzOnCancel: (instance) => (instance.isLoading ? false : undefined),
    });
    this.ownedModals.add(modal);
    modal.afterClose
      .pipe(
        takeUntil(this.modalTeardown$),
        finalize(() => this.ownedModals.delete(modal))
      )
      .subscribe((result) => {
        if (result?.Success) this.refreshAfterSave();
      });
  }
  openTeacherListModal(department: DepartmentResponse): void {
    const modal = this.modalService.create<
      DepartmentTeacherViewComponent,
      DepartmentTeacherViewData
    >({
      nzTitle: '',
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzWidth: 672,
      nzContent: DepartmentTeacherViewComponent,
      nzData: { department },
    });
    this.ownedModals.add(modal);
    modal.afterClose
      .pipe(
        takeUntil(this.modalTeardown$),
        finalize(() => this.ownedModals.delete(modal))
      )
      .subscribe();
  }

  getStatusLabel(status: string): string {
    return status === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng hoạt động';
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
  private openDepartmentForm(
    department: DepartmentResponse | null,
    modalType: 'faculty' | 'sub'
  ): void {
    const modal = this.modalService.create<
      DepartmentManagementFormComponent,
      DepartmentManagementFormData,
      ModalResult<DepartmentResponse>
    >({
      nzTitle: '',
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzWidth: 672,
      nzContent: DepartmentManagementFormComponent,
      nzData: { department, selectedFaculty: this.selectedFaculty, modalType },
      nzOnCancel: (instance) => (instance.isLoading ? false : undefined),
    });
    this.ownedModals.add(modal);
    modal.afterClose
      .pipe(
        takeUntil(this.modalTeardown$),
        finalize(() => this.ownedModals.delete(modal))
      )
      .subscribe((result) => {
        if (result?.Success) this.refreshAfterSave();
      });
  }
  private closeOwnedModals(): void {
    const modals = [...this.ownedModals];
    this.modalTeardown$.next();
    modals.forEach((modal) => modal.destroy());
    this.ownedModals.clear();
  }
}
