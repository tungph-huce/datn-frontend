import { ApiService } from '../../../core/services/api.service';
import { ActivatedRoute } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { Component, OnDestroy, OnInit, ViewChild, ElementRef, ViewContainerRef, Optional } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { Subject, takeUntil } from 'rxjs';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { DepartmentService } from '../../../core/services/department.service';
import {
  ImportStudentRequest,
  AssignRequest,
  AssignItem,
} from '../../../core/models/request.model';
import {
  CampaignResponse,
  DepartmentResponse,
  PaginationRequest,
} from '../../../core/models/base.model';
import { AuthService } from '../../../core/services/auth.service';
import * as XLSX from 'xlsx';
import { parseStudentImport, studentImportWorkbook } from './student-import';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  StudentAssignmentFormComponent,
  StudentAssignmentFormData,
} from './student-assignment-form/student-assignment-form.component';
import {
  StudentAssignmentTeacherFormComponent,
  StudentAssignmentTeacherFormData,
} from './student-assignment-teacher-form/student-assignment-teacher-form.component';
import {
  StudentAssignmentStatsViewComponent,
  StudentAssignmentStatsViewData,
} from './student-assignment-stats-view/student-assignment-stats-view.component';

@Component({
  standalone: false,
  selector: 'app-student-assignment',
  templateUrl: './student-assignment.component.html',
  styleUrls: ['./student-assignment.component.scss'],
})
export class StudentAssignmentComponent implements OnInit, OnDestroy {
  private readonly destroyed = new Subject<void>();
  private readonly ownedModals = new Set<NzModalRef>();
  academicMajors: any[] = [];
  selectedMajorId: number | null = null;
  refreshMajors(): void {
    const id = this.getStudentTargetDepartmentId();
    this.selectedMajorId = null;
    if (id)
      this.api
        .get<any[]>(`/base/academic/majors?department_id=${id}`)
        .subscribe({
          next: (r) => (this.academicMajors = r),
          error: () => (this.academicMajors = []),
        });
  }
  isLoading = false;
  campaigns: CampaignResponse[] = [];
  selectedCampaignId: number | null = null;
  departmentId: number | null = null;
  managedDepartment: DepartmentResponse | null = null;
  childDepartments: DepartmentResponse[] = [];
  selectedStudentDepartmentId: number | null = null;

  students: any[] = [];
  totalItems = 0;
  currentPage = 1;
  pageSize = 10;
  searchQuery = '';

  // For selection
  selectedStudentIds = new Set<number>();

  openAssignModal(mode: 'MANUAL' | 'AUTO' = 'MANUAL'): void {
    if (!this.selectedCampaignId || !this.departmentId) {
      this.showError('Vui lòng chọn đợt ĐATN và kiểm tra khoa/bộ môn trước.');
      return;
    }
    const modal = this.modalService.create<
      StudentAssignmentTeacherFormComponent,
      StudentAssignmentTeacherFormData,
      ModalResult
    >({
      nzViewContainerRef: this.viewContainerRef,
      nzContent: StudentAssignmentTeacherFormComponent,
      nzData: {
        selectedCampaignId: this.selectedCampaignId,
        departmentId: this.departmentId,
        targetDepartmentId: this.getStudentTargetDepartmentId(),
        selectedStudentIds: Array.from(this.selectedStudentIds),
        selectedStudentsForAssignment: this.selectedStudentsForAssignment,
        initialMode: mode,
      },
      nzTitle: '',
      nzFooter: null,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
      nzOnCancel: (component) =>
        component.isLoading || component.isAutoApplying ? false : undefined,
    });
    this.ownedModals.add(modal);
    let studentsToUnassign: any[] | null = null;
    const unassignSubscription = modal
      .getContentComponent()
      .unassignRequested.pipe(takeUntil(this.destroyed), takeUntil(modal.afterClose))
      .subscribe((students) => {
        studentsToUnassign = students;
        modal.destroy();
      });
    modal.afterClose.pipe(takeUntil(this.destroyed)).subscribe((result) => {
      this.ownedModals.delete(modal);
      unassignSubscription.unsubscribe();
      if (studentsToUnassign) this.onAssignmentUnassign(studentsToUnassign);
      if (result?.Success) this.onAssignmentSaved();
    });
  }

