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
  /** Bộ môn đã tải ở trang cha — API ứng viên không trả department_name. */
  departments?: any[];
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
    for (const d of data.departments || []) this.departmentNames.set(d.id, d.name);
  }
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  reviewerCandidates: any[] = [];
  private readonly departmentNames = new Map<number, string>();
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

  /** Nhóm ứng viên theo bộ môn; bộ môn của SV lên đầu để tránh chọn nhầm người trùng tên. */
  get candidateGroups(): { label: string; items: any[] }[] {
    const own = this.reviewerStudent?.department_id;
    const groups = new Map<string, { label: string; items: any[]; rank: number }>();
    for (const t of this.reviewerCandidates) {
      const known = t.department_name || this.departmentNames.get(t.department_id);
      const rank = t.external_supervisor ? 3 : own && t.department_id === own ? 0 : known ? 1 : 2;
      const label =
        rank === 3
          ? 'Người hướng dẫn ngoài trường'
          : rank === 0
            ? `Cùng bộ môn với SV${known ? ' — ' + known : ''}`
            : rank === 1
              ? known!
              : 'Bộ môn / khoa khác';
      if (!groups.has(label)) groups.set(label, { label, items: [], rank });
      groups.get(label)!.items.push(t);
    }
    return [...groups.values()].sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label, 'vi'));
  }
  get selectedCandidate(): any | null {
    return this.reviewerCandidates.find((t) => t.id === this.reviewerId) || null;
  }
  degree(d: string | null | undefined): string {
    return d === 'TIEN_SI' ? ' (TS)' : d === 'THAC_SI' ? ' (ThS)' : d === 'DAI_HOC' ? ' (ĐH)' : '';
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
