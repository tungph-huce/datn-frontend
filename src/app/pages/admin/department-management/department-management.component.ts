import { ToastService } from '../../../core/services/toast.service';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { DepartmentService, DepartmentRequest } from '../../../core/services/department.service';
import { DepartmentResponse, PaginationRequest, UserResponse } from '../../../core/models/base.model';
import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-department-management',
  templateUrl: './department-management.component.html',
  styleUrls: ['./department-management.component.scss']
})
export class DepartmentManagementComponent implements OnInit, OnDestroy {
  isLoading = false;
  private facultyLoad?: Subscription;
  private subDepartmentLoad?: Subscription;
  private deleteRequest?: Subscription;
      // --- Khoa (left panel) ---
  faculties: DepartmentResponse[] = [];
  totalFaculties = 0;
  currentPage = 1;
  pageSize = 20;
  selectedFaculty: DepartmentResponse | null = null;

  // --- Bộ môn (right panel) ---
  subDepartments: DepartmentResponse[] = [];
  isLoadingSubs = false;

  // --- Modal ---
  isModalOpen = false;
  isEditMode = false;
  editingId: number | null = null;
  modalType: 'faculty' | 'sub' = 'faculty'; // Đang tạo/sửa Khoa hay Bộ môn
  formCode = '';
  formName = '';

  deletingDepartment: DepartmentResponse | null = null;
  isDeleting = false;

  get deletingDepartmentLabel(): string {
    return this.deletingDepartment?.parent_id == null ? 'Khoa' : 'Bộ môn';
  }

  constructor(
    private toastService: ToastService, 
    private departmentService: DepartmentService,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    this.loadFaculties();
  }

  ngOnDestroy(): void {
    this.facultyLoad?.unsubscribe();
    this.subDepartmentLoad?.unsubscribe();
    this.deleteRequest?.unsubscribe();
  }

