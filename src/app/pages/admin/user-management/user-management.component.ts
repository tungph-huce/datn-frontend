import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  UserManagementFormComponent,
  UserManagementFormData,
} from './user-management-form/user-management-form.component';
import { ActivatedRoute } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { UserService, UserAccountType } from '../../../core/services/user.service';
import { DepartmentService } from '../../../core/services/department.service';
import {
  UserResponse,
  PaginationRequest,
  DepartmentResponse,
} from '../../../core/models/base.model';

@Component({
  standalone: false,
  selector: 'app-user-management',
  templateUrl: './user-management.component.html',
  styleUrls: ['./user-management.component.scss'],
})
export class UserManagementComponent implements OnInit, OnDestroy {
  private readonly ownedModals = new Set<NzModalRef>();
  private readonly modalTeardown$ = new Subject<void>();
  accountType: UserAccountType = 'STAFF';

  private userLoad?: Subscription;
  private facultyLoad?: Subscription;
  private readonly destroyed$ = new Subject<void>();

  isDeleteConfirmOpen = false;

  isLoading = false;

  isDeleting = false;

  currentPage = 1;

  pageSize = 10;

  totalItems = 0;

  users: UserResponse[] = [];

  deletingUser: UserResponse | null = null;

  readonly allRoles = [
    { value: 'ADMIN', label: 'Quản trị viên (Admin)' },
    { value: 'LDKBM', label: 'Lãnh đạo Khoa/Bộ môn' },
    { value: 'GVHD', label: 'Giáo viên hướng dẫn' },
    { value: 'STUDENT', label: 'Sinh viên' },
  ];

  get isStudentManagement(): boolean {
    return this.accountType === 'STUDENT';
  }

  get pageTitle(): string {
    return this.isStudentManagement ? 'Tài khoản sinh viên' : 'Tài khoản cán bộ';
  }

  get roles(): { value: string; label: string }[] {
    return this.allRoles.filter((role) =>
      this.isStudentManagement ? role.value === 'STUDENT' : role.value !== 'STUDENT'
    );
  }

  searchQuery = '';

  selectedRole = '';

  selectedFacultyId: number | null = null;

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadUsers();
  }

  loadUsers(): void {
    this.userLoad?.unsubscribe();
    this.isLoading = true;
    const request: PaginationRequest = {
      page: this.currentPage,
      limit: this.pageSize,
      searchText: this.searchQuery ? this.searchQuery.trim() : undefined,
    };

    this.userLoad = this.userService
      .getUsers(
        request,
        this.isStudentManagement ? 'STUDENT' : this.selectedRole || undefined,
        this.selectedFacultyId || undefined,
        this.accountType
      )
      .subscribe({
        next: (pagination) => {
          this.users = pagination.data || [];
          this.totalItems = pagination.total || 0;
          this.currentPage = pagination.current_page || 1;
          this.isLoading = false;
        },
        error: (err) => {
          this.toastService.error(err?.message || 'Không thể tải danh sách tài khoản');
          this.isLoading = false;
        },
      });
  }

  loadFaculties(): void {
    this.facultyLoad?.unsubscribe();
    this.facultyLoad = this.departmentService.getDepartments({ page: 1, limit: 1000 }).subscribe({
      next: (res) => {
        this.faculties = res.data.filter((d) => d.status === 'ACTIVE') || [];
      },
    });
  }

  toggleStatus(user: UserResponse): void {
    this.userService.toggleStatus(user.id).subscribe({
      next: () => {
        this.loadUsers();
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Đổi trạng thái thất bại');
      },
    });
  }

  openDeleteConfirm(user: UserResponse): void {
    this.deletingUser = user;
    this.isDeleteConfirmOpen = true;
  }

  closeDeleteConfirm(): void {
    if (this.isDeleting) {
      return;
    }
    this.isDeleteConfirmOpen = false;
    this.deletingUser = null;
  }

  confirmDeleteUser(): void {
    if (!this.deletingUser) {
      return;
    }
    this.isDeleting = true;
    this.userService.delete(this.deletingUser.id).subscribe({
      next: () => {
        this.toastService.success('Xóa tài khoản thành công');
        this.isDeleting = false;
        this.isDeleteConfirmOpen = false;
        this.deletingUser = null;
        this.loadUsers();
      },
      error: (err) => {
        this.toastService.error(err?.message || 'Xóa tài khoản thất bại');
        this.isDeleting = false;
      },
    });
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadUsers();
  }

  getStatusLabel(status: string): string {
    return status === 'ACTIVE' ? 'Đang hoạt động' : 'Bị khóa';
  }

  getRoleLabel(role: string): string {
    const found = this.allRoles.find((r) => r.value === role);
    return found ? found.label : role;
  }
  faculties: DepartmentResponse[] = [];
  constructor(
    private toastService: ToastService,
    private userService: UserService,
    private departmentService: DepartmentService,
    private route: ActivatedRoute,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}
  ngOnInit(): void {
    this.route.data.pipe(takeUntil(this.destroyed$)).subscribe((data) => {
      const accountType = data['accountType'] === 'STUDENT' ? 'STUDENT' : 'STAFF';
      if (accountType !== this.accountType) {
        this.closeOwnedModals();
        this.accountType = accountType;
        this.currentPage = 1;
        this.searchQuery = '';
        this.selectedRole = '';
        this.selectedFacultyId = null;
        this.closeDeleteConfirm();
      }
      this.loadUsers();
    });
    this.loadFaculties();
  }
  ngOnDestroy(): void {
    this.closeOwnedModals();
    this.modalTeardown$.complete();
    this.destroyed$.next();
    this.destroyed$.complete();
    this.userLoad?.unsubscribe();
    this.facultyLoad?.unsubscribe();
  }
  openCreateModal(): void {
    this.openForm(null);
  }
  openEditModal(user: UserResponse): void {
    this.openForm(user);
  }

  private openForm(user: UserResponse | null): void {
    const modal = this.modalService.create<
      UserManagementFormComponent,
      UserManagementFormData,
      ModalResult<UserResponse>
    >({
      nzTitle: '',
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzWidth: 672,
      nzContent: UserManagementFormComponent,
      nzData: { user, accountType: this.accountType, faculties: [...this.faculties] },
      nzOnCancel: (instance) => (instance.isSaving ? false : undefined),
    });
    this.ownedModals.add(modal);
    modal.afterClose
      .pipe(
        takeUntil(this.modalTeardown$),
        finalize(() => this.ownedModals.delete(modal))
      )
      .subscribe((result) => {
        if (!result?.Success) return;
        if (!user) this.currentPage = 1;
        this.loadUsers();
      });
  }
  private closeOwnedModals(): void {
    const modals = [...this.ownedModals];
    this.modalTeardown$.next();
    modals.forEach((modal) => modal.destroy());
    this.ownedModals.clear();
  }
}
