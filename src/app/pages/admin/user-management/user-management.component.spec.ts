import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NZ_MODAL_DATA, NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import { ModalContentComponent } from '../../../shared/components/modal-content/modal-content.component';
import {
  UserManagementFormComponent,
  UserManagementFormData,
} from './user-management-form/user-management-form.component';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { UserManagementComponent } from './user-management.component';
import { UserService, UserAccountType } from '../../../core/services/user.service';
import { DepartmentService } from '../../../core/services/department.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserResponse, BasePagination } from '../../../core/models/base.model';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';

describe('UserManagementComponent account groups', () => {
  let fixture: ComponentFixture<UserManagementComponent>;
  let component: UserManagementComponent;
  let form: UserManagementFormComponent;
  let formFixture: ComponentFixture<UserManagementFormComponent> | undefined;
  let modalService: jasmine.SpyObj<NzModalService>;
  const modalData: UserManagementFormData = { accountType: 'STAFF', user: null, faculties: [] };
  const modalRef = { destroy: jasmine.createSpy('destroy') };
  let users: jasmine.SpyObj<UserService>;
  let departments: jasmine.SpyObj<DepartmentService>;
  let toast: jasmine.SpyObj<ToastService>;
  let campaigns: jasmine.SpyObj<CampaignService>;
  let api: jasmine.SpyObj<ApiService>;
  const majors = [{ id: 31, code: 'CNTT', name: 'Công nghệ thông tin' }];
  const routeData = new BehaviorSubject({ accountType: 'STAFF' as UserAccountType });
  const route = { data: routeData };
  const emptyPage = { data: [], total: 0, current_page: 1, last_page: 1 };
  const student: UserResponse = {
    id: 7,
    email: 'student@test.invalid',
    full_name: 'Sinh viên',
    role: 'STUDENT',
    status: 'ACTIVE',
    department_id: null,
    department_name: null,
    created_at: '',
    student_code: '00000168',
    class_name: '68A',
    phone: '0900000000',
  };

  beforeEach(async () => {
    formFixture = undefined;
    modalService = jasmine.createSpyObj('NzModalService', ['create']);
    modalService.create.and.callFake((config: any) => {
      formFixture?.destroy();
      Object.assign(modalData, config.nzData);
      const afterClose = new Subject<ModalResult<UserResponse> | undefined>();
      modalRef.destroy.and.callFake((result?: ModalResult<UserResponse>) => {
        afterClose.next(result);
        afterClose.complete();
        formFixture?.destroy();
      });
      formFixture = TestBed.createComponent(UserManagementFormComponent);
      form = formFixture.componentInstance;
      formFixture.detectChanges();
      return { afterClose, getContentComponent: () => form, destroy: modalRef.destroy } as any;
    });
    users = jasmine.createSpyObj('UserService', [
      'getUsers',
      'getById',
      'create',
      'update',
      'toggleStatus',
      'delete',
    ]);
    users.getById.and.returnValue(of({ ...student, student_campaigns: [] }));
    departments = jasmine.createSpyObj('DepartmentService', [
      'getDepartments',
      'getChildren',
      'getById',
    ]);
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    campaigns = jasmine.createSpyObj('CampaignService', ['getCampaignOptions']);
    api = jasmine.createSpyObj('ApiService', ['get']);
    campaigns.getCampaignOptions.and.returnValue(of([{ id: 21, name: 'Đợt ĐATN 2026' }]));
    api.get.and.returnValue(of(majors));
    users.getUsers.and.returnValue(of(emptyPage));
    users.create.and.returnValue(of(student));
    users.update.and.returnValue(of(student));
    users.toggleStatus.and.returnValue(of({}));
    users.delete.and.returnValue(of({}));
    departments.getDepartments.and.returnValue(of(emptyPage));
    departments.getChildren.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [
        UserManagementComponent,
        UserManagementFormComponent,
        ModalContentComponent,
        ModalComponent,
        PaginationComponent,
      ],
      providers: [
        { provide: NzModalService, useValue: modalService },
        { provide: NZ_MODAL_DATA, useValue: modalData },
        { provide: NzModalRef, useValue: modalRef },
        { provide: UserService, useValue: users },
        { provide: DepartmentService, useValue: departments },
        { provide: CampaignService, useValue: campaigns },
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: route },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    formFixture?.destroy();
  });

  function detectChanges(): void {
    fixture.detectChanges();
    if (formFixture && !formFixture.componentRef.hostView.destroyed) formFixture.detectChanges();
  }

  async function openPage(accountType: UserAccountType): Promise<void> {
    routeData.next({ accountType });
    fixture = TestBed.createComponent(UserManagementComponent);
    component = fixture.componentInstance;
    detectChanges();
    await fixture.whenStable();
    detectChanges();
  }

  function openCreateModal(): void {
    component.openCreateModal();
    detectChanges();
  }
  function openEditModal(user: UserResponse): void {
    component.openEditModal(user);
    detectChanges();
  }

  function selectStudentEnrollment(): void {
    form.formFacultyId = 10;
    form.formSubDepartmentId = 11;
    form.onSubDepartmentChange();
    form.formMajorId = 31;
    form.formCampaignId = 21;
  }

  it('loads only students and displays their student code and class', async () => {
    users.getUsers.and.returnValue(of({ ...emptyPage, data: [student], total: 1 }));
    await openPage('STUDENT');
    expect(users.getUsers).toHaveBeenCalledWith(
      jasmine.any(Object),
      'STUDENT',
      undefined,
      'STUDENT'
    );
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('h2')!.textContent).toContain('Tài khoản sinh viên');
    expect(html.querySelector('table')!.textContent).toContain('00000168');
    expect(html.querySelector('table')!.textContent).toContain('68A');
    component.selectedRole = 'ADMIN';
    component.loadUsers();
    expect(users.getUsers.calls.mostRecent().args[1]).toBe('STUDENT');
  });

  it('loads staff as a separate server-side group and excludes students from role selection', async () => {
    await openPage('STAFF');
    expect(users.getUsers).toHaveBeenCalledWith(jasmine.any(Object), undefined, undefined, 'STAFF');
    expect(component.roles.map((role) => role.value)).toEqual(['ADMIN', 'LDKBM', 'GVHD']);
    openCreateModal();
    detectChanges();
    expect(form.formRole).toBe('GVHD');
    expect(document.body.querySelector('option[value="STUDENT"]')).toBeNull();
    expect(document.body.querySelector('input[type="password"]')).toBeNull();
    expect(document.body.textContent).toContain('Abc@1234');
  });

  it('creates a student with the correct role and identity fields without requiring a staff password', async () => {
    await openPage('STUDENT');
    openCreateModal();
    detectChanges();
    expect(document.body.querySelector('input[type="password"]')).toBeNull();
    expect(document.body.textContent).toContain('Abc@1234');
    form.formFullName = 'Sinh viên mới';
    form.formEmail = 'new@student.test';
    form.formStudentCode = '00000268';
    form.formClassName = '68B';
    selectStudentEnrollment();
    form.saveUser();
    expect(users.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({
        role: 'STUDENT',
        student_code: '00000268',
        class_name: '68B',
        password: undefined,
        campaign_id: 21,
        major_id: 31,
        department_id: 11,
      })
    );
    expect(modalRef.destroy).toHaveBeenCalledWith(jasmine.objectContaining({ Success: true }));
  });

  it('keeps existing student identity, class and phone when editing the name', async () => {
    await openPage('STUDENT');
    openEditModal(student);
    form.formFullName = 'Tên cập nhật';
    form.saveUser();
    expect(users.update).toHaveBeenCalledOnceWith(
      7,
      jasmine.objectContaining({
        full_name: 'Tên cập nhật',
        role: 'STUDENT',
        student_code: '00000168',
        class_name: '68A',
        phone: '0900000000',
        password: undefined,
      })
    );
  });

  it('keeps staff-specific requirements and sends the selected department and degree', async () => {
    await openPage('STAFF');
    openCreateModal();
    form.formFullName = 'Giảng viên';
    form.formEmail = 'teacher@staff.test';
    form.saveUser();
    expect(users.create).not.toHaveBeenCalled();
    form.formFacultyId = 10;
    form.formSubDepartmentId = 11;
    form.formAcademicDegree = 'TIEN_SI';
    form.saveUser();
    expect(users.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({
        role: 'GVHD',
        department_id: 11,
        academic_degree: 'TIEN_SI',
        password: undefined,
      })
    );
  });

  it('blocks creating an account with a role from the other group', async () => {
    await openPage('STAFF');
    openCreateModal();
    form.formFullName = 'Sai nhóm';
    form.formEmail = 'wrong@group.test';
    form.formPassword = 'StrongTest@2026!';
    form.formRole = 'STUDENT';
    form.saveUser();
    expect(users.create).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Vui lòng chọn vai trò thuộc đúng nhóm tài khoản.');
  });

  it('only sends a password when explicitly changing it in edit mode', async () => {
    await openPage('STUDENT');
    openEditModal(student);
    detectChanges();
    expect(document.body.querySelector('input[type="password"]')!.getAttribute('placeholder')).toBe(
      'Bỏ trống nếu không đổi'
    );
    expect(form.formPassword).toBe('');
    form.formPassword = 'Changed-Password@2026!';
    form.saveUser();
    expect(users.update).toHaveBeenCalledOnceWith(
      student.id,
      jasmine.objectContaining({ password: 'Changed-Password@2026!' })
    );
    openCreateModal();
    form.formEmail = 'new@student.test';
    form.formFullName = 'Sinh viên mới';
    form.formStudentCode = '00000268';
    selectStudentEnrollment();
    form.formPassword = 'Stale-Password-Ignored!';
    form.saveUser();
    expect(users.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ password: undefined })
    );
  });

  it('requires a valid cohort, selected campaign and major before creating a student', async () => {
    await openPage('STUDENT');
    openCreateModal();
    form.formEmail = 'new@student.test';
    form.formFullName = 'Sinh viên mới';
    selectStudentEnrollment();
    form.formStudentCode = 'invalid';
    form.saveUser();
    expect(users.create).not.toHaveBeenCalled();
    form.formStudentCode = '00000268';
    form.formCampaignId = null;
    form.saveUser();
    expect(users.create).not.toHaveBeenCalled();
    form.formCampaignId = 21;
    form.formMajorId = 999;
    form.saveUser();
    expect(users.create).not.toHaveBeenCalled();
    form.formMajorId = 31;
    form.saveUser();
    expect(users.create).toHaveBeenCalledTimes(1);
  });

  it('clears the selected major and ignores stale responses after changing department', async () => {
    await openPage('STUDENT');
    openCreateModal();
    const stale = new Subject<typeof majors>();
    api.get.and.returnValues(stale.asObservable(), of([{ id: 32, code: 'XD', name: 'Xây dựng' }]));
    form.formSubDepartmentId = 11;
    form.onSubDepartmentChange();
    form.formMajorId = 31;
    form.formSubDepartmentId = 12;
    form.onSubDepartmentChange();
    stale.next(majors);
    expect(form.formMajorId).toBeNull();
    expect(form.academicMajors.map((m) => m.id)).toEqual([32]);
    expect(api.get.calls.mostRecent().args[0]).toBe('/base/academic/majors?department_id=12');
    form.formFacultyId = 20;
    form.onFacultyChange();
    expect(form.formSubDepartmentId).toBeNull();
    expect(form.academicMajors).toEqual([]);
  });

  it('shows campaign and major loading failures and blocks enrollment until retry succeeds', async () => {
    campaigns.getCampaignOptions.and.returnValue(throwError(() => new Error('offline')));
    await openPage('STUDENT');
    openCreateModal();
    form.formEmail = 'new@student.test';
    form.formFullName = 'Sinh viên mới';
    form.formStudentCode = '00000268';
    selectStudentEnrollment();
    form.saveUser();
    detectChanges();
    expect(users.create).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Không thể tải đợt ĐATN');
    campaigns.getCampaignOptions.and.returnValue(of([{ id: 21, name: 'Đợt 2026' }]));
    form.loadCampaignOptions();
    api.get.and.returnValue(throwError(() => new Error('offline')));
    form.onSubDepartmentChange();
    form.formMajorId = 31;
    form.saveUser();
    detectChanges();
    expect(users.create).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Không thể tải ngành');
    api.get.and.returnValue(of(majors));
    form.onSubDepartmentChange();
    form.formMajorId = 31;
    form.saveUser();
    expect(users.create).toHaveBeenCalledTimes(1);
  });

  it('lets an existing student enroll when updating and clears enrollment for the next account', async () => {
    await openPage('STUDENT');
    openEditModal(student);
    detectChanges();
    expect(document.body.querySelector('select[aria-label="Đợt ĐATN"]')).not.toBeNull();
    selectStudentEnrollment();
    form.saveUser();
    expect(users.update).toHaveBeenCalledWith(
      7,
      jasmine.objectContaining({ campaign_id: 21, major_id: 31, department_id: 11 })
    );
    openEditModal(student);
    expect(form.formCampaignId).toBeNull();
    expect(form.formMajorId).toBeNull();
    form.saveUser();
    expect(users.update.calls.mostRecent().args[1].campaign_id).toBeUndefined();
  });

  it('prefills the saved campaign from assignment records and preserves it when saving account information', async () => {
    const enrollment = {
      student_campaign_id: 90,
      campaign_id: 42,
      campaign_name: 'Đợt từ phân công',
      campaign_status: 'INACTIVE',
      department_id: 11,
      department_name: 'Bộ môn CNTT',
      faculty_id: 10,
      major_id: 31,
      major_name: 'Công nghệ thông tin',
      cohort: '68',
    };
    users.getById.and.returnValue(of({ ...student, student_campaign: enrollment }));
    await openPage('STUDENT');
    openEditModal(student);
    detectChanges();
    await fixture.whenStable();
    detectChanges();
    expect(users.getById).toHaveBeenCalledWith(7);
    expect(form.formCampaignId).toBe(42);
    expect(form.formMajorId).toBe(31);
    expect(form.formSubDepartmentId).toBe(11);
    expect(form.campaignOptions.some((c) => c.id === 42)).toBeTrue();
    expect(document.body.textContent).toContain('Đợt từ phân công');
    const select = document.body.querySelector(
      'select[aria-label="Đợt ĐATN"]'
    ) as HTMLSelectElement;
    expect(select.selectedOptions[0].textContent).toContain('Đợt từ phân công');
    expect(select.disabled).toBeTrue();
    form.formFullName = 'Đổi tên';
    form.saveUser();
    expect(users.update.calls.mostRecent().args[1].campaign_id).toBeUndefined();
    openEditModal(student);
    expect(form.formCampaignId).toBe(42);
  });

  it('flags legacy duplicate campaigns and blocks saving instead of choosing one silently', async () => {
    const base = {
      student_campaign_id: 90,
      department_id: 11,
      department_name: 'Bộ môn CNTT',
      faculty_id: 10,
      major_id: 31,
      major_name: 'CNTT',
      cohort: '68',
    };
    const options = new Subject<{ id: number; name: string }[]>();
    campaigns.getCampaignOptions.and.returnValue(options.asObservable());
    users.getById.and.returnValue(
      of({
        ...student,
        student_campaigns: [
          { ...base, campaign_id: 42, campaign_name: 'Đợt cũ', campaign_status: 'INACTIVE' },
          { ...base, campaign_id: 43, campaign_name: 'Đợt hiện tại', campaign_status: 'ACTIVE' },
        ],
      })
    );
    await openPage('STUDENT');
    openEditModal(student);
    expect(form.formCampaignId).toBeNull();
    expect(form.enrollmentConflict).toBeTrue();
    options.next([{ id: 21, name: 'Đợt mới' }]);
    expect(form.campaignOptions.map((c) => c.id)).toEqual([21, 42, 43]);
    form.saveUser();
    expect(users.update).not.toHaveBeenCalled();
    detectChanges();
    expect(document.body.textContent).toContain('Mỗi sinh viên chỉ được gán một đợt');
  });

  it('blocks saving when the saved enrollment detail fails to load and supports retry', async () => {
    users.getById.and.returnValue(throwError(() => new Error('offline')));
    await openPage('STUDENT');
    openEditModal(student);
    form.saveUser();
    detectChanges();
    expect(users.update).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Không thể tải hồ sơ đợt ĐATN');
    users.getById.and.returnValue(of({ ...student, student_campaigns: [] }));
    form.loadStudentDetail();
    form.saveUser();
    expect(users.update).toHaveBeenCalledTimes(1);
  });

  it('ignores stale detail when another account is opened', async () => {
    const stale = new Subject<UserResponse>();
    users.getById.and.returnValues(
      stale.asObservable(),
      of({ ...student, id: 8, full_name: 'Tài khoản khác', student_campaigns: [] })
    );
    await openPage('STUDENT');
    openEditModal(student);
    expect(form.isLoadingDetail).toBeTrue();
    openEditModal({ ...student, id: 8 });
    stale.next({ ...student, full_name: 'Dữ liệu cũ' });
    expect(form.formFullName).toBe('Tài khoản khác');
    expect(form.editingId).toBe(8);
  });

  it('retains the group while filtering and paginating', async () => {
    await openPage('STAFF');
    component.currentPage = 3;
    component.searchQuery = ' Khoa ';
    component.selectedRole = 'LDKBM';
    component.selectedFacultyId = 10;
    component.onFilterChange();
    expect(users.getUsers.calls.mostRecent().args).toEqual([
      { page: 1, limit: 10, searchText: 'Khoa' },
      'LDKBM',
      10,
      'STAFF',
    ]);
    component.onPageChange(2);
    expect(users.getUsers.calls.mostRecent().args[0].page).toBe(2);
    expect(users.getUsers.calls.mostRecent().args[3]).toBe('STAFF');
  });

  it('does not let a slow old search overwrite the latest results', async () => {
    await openPage('STUDENT');
    const stale = new Subject<BasePagination<UserResponse>>();
    users.getUsers.and.returnValues(
      stale.asObservable(),
      of({ ...emptyPage, data: [student], total: 1 })
    );
    component.searchQuery = 'old';
    component.onFilterChange();
    component.searchQuery = 'new';
    component.onFilterChange();
    stale.next({ ...emptyPage, data: [], total: 0 });
    expect(component.users).toEqual([student]);
    expect(component.totalItems).toBe(1);
  });

  it('refreshes the student group after locking and deleting a student', async () => {
    await openPage('STUDENT');
    component.toggleStatus(student);
    expect(users.toggleStatus).toHaveBeenCalledOnceWith(student.id);
    component.openDeleteConfirm(student);
    component.confirmDeleteUser();
    expect(users.delete).toHaveBeenCalledOnceWith(student.id);
    expect(users.getUsers.calls.mostRecent().args[3]).toBe('STUDENT');
  });
  it('opens the form with typed data and keeps saving dialogs open when cancelled', async () => {
    await openPage('STAFF');
    openCreateModal();
    const options = modalService.create.calls.mostRecent().args[0];
    expect(options.nzContent).toBe(UserManagementFormComponent);
    expect(options.nzData).toEqual({ user: null, accountType: 'STAFF', faculties: [] });
    expect(options.nzViewContainerRef).toBeDefined();
    expect(options.nzMaskClosable).toBeFalse();
    form.isSaving = true;
    expect(
      (options.nzOnCancel as (instance: UserManagementFormComponent) => false)(form)
    ).toBeFalse();
    form.isSaving = false;
    const loads = users.getUsers.calls.count();
    form.closeModal();
    expect(users.getUsers.calls.count()).toBe(loads);
  });
  it('closes owned dialogs when the account group changes and stops route work after destruction', async () => {
    await openPage('STAFF');
    openCreateModal();
    component.currentPage = 3;
    component.selectedRole = 'GVHD';
    component.searchQuery = 'old';
    const closes = modalRef.destroy.calls.count();
    routeData.next({ accountType: 'STUDENT' });
    expect(modalRef.destroy.calls.count()).toBe(closes + 1);
    expect(formFixture!.componentRef.hostView.destroyed).toBeTrue();
    expect(component.accountType).toBe('STUDENT');
    expect(component.currentPage).toBe(1);
    expect(component.selectedRole).toBe('');
    expect(component.searchQuery).toBe('');
    const loads = users.getUsers.calls.count();
    fixture.destroy();
    routeData.next({ accountType: 'STAFF' });
    expect(users.getUsers.calls.count()).toBe(loads);
  });
});