  openAssignmentStats(): void {
    if (!this.selectedCampaignId || !this.departmentId) {
      this.showError('Vui lòng chọn đợt ĐATN và kiểm tra khoa/bộ môn trước.');
      return;
    }
    const modal = this.modalService.create<
      StudentAssignmentStatsViewComponent,
      StudentAssignmentStatsViewData
    >({
      nzViewContainerRef: this.viewContainerRef,
      nzContent: StudentAssignmentStatsViewComponent,
      nzData: { selectedCampaignId: this.selectedCampaignId, departmentId: this.departmentId },
      nzTitle: '',
      nzFooter: null,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
    });
    this.ownedModals.add(modal);
    modal.afterClose
      .pipe(takeUntil(this.destroyed))
      .subscribe(() => this.ownedModals.delete(modal));
  }

  onAssignmentSaved(): void {
    this.selectedStudentIds.clear();
    this.loadStudents();
  }

  onAssignmentUnassign(students: any[]): void {
    this.studentsToUnassign = students;
    this.isUnassignConfirmOpen = true;
  }
  isDeleteConfirmOpen = false;
  isUnassignConfirmOpen = false;
  studentPendingDelete: any | null = null;
  studentsToUnassign: any[] = [];

  @ViewChild('fileInput') fileInput!: ElementRef;

  constructor(
    private api: ApiService,
    private toastService: ToastService,
    private studentCampaignService: StudentCampaignService,
    private campaignService: CampaignService,
    private departmentService: DepartmentService,
    private authService: AuthService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef,
    @Optional() private route?: ActivatedRoute
  ) {}

  ngOnInit(): void {
    // Liên kết từ trang Quản lý học vụ: ?q=<MSSV> để lọc sẵn sinh viên cần phân công.
    const q = this.route?.snapshot?.queryParamMap?.get('q');
    if (q) this.searchQuery = q;
    const user = this.authService.getCurrentUser();
    if (user && user.departmentId) {
      this.departmentId = user.departmentId;
      this.loadManagedDepartment();
    }
    this.loadCampaigns();
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
    this.ownedModals.forEach((modal) => modal.destroy());
    this.ownedModals.clear();
  }

  loadManagedDepartment(): void {
    if (!this.departmentId) {
      return;
    }
    this.departmentService.getById(this.departmentId).subscribe({
      next: (department) => {
        this.managedDepartment = department;
        if (!department.parent_id) {
          this.departmentService.getChildren(department.id).subscribe({
            next: (children) => {
              this.childDepartments = (children || []).filter((child) => child.status === 'ACTIVE');
              this.selectedStudentDepartmentId = this.childDepartments[0]?.id || null;
              this.refreshMajors();
            },
          });
        } else {
          this.selectedStudentDepartmentId = department.id;
          this.refreshMajors();
        }
      },
    });
  }

  isFacultyManager(): boolean {
    return !!this.managedDepartment && !this.managedDepartment.parent_id;
  }

  getStudentTargetDepartmentId(): number | null {
    return this.isFacultyManager() ? this.selectedStudentDepartmentId : this.departmentId;
  }

  ensureStudentTargetDepartmentSelected(): boolean {
    if (!this.getStudentTargetDepartmentId()) {
      this.showError('Vui lòng chọn Bộ môn/ngành để thêm hoặc import sinh viên.');
      return false;
    }
    return true;
  }

  loadCampaigns(): void {
    this.campaignService.getCampaignOptions().subscribe({
      next: (res) => {
        this.campaigns = res || [];
        if (this.campaigns.length > 0) {
          this.selectedCampaignId = this.campaigns[0].id;
          if (!this.departmentId) {
            this.toastService.error(
              'Tài khoản của bạn chưa được gắn với Khoa/Bộ môn nào. Vui lòng liên hệ Admin.'
            );
          } else {
            this.loadStudents();
          }
        }
      },
    });
  }

