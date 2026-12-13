import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { Subscription } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { UserService, UserRequest, UserAccountType } from '../../../../core/services/user.service';
import { DepartmentService } from '../../../../core/services/department.service';
import { CampaignService } from '../../../../core/services/campaign.service';
import { ApiService } from '../../../../core/services/api.service';
import {
  UserResponse,
  DepartmentResponse,
  StudentEnrollment,
} from '../../../../core/models/base.model';

export interface UserManagementFormData {
  accountType: UserAccountType;
  user: UserResponse | null;
  faculties: DepartmentResponse[];
}

@Component({
  standalone: false,
  selector: 'app-user-management-form',
  templateUrl: './user-management-form.component.html',
  styleUrls: ['./user-management-form.component.scss'],
})
export class UserManagementFormComponent implements OnInit, OnDestroy {
  accountType: UserAccountType;
  user: UserResponse | null;
  faculties: DepartmentResponse[];
  constructor(
    private toastService: ToastService,
    private userService: UserService,
    private departmentService: DepartmentService,
    private campaignService: CampaignService,
    private api: ApiService,
    @Inject(NZ_MODAL_DATA) data: UserManagementFormData,
    private modalRef: NzModalRef<UserManagementFormComponent, ModalResult<UserResponse>>
  ) {
    this.accountType = data.accountType;
    this.user = data.user;
    this.faculties = [...data.faculties];
  }
  ngOnInit(): void {
    this.user ? this.initializeEditForm(this.user) : this.initializeCreateForm();
    if (this.faculties.length === 0) {
      this.facultyLoad = this.departmentService.getDepartments({ page: 1, limit: 1000 }).subscribe({
        next: (response) =>
          (this.faculties = (response.data || []).filter(
            (department) => department.status === 'ACTIVE'
          )),
      });
    }
  }
  ngOnDestroy(): void {
    this.facultyLoad?.unsubscribe();
    this.campaignLoad?.unsubscribe();
    this.majorLoad?.unsubscribe();
    this.departmentLoad?.unsubscribe();
    this.detailLoad?.unsubscribe();
    this.departmentLookup?.unsubscribe();
  }
  readonly defaultPassword = 'Abc@1234';

  private facultyLoad?: Subscription;

  private campaignLoad?: Subscription;

  private majorLoad?: Subscription;

  private departmentLoad?: Subscription;

  private detailLoad?: Subscription;

  private departmentLookup?: Subscription;

  studentEnrollments: StudentEnrollment[] = [];

  isLoadingDetail = false;

  detailLoadError = false;

  enrollmentConflict = false;

  private accountDepartmentId: number | null = null;

  isSaving = false;

  isEditMode = false;

  editingId: number | null = null;

  formEmail = '';

  formPassword = '';

  formFullName = '';

  formStudentCode = '';

  formClassName = '';

  formPhone = '';

  formRole = '';

  formAcademicDegree: string | null = null;

  readonly academicDegrees = [
    { value: 'DAI_HOC', label: 'Đại học' },
    { value: 'THAC_SI', label: 'Thạc sĩ' },
    { value: 'TIEN_SI', label: 'Tiến sĩ (PGS/GS)' },
  ];

  formFacultyId: number | null = null;

  formSubDepartmentId: number | null = null;

  formCampaignId: number | null = null;

  formMajorId: number | null = null;

  campaignOptions: { id: number; name: string }[] = [];

  academicMajors: { id: number; name: string; code: string }[] = [];

  isLoadingCampaigns = false;

  isLoadingMajors = false;

  campaignLoadError = false;

  majorLoadError = false;

  subDepartments: DepartmentResponse[] = [];

  readonly allRoles = [
    { value: 'ADMIN', label: 'Quản trị viên (Admin)' },
    { value: 'LDKBM', label: 'Lãnh đạo Khoa/Bộ môn' },
    { value: 'GVHD', label: 'Giáo viên hướng dẫn' },
    { value: 'STUDENT', label: 'Sinh viên' },
  ];

