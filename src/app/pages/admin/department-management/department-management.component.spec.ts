import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NzModalService } from 'ng-zorro-antd/modal';
import { ModalContentComponent } from '../../../shared/components/modal-content/modal-content.component';
import { of, Subject, throwError } from 'rxjs';
import { BasePagination, DepartmentResponse } from '../../../core/models/base.model';
import { DepartmentService } from '../../../core/services/department.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserService } from '../../../core/services/user.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { DepartmentManagementComponent } from './department-management.component';
import { DepartmentManagementFormComponent } from './department-management-form/department-management-form.component';
import { DepartmentTeacherFormComponent } from './department-teacher-form/department-teacher-form.component';
import { DepartmentTeacherViewComponent } from './department-teacher-view/department-teacher-view.component';

describe('DepartmentManagementComponent deletion', () => {
  let fixture: ComponentFixture<DepartmentManagementComponent>;
  let component: DepartmentManagementComponent;
  let departments: jasmine.SpyObj<DepartmentService>;
  let toast: jasmine.SpyObj<ToastService>;
  let modalService: jasmine.SpyObj<NzModalService>;
  const faculty: DepartmentResponse = {
    id: 1,
    parent_id: null,
    parent_name: null,
    code: 'CNTT',
    name: 'Khoa Công nghệ thông tin',
    status: 'ACTIVE',
    children_count: 1,
    created_at: '',
  };
  const otherFaculty: DepartmentResponse = {
    ...faculty,
    id: 2,
    code: 'XD',
    name: 'Khoa Xây dựng',
    children_count: 0,
  };
  const sub: DepartmentResponse = {
    ...faculty,
    id: 3,
    parent_id: 1,
    code: 'CNPM',
    name: 'Công nghệ phần mềm',
    children_count: 0,
  };
  function page(
    data: DepartmentResponse[],
    currentPage = 1,
    total = data.length
  ): BasePagination<DepartmentResponse> {
    return {
      data,
      current_page: currentPage,
      last_page: Math.max(1, Math.ceil(total / 20)),
      total,
    };
  }

  beforeEach(async () => {
    modalService = jasmine.createSpyObj('NzModalService', ['create']);
    departments = jasmine.createSpyObj('DepartmentService', [
      'getDepartments',
      'getChildren',
      'delete',
    ]);
    departments.getDepartments.and.returnValue(of(page([faculty, otherFaculty])));
    departments.getChildren.and.returnValue(of([sub]));
    departments.delete.and.returnValue(of(void 0));
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [
        DepartmentManagementComponent,
        DepartmentManagementFormComponent,
        DepartmentTeacherFormComponent,
        DepartmentTeacherViewComponent,
        ModalContentComponent,
        ModalComponent,
        PaginationComponent,
      ],
      providers: [
        { provide: NzModalService, useValue: modalService },
        { provide: DepartmentService, useValue: departments },
        { provide: ToastService, useValue: toast },
        { provide: UserService, useValue: {} },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DepartmentManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function clickDelete(title: string): void {
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `button[title="${title}"]`
    )!;
    button.click();
    fixture.detectChanges();
  }

  function modalButton(text: string): HTMLButtonElement {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-modal button')
    ).find((button) => button.textContent?.trim() === text)!;
  }

  it('opens faculty and sub-department confirmations and cancels without deleting or changing selection', () => {
    component.selectFaculty(otherFaculty);
    clickDelete('Xóa Khoa');
    expect(component.selectedFaculty?.id).toBe(otherFaculty.id);
    expect(fixture.nativeElement.textContent).toContain('Xác nhận xóa Khoa');
    expect(fixture.nativeElement.textContent).toContain(faculty.name);
    expect(departments.delete).not.toHaveBeenCalled();
    modalButton('Hủy bỏ').click();
    fixture.detectChanges();
    expect(component.deletingDepartment).toBeNull();

    component.selectFaculty(faculty);
    fixture.detectChanges();
    clickDelete('Xóa Bộ môn');
    expect(fixture.nativeElement.textContent).toContain('Xác nhận xóa Bộ môn');
    expect(fixture.nativeElement.textContent).toContain(sub.code);
    modalButton('Hủy bỏ').click();
    expect(component.deletingDepartment).toBeNull();
    expect(departments.delete).not.toHaveBeenCalled();
  });

  it('deletes only after confirmation and refreshes sub-departments and faculty counts', () => {
    clickDelete('Xóa Bộ môn');
    departments.getChildren.and.returnValue(of([]));
    departments.getDepartments.and.returnValue(
      of(page([{ ...faculty, children_count: 0 }, otherFaculty]))
    );
    modalButton('Xác nhận xóa').click();
    fixture.detectChanges();
    expect(departments.delete).toHaveBeenCalledOnceWith(sub.id);
    expect(component.deletingDepartment).toBeNull();
    expect(component.subDepartments).toEqual([]);
    expect(component.selectedFaculty?.children_count).toBe(0);
    expect(toast.success).toHaveBeenCalledWith('Xóa Bộ môn thành công.');
  });

  it('disables confirmation and cancellation and prevents duplicate deletion while pending', () => {
    const pending = new Subject<void>();
    departments.delete.and.returnValue(pending);
    clickDelete('Xóa Bộ môn');
    modalButton('Xác nhận xóa').click();
    fixture.detectChanges();
    expect(modalButton('Đang xóa...').disabled).toBeTrue();
    expect(modalButton('Hủy bỏ').disabled).toBeTrue();
    component.deleteDepartment();
    component.closeDeleteModal();
    component.openDeleteModal(otherFaculty);
    expect(departments.delete).toHaveBeenCalledOnceWith(sub.id);
    expect(component.deletingDepartment?.id).toBe(sub.id);
    pending.next();
    expect(component.isDeleting).toBeFalse();
    expect(component.deletingDepartment).toBeNull();
  });

  it('keeps data and the confirmation open and displays the backend reason when deletion fails', () => {
    const message = 'Không thể xóa Bộ môn vì còn tài khoản trực thuộc.';
    departments.delete.and.returnValue(throwError(() => ({ message })));
    clickDelete('Xóa Bộ môn');
    modalButton('Xác nhận xóa').click();
    fixture.detectChanges();
    expect(toast.error).toHaveBeenCalledWith(message);
    expect(component.subDepartments).toEqual([sub]);
    expect(component.deletingDepartment?.id).toBe(sub.id);
    expect(modalButton('Xác nhận xóa').disabled).toBeFalse();
    expect(departments.getDepartments).toHaveBeenCalledTimes(1);
  });

  it('selects another faculty after deleting the current one and ignores its old child response', () => {
    const staleChildren = new Subject<DepartmentResponse[]>();
    departments.getChildren.and.returnValue(staleChildren);
    component.loadSubDepartments(faculty.id);
    component.openDeleteModal(faculty);
    departments.getDepartments.and.returnValue(of(page([otherFaculty])));
    departments.getChildren.and.returnValue(of([]));
    component.deleteDepartment();
    staleChildren.next([sub]);
    expect(component.selectedFaculty?.id).toBe(otherFaculty.id);
    expect(component.subDepartments).toEqual([]);
    expect(component.isLoadingSubs).toBeFalse();
  });

  it('clears both panels when the last faculty is deleted', () => {
    component.faculties = [faculty];
    component.openDeleteModal(faculty);
    departments.getDepartments.and.returnValue(of(page([])));
    component.deleteDepartment();
    fixture.detectChanges();
    expect(component.selectedFaculty).toBeNull();
    expect(component.subDepartments).toEqual([]);
    expect(component.totalFaculties).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('Chưa có Khoa nào');
  });

  it('returns to the previous page when deleting the final faculty on a later page', () => {
    component.currentPage = 2;
    component.faculties = [faculty];
    component.openDeleteModal(faculty);
    departments.getDepartments.and.returnValue(of(page([otherFaculty], 1, 20)));
    component.deleteDepartment();
    expect(departments.getDepartments).toHaveBeenCalledWith({ page: 1, limit: 20 });
    expect(component.currentPage).toBe(1);
    expect(component.selectedFaculty?.id).toBe(otherFaculty.id);
  });

  it('preserves the selected faculty when another faculty is deleted', () => {
    component.openDeleteModal(otherFaculty);
    departments.getDepartments.and.returnValue(of(page([faculty])));
    component.deleteDepartment();
    expect(component.selectedFaculty?.id).toBe(faculty.id);
    expect(component.subDepartments).toEqual([sub]);
    expect(departments.getChildren).toHaveBeenCalledTimes(1);
  });
  it('creates department forms with context and refreshes only after a successful result', () => {
    const afterClose = new Subject<any>();
    modalService.create.and.returnValue({
      afterClose,
      destroy: jasmine.createSpy('destroy'),
    } as any);
    component.openCreateSubModal();
    const options = modalService.create.calls.mostRecent().args[0];
    expect(options.nzContent).toBe(DepartmentManagementFormComponent);
    expect(options.nzData).toEqual({
      department: null,
      selectedFaculty: faculty,
      modalType: 'sub',
    });
    expect(options.nzViewContainerRef).toBeDefined();
    const loads = departments.getDepartments.calls.count();
    afterClose.next(undefined);
    expect(departments.getDepartments.calls.count()).toBe(loads);
    afterClose.next({ Success: true, data: sub });
    expect(departments.getDepartments.calls.count()).toBe(loads + 1);
  });
});
