import { Component, Inject } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ToastService } from '../../../../core/services/toast.service';
import { StudentCampaignService } from '../../../../core/services/student-campaign.service';
import { ImportStudentRequest, StudentItem } from '../../../../core/models/request.model';
import { ModalResult } from '../../../../core/models/modal-result.model';

export interface StudentAssignmentFormData {
  selectedCampaignId: number;
  departmentId: number;
  selectedMajorId: number;
}

@Component({
  standalone: false,
  selector: 'app-student-assignment-form',
  templateUrl: './student-assignment-form.component.html',
  styleUrls: ['./student-assignment-form.component.scss'],
})
export class StudentAssignmentFormComponent {
  readonly selectedCampaignId: number;
  readonly departmentId: number;
  readonly selectedMajorId: number;
  isLoading = false;
  formStudentCode = '';
  formFullName = '';
  formClassName = '';
  formEmail = '';
  constructor(
    @Inject(NZ_MODAL_DATA) data: StudentAssignmentFormData,
    private modal: NzModalRef<StudentAssignmentFormComponent, ModalResult>,
    private studentCampaignService: StudentCampaignService,
    private toastService: ToastService
  ) {
    this.selectedCampaignId = data.selectedCampaignId;
    this.departmentId = data.departmentId;
    this.selectedMajorId = data.selectedMajorId;
  }

  closeModal(): void {
    if (!this.isLoading) this.modal.destroy();
  }

  saveManualStudent(): void {
    if (!this.departmentId || !this.selectedCampaignId || this.isLoading) {
      return;
    }
    if (!this.formStudentCode || !this.formFullName) {
      this.showError('Mã sinh viên và Họ tên không được để trống.');
      return;
    }

    const item: StudentItem = {
      student_code: this.formStudentCode,
      full_name: this.formFullName,
      class_name: this.formClassName,
      email: this.formEmail,
    };

    const req: ImportStudentRequest = {
      campaign_id: this.selectedCampaignId!,
      department_id: this.departmentId!,
      major_id: this.selectedMajorId || undefined,
      students: [item],
    };

    this.isLoading = true;
    this.studentCampaignService.importStudents(req).subscribe({
      next: () => {
        this.isLoading = false;
        this.showSuccess('Đã thêm sinh viên thành công.');
        this.modal.destroy({ Success: true });
      },
      error: (err) => {
        this.showError(err.error?.message || err.message || 'Lỗi khi thêm sinh viên');
        this.isLoading = false;
      },
    });
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
}
