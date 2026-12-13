import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { of, Subject } from 'rxjs';
import { StudentAssignmentTeacherFormComponent } from './student-assignment-teacher-form/student-assignment-teacher-form.component';
import { ModalContentComponent } from '../../../shared/components/modal-content/modal-content.component';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { UserService } from '../../../core/services/user.service';
import { ToastService } from '../../../core/services/toast.service';

describe('Multiple supervisor assignment', () => {
  let fixture: ComponentFixture<StudentAssignmentTeacherFormComponent>;
  let component: StudentAssignmentTeacherFormComponent;
  let service: any;
  let modal: any;
  beforeEach(async () => {
    service = jasmine.createSpyObj('StudentCampaignService', ['getEligibleTeachers', 'assignGvhd']);
    service.getEligibleTeachers.and.returnValue(
      of([1, 2, 3, 4].map((id) => ({ id, full_name: `GV ${id}`, email: `gv${id}@test.invalid` })))
    );
    service.assignGvhd.and.returnValue(of({}));
    modal = jasmine.createSpyObj('NzModalRef', ['destroy']);
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [StudentAssignmentTeacherFormComponent, ModalContentComponent],
      providers: [
        {
          provide: NZ_MODAL_DATA,
          useValue: {
            selectedCampaignId: 1,
            departmentId: 2,
            targetDepartmentId: 2,
            selectedStudentIds: [10],
            selectedStudentsForAssignment: [
              { id: 10, gvhd_ids: [1, 2, 3], primary_gvhd_id: 3, full_name: 'Sinh viên' },
            ],
            initialMode: 'MANUAL',
          },
        },
        { provide: NzModalRef, useValue: modal },
        { provide: StudentCampaignService, useValue: service },
        { provide: UserService, useValue: { getUsers: () => of({ data: [] }) } },
        { provide: ToastService, useValue: { error: () => {}, success: () => {} } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(StudentAssignmentTeacherFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });
  it('restores all three supervisors and the explicitly chosen primary', () => {
    expect(Array.from(component.selectedTeacherIds)).toEqual([1, 2, 3]);
    expect(component.primaryTeacherId).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]:checked').length).toBe(3);
    const fourth = fixture.nativeElement.querySelector(
      'input[aria-label="Phân công GV 4"]'
    ) as HTMLInputElement;
    expect(fourth.disabled).toBeTrue();
    component.toggleTeacherSelection(4);
    expect(component.selectedTeacherIds.size).toBe(3);
  });
  it('changes only the primary role and sends all selected supervisors', () => {
    const pending = new Subject();
    service.assignGvhd.and.returnValue(pending);
    const radio = fixture.nativeElement.querySelector(
      'input[aria-label="Chọn GV 2 làm GVHD chính"]'
    ) as HTMLInputElement;
    radio.click();
    fixture.detectChanges();
    expect(component.primaryTeacherId).toBe(2);
    expect(component.selectedTeacherIds.size).toBe(3);
    component.saveAssignment();
    component.saveAssignment();
    expect(service.assignGvhd).toHaveBeenCalledOnceWith({
      assignments: [{ student_campaign_id: 10, primary_gvhd_id: 2, gvhd_ids: [1, 2, 3] }],
    });
    pending.next({});
    pending.complete();
    expect(modal.destroy).toHaveBeenCalledOnceWith({ Success: true });
  });
  it('requires choosing a replacement primary after removing it and excludes the M2 reviewer', () => {
    component.toggleTeacherSelection(3);
    expect(component.primaryTeacherId).toBeNull();
    expect(component.canSaveManualAssignment).toBeFalse();
    component.saveAssignment();
    expect(service.assignGvhd).not.toHaveBeenCalled();
    component.selectedStudentsForAssignment[0].m2_reviewer_id = 4;
    component.toggleTeacherSelection(4);
    expect(component.selectedTeacherIds.has(4)).toBeFalse();
    component.primaryTeacherId = 2;
    expect(component.canSaveManualAssignment).toBeTrue();
  });
});