  get isStudentManagement(): boolean {
    return this.accountType === 'STUDENT';
  }

  get isCreatingStudent(): boolean {
    return this.isStudentManagement && !this.isEditMode;
  }

  get isEnrollingStudent(): boolean {
    return (
      this.isStudentManagement &&
      (!this.isEditMode || (this.studentEnrollments.length === 0 && this.formCampaignId !== null))
    );
  }

  get selectedEnrollment(): StudentEnrollment | undefined {
    return this.studentEnrollments.find((e) => e.campaign_id === this.formCampaignId);
  }

  get roles(): { value: string; label: string }[] {
    return this.allRoles.filter((role) =>
      this.isStudentManagement ? role.value === 'STUDENT' : role.value !== 'STUDENT'
    );
  }

  onFacultyChange(resetSubDept = true): void {
    if (resetSubDept) this.departmentLookup?.unsubscribe();
    this.departmentLoad?.unsubscribe();
    if (resetSubDept) {
      this.formSubDepartmentId = null;
      this.onSubDepartmentChange();
    }
    this.subDepartments = [];
    if (this.formFacultyId) {
      this.departmentLoad = this.departmentService.getChildren(this.formFacultyId).subscribe({
        next: (res) => {
          this.subDepartments = res.filter((d) => d.status === 'ACTIVE') || [];
        },
      });
    }
  }

  loadCampaignOptions(): void {
    this.campaignLoad?.unsubscribe();
    this.campaignOptions = [];
    this.campaignLoadError = false;
    this.isLoadingCampaigns = true;
    this.campaignLoad = this.campaignService.getCampaignOptions('ACTIVE').subscribe({
      next: (options) => {
        this.campaignOptions = options || [];
        this.mergeAssignedCampaigns();
        this.isLoadingCampaigns = false;
      },
      error: () => {
        this.campaignLoadError = true;
        this.isLoadingCampaigns = false;
      },
    });
  }

  onSubDepartmentChange(): void {
    this.majorLoad?.unsubscribe();
    this.formMajorId = null;
    this.academicMajors = [];
    this.majorLoadError = false;
    this.isLoadingMajors = false;
    if (!this.isStudentManagement || !this.formSubDepartmentId) return;
    this.isLoadingMajors = true;
    this.majorLoad = this.api
      .get<
        { id: number; name: string; code: string }[]
      >(`/base/academic/majors?department_id=${this.formSubDepartmentId}`)
      .subscribe({
        next: (majors) => {
          this.academicMajors = majors || [];
          this.isLoadingMajors = false;
        },
        error: () => {
          this.majorLoadError = true;
          this.isLoadingMajors = false;
        },
      });
  }

  onRoleChange(): void {
    if (!this.requiresDepartmentSelection()) {
      this.formFacultyId = null;
      this.formSubDepartmentId = null;
      this.subDepartments = [];
    }
  }

  requiresDepartmentSelection(): boolean {
    return this.formRole === 'LDKBM' || this.formRole === 'GVHD' || this.isEnrollingStudent;
  }

  requiresSubDepartmentSelection(): boolean {
    return this.formRole === 'GVHD' || this.isEnrollingStudent;
  }

  initializeCreateForm(): void {
    this.isEditMode = false;
    this.editingId = null;
    this.resetForm();
    if (this.isStudentManagement) this.loadCampaignOptions();
  }

  initializeEditForm(user: UserResponse): void {
    this.isEditMode = true;
    this.editingId = user.id;
    this.resetForm();
    if (this.isStudentManagement) this.loadCampaignOptions();
    this.applyEditAccount(user);
    if (this.isStudentManagement) this.loadStudentDetail();
  }

