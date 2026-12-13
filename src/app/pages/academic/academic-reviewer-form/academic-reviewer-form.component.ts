import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';

export interface AcademicReviewerFormData {
  student: any;
}

@Component({
  selector: 'app-academic-reviewer-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './academic-reviewer-form.component.html',
  styleUrls: ['./academic-reviewer-form.component.scss'],
})
export class AcademicReviewerFormComponent implements OnInit, OnDestroy {
  readonly reviewerStudent: any;
  constructor(
    private api: ApiService,
    private toast: ToastService,
    @Inject(NZ_MODAL_DATA) data: AcademicReviewerFormData,
    private modalRef: NzModalRef<AcademicReviewerFormComponent, ModalResult>
  ) {
    this.reviewerStudent = data.student;
  }
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  reviewerCandidates: any[] = [];
  reviewerId: number | null = null;
  m2GvhdWeight = 50;
  m2ReviewerWeight = 50;
  isSavingReviewer = false;
  private readonly destroyed$ = new Subject<void>();

  ngOnInit(): void {
    this.reviewerId = this.reviewerStudent.m2_reviewer_id || null;
    this.m2GvhdWeight = this.reviewerStudent.m2_gvhd_weight ?? 50;
    this.m2ReviewerWeight = this.reviewerStudent.m2_reviewer_weight ?? 50;
    this.reviewerCandidates = [];
    this.api
      .get<any[]>(`/base/m2-reviews/${this.reviewerStudent.id}/candidates`)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({ next: (rows) => (this.reviewerCandidates = rows), error: this.error });
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
  }

  closeForm(): void {
    if (!this.isSavingReviewer) this.modalRef.destroy();
  }

  get validM2Weights(): boolean {
    return (
      Number.isFinite(this.m2GvhdWeight) &&
      Number.isFinite(this.m2ReviewerWeight) &&
      this.m2GvhdWeight > 0 &&
      this.m2ReviewerWeight > 0 &&
      Math.abs(this.m2GvhdWeight + this.m2ReviewerWeight - 100) < 0.00001
    );
  }

  saveReviewer(): void {
    if (!this.reviewerStudent || !this.reviewerId || !this.validM2Weights || this.isSavingReviewer)
      return;
    this.isSavingReviewer = true;
    this.api
      .put(`/base/m2-reviews/${this.reviewerStudent.id}/assignment`, {
        reviewer_id: this.reviewerId,
        gvhd_weight: this.m2GvhdWeight,
        reviewer_weight: this.m2ReviewerWeight,
      })
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: () => {
          this.isSavingReviewer = false;
          this.toast.success('Đã phân công phản biện M2.');
          this.modalRef.destroy({ Success: true });
        },
        error: (error) => {
          this.isSavingReviewer = false;
          this.error(error);
        },
      });
  }
}
