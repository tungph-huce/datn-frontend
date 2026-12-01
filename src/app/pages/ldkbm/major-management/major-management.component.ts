import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentService } from '../../../core/services/department.service';
import { ToastService } from '../../../core/services/toast.service';
import { DepartmentResponse } from '../../../core/models/base.model';

export interface MajorRow {
  id: number;
  department_id: number;
  code: string;
  name: string;
}

@Component({
  selector: 'app-major-management',
  templateUrl: './major-management.component.html',
  styleUrls: ['./major-management.component.scss']
})
export class MajorManagementComponent implements OnInit {
  isLoading = false;
  noDepartment = false;

  // --- Bảng trái: danh sách bộ môn (chỉ xem) ---
  departments: DepartmentResponse[] = [];
  selectedDepartment: DepartmentResponse | null = null;

  // --- Bảng phải: danh sách ngành của bộ môn đang chọn ---
  majors: MajorRow[] = [];
  isLoadingMajors = false;

  // --- Modal thêm / sửa ngành ---
  isModalOpen = false;
  isEditMode = false;
  isSaving = false;
  editingId: number | null = null;
  formCode = '';
  formName = '';

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private departmentService: DepartmentService,
    private toast: ToastService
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
          error: () => this.finishInit()
        });
      },
      error: (err) => {
        this.toast.error(err?.message || 'Không thể tải danh sách bộ môn.');
        this.isLoading = false;
      }
    });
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
    this.api.get<MajorRow[]>(`/base/academic/majors?department_id=${this.selectedDepartment.id}`).subscribe({
      next: (rows) => {
        this.majors = Array.isArray(rows) ? rows : [];
        this.isLoadingMajors = false;
      },
      error: (err) => {
        this.majors = [];
        this.isLoadingMajors = false;
        this.toast.error(err?.message || 'Không tải được danh sách ngành.');
      }
    });
  }

  // ==================== MODAL ====================

  openCreateModal(): void {
    if (!this.selectedDepartment) {
      this.toast.error('Vui lòng chọn Bộ môn trước khi thêm Ngành.');
      return;
    }
    this.isEditMode = false;
    this.editingId = null;
    this.formCode = '';
    this.formName = '';
    this.isModalOpen = true;
  }

  openEditModal(major: MajorRow): void {
    this.isEditMode = true;
    this.editingId = major.id;
    this.formCode = major.code || '';
    this.formName = major.name || '';
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
  }

  getModalTitle(): string {
    return this.isEditMode ? 'Chỉnh sửa Ngành' : 'Thêm Ngành mới';
  }

  saveMajor(): void {
    if (!this.selectedDepartment) return;
    const code = this.formCode.trim();
    const name = this.formName.trim();
    if (!code) {
      this.toast.error('Vui lòng nhập mã ngành');
      return;
    }
    if (!name) {
      this.toast.error('Vui lòng nhập tên ngành');
      return;
    }

    const body = { department_id: this.selectedDepartment.id, code, name };
    const request$ = this.isEditMode && this.editingId
      ? this.api.put<any>(`/base/academic/majors/${this.editingId}`, body)
      : this.api.post<any>('/base/academic/majors', body);

    this.isSaving = true;
    request$.subscribe({
      next: () => {
        this.isSaving = false;
        this.closeModal();
        this.toast.success(this.isEditMode ? 'Cập nhật ngành thành công.' : 'Thêm ngành thành công.');
        this.loadMajors();
      },
      error: (err) => {
        this.isSaving = false;
        this.toast.error(err?.message || (this.isEditMode ? 'Cập nhật ngành thất bại' : 'Thêm ngành thất bại'));
      }
    });
  }
}