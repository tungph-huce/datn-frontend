import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { Subject } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ModalContentComponent } from '../../../../shared/components/modal-content/modal-content.component';
import {
  MajorManagementFormComponent,
  MajorManagementFormData,
} from './major-management-form.component';

describe('MajorManagementFormComponent modal lifecycle', () => {
  let api: jasmine.SpyObj<ApiService>;
  let modal: jasmine.SpyObj<NzModalRef>;
  let data: MajorManagementFormData;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['post', 'put']);
    modal = jasmine.createSpyObj<NzModalRef>('NzModalRef', ['destroy']);
    data = {
      selectedDepartment: { id: 3, name: 'Bộ môn' } as any,
      major: { id: 4, department_id: 3, code: 'CNPM', name: 'Công nghệ phần mềm' },
    };
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [MajorManagementFormComponent, ModalContentComponent],
      providers: [
        { provide: NZ_MODAL_DATA, useValue: data },
        { provide: NzModalRef, useValue: modal },
        { provide: ApiService, useValue: api },
        {
          provide: ToastService,
          useValue: jasmine.createSpyObj('ToastService', ['success', 'error']),
        },
      ],
    }).compileComponents();
  });

  it('loads the injected record into an independent draft', () => {
    const fixture = TestBed.createComponent(MajorManagementFormComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.formCode).toBe('CNPM');
    fixture.componentInstance.formName = 'Tên mới';
    expect(data.major?.name).toBe('Công nghệ phần mềm');
  });

  it('keeps the dialog open while saving and returns Success after the update completes', () => {
    const pending = new Subject<any>();
    api.put.and.returnValue(pending);
    const fixture = TestBed.createComponent(MajorManagementFormComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.saveMajor();
    component.saveMajor();
    component.closeModal();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(modal.destroy).not.toHaveBeenCalled();
    pending.next({});
    expect(modal.destroy).toHaveBeenCalledWith({ Success: true });
  });

  it('closes cancellation without a successful result', () => {
    const fixture = TestBed.createComponent(MajorManagementFormComponent);
    fixture.detectChanges();
    fixture.componentInstance.closeModal();
    expect(modal.destroy).toHaveBeenCalledWith();
    expect(api.put).not.toHaveBeenCalled();
  });
});
