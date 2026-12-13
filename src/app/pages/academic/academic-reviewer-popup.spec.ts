import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { NzModalService } from 'ng-zorro-antd/modal';
import { of, Subject } from 'rxjs';
import { AcademicManagementComponent } from './academic-management.component';
import { AcademicReviewerFormComponent } from './academic-reviewer-form/academic-reviewer-form.component';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CampaignService } from '../../core/services/campaign.service';
import { DepartmentService } from '../../core/services/department.service';
import { ToastService } from '../../core/services/toast.service';

describe('Reviewer assignment popup', () => {
  let fixture: ComponentFixture<AcademicManagementComponent>;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;
  let modals: NzModalService;
  let rows: any[];

  beforeEach(async () => {
    rows = [
      { id: 10, full_name: 'Nguyễn Văn An', student_code: '123468' },
      {
        id: 11,
        full_name: 'Trần Văn Bình',
        student_code: '123469',
        m2_reviewer_id: 9,
        m2_gvhd_weight: 60,
        m2_reviewer_weight: 40,
      },
    ];
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'put', 'post']);
    api.get.and.callFake((path: string): any => {
      if (path.endsWith('/candidates'))
        return of([{ id: 9, full_name: 'Giảng viên phản biện', email: 'reviewer@datn.test' }]);
      if (path.startsWith('/base/student-campaigns?')) return of({ data: rows });
      if (path.startsWith('/base/department-campaigns/find')) return of({ id: 20 });
      return of([]);
    });
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);
    await TestBed.configureTestingModule({
      imports: [
        AcademicManagementComponent,
        NoopAnimationsModule,
        RouterTestingModule,
        HttpClientTestingModule,
      ],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { getCurrentUser: () => null, getRole: () => 'LDKBM' } },
        { provide: CampaignService, useValue: { getCampaignOptions: () => of([]) } },
        { provide: DepartmentService, useValue: { getDepartments: () => of({ data: [] }) } },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AcademicManagementComponent);
    modals = TestBed.inject(NzModalService);
    fixture.detectChanges();
    fixture.componentInstance.departmentId = 2;
    fixture.componentInstance.campaignId = 3;
    fixture.componentInstance.students = rows;
    await settle();
  });
  afterEach(async () => {
    modals.closeAll();
    fixture.destroy();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    TestBed.inject(ApplicationRef).tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }
  async function open(index = 0): Promise<AcademicReviewerFormComponent> {
    fixture.nativeElement.querySelectorAll('button.reviewer-assignment-button')[index].click();
    await settle();
    return modals.openModals[0].getContentComponent() as AcademicReviewerFormComponent;
  }
  it('opens the selected student in an overlay and cancels without changing the assignment', async () => {
    expect(fixture.nativeElement.querySelector('app-academic-reviewer-form')).toBeNull();
    const form = await open();
    const popup = document.querySelector('.ant-modal')!;
    expect(popup.textContent).toContain('Phân công phản biện M2');
    expect(popup.textContent).toContain('Nguyễn Văn An (123468)');
    expect(api.get).toHaveBeenCalledWith('/base/m2-reviews/10/candidates');
    expect(form.reviewerId).toBeNull();
    fixture.componentInstance.editReviewer(rows[1]);
    expect(modals.openModals.length).toBe(1);
    form.closeForm();
    await settle();
    expect(modals.openModals.length).toBe(0);
    expect(api.put).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement
        .querySelector('td.reviewer-assignment')
        .classList.contains('is-assigned')
    ).toBeFalse();
  });
  it('blocks closing while saving, then closes and refreshes the green assigned state', async () => {
    const pending = new Subject<any>();
    api.put.and.returnValue(pending);
    const form = await open();
    form.reviewerId = 9;
    form.m2GvhdWeight = 60;
    form.m2ReviewerWeight = 40;
    form.saveReviewer();
    await settle();
    expect(api.put).toHaveBeenCalledOnceWith('/base/m2-reviews/10/assignment', {
      reviewer_id: 9,
      gvhd_weight: 60,
      reviewer_weight: 40,
    });
    form.closeForm();
    form.saveReviewer();
    expect(modals.openModals.length).toBe(1);
    expect(api.put).toHaveBeenCalledTimes(1);
    const closeButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.ant-modal footer button')
    ).find((button) => button.textContent?.trim() === 'Đóng')!;
    expect(closeButton.disabled).toBeTrue();
    rows = [{ ...rows[0], m2_reviewer_id: 9, m2_gvhd_weight: 60, m2_reviewer_weight: 40 }, rows[1]];
    pending.next(rows[0]);
    pending.complete();
    await settle();
    expect(modals.openModals.length).toBe(0);
    const state = fixture.nativeElement.querySelector('td.reviewer-assignment');
    expect(state.classList.contains('is-assigned')).toBeTrue();
    expect(state.textContent).toContain('Đã phân công phản biện M2');
  });
  it('prefills an existing assignment and preserves values when the save fails', async () => {
    const pending = new Subject<any>();
    api.put.and.returnValue(pending);
    const form = await open(1);
    expect(form.reviewerId).toBe(9);
    expect(form.m2GvhdWeight).toBe(60);
    expect(form.m2ReviewerWeight).toBe(40);
    form.saveReviewer();
    pending.error({ message: 'Không thể phân công' });
    await settle();
    expect(modals.openModals.length).toBe(1);
    expect(form.isSavingReviewer).toBeFalse();
    expect(form.reviewerId).toBe(9);
    expect(form.m2GvhdWeight).toBe(60);
    expect(toast.error).toHaveBeenCalledWith('Không thể phân công');
  });
});
