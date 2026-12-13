import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ToastService } from '../../../../core/services/toast.service';
import { StudentCampaignService } from '../../../../core/services/student-campaign.service';
import { UserService } from '../../../../core/services/user.service';
import {
  AssignRequest,
  AssignItem,
  EligibleTeacherResponse,
  AutoAssignPreviewResponse,
  AutoAssignRequest,
} from '../../../../core/models/request.model';
import { UserResponse } from '../../../../core/models/base.model';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { primarySupervisorId } from '../../../../core/utils/supervisor-assignments';

export interface StudentAssignmentTeacherFormData {
  selectedCampaignId: number;
  departmentId: number;
  targetDepartmentId: number | null;
  selectedStudentIds: number[];
  selectedStudentsForAssignment: any[];
  initialMode: 'MANUAL' | 'AUTO';
}

@Component({
  standalone: false,
  selector: 'app-student-assignment-teacher-form',
  templateUrl: './student-assignment-teacher-form.component.html',
  styleUrls: ['./student-assignment-teacher-form.component.scss'],
})
export class StudentAssignmentTeacherFormComponent implements OnInit {
  readonly selectedCampaignId: number;
  readonly departmentId: number;
  readonly targetDepartmentId: number | null;
  readonly selectedStudentIds: ReadonlySet<number>;
  readonly selectedStudentsForAssignment: any[];
  readonly initialMode: 'MANUAL' | 'AUTO';
  @Output() unassignRequested = new EventEmitter<any[]>();
  isLoading = false;
  assignMode: 'MANUAL' | 'AUTO' = 'MANUAL';
  teachers: EligibleTeacherResponse[] = [];
  allTeachers: UserResponse[] = [];
  selectedTeacherIds = new Set<number>();
  primaryTeacherId: number | null = null;
  teacherSearchQuery = '';
  inviteTeacherSearchQuery = '';
  selectedInviteTeacherId: number | null = null;
  isInviteLoading = false;
  autoAssignScope: 'UNASSIGNED' | 'SELECTED' = 'UNASSIGNED';
  autoOverwriteExisting = false;
  autoSelectedTeacherIds = new Set<number>();
  autoSurplusTeacherIds = new Set<number>();
  autoTeacherSearchQuery = '';
  autoPreview: AutoAssignPreviewResponse | null = null;
  isAutoPreviewLoading = false;
  isAutoApplying = false;
  constructor(
    @Inject(NZ_MODAL_DATA) data: StudentAssignmentTeacherFormData,
    private modal: NzModalRef<StudentAssignmentTeacherFormComponent, ModalResult>,
    private studentCampaignService: StudentCampaignService,
    private userService: UserService,
    private toastService: ToastService
  ) {
    this.selectedCampaignId = data.selectedCampaignId;
    this.departmentId = data.departmentId;
    this.targetDepartmentId = data.targetDepartmentId;
    this.selectedStudentIds = new Set(data.selectedStudentIds);
    this.selectedStudentsForAssignment = data.selectedStudentsForAssignment;
    this.initialMode = data.initialMode;
  }
  ngOnInit(): void {
    const mode = this.initialMode;
    if (mode === 'MANUAL' && this.selectedStudentIds.size === 0) {
      // Nếu chưa chọn sinh viên nào trên bảng -> Mặc định mở Tab Phân bổ tự động
      this.assignMode = 'AUTO';
    } else {
      this.assignMode = mode;
    }

    // Khởi tạo trạng thái cho Tab Thủ công
    this.selectedTeacherIds.clear();
    this.primaryTeacherId = null;
    if (this.selectedStudentIds.size === 1) {
      const singleId = Array.from(this.selectedStudentIds)[0];
      const student = this.selectedStudentsForAssignment.find((s) => s.id === singleId);
      if (student?.gvhd_ids && Array.isArray(student.gvhd_ids)) {
        student.gvhd_ids.forEach((id: number) => this.selectedTeacherIds.add(id));
        this.primaryTeacherId = primarySupervisorId(student);
      }
    }
    this.teacherSearchQuery = '';

    // Khởi tạo trạng thái cho Tab Tự động
    this.autoAssignScope = this.selectedStudentIds.size > 0 ? 'SELECTED' : 'UNASSIGNED';
    this.autoOverwriteExisting = false;
    this.autoSelectedTeacherIds.clear();
    this.autoSurplusTeacherIds.clear();
    this.autoTeacherSearchQuery = '';
    this.autoPreview = null;
    this.isAutoPreviewLoading = false;
    this.isAutoApplying = false;

    this.loadTeachers();
    this.loadAllTeachers();
  }
  getStudentTargetDepartmentId(): number | null {
    return this.targetDepartmentId;
  }

  closeModal(): void {
    if (!this.isLoading && !this.isAutoApplying) this.modal.destroy();
  }

  setAssignMode(mode: 'MANUAL' | 'AUTO'): void {
    if (mode === 'MANUAL' && this.selectedStudentIds.size === 0) {
      this.showError(
        'Vui lòng chọn ít nhất 1 sinh viên trên bảng để dùng chế độ Phân công thủ công.'
      );
      return;
    }
    this.assignMode = mode;
  }

  onAutoAssignScopeChange(): void {
    this.autoPreview = null;
    this.autoSurplusTeacherIds.clear();
    this.autoOverwriteExisting = false;
  }

  get autoFilteredTeachers(): EligibleTeacherResponse[] {
    const query = this.autoTeacherSearchQuery.trim().toLowerCase();
    if (!query) {
      return this.teachers;
    }
    return this.teachers.filter((teacher) => {
      const fullName = (teacher.full_name || '').toLowerCase();
      const email = (teacher.email || '').toLowerCase();
      return fullName.includes(query) || email.includes(query);
    });
  }

  toggleAutoTeacherSelection(teacherId: number): void {
    if (this.autoSelectedTeacherIds.has(teacherId)) {
      this.autoSelectedTeacherIds.delete(teacherId);
      this.autoSurplusTeacherIds.delete(teacherId);
    } else {
      this.autoSelectedTeacherIds.add(teacherId);
    }
    this.autoPreview = null;
  }

  toggleAutoSurplusTeacher(teacherId: number): void {
    if (this.autoSurplusTeacherIds.has(teacherId)) {
      this.autoSurplusTeacherIds.delete(teacherId);
      return;
    }

    if (this.autoSurplusTeacherIds.size >= this.autoSurplusRequired) {
      this.showError(
        `Chỉ được chọn đúng ${this.autoSurplusRequired} giảng viên nhận thêm sinh viên.`
      );
      return;
    }
    this.autoSurplusTeacherIds.add(teacherId);
  }

  get autoSurplusRequired(): number {
    return this.autoPreview?.surplus_students || 0;
  }

  get selectedAutoTeachers(): EligibleTeacherResponse[] {
    return this.teachers.filter((teacher) => this.autoSelectedTeacherIds.has(teacher.id));
  }

  get canPreviewAutoAssignment(): boolean {
    if (
      !this.selectedCampaignId ||
      !this.getStudentTargetDepartmentId() ||
      this.autoSelectedTeacherIds.size === 0
    ) {
      return false;
    }
    if (this.autoAssignScope === 'SELECTED' && this.selectedStudentIds.size === 0) {
      return false;
    }
    if (this.autoPreview?.requires_surplus_selection) {
      return this.autoSurplusTeacherIds.size === this.autoSurplusRequired;
    }
    return true;
  }

  get canApplyAutoAssignment(): boolean {
    return (
      !!this.autoPreview &&
      !this.autoPreview.requires_surplus_selection &&
      (this.autoPreview.assignments?.length || 0) > 0 &&
      !this.isAutoApplying &&
      !this.isAutoPreviewLoading
    );
  }

  calculateAutoAssignment(): void {
    if (!this.getStudentTargetDepartmentId()) {
      this.showError('Vui lòng chọn Bộ môn/ngành để phân công tự động.');
      return;
    }
    if (this.autoSelectedTeacherIds.size === 0) {
      this.showError('Vui lòng chọn ít nhất 1 giảng viên để phân công tự động.');
      return;
    }
    if (this.autoAssignScope === 'SELECTED' && this.selectedStudentIds.size === 0) {
      this.showError('Vui lòng chọn sinh viên trước khi dùng phạm vi sinh viên đang chọn.');
      return;
    }
    if (
      this.autoPreview?.requires_surplus_selection &&
      this.autoSurplusTeacherIds.size !== this.autoSurplusRequired
    ) {
      this.showError(`Cần chọn đúng ${this.autoSurplusRequired} giảng viên nhận thêm sinh viên.`);
      return;
    }

    this.isAutoPreviewLoading = true;
    this.studentCampaignService.previewAutoAssign(this.buildAutoAssignRequest()).subscribe({
      next: (res) => {
        this.autoPreview = res;
        if (!res.requires_surplus_selection) {
          this.autoSurplusTeacherIds.clear();
          (res.teacher_summaries || [])
            .filter((item) => item.receives_surplus)
            .forEach((item) => this.autoSurplusTeacherIds.add(item.teacher_id));
        }
        this.isAutoPreviewLoading = false;
      },
      error: (err) => {
        this.showError(err.message || 'Lỗi khi tính phân công tự động');
        this.isAutoPreviewLoading = false;
      },
    });
  }

  applyAutoAssignment(): void {
    if (!this.canApplyAutoAssignment) {
      this.showError('Vui lòng xem phân bổ hợp lệ trước khi áp dụng.');
      return;
    }

    this.isAutoApplying = true;
    this.studentCampaignService.applyAutoAssign(this.buildAutoAssignRequest()).subscribe({
      next: () => {
        this.showSuccess('Đã phân công tự động GVHD thành công.');
        this.isAutoApplying = false;
        this.modal.destroy({ Success: true });
      },
      error: (err) => {
        this.showError(err.message || 'Lỗi khi áp dụng phân công tự động');
        this.isAutoApplying = false;
      },
    });
  }

  private buildAutoAssignRequest(): AutoAssignRequest {
    const request: AutoAssignRequest = {
      campaign_id: this.selectedCampaignId!,
      department_id: this.getStudentTargetDepartmentId()!,
      teacher_ids: Array.from(this.autoSelectedTeacherIds),
      surplus_teacher_ids: Array.from(this.autoSurplusTeacherIds),
      overwrite_existing: this.autoOverwriteExisting,
    };

    if (this.autoAssignScope === 'SELECTED') {
      request.student_campaign_ids = Array.from(this.selectedStudentIds);
    }

    return request;
  }

  get filteredTeachers(): EligibleTeacherResponse[] {
    const query = this.teacherSearchQuery.trim().toLowerCase();
    if (!query) {
      return this.teachers;
    }
    return this.teachers.filter((teacher) => {
      const fullName = (teacher.full_name || '').toLowerCase();
      const email = (teacher.email || '').toLowerCase();
      return fullName.includes(query) || email.includes(query);
    });
  }

  toggleTeacherSelection(teacherId: number): void {
    if (this.isLoading || this.isReviewerForSelectedStudents(teacherId)) return;
    if (this.selectedTeacherIds.has(teacherId)) {
      this.selectedTeacherIds.delete(teacherId);
      if (this.primaryTeacherId === teacherId) this.primaryTeacherId = null;
    } else {
      if (this.selectedTeacherIds.size >= 3) {
        this.showError('Mỗi sinh viên được phân công tối đa 3 GVHD.');
        return;
      }
      this.selectedTeacherIds.add(teacherId);
    }
    if (this.selectedTeacherIds.size === 1)
      this.primaryTeacherId = Array.from(this.selectedTeacherIds)[0];
  }
  isReviewerForSelectedStudents(teacherId: number): boolean {
    return this.selectedStudentsForAssignment.some(
      (student) => Number(student.m2_reviewer_id) === teacherId
    );
  }
  get canSaveManualAssignment(): boolean {
    return (
      this.selectedTeacherIds.size > 0 &&
      this.selectedTeacherIds.size <= 3 &&
      this.primaryTeacherId != null &&
      this.selectedTeacherIds.has(this.primaryTeacherId)
    );
  }

  get inviteTeacherCandidates(): UserResponse[] {
    const eligibleIds = new Set(this.teachers.map((teacher) => teacher.id));
    const query = this.inviteTeacherSearchQuery.trim().toLowerCase();
    return this.allTeachers
      .filter((teacher) => !eligibleIds.has(teacher.id))
      .filter(
        (teacher) =>
          !query ||
          (teacher.full_name || '').toLowerCase().includes(query) ||
          (teacher.email || '').toLowerCase().includes(query) ||
          (teacher.department_name || '').toLowerCase().includes(query)
      )
      .slice(0, 20);
  }