  // ==================== KHOA (LEFT PANEL) ====================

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
          this.selectedFaculty = this.faculties.find(faculty => faculty.id === this.selectedFaculty!.id)
            || this.selectedFaculty;
        }

        // Auto-select first faculty if none selected
        if (!this.selectedFaculty && this.faculties.length > 0) {
          this.selectFaculty(this.faculties[0]);
        }
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Không thể tải danh sách khoa');
        this.isLoading = false;
      }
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

  // ==================== BỘ MÔN (RIGHT PANEL) ====================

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
      }
    });
  }

  // ==================== MODAL ====================

  openCreateFacultyModal(): void {
    this.modalType = 'faculty';
    this.isEditMode = false;
    this.editingId = null;
    this.resetForm();
    this.isModalOpen = true;
  }

  openCreateSubModal(): void {
    if (!this.selectedFaculty) {
      this.showError('Vui lòng chọn Khoa trước khi thêm Bộ môn.');
      return;
    }
    this.modalType = 'sub';
    this.isEditMode = false;
    this.editingId = null;
    this.resetForm();
    this.isModalOpen = true;
  }

  openEditModal(dept: DepartmentResponse, type: 'faculty' | 'sub'): void {
    this.modalType = type;
    this.isEditMode = true;
    this.editingId = dept.id;
    this.formCode = dept.code || '';
    this.formName = dept.name || '';
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
  }

  resetForm(): void {
    this.formCode = '';
    this.formName = '';
  }

  getModalTitle(): string {
    if (this.isEditMode) {
      return this.modalType === 'faculty' ? 'Chỉnh sửa Khoa' : 'Chỉnh sửa Bộ môn';
    }
    return this.modalType === 'faculty' ? 'Thêm Khoa mới' : 'Thêm Bộ môn';
  }

  saveDepartment(): void {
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
      name: this.formName.trim()
    };

    this.isLoading = true;

    if (this.isEditMode && this.editingId) {
      this.departmentService.update(this.editingId, request).subscribe({
        next: () => {
          this.closeModal();
          this.showSuccess('Cập nhật thành công.');
          this.refreshAfterSave();
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Cập nhật thất bại');
          this.isLoading = false;
        }
      });
    } else {
      this.departmentService.create(request).subscribe({
        next: () => {
          this.closeModal();
          this.showSuccess(this.modalType === 'faculty' ? 'Tạo Khoa thành công.' : 'Tạo Bộ môn thành công.');
          this.refreshAfterSave();
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Tạo mới thất bại');
          this.isLoading = false;
        }
      });
    }
  }

  refreshAfterSave(): void {
    this.loadFaculties();
    if (this.selectedFaculty) {
      this.loadSubDepartments(this.selectedFaculty.id);
    }
  }

  // ==================== DELETE ====================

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
          if (this.faculties.length === 1 && this.faculties[0].id === department.id && this.currentPage > 1) {
            this.currentPage--;
          }
        } else if (this.selectedFaculty?.id === department.parent_id) {
          this.loadSubDepartments(department.parent_id);
        }
        this.loadFaculties();
      },
      error: err => {
        this.isDeleting = false;
        this.showError(err?.message || `Không thể xóa ${label}. Vui lòng thử lại.`);
      }
    });
  }

  // ==================== TOGGLE STATUS ====================

  toggleFacultyStatus(dept: DepartmentResponse): void {
    this.departmentService.toggleStatus(dept.id).subscribe({
      next: () => {
        this.showSuccess('Đã cập nhật trạng thái.');
        this.loadFaculties();
      },
      error: (err) => this.showError(err?.message || 'Đổi trạng thái thất bại')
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
      error: (err) => this.showError(err?.message || 'Đổi trạng thái thất bại')
    });
  }

  // ==================== TEACHER MODAL ====================

  isTeacherModalOpen = false;
  teacherEmail = '';
  teacherFullName = '';
  teacherPassword = '';
  teacherPhone = '';
  teacherSubDept: DepartmentResponse | null = null;

  openAddTeacherModal(sub: DepartmentResponse): void {
    this.teacherSubDept = sub;
    this.teacherEmail = '';
    this.teacherFullName = '';
    this.teacherPassword = '';
    this.teacherPhone = '';
    this.isTeacherModalOpen = true;
  }

  closeTeacherModal(): void {
    this.isTeacherModalOpen = false;
    this.teacherSubDept = null;
  }

  saveTeacher(): void {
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
      phone: this.teacherPhone.trim()
    };

    this.isLoading = true;
    this.userService.create(payload).subscribe({
      next: () => {
        this.toastService.success('Thêm giảng viên thành công');
        this.closeTeacherModal();
        this.isLoading = false;
        if (this.isTeacherListModalOpen && this.selectedDeptForTeachers?.id === this.teacherSubDept?.id) {
          this.loadTeachersForDept();
        }
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Thêm giảng viên thất bại');
        this.isLoading = false;
      }
    });
  }

  // ==================== TEACHER LIST MODAL ====================

  isTeacherListModalOpen = false;
  teachersInDept: UserResponse[] = [];
  teacherListSearchText = '';
  selectedDeptForTeachers: DepartmentResponse | null = null;
  isTeacherListLoading = false;

  openTeacherListModal(dept: DepartmentResponse): void {
    this.selectedDeptForTeachers = dept;
    this.isTeacherListModalOpen = true;
    this.teacherListSearchText = '';
    this.loadTeachersForDept();
  }

  closeTeacherListModal(): void {
    this.isTeacherListModalOpen = false;
    this.selectedDeptForTeachers = null;
  }

  loadTeachersForDept(): void {
    if (!this.selectedDeptForTeachers) return;
    this.isTeacherListLoading = true;
    this.userService.getUsers({ page: 1, limit: 100, searchText: this.teacherListSearchText }, 'GVHD', this.selectedDeptForTeachers.id)
      .subscribe({
        next: (res) => {
          this.teachersInDept = res.data || [];
          this.isTeacherListLoading = false;
        },
        error: () => {
          this.teachersInDept = [];
          this.isTeacherListLoading = false;
          this.toastService.error('Lỗi tải danh sách giảng viên');
        }
      });
  }

  // ==================== HELPERS ====================

  getStatusLabel(status: string): string {
    return status === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng hoạt động';
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
}
