import { Component, Inject, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { finalize } from 'rxjs/operators';
import { ToastService } from '../../../../core/services/toast.service';
import {
  TrainingProgram,
  TrainingProgramRequest,
  TrainingProgramService,
} from '../../../../core/services/training-program.service';

export interface ProgramManagementFormData {
  program: TrainingProgram | null;
}

@Component({
  standalone: false,
  selector: 'app-program-management-form',
  templateUrl: './program-management-form.component.html',
  styleUrls: ['./program-management-form.component.scss'],
})
export class ProgramManagementFormComponent implements OnInit {
  editingProgram: TrainingProgram | null;
  isSaving = false;

  form: TrainingProgramRequest = this.emptyForm();
  constructor(
    private programService: TrainingProgramService,
    private toast: ToastService,
    @Inject(NZ_MODAL_DATA) data: ProgramManagementFormData,
    private modalRef: NzModalRef<ProgramManagementFormComponent, ModalResult<TrainingProgram>>
  ) {
    this.editingProgram = data.program;
  }

  private emptyForm(): TrainingProgramRequest {
    return { code: '', name: '', description: '', grading_type: 'STANDARD' };
  }
  ngOnInit(): void {
    if (this.editingProgram) {
      const program = this.editingProgram;
      this.form = {
        code: program.code,
        name: program.name,
        description: program.description || '',
        grading_type: program.grading_type,
      };
    }
  }
  closeModal(): void {
    if (!this.isSaving) this.modalRef.destroy();
  }
  save(): void {
    if (this.isSaving) return;
    const request = {
      ...this.form,
      code: this.form.code.trim().toUpperCase(),
      name: this.form.name.trim(),
      description: this.form.description.trim(),
    };
    if (!/^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(request.code)) {
      this.toast.error(
        'Mã chương trình tối đa 50 ký tự, chỉ gồm chữ không dấu, số, dấu gạch dưới hoặc gạch ngang.'
      );
      return;
    }
    if (!request.name || request.name.length > 255 || request.description.length > 1000) {
      this.toast.error('Vui lòng nhập tên tối đa 255 ký tự và mô tả tối đa 1000 ký tự.');
      return;
    }
    this.isSaving = true;
    const action = this.editingProgram
      ? this.programService.update(this.editingProgram.id, request)
      : this.programService.create(request);
    action.pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: (program) => {
        this.toast.success(
          this.editingProgram
            ? 'Cập nhật chương trình thành công.'
            : 'Thêm chương trình thành công.'
        );
        this.modalRef.destroy({ Success: true, data: program });
      },
      error: (err) => this.toast.error(err.message || 'Không thể lưu chương trình.'),
    });
  }
}