  inviteSelectedTeacher(): void {
    const targetDepartmentId = this.getStudentTargetDepartmentId();
    if (!this.selectedCampaignId || !targetDepartmentId || !this.selectedInviteTeacherId) {
      this.showError('Vui lòng chọn GVHD cần thêm vào danh sách hướng dẫn.');
      return;
    }

    this.isInviteLoading = true;
    this.studentCampaignService
      .inviteTeacher(this.selectedCampaignId, targetDepartmentId, this.selectedInviteTeacherId)
      .subscribe({
        next: () => {
          this.showSuccess('Đã thêm GVHD vào danh sách hướng dẫn của Bộ môn.');
          this.selectedInviteTeacherId = null;
          this.inviteTeacherSearchQuery = '';
          this.isInviteLoading = false;
          this.loadTeachers();
        },
        error: (err) => {
          this.showError(err.message || 'Lỗi khi thêm GVHD vào danh sách hướng dẫn');
          this.isInviteLoading = false;
        },
      });
  }

  removeInvitedTeacher(teacher: EligibleTeacherResponse): void {
    const targetDepartmentId = this.getStudentTargetDepartmentId();
    if (!this.selectedCampaignId || !targetDepartmentId || !teacher.invited) {
      return;
    }

    this.studentCampaignService
      .removeInvitedTeacher(this.selectedCampaignId, targetDepartmentId, teacher.id)
      .subscribe({
        next: () => {
          this.showSuccess('Đã bỏ GVHD khỏi danh sách mời.');
          this.selectedTeacherIds.delete(teacher.id);
          if (this.primaryTeacherId === teacher.id)
            this.primaryTeacherId =
              this.selectedTeacherIds.size === 1 ? Array.from(this.selectedTeacherIds)[0] : null;
          this.autoSelectedTeacherIds.delete(teacher.id);
          this.autoSurplusTeacherIds.delete(teacher.id);
          this.loadTeachers();
        },
        error: (err) => {
          this.showError(err.message || 'Lỗi khi bỏ GVHD khỏi danh sách mời');
        },
      });
  }

  saveAssignment(): void {
    if (this.isLoading) return;
    if (!this.canSaveManualAssignment) {
      this.showError('Chọn từ 1 đến 3 GVHD và đánh dấu đúng một GVHD chính.');
      return;
    }

    const assignments: AssignItem[] = Array.from(this.selectedStudentIds).map((id) => ({
      student_campaign_id: id,
      primary_gvhd_id: this.primaryTeacherId,
      gvhd_ids: Array.from(this.selectedTeacherIds),
    }));

    const req: AssignRequest = { assignments };

    this.isLoading = true;
    this.studentCampaignService.assignGvhd(req).subscribe({
      next: () => {
        this.showSuccess('Đã phân công GVHD thành công.');
        this.isLoading = false;
        this.modal.destroy({ Success: true });
      },
      error: (err) => {
        this.showError(err.message || 'Lỗi khi phân công');
        this.isLoading = false;
      },
    });
  }

  unassignFromModal(): void {
    if (this.isLoading || this.isAutoApplying) return;
    const list = this.selectedStudentsForAssignment;
    if (list.length === 0) return;
    this.unassignRequested.emit(list);
  }

  get hasAssignedStudentsInModal(): boolean {
    return this.selectedStudentsForAssignment.some(
      (s) => !!s.gvhd_name || (s.gvhd_ids && s.gvhd_ids.length > 0)
    );
  }

  loadTeachers(): void {
    const teacherScopeDepartmentId = this.getStudentTargetDepartmentId() || this.departmentId;
    if (!this.selectedCampaignId || !teacherScopeDepartmentId) {
      this.teachers = [];
      return;
    }
    this.studentCampaignService
      .getEligibleTeachers(this.selectedCampaignId, teacherScopeDepartmentId)
      .subscribe({
        next: (res) => {
          this.teachers = res || [];
        },
      });
  }

  loadAllTeachers(): void {
    this.userService.getUsers({ page: 1, limit: 1000 }, 'GVHD').subscribe({
      next: (res) => {
        this.allTeachers = res.data || [];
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
