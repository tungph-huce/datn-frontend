import { Component, Inject, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ApiService } from '../../../../core/services/api.service';
import { ToastService } from '../../../../core/services/toast.service';
import { DepartmentResponse } from '../../../../core/models/base.model';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { MajorRow } from '../major-management.component';

export interface MajorManagementFormData {
  selectedDepartment: DepartmentResponse;
  major?: MajorRow | null;
}

@Component({
  standalone: false,
  selector: 'app-major-management-form',
  templateUrl: './major-management-form.component.html',
  styleUrls: ['./major-management-form.component.scss'],
})
export class MajorManagementFormComponent implements OnInit {
  readonly selectedDepartment: DepartmentResponse;
  readonly major: MajorRow | null;
  isEditMode = false;
  isSaving = false;
  editingId: number | null = null;
  formCode = '';
  formName = '';
  constructor(
    @Inject(NZ_MODAL_DATA) data: MajorManagementFormData,
    private modal: NzModalRef<MajorManagementFormComponent, ModalResult>,
    private api: ApiService,
    private toast: ToastService
  ) {
    this.selectedDepartment = data.selectedDepartment;
    this.major = data.major ?? null;
  }
  ngOnInit(): void {
    this.isEditMode = !!this.major;
    this.editingId = this.major?.id ?? null;
    this.formCode = this.major?.code || '';
    this.formName = this.major?.name || '';
  }

  getModalTitle(): string {
    return this.isEditMode ? 'Chỉnh sửa Ngành' : 'Thêm Ngành mới';
  }

  closeModal(): void {
    if (!this.isSaving) this.modal.destroy();
  }

  saveMajor(): void {
    if (!this.selectedDepartment || this.isSaving) return;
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
    const request$ =
      this.isEditMode && this.editingId
        ? this.api.put<any>(`/base/academic/majors/${this.editingId}`, body)
        : this.api.post<any>('/base/academic/majors', body);

    this.isSaving = true;
    request$.subscribe({
      next: () => {
        this.isSaving = false;
        this.toast.success(
          this.isEditMode ? 'Cập nhật ngành thành công.' : 'Thêm ngành thành công.'
        );
        this.modal.destroy({ Success: true });
      },
      error: (err) => {
        this.isSaving = false;
        this.toast.error(
          err?.message || (this.isEditMode ? 'Cập nhật ngành thất bại' : 'Thêm ngành thất bại')
        );
      },
    });
  }
}