  loadStudentDetail(): void {
    if (!this.editingId) return;
    this.detailLoad?.unsubscribe();
    this.isLoadingDetail = true;
    this.detailLoadError = false;
    this.detailLoad = this.userService.getById(this.editingId).subscribe({
      next: (user) => {
        this.departmentLookup?.unsubscribe();
        this.applyEditAccount(user);
        this.studentEnrollments = user.student_campaign
          ? [user.student_campaign]
          : user.student_campaigns || [];
        this.enrollmentConflict = !!user.enrollment_conflict || this.studentEnrollments.length > 1;
        this.mergeAssignedCampaigns();
        const selected = !this.enrollmentConflict ? this.studentEnrollments[0] : undefined;
        this.formCampaignId = selected?.campaign_id ?? null;
        if (selected) this.onCampaignChange();
        this.isLoadingDetail = false;
      },
      error: () => {
        this.detailLoadError = true;
        this.isLoadingDetail = false;
      },
    });
  }

  private mergeAssignedCampaigns(): void {
    for (const enrollment of this.studentEnrollments) {
      if (!this.campaignOptions.some((c) => c.id === enrollment.campaign_id)) {
        this.campaignOptions.push({ id: enrollment.campaign_id, name: enrollment.campaign_name });
      }
    }
  }

  onCampaignChange(): void {
    const enrollment = this.selectedEnrollment;
    if (enrollment) {
      this.departmentLookup?.unsubscribe();
      this.departmentLoad?.unsubscribe();
      this.majorLoad?.unsubscribe();
      this.isLoadingMajors = false;
      this.majorLoadError = false;
      this.formFacultyId = enrollment.faculty_id;
      this.formSubDepartmentId = enrollment.department_id;
      this.formMajorId = enrollment.major_id;
    } else {
      this.onFacultyChange(false);
      this.onSubDepartmentChange();
    }
  }

  private applyEditAccount(user: UserResponse): void {
    this.accountDepartmentId = user.department_id;
    this.formEmail = user.email || '';
    this.formFullName = user.full_name || '';
    this.formRole = user.role || '';
    this.formAcademicDegree = user.academic_degree || null;
    this.formStudentCode = user.student_code || '';
    this.formClassName = user.class_name || '';
    this.formPhone = user.phone || '';

    // Determine faculty and sub-department from single department_id
    this.formFacultyId = null;
    this.formSubDepartmentId = null;
    this.subDepartments = [];

    if (user.department_id) {
      this.departmentLookup = this.departmentService.getById(user.department_id).subscribe({
        next: (dept) => {
          if (dept.parent_id) {
            this.formFacultyId = dept.parent_id;
            this.formSubDepartmentId = user.department_id;
            this.onFacultyChange(false); // load subs but don't reset formSubDepartmentId
            this.onSubDepartmentChange();
          } else {
            this.formFacultyId = user.department_id;
            this.onFacultyChange(false); // load subs for this faculty so user can select them
          }
        },
      });
    }

    this.formPassword = ''; // Không hiển thị password cũ
  }

  closeModal(): void {
    if (!this.isSaving) {
      this.modalRef.destroy();
    }
  }

  resetForm(): void {
    this.detailLoad?.unsubscribe();
    this.departmentLookup?.unsubscribe();
    this.isLoadingDetail = false;
    this.detailLoadError = false;
    this.studentEnrollments = [];
    this.enrollmentConflict = false;
    this.accountDepartmentId = null;
    this.majorLoad?.unsubscribe();
    this.departmentLoad?.unsubscribe();
    this.formEmail = '';
    this.formPassword = '';
    this.formFullName = '';
    this.formRole = this.isStudentManagement ? 'STUDENT' : 'GVHD';
    this.formStudentCode = '';
    this.formClassName = '';
    this.formPhone = '';
    this.formAcademicDegree = null;
    this.formFacultyId = null;
    this.formSubDepartmentId = null;
    this.subDepartments = [];
    this.formCampaignId = null;
    this.formMajorId = null;
    this.academicMajors = [];
    this.isLoadingMajors = false;
    this.majorLoadError = false;
  }

