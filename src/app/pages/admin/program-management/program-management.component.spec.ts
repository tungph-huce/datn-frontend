import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NzModalService } from 'ng-zorro-antd/modal';
import { of, Subject } from 'rxjs';
import {
  TrainingProgram,
  TrainingProgramService,
} from '../../../core/services/training-program.service';
import { ToastService } from '../../../core/services/toast.service';
import { ModalResult } from '../../../core/models/modal-result.model';
import { ProgramManagementComponent } from './program-management.component';
import { ProgramManagementFormComponent } from './program-management-form/program-management-form.component';

describe('ProgramManagementComponent dialogs', () => {
  let programs: jasmine.SpyObj<TrainingProgramService>;
  let modals: jasmine.SpyObj<NzModalService>;

  beforeEach(async () => {
    programs = jasmine.createSpyObj('TrainingProgramService', ['getAll']);
    programs.getAll.and.returnValue(of([]));
    modals = jasmine.createSpyObj('NzModalService', ['create']);
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [ProgramManagementComponent],
      providers: [
        { provide: TrainingProgramService, useValue: programs },
        { provide: NzModalService, useValue: modals },
        {
          provide: ToastService,
          useValue: jasmine.createSpyObj('ToastService', ['success', 'error']),
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  it('opens the selected program through the modal service and reloads only after success', () => {
    const afterClose = new Subject<ModalResult<TrainingProgram> | undefined>();
    modals.create.and.returnValue({ afterClose, destroy: jasmine.createSpy('destroy') } as any);
    const fixture = TestBed.createComponent(ProgramManagementComponent);
    fixture.detectChanges();
    const program = {
      id: 7,
      code: 'CLC',
      name: 'Chất lượng cao',
      description: '',
      grading_type: 'STANDARD',
    } as TrainingProgram;
    fixture.componentInstance.openEdit(program);
    const options = modals.create.calls.mostRecent().args[0];
    expect(options.nzContent).toBe(ProgramManagementFormComponent);
    expect(options.nzData).toEqual({ program });
    expect(options.nzViewContainerRef).toBeDefined();
    expect(options.nzFooter).toBeNull();
    expect(options.nzKeyboard).toBeFalse();
    const loads = programs.getAll.calls.count();
    afterClose.next(undefined);
    expect(programs.getAll.calls.count()).toBe(loads);
    afterClose.next({ Success: true, data: program });
    expect(programs.getAll.calls.count()).toBe(loads + 1);
  });
});