  onCampaignChange(): void {
    this.currentPage = 1;
    this.selectedStudentIds.clear();
    if (this.departmentId) {
      this.loadStudents();
    } else {
      this.toastService.error(
        'Tài khoản của bạn chưa được gắn với Khoa/Bộ môn nào. Vui lòng liên hệ Admin.'
      );
    }
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadStudents();
  }

  loadStudents(): void {
    if (!this.selectedCampaignId || !this.departmentId) return;

    this.isLoading = true;
    const req: PaginationRequest = {
      page: this.currentPage,
      limit: this.pageSize,
      searchText: this.searchQuery,
    };

    this.studentCampaignService
      .findByCampaignAndDepartment(this.selectedCampaignId, this.departmentId, req)
      .subscribe({
        next: (res) => {
          this.students = res.data || [];
          this.totalItems = res.total || 0;
          this.currentPage = res.current_page || 1;
          this.isLoading = false;
        },
        error: (err) => {
          this.toastService.error(err.message || 'Lỗi tải danh sách sinh viên');
          this.isLoading = false;
        },
      });
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadStudents();
  }

  // --- SELECTION ---

  toggleAll(event: any): void {
    if (event.target.checked) {
      this.students.forEach((s) => this.selectedStudentIds.add(s.id));
    } else {
      this.selectedStudentIds.clear();
    }
  }

  toggleStudent(id: number, event: any): void {
    if (event.target.checked) {
      this.selectedStudentIds.add(id);
    } else {
      this.selectedStudentIds.delete(id);
    }
  }

  isAllSelected(): boolean {
    return (
      this.students.length > 0 && this.students.every((s) => this.selectedStudentIds.has(s.id))
    );
  }

  clearSelection(): void {
    this.selectedStudentIds.clear();
  }

  // --- MANUAL CREATE ---

  openManualModal(): void {
    if (!this.selectedCampaignId) {
      this.showError('Vui lòng chọn đợt ĐATN trước.');
      return;
    }
    if (!this.ensureStudentTargetDepartmentSelected()) {
      return;
    }
    if (!this.selectedMajorId) {
      this.showError('Chọn ngành trước khi thêm SV.');
      return;
    }
    const modal = this.modalService.create<
      StudentAssignmentFormComponent,
      StudentAssignmentFormData,
      ModalResult
    >({
      nzViewContainerRef: this.viewContainerRef,
      nzContent: StudentAssignmentFormComponent,
      nzData: {
        selectedCampaignId: this.selectedCampaignId,
        departmentId: this.getStudentTargetDepartmentId()!,
        selectedMajorId: this.selectedMajorId,
      },
      nzTitle: '',
      nzFooter: null,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
      nzOnCancel: (component) => (component.isLoading ? false : undefined),
    });
    this.ownedModals.add(modal);
    modal.afterClose.pipe(takeUntil(this.destroyed)).subscribe((result) => {
      this.ownedModals.delete(modal);
      if (result?.Success) this.loadStudents();
    });
  }

  openDeleteConfirm(student: any): void {
    this.studentPendingDelete = student;
    this.isDeleteConfirmOpen = true;
  }

  closeDeleteConfirm(): void {
    this.isDeleteConfirmOpen = false;
    this.studentPendingDelete = null;
  }

  confirmDeleteStudent(): void {
    if (!this.studentPendingDelete) return;

    const id = this.studentPendingDelete.id;
    this.isLoading = true;
    this.studentCampaignService.deleteStudentCampaign(id).subscribe({
      next: () => {
        this.closeDeleteConfirm();
        this.showSuccess('Đã xóa sinh viên khỏi đợt ĐATN.');
        this.loadStudents();
      },
      error: (err) => {
        this.showError(err.error?.message || err.message || 'Lỗi khi xóa sinh viên');
        this.isLoading = false;
      },
    });
  }

  getSelectedCampaign(): CampaignResponse | undefined {
    return this.campaigns.find((c) => Number(c.id) === Number(this.selectedCampaignId));
  }

