import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { Subject, takeUntil } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentService } from '../../../core/services/department.service';
import { ToastService } from '../../../core/services/toast.service';
import { DepartmentResponse } from '../../../core/models/base.model';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  MajorManagementFormComponent,
  MajorManagementFormData,
} from './major-management-form/major-management-form.component';

export interface MajorRow {
  id: number;
  department_id: number;
  code: string;
  name: string;
}

@Component({
  standalone: false,
  selector: 'app-major-management',
  templateUrl: './major-management.component.html',
  styleUrls: ['./major-management.component.scss'],
})
export class MajorManagementComponent implements OnInit, OnDestroy {
  private readonly destroyed = new Subject<void>();
  private readonly ownedModals = new Set<NzModalRef>();
  isLoading = false;
  noDepartment = false;

  // --- Bảng trái: danh sách bộ môn (chỉ xem) ---
  departments: DepartmentResponse[] = [];
  selectedDepartment: DepartmentResponse | null = null;

  // --- Bảng phải: danh sách ngành của bộ môn đang chọn ---
  majors: MajorRow[] = [];
  isLoadingMajors = false;

  openCreateModal(): void {
    if (!this.selectedDepartment) {
      this.toast.error('Vui lòng chọn Bộ môn trước khi thêm Ngành.');
      return;
    }
    this.openForm(null);
  }

  openEditModal(major: MajorRow): void {
    this.openForm(major);
  }

  private openForm(major: MajorRow | null): void {
    if (!this.selectedDepartment) return;
    const modal = this.modalService.create<
      MajorManagementFormComponent,
      MajorManagementFormData,
      ModalResult
    >({
      nzViewContainerRef: this.viewContainerRef,
      nzContent: MajorManagementFormComponent,
      nzData: { selectedDepartment: this.selectedDepartment, major },
      nzTitle: '',
      nzFooter: null,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
      nzOnCancel: (component) => (component.isSaving ? false : undefined),
    });
    this.ownedModals.add(modal);
    modal.afterClose.pipe(takeUntil(this.destroyed)).subscribe((result) => {
      this.ownedModals.delete(modal);
      if (result?.Success) this.loadMajors();
    });
  }

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private departmentService: DepartmentService,
    private toast: ToastService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}

  ngOnInit(): void {
    const departmentId = this.auth.getCurrentUser()?.departmentId ?? null;
    if (!departmentId) {
      this.noDepartment = true;
      return;
    }
    this.isLoading = true;
    this.departmentService.getById(departmentId).subscribe({
      next: (own) => {
        this.departments = [own];
        this.departmentService.getChildren(own.id).subscribe({
          next: (children) => {
            this.departments.push(...(Array.isArray(children) ? children : []));
            this.finishInit();
          },
          error: () => this.finishInit(),
        });
      },
      error: (err) => {
        this.toast.error(err?.message || 'Không thể tải danh sách bộ môn.');
        this.isLoading = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
    this.ownedModals.forEach((modal) => modal.destroy());
    this.ownedModals.clear();
  }

  private finishInit(): void {
    this.isLoading = false;
    if (this.departments.length > 0) {
      this.selectDepartment(this.departments[0]);
    }
  }

  // ==================== BỘ MÔN (BẢNG TRÁI) ====================

  selectDepartment(dept: DepartmentResponse): void {
    this.selectedDepartment = dept;
    this.loadMajors();
  }

  // ==================== NGÀNH (BẢNG PHẢI) ====================

  loadMajors(): void {
    if (!this.selectedDepartment) return;
    this.isLoadingMajors = true;
    this.api
      .get<MajorRow[]>(`/base/academic/majors?department_id=${this.selectedDepartment.id}`)
      .subscribe({
        next: (rows) => {
          this.majors = Array.isArray(rows) ? rows : [];
          this.isLoadingMajors = false;
        },
        error: (err) => {
          this.majors = [];
          this.isLoadingMajors = false;
          this.toast.error(err?.message || 'Không tải được danh sách ngành.');
        },
      });
  }
}
