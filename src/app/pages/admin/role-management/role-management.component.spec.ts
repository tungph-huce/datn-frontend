import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { RoleManagementComponent } from './role-management.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { RbacService, AccessRole } from '../../../core/services/rbac.service';
import { ToastService } from '../../../core/services/toast.service';

describe('Admin role management', () => {
  let component: RoleManagementComponent;
  let fixture: ComponentFixture<RoleManagementComponent>;
  let rbac: jasmine.SpyObj<RbacService>;
  const role: AccessRole = {
    id: 10,
    code: 'VIEWER',
    name: 'Người xem',
    description: '',
    builtIn: false,
    permissions: ['academic.read'],
  };
  beforeEach(async () => {
    rbac = jasmine.createSpyObj('RbacService', [
      'roles',
      'permissions',
      'create',
      'update',
      'delete',
    ]);
    rbac.roles.and.returnValue(of([role]));
    rbac.permissions.and.returnValue(
      of([
        { code: 'academic.read', name: 'Xem ngành', category: 'Ngành', adminOnly: false },
        { code: 'rbac.manage', name: 'Quản lý quyền', category: 'Quản trị', adminOnly: true },
      ])
    );
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule],
      declarations: [RoleManagementComponent, ModalComponent],
      providers: [
        { provide: RbacService, useValue: rbac },
        {
          provide: ToastService,
          useValue: { success: jasmine.createSpy(), error: jasmine.createSpy() },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RoleManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });
  it('allows every permission choice and preserves existing checks when adding another permission', () => {
    component.openRole(role);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Người xem');
    const choice = [...fixture.nativeElement.querySelectorAll('label.choice')].find((e: any) =>
      e.textContent.includes('rbac.manage')
    ) as HTMLElement;
    const checkbox = choice.querySelector('input')!;
    expect(checkbox.disabled).toBeFalse();
    expect(checkbox.checked).toBeFalse();
    checkbox.click();
    fixture.detectChanges();
    expect(component.selectedPermissions).toEqual(new Set(['academic.read', 'rbac.manage']));
    const updated = { ...role, permissions: ['academic.read', 'rbac.manage'] };
    rbac.update.and.returnValue(of(updated));
    component.saveRole();
    expect(rbac.update).toHaveBeenCalledWith(role.id, {
      code: role.code,
      name: role.name,
      description: '',
      permissions: ['academic.read', 'rbac.manage'],
    });
  });
  it('preserves the form after server rejection and prevents duplicate saves', () => {
    component.openRole(role);
    rbac.update.and.returnValue(throwError(() => new Error('Không thể lưu')));
    component.saveRole();
    expect(component.editorOpen).toBeTrue();
    expect(component.saving).toBeFalse();
    const pending = new Subject<AccessRole>();
    rbac.update.and.returnValue(pending);
    component.saveRole();
    component.saveRole();
    expect(rbac.update).toHaveBeenCalledTimes(2);
    pending.next(role);
    pending.complete();
    expect(component.editorOpen).toBeFalse();
  });

  it('keeps assigned roles visible when deletion is rejected', () => {
    component.deleting = role;
    rbac.delete.and.returnValue(throwError(() => new Error('Vai trò đang được sử dụng')));
    component.deleteRole();
    expect(component.deleting).toBe(role);
    expect(component.roles).toContain(role);
  });
  it('opens Admin for editing without automatically selecting or clearing permissions', () => {
    const adminRole = { ...role, code: 'ADMIN', builtIn: true };
    component.openRole(adminRole);
    fixture.detectChanges();
    expect(component.selectedPermissions).toEqual(new Set(adminRole.permissions));
    expect(rbac.update).not.toHaveBeenCalled();
    for (const checkbox of fixture.nativeElement.querySelectorAll('fieldset input[type=checkbox]'))
      expect(checkbox.disabled).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain('Lưu vai trò');
    rbac.update.and.returnValue(of(adminRole));
    component.saveRole();
    expect(rbac.update).toHaveBeenCalledWith(adminRole.id, {
      code: 'ADMIN',
      name: adminRole.name,
      description: '',
      permissions: ['academic.read'],
    });
  });

  it('excludes the Student role even from an older catalog response', () => {
    const studentRole = { ...role, id: 20, code: 'STUDENT', name: 'Sinh viên', builtIn: true };
    rbac.roles.and.returnValue(of([role, studentRole]));
    component.load();
    fixture.detectChanges();
    expect(component.roles.map((r) => r.code)).toEqual(['VIEWER']);
    expect(fixture.nativeElement.textContent).not.toContain('STUDENT');
    component.openRole(studentRole);
    expect(component.editorOpen).toBeFalse();
  });

  it('shows role configuration directly after assignment and history are removed', () => {
    expect(fixture.nativeElement.querySelector('nav[aria-label="Quản lý phân quyền"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Lịch sử thay đổi');
    expect(fixture.nativeElement.textContent).not.toContain('Chọn tài khoản');
    expect(fixture.nativeElement.querySelector('table').textContent).toContain(role.name);
    fixture.nativeElement.querySelector('button.primary').click();
    fixture.detectChanges();
    expect(component.editorOpen).toBeTrue();
    expect(component.editing).toBeNull();
  });
});
