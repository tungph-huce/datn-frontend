import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  ProgramManagementFormComponent,
  ProgramManagementFormData,
} from './program-management-form/program-management-form.component';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import {
  TrainingProgram,
  TrainingProgramService,
} from '../../../core/services/training-program.service';

@Component({
  standalone: false,
  selector: 'app-program-management',
  templateUrl: './program-management.component.html',
  styleUrls: ['./program-management.component.scss'],
})
export class ProgramManagementComponent implements OnInit, OnDestroy {
  private readonly ownedModals = new Set<NzModalRef>();
  private readonly modalTeardown$ = new Subject<void>();
  programs: TrainingProgram[] = [];

  query = '';

  isLoading = false;

  loadError = false;

  isDeleting = false;

  deletingProgram: TrainingProgram | null = null;

  columns = [
    { key: 'code', label: 'Mã chương trình', width: '160px' },
    { key: 'name', label: 'Tên chương trình' },
    { key: 'grading_type', label: 'Ngưỡng đánh giá CLO', width: '190px' },
    { key: 'in_use', label: 'Sử dụng', width: '130px' },
    { key: 'actions', label: 'Thao tác', width: '130px', align: 'center' },
  ];
  constructor(
    private programService: TrainingProgramService,
    private toast: ToastService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}

  ngOnInit(): void {
    this.loadPrograms();
  }

  get filteredPrograms(): TrainingProgram[] {
    const term = this.query.trim().toLocaleLowerCase('vi');
    return this.programs.filter((p) =>
      `${p.code} ${p.name} ${p.description || ''}`.toLocaleLowerCase('vi').includes(term)
    );
  }

  loadPrograms(): void {
    this.isLoading = true;
    this.loadError = false;
    this.programService
      .getAll()
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (programs) => (this.programs = programs),
        error: (err) => {
          this.loadError = true;
          this.toast.error(err.message || 'Không thể tải danh sách chương trình.');
        },
      });
  }
  ngOnDestroy(): void {
    this.closeOwnedModals();
    this.modalTeardown$.complete();
  }

  openCreate(): void {
    this.openForm(null);
  }
  openEdit(program: TrainingProgram): void {
    this.openForm(program);
  }
  closeDelete(): void {
    if (!this.isDeleting) this.deletingProgram = null;
  }

  deleteProgram(): void {
    if (!this.deletingProgram || this.isDeleting || this.deletingProgram.in_use) return;
    this.isDeleting = true;
    this.programService
      .delete(this.deletingProgram.id)
      .pipe(finalize(() => (this.isDeleting = false)))
      .subscribe({
        next: () => {
          this.deletingProgram = null;
          this.toast.success('Xóa chương trình thành công.');
          this.loadPrograms();
        },
        error: (err) => this.toast.error(err.message || 'Không thể xóa chương trình.'),
      });
  }
  private openForm(program: TrainingProgram | null): void {
    const modal = this.modalService.create<
      ProgramManagementFormComponent,
      ProgramManagementFormData,
      ModalResult<TrainingProgram>
    >({
      nzTitle: '',
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzWidth: 672,
      nzContent: ProgramManagementFormComponent,
      nzData: { program },
      nzOnCancel: (instance) => (instance.isSaving ? false : undefined),
    });
    this.ownedModals.add(modal);
    modal.afterClose
      .pipe(
        takeUntil(this.modalTeardown$),
        finalize(() => this.ownedModals.delete(modal))
      )
      .subscribe((result) => {
        if (result?.Success) this.loadPrograms();
      });
  }
  private closeOwnedModals(): void {
    const modals = [...this.ownedModals];
    this.modalTeardown$.next();
    modals.forEach((modal) => modal.destroy());
    this.ownedModals.clear();
  }
}
