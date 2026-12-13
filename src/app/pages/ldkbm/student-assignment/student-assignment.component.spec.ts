import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA, EventEmitter } from '@angular/core';
import { NzModalService } from 'ng-zorro-antd/modal';
import { Subject } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { StudentAssignmentComponent } from './student-assignment.component';
import { StudentAssignmentFormComponent } from './student-assignment-form/student-assignment-form.component';
import {
  StudentAssignmentTeacherFormComponent,
  StudentAssignmentTeacherFormData,
} from './student-assignment-teacher-form/student-assignment-teacher-form.component';
import { StudentAssignmentStatsViewComponent } from './student-assignment-stats-view/student-assignment-stats-view.component';
import { ModalResult } from '../../../core/models/modal-result.model';

describe('StudentAssignmentComponent', () => {
  let component: StudentAssignmentComponent;
  let fixture: ComponentFixture<StudentAssignmentComponent>;
  let modalService: jasmine.SpyObj<NzModalService>;
  let afterClose: Subject<ModalResult | undefined>;
  let unassignRequested: EventEmitter<any[]>;
  let modal: {
    afterClose: Subject<ModalResult | undefined>;
    destroy: jasmine.Spy;
    getContentComponent: () => any;
  };

  beforeEach(async () => {
    modalService = jasmine.createSpyObj<NzModalService>('NzModalService', ['create']);
    afterClose = new Subject<ModalResult | undefined>();
    unassignRequested = new EventEmitter<any[]>();
    modal = {
      afterClose,
      destroy: jasmine.createSpy('destroy'),
      getContentComponent: () => ({ unassignRequested }),
    };
    modalService.create.and.returnValue(modal as any);
    await TestBed.configureTestingModule({
      imports: [FormsModule, HttpClientTestingModule, RouterTestingModule],
      declarations: [StudentAssignmentComponent],
      providers: [{ provide: NzModalService, useValue: modalService }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(StudentAssignmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('opens the manual form through the modal service and reloads only after a successful save', () => {
    component.selectedCampaignId = 7;
    component.departmentId = 2;
    component.selectedMajorId = 3;
    const reload = spyOn(component, 'loadStudents');
    component.openManualModal();
    expect(modalService.create).toHaveBeenCalledWith(
      jasmine.objectContaining({
        nzContent: StudentAssignmentFormComponent,
        nzData: { selectedCampaignId: 7, departmentId: 2, selectedMajorId: 3 },
        nzFooter: null,
        nzMaskClosable: false,
        nzKeyboard: false,
      })
    );
    afterClose.next(undefined);
    expect(reload).not.toHaveBeenCalled();
    afterClose.next({ Success: true });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('passes an independent selection snapshot to the teacher form and clears selection after success', () => {
    component.selectedCampaignId = 7;
    component.departmentId = 2;
    component.students = [{ id: 11, full_name: 'Sinh viên' }];
    component.selectedStudentIds.add(11);
    const reload = spyOn(component, 'loadStudents');
    component.openAssignModal('MANUAL');
    const options = modalService.create.calls.mostRecent().args[0];
    const data = options.nzData as StudentAssignmentTeacherFormData;
    expect(options.nzContent).toBe(StudentAssignmentTeacherFormComponent);
    expect(data.selectedStudentIds).toEqual([11]);
    component.selectedStudentIds.add(12);
    expect(data.selectedStudentIds).toEqual([11]);
    afterClose.next({ Success: true });
    expect(component.selectedStudentIds.size).toBe(0);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('opens the destructive unassign confirmation after the assignment dialog has closed', () => {
    component.selectedCampaignId = 7;
    component.departmentId = 2;
    component.openAssignModal();
    const students = [{ id: 11, full_name: 'Sinh viên' }];
    unassignRequested.emit(students);
    expect(modal.destroy).toHaveBeenCalled();
    expect(component.isUnassignConfirmOpen).toBeFalse();
    afterClose.next(undefined);
    expect(component.isUnassignConfirmOpen).toBeTrue();
    expect(component.studentsToUnassign).toBe(students);
  });

  it('opens statistics in a service-created view', () => {
    component.selectedCampaignId = 7;
    component.departmentId = 2;
    component.openAssignmentStats();
    expect(modalService.create).toHaveBeenCalledWith(
      jasmine.objectContaining({
        nzContent: StudentAssignmentStatsViewComponent,
        nzData: { selectedCampaignId: 7, departmentId: 2 },
        nzFooter: null,
      })
    );
  });

  it('closes its dialogs and ignores their callbacks after the page is destroyed', () => {
    component.selectedCampaignId = 7;
    component.departmentId = 2;
    component.openAssignModal();
    const reload = spyOn(component, 'loadStudents');
    fixture.destroy();
    expect(modal.destroy).toHaveBeenCalled();
    unassignRequested.emit([{ id: 11 }]);
    afterClose.next({ Success: true });
    expect(component.isUnassignConfirmOpen).toBeFalse();
    expect(reload).not.toHaveBeenCalled();
  });
});
