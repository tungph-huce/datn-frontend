import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import {
  AccessPermission,
  AccessRole,
  RbacService,
} from '../../../core/services/rbac.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  standalone: false,
  selector: 'app-role-management',
  templateUrl: './role-management.component.html',
  styleUrls: ['./role-management.component.scss'],
})
export class RoleManagementComponent implements OnInit, OnDestroy {
  private readonly destroyed = new Subject<void>();
  roles: AccessRole[] = [];
  permissions: AccessPermission[] = [];
  loading = false;
  loadError = false;
  saving = false;
  editorOpen = false;
  editing: AccessRole | null = null;
  code = '';
  name = '';
  description = '';
  selectedPermissions = new Set<string>();
  deleting: AccessRole | null = null;

  constructor(
    private rbac: RbacService,
    private toast: ToastService,
  ) {}
  ngOnInit(): void {
    this.load();
  }
  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }
  get permissionGroups(): { name: string; items: AccessPermission[] }[] {
    return [...new Set(this.permissions.map((p) => p.category))].map(
      (name) => ({
        name,
        items: this.permissions.filter((p) => p.category === name),
      }),
    );
  }

  load(): void {
    this.loading = true;
    this.loadError = false;
    forkJoin({ roles: this.rbac.roles(), permissions: this.rbac.permissions() })
      .pipe(
        takeUntil(this.destroyed),
        finalize(() => (this.loading = false)),
      )
      .subscribe({
        next: (result) => {
          this.roles = result.roles.filter((role) => role.code !== 'STUDENT');
          this.permissions = result.permissions;
        },
        error: (error) => {
          this.loadError = true;
          this.toast.error(error.message || 'Không thể tải phân quyền.');
        },
      });
  }
  openRole(role: AccessRole | null): void {
    if (this.saving || role?.code === 'STUDENT') return;
    this.editing = role;
    this.code = role?.code || '';
    this.name = role?.name || '';
    this.description = role?.description || '';
    this.selectedPermissions = new Set(role?.permissions || []);
    this.editorOpen = true;
  }
  togglePermission(code: string, checked: boolean): void {
    if (this.saving) return;
    checked
      ? this.selectedPermissions.add(code)
      : this.selectedPermissions.delete(code);
  }
  saveRole(): void {
    if (this.saving) return;
    const code = this.code.trim().toUpperCase(),
      name = this.name.trim();
    if (
      !/^[A-Z][A-Z0-9_]{2,59}$/.test(code) ||
      !name ||
      name.length > 120 ||
      this.description.length > 500
    ) {
      this.toast.error(
        'Nhập tên vai trò và mã từ 3–60 ký tự: chữ in hoa, số hoặc dấu gạch dưới.',
      );
      return;
    }
    const input = {
      code,
      name,
      description: this.description.trim(),
      permissions: [...this.selectedPermissions],
    };
    this.saving = true;
    const request = this.editing
      ? this.rbac.update(this.editing.id, input)
      : this.rbac.create(input);
    request
      .pipe(
        takeUntil(this.destroyed),
        finalize(() => (this.saving = false)),
      )
      .subscribe({
        next: () => {
          this.editorOpen = false;
          this.toast.success('Đã lưu vai trò và quyền.');
          this.load();
        },
        error: (error) =>
          this.toast.error(error.message || 'Không thể lưu vai trò.'),
      });
  }
  deleteRole(): void {
    if (!this.deleting || this.saving || this.deleting.builtIn) return;
    this.saving = true;
    this.rbac
      .delete(this.deleting.id)
      .pipe(
        takeUntil(this.destroyed),
        finalize(() => (this.saving = false)),
      )
      .subscribe({
        next: () => {
          this.deleting = null;
          this.toast.success('Đã xóa vai trò.');
          this.load();
        },
        error: (error) =>
          this.toast.error(error.message || 'Không thể xóa vai trò.'),
      });
  }
}