  saveUser(): void {
    if (this.isSaving) return;
    if (this.enrollmentConflict) {
      this.toastService.error(
        'Sinh viên đang có nhiều hồ sơ đợt. Cần đối chiếu dữ liệu để chỉ giữ một đợt ĐATN.'
      );
      return;
    }
    if (this.isLoadingDetail || this.detailLoadError) {
      this.toastService.error('Cần tải đầy đủ hồ sơ đợt ĐATN trước khi cập nhật.');
      return;
    }
    if (!this.formEmail.trim()) {
      this.toastService.error('Vui lòng nhập Email');
      return;
    }
    if (!this.formFullName.trim()) {
      this.toastService.error('Vui lòng nhập Họ và tên');
      return;
    }
    if (!this.roles.some((role) => role.value === this.formRole)) {
      this.toastService.error('Vui lòng chọn vai trò thuộc đúng nhóm tài khoản.');
      return;
    }

    if (this.isEnrollingStudent) {
      if (!/[0-9]{2}$/.test(this.formStudentCode.trim())) {
        this.toastService.error('Mã sinh viên phải kết thúc bằng hai chữ số khóa.');
        return;
      }
      if (
        this.isLoadingCampaigns ||
        this.campaignLoadError ||
        !this.campaignOptions.some((c) => c.id === this.formCampaignId)
      ) {
        this.toastService.error('Vui lòng chọn đợt ĐATN đang hoạt động.');
        return;
      }
      if (
        this.isLoadingMajors ||
        this.majorLoadError ||
        !this.academicMajors.some((m) => m.id === this.formMajorId)
      ) {
        this.toastService.error('Vui lòng chọn ngành thuộc Bộ môn đã chọn.');
        return;
      }
    }

    if (this.requiresDepartmentSelection()) {
      if (!this.formFacultyId) {
        this.toastService.error('Vui lòng chọn Khoa cho tài khoản này.');
        return;
      }
      if (this.requiresSubDepartmentSelection() && !this.formSubDepartmentId) {
        this.toastService.error('Vui lòng chọn Bộ môn cho tài khoản này.');
        return;
      }
    }

    const finalDepartmentId = this.selectedEnrollment
      ? this.accountDepartmentId
      : this.formSubDepartmentId || this.formFacultyId || null;

    const request: UserRequest = {
      email: this.formEmail.trim(),
      password: this.isEditMode ? this.formPassword.trim() || undefined : undefined,
      full_name: this.formFullName.trim(),
      role: this.formRole,
      department_id: finalDepartmentId,
      student_code: this.formStudentCode.trim() || null,
      class_name: this.formClassName.trim() || null,
      phone: this.formPhone.trim(),
      academic_degree: this.formRole === 'GVHD' ? this.formAcademicDegree : null,
    };
    if (this.isEnrollingStudent) {
      request.campaign_id = this.formCampaignId!;
      request.major_id = this.formMajorId!;
    }

    this.isSaving = true;

    if (this.isEditMode && this.editingId) {
      this.userService.update(this.editingId, request).subscribe({
        next: (user) => {
          this.isSaving = false;
          this.toastService.success('Cập nhật tài khoản thành công');
          this.modalRef.destroy({ Success: true, data: user });
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Cập nhật thất bại');
          this.isSaving = false;
        },
      });
    } else {
      this.userService.create(request).subscribe({
        next: (user) => {
          this.isSaving = false;
          this.toastService.success(
            this.isStudentManagement
              ? 'Đã tạo tài khoản và thêm sinh viên vào đợt ĐATN.'
              : 'Tạo tài khoản thành công'
          );
          this.modalRef.destroy({ Success: true, data: user });
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Tạo mới thất bại');
          this.isSaving = false;
        },
      });
    }
  }
}