  private normalizeDateString(value: string): string {
    return value.includes(' ') ? value.replace(' ', 'T') : value;
  }

  // --- EXCEL IMPORT ---

  triggerFileInput(): void {
    if (!this.selectedCampaignId) {
      this.showError('Vui lòng chọn đợt ĐATN trước.');
      return;
    }
    if (!this.ensureStudentTargetDepartmentSelected()) {
      return;
    }
    this.fileInput.nativeElement.click();
  }

  onFileChange(event: any): void {
    if (!this.ensureStudentTargetDepartmentSelected()) {
      if (event?.target) {
        event.target.value = '';
      }
      return;
    }
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e: any) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const students = parseStudentImport(workbook, this.academicMajors);

        const req: ImportStudentRequest = {
          campaign_id: this.selectedCampaignId!,
          department_id: this.getStudentTargetDepartmentId()!,
          students: students,
        };

        this.isLoading = true;
        this.studentCampaignService.importStudents(req).subscribe({
          next: () => {
            this.showSuccess(`Đã import thành công ${students.length} sinh viên.`);
            this.loadStudents();
          },
          error: (err) => {
            this.showError(err.message || 'Lỗi khi import file');
            this.isLoading = false;
          },
        });
      } catch (error: any) {
        this.showError(error.message || 'Lỗi đọc file Excel. Định dạng không được hỗ trợ.');
      }
    };
    reader.readAsArrayBuffer(file);
    // Reset file input
    event.target.value = null;
  }

  downloadTemplate(): void {
    try {
      XLSX.writeFile(
        studentImportWorkbook(this.academicMajors, this.selectedMajorId),
        'Template_Import_SinhVien.xlsx'
      );
    } catch (error: any) {
      this.showError(error.message || 'Không thể tạo mẫu Excel.');
    }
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

  getStudentFirstName(student: any): string {
    if (student?.first_name) return student.first_name;
    return this.splitFullName(student?.full_name || '').firstName;
  }

  openAssignModalForOne(student: any): void {
    const studentId = typeof student === 'object' ? student.id : student;
    const studentObj =
      typeof student === 'object' ? student : this.students.find((s) => s.id === studentId);
    this.selectedStudentIds.clear();
    this.selectedStudentIds.add(studentId);
    this.openAssignModal('MANUAL');
  }

  openAutoAssignModal(): void {
    this.openAssignModal('AUTO');
  }

  get selectedStudentsForAssignment(): any[] {
    return this.students.filter((student) => this.selectedStudentIds.has(student.id));
  }

  openUnassignConfirmForOne(student: any): void {
    this.studentsToUnassign = [student];
    this.isUnassignConfirmOpen = true;
  }

  openBulkUnassignConfirm(): void {
    if (this.selectedStudentIds.size === 0) {
      this.showError('Vui lòng chọn ít nhất 1 sinh viên.');
      return;
    }
    const list = this.students.filter((s) => this.selectedStudentIds.has(s.id));
    this.studentsToUnassign = list;
    this.isUnassignConfirmOpen = true;
  }

  closeUnassignConfirm(): void {
    this.isUnassignConfirmOpen = false;
    this.studentsToUnassign = [];
  }

  confirmUnassignGvhd(): void {
    if (this.studentsToUnassign.length === 0) return;

    const assignments: AssignItem[] = this.studentsToUnassign.map((s) => ({
      student_campaign_id: s.id,
      gvhd_ids: [],
    }));

    const req: AssignRequest = { assignments };

    this.isLoading = true;
    this.studentCampaignService.assignGvhd(req).subscribe({
      next: () => {
        const count = this.studentsToUnassign.length;
        this.closeUnassignConfirm();
        this.showSuccess(`Đã hủy phân công GVHD cho ${count} sinh viên thành công.`);
        this.selectedStudentIds.clear();
        this.loadStudents();
      },
      error: (err) => {
        this.showError(err.message || 'Lỗi khi hủy phân công');
        this.isLoading = false;
      },
    });
  }

  // --- MESSAGING ---

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
}
