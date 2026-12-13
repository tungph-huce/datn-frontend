import { Component, Inject } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { DepartmentResponse, UserResponse } from '../../../../core/models/base.model';
import { ToastService } from '../../../../core/services/toast.service';
import { UserService } from '../../../../core/services/user.service';

export interface DepartmentTeacherFormData {
  department: DepartmentResponse;
}

@Component({
  standalone: false,
  selector: 'app-department-teacher-form',
  templateUrl: './department-teacher-form.component.html',
  styleUrls: ['./department-teacher-form.component.scss'],
})
export class DepartmentTeacherFormComponent {
  teacherSubDept: DepartmentResponse;
  isLoading = false;
  teacherEmail = '';

  teacherFullName = '';

  teacherPassword = '';

  teacherPhone = '';
  constructor(
    private toastService: ToastService,
    private userService: UserService,
    @Inject(NZ_MODAL_DATA) data: DepartmentTeacherFormData,
    private modalRef: NzModalRef<DepartmentTeacherFormComponent, ModalResult<UserResponse>>
  ) {
    this.teacherSubDept = data.department;
  }
  closeTeacherModal(): void {
    if (!this.isLoading) this.modalRef.destroy();
  }
  saveTeacher(): void {
    if (this.isLoading || !this.teacherSubDept) return;
    if (!this.teacherFullName.trim()) {
      this.toastService.error('Vui lòng nhập Họ và tên');
      return;
    }
    if (!this.teacherEmail.trim()) {
      this.toastService.error('Vui lòng nhập Email');
      return;
    }
    const finalPassword = this.teacherPassword.trim() || '123456';

    const payload = {
      email: this.teacherEmail.trim(),
      password: finalPassword,
      full_name: this.teacherFullName.trim(),
      role: 'GVHD',
      department_id: this.teacherSubDept!.id,
      phone: this.teacherPhone.trim(),
    };

    this.isLoading = true;
    this.userService.create(payload).subscribe({
      next: (user) => {
        this.toastService.success('Thêm giảng viên thành công');
        this.isLoading = false;
        this.modalRef.destroy({ Success: true, data: user });
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Thêm giảng viên thất bại');
        this.isLoading = false;
      },
    });
  }
}
