import { Component, Inject, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { DepartmentResponse } from '../../../../core/models/base.model';
import { ToastService } from '../../../../core/services/toast.service';
import { DepartmentService, DepartmentRequest } from '../../../../core/services/department.service';

export interface DepartmentManagementFormData {
  department: DepartmentResponse | null;
  selectedFaculty: DepartmentResponse | null;
  modalType: 'faculty' | 'sub';
}

@Component({
  standalone: false,
  selector: 'app-department-management-form',
  templateUrl: './department-management-form.component.html',
  styleUrls: ['./department-management-form.component.scss'],
})
export class DepartmentManagementFormComponent implements OnInit {
  department: DepartmentResponse | null;
  selectedFaculty: DepartmentResponse | null;
  modalType: 'faculty' | 'sub';
  isLoading = false;
  isEditMode = false;

  editingId: number | null = null;

  formCode = '';

  formName = '';
  constructor(
    private toastService: ToastService,
    private departmentService: DepartmentService,
    @Inject(NZ_MODAL_DATA) data: DepartmentManagementFormData,
    private modalRef: NzModalRef<DepartmentManagementFormComponent, ModalResult<DepartmentResponse>>
  ) {
    this.department = data.department;
    this.selectedFaculty = data.selectedFaculty;
    this.modalType = data.modalType;
  }
  ngOnInit(): void {
    this.isEditMode = !!this.department;
    this.editingId = this.department?.id ?? null;
    this.formCode = this.department?.code || '';
    this.formName = this.department?.name || '';
  }
  closeModal(): void {
    if (!this.isLoading) this.modalRef.destroy();
  }
  showSuccess(message: string): void {
    this.toastService.success(message);
  }
  getModalTitle(): string {
    if (this.isEditMode) {
      return this.modalType === 'faculty' ? 'Chỉnh sửa Khoa' : 'Chỉnh sửa Bộ môn';
    }
    return this.modalType === 'faculty' ? 'Thêm Khoa mới' : 'Thêm Bộ môn';
  }

  saveDepartment(): void {
    if (this.isLoading) return;
    if (!this.formCode.trim()) {
      this.toastService.error('Vui lòng nhập mã');
      return;
    }
    if (!this.formName.trim()) {
      this.toastService.error('Vui lòng nhập tên');
      return;
    }

    const request: DepartmentRequest = {
      parent_id: this.modalType === 'sub' ? this.selectedFaculty!.id : null,
      code: this.formCode.trim(),
      name: this.formName.trim(),
    };

    this.isLoading = true;

    if (this.isEditMode && this.editingId) {
      this.departmentService.update(this.editingId, request).subscribe({
        next: (department) => {
          this.isLoading = false;
          this.showSuccess('Cập nhật thành công.');
          this.modalRef.destroy({ Success: true, data: department });
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Cập nhật thất bại');
          this.isLoading = false;
        },
      });
    } else {
      this.departmentService.create(request).subscribe({
        next: (department) => {
          this.isLoading = false;
          this.showSuccess(
            this.modalType === 'faculty' ? 'Tạo Khoa thành công.' : 'Tạo Bộ môn thành công.'
          );
          this.modalRef.destroy({ Success: true, data: department });
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Tạo mới thất bại');
          this.isLoading = false;
        },
      });
    }
  }
}
