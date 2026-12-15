import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { EvaluationService } from '../../../core/services/evaluation.service';

@Component({
  selector: 'app-council-scoring-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './council-scoring-form.component.html',
  styleUrls: ['./council-scoring-form.component.scss'],
})
export class CouncilScoringFormComponent implements OnChanges, OnDestroy {
  @Input() student: any = null;
  @Input() council: any = null;
  @Input() assessmentStage: 'M2' | 'M3' = 'M3';
  @Output() savingChange = new EventEmitter<boolean>();
  clos: any[] = [];
  existing: any = null;
  result: any = null;
  conclusion = 'PASSED';
  comment = '';
  resolved = false;
  reassessment = false;
  saving = false;
  flagged: any[] = [];
  reviewerCandidates: any[] = [];
  reviewerId: number | null = null;
  gvhdWeight = 50;
  reviewerWeight = 50;
  m2Evaluations: any[] = [];
  private destroyed$ = new Subject<void>();
  get stageLocked() {
    return this.assessmentStage === 'M2' ? this.result?.m2_locked : this.result?.m3_locked;
  }
  get validM2Weights() {
    return (
      Number.isFinite(this.gvhdWeight) &&
      Number.isFinite(this.reviewerWeight) &&
      this.gvhdWeight > 0 &&
      this.reviewerWeight > 0 &&
      Math.abs(this.gvhdWeight + this.reviewerWeight - 100) < 0.00001
    );
  }
  get myRole() {
    return this.council?.members?.find((m: any) => m.user_id === this.auth.getCurrentUser()?.userId)
      ?.role;
  }
  get isPresident() {
    return this.myRole === 'PRESIDENT';
  }
  private validScore(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10;
  }
  get scoredCloCount(): number {
    return this.clos.filter((c) => this.validScore(c.point)).length;
  }
  setScore(target: any, value: number | null, input?: HTMLInputElement, field = 'point'): void {
    const bounded = typeof value === 'number' && Number.isFinite(value)
      ? Math.min(10, Math.max(0, value)) : null;
    target[field] = bounded;
    // Also update the input when clamping to the same model value (e.g. 10 → 11).
    // Preserve ordinary decimal entry such as "8." until the user finishes typing.
    if (input && bounded !== value) input.value = bounded == null ? '' : String(bounded);
  }
  constructor(
    private api: ApiService,
    private auth: AuthService,
    private toast: ToastService,
    private evaluations: EvaluationService
  ) {}
  ngOnChanges(): void {
    if (this.student) this.select(this.student);
  }
  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
  }
  private setSaving(value: boolean): void {
    this.saving = value;
    this.savingChange.emit(value);
  }
  private save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  /** Phụ lục 2: ĐATN-07/08 do Thư ký, Chủ tịch Hội đồng lập. */
  exportM3() {
    this.evaluations
      .exportStageDatn07(this.student.id, 'M3')
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (b) => this.save(b, `DATN-07-M3-${this.student.student_code}.docx`),
        error: () => this.toast.error('Chưa thể xuất ĐATN-07 (cần đủ phiếu M3).'),
      });
  }
  exportCourse() {
    this.evaluations
      .exportDatn07Zip(this.student.campaign_id, [this.student.id])
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (b) => this.save(b, `DATN-08-${this.student.student_code}.zip`),
        error: () => this.toast.error('Chưa thể xuất ĐATN-08.'),
      });
  }
  error = (e: any) => this.toast.error(e.message || 'Không thực hiện được thao tác.');
  select(s: any) {
    if (this.saving) return;
    this.student = s;
    this.m2Evaluations = [];
    this.reviewerId = s.m2_reviewer_id || null;
    this.gvhdWeight = s.m2_gvhd_weight ?? 50;
    this.reviewerWeight = s.m2_reviewer_weight ?? 50;
    this.reviewerCandidates = [];
    if (this.assessmentStage === 'M2' && this.isPresident)
      this.api
        .get<any[]>(`/base/m2-reviews/${s.id}/candidates`)
        .pipe(takeUntil(this.destroyed$))
        .subscribe({ next: (r) => (this.reviewerCandidates = r), error: this.error });
    this.clos = [];
    this.result = null;
    this.existing = null;
    this.conclusion = 'PASSED';
    this.comment = '';
    this.resolved = false;
    this.reassessment = false;
    this.api
      .get<any[]>(`/base/academic/students/${s.id}/clos`)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (r) => {
          this.clos = r
            .filter((c) => c.m3_weight > 0)
            .map((c) => ({ ...c, point: null, comment: '' }));
          this.api
            .get<any[]>(`/base/evaluations?student_campaign_id=${s.id}`)
            .pipe(takeUntil(this.destroyed$))
            .subscribe((e) => {
              this.m2Evaluations = e.filter((v: any) => v.stage === 'M2');
              this.existing = e.find(
                (v) => v.stage === 'M3' && v.evaluator_id === this.auth.getCurrentUser()?.userId
              );
              if (this.existing) {
                this.conclusion = this.existing.conclusion;
                this.comment = this.existing.general_comment;
                this.resolved = this.existing.revision_resolved;
                for (const c of this.clos) {
                  const mark = this.existing.scores.find((v: any) => v.clo_code === c.clo_code);
                  if (mark) {
                    c.point = mark.score_level;
                    c.comment = mark.comment;
                  }
                }
              }
            });
        },
        error: this.error,
      });
    this.api
      .get<any>(`/base/evaluations/final-result/${s.id}`)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({ next: (r) => (this.result = r), error: this.error });
    this.loadModeration();
  }
  loadModeration() {
    this.flagged = [];
    this.api
      .get<any[]>(`/base/evaluations/moderation/${this.student.id}?stage=${this.assessmentStage}`)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (r) => (this.flagged = r.filter((m) => m.flagged)),
        error: () => (this.flagged = []),
      });
  }
  saveModeration() {
    if (this.saving) return;
    if (
      this.flagged.some(
        (m) =>
          !m.note?.trim() ||
          (m.target !== 'HP' &&
            !this.validScore(m.agreed_score))
      )
    ) {
      this.toast.error('Nhập điểm thống nhất (0–10) và lý do cho mọi mục lệch.');
      return;
    }
    this.setSaving(true);
    this.api
      .put(`/base/evaluations/moderation/${this.student.id}`, {
        stage: this.assessmentStage,
        items: this.flagged.map((m) => ({
          target: m.target,
          agreed_score: m.target === 'HP' ? null : m.agreed_score,
          note: m.note,
        })),
      })
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: () => {
          this.setSaving(false);
          this.toast.success('Đã lưu biên bản hiệu chỉnh.');
          this.select(this.student);
        },
        error: (e) => {
          this.setSaving(false);
          this.error(e);
        },
      });
  }
  submit() {
    if (this.saving || this.result?.m3_locked) return;
    if (
      this.clos.length === 0 ||
      this.clos.some((c) => !this.validScore(c.point))
    ) {
      this.toast.error('Chấm đủ các CLO trong khoảng 0–10.');
      return;
    }
    this.setSaving(true);
    this.api
      .post('/base/evaluations', {
        student_campaign_id: this.student.id,
        evaluator_id: this.auth.getCurrentUser()?.userId,
        evaluator_type: 'COMMITTEE_MEMBER',
        stage: 'M3',
        conclusion: this.conclusion,
        general_comment: this.comment,
        revision_resolved: this.resolved,
        reassessment: this.reassessment,
        scores: this.clos.map((c) => ({
          clo_code: c.clo_code,
          score_level: c.point,
          comment: c.comment,
        })),
      })
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: () => {
          this.setSaving(false);
          this.toast.success('Đã lưu phiếu M3.');
          this.select(this.student);
        },
        error: (e) => {
          this.setSaving(false);
          this.error(e);
        },
      });
  }
  lock() {
    if (this.saving) return;
    this.setSaving(true);
    this.api
      .patch(
        `/base/evaluations/final-result/${this.student.id}/lock?stage=M3&evaluator_type=COMMITTEE_MEMBER`,
        {}
      )
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: () => {
          this.setSaving(false);
          this.toast.success('Đã khóa M3.');
          this.select(this.student);
        },
        error: (e) => {
          this.setSaving(false);
          this.error(e);
        },
      });
  }
  hasM2Mark(type: string) {
    return this.m2Evaluations.some((e) => e.evaluator_type === type);
  }
  m2Mark(code: string, type: string) {
    return this.m2Evaluations
      .find((e) => e.evaluator_type === type)
      ?.scores?.find((s: any) => s.clo_code === code)?.score_level;
  }
  m2Outcome(code: string) {
    return this.result?.clo_outcomes?.find((o: any) => o.code === code)?.m2;
  }
  assignReviewer() {
    if (!this.student || !this.reviewerId || !this.validM2Weights || this.saving) return;
    this.setSaving(true);
    this.api
      .put<any>(`/base/m2-reviews/${this.student.id}/assignment`, {
        reviewer_id: this.reviewerId,
        gvhd_weight: this.gvhdWeight,
        reviewer_weight: this.reviewerWeight,
      })
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (r) => {
          this.setSaving(false);
          Object.assign(this.student, r);
          this.toast.success('Đã phân công phản biện M2.');
          this.select(this.student);
        },
        error: (e) => {
          this.setSaving(false);
          this.error(e);
        },
      });
  }
}
