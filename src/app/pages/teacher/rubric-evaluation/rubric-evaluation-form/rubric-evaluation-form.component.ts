import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { Subject, takeUntil } from 'rxjs';
import { EvaluationService, EvaluationRequest } from '../../../../core/services/evaluation.service';
import { AuthService } from '../../../../core/services/auth.service';
import { StudentCampaignResponse } from '../../../../core/models/base.model';
import { ToastService } from '../../../../core/services/toast.service';
import { CampaignService } from '../../../../core/services/campaign.service';
import { RubricCriterion, Stage, Tab } from '../rubric-evaluation.models';
import {
  primarySupervisorId,
  isPrimarySupervisor,
} from '../../../../core/utils/supervisor-assignments';

export interface RubricEvaluationFormData {
  student: StudentCampaignResponse;
  isReviewerMode: boolean;
  initialStage: Stage;
  initialTab: Tab;
}

@Component({
  standalone: false,
  selector: 'app-rubric-evaluation-form',
  templateUrl: './rubric-evaluation-form.component.html',
  styleUrls: ['./rubric-evaluation-form.component.scss'],
})
export class RubricEvaluationFormComponent implements OnInit, OnDestroy {
  selectedStudent: StudentCampaignResponse;
  initialStage: Stage;
  initialTab: Tab;
  private hasChanges = false;
  private destroyed$ = new Subject<void>();
  isReviewerMode: boolean;
  reports: any[] = [];
  get evaluatorType(): 'GVHD' | 'REVIEWER' {
    return this.isReviewerMode ? 'REVIEWER' : 'GVHD';
  }
  get evaluatorLabel(): string {
    return this.isReviewerMode ? 'Người phản biện' : 'GVHD chính';
  }
  get canScore(): boolean {
    const id = this.authService.getCurrentUser()?.userId;
    return this.isReviewerMode
      ? id != null && Number(this.selectedStudent.m2_reviewer_id) === Number(id)
      : isPrimarySupervisor(this.selectedStudent, id);
  }
  isLoading = true;
  isSaving = false;
  isLocking = false;
  isExportingM1 = false;
  isExportingM2 = false;

  criteria: RubricCriterion[] = [];
  existingEvaluation: any = null;
  generalComment = '';
  conclusion: 'PASSED' | 'REVISION_REQUIRED' | 'FAILED' = 'PASSED';
  revisionResolved = false;
  isReassessment = false;

  selectedStage: Stage = 'M1';
  activeTab: Tab = 'M1';
  finalResult: any = null;
  summaryEvaluations: any[] = [];
  m2Moderation: any[] = [];
  isModerationLoading = false;
  moderationLoadError = false;
  isSummaryLoading = false;
  campaign: any = null;
  isCampaignActive = true;
  isM1Open = false;
  isM2Open = false;
  m1StartDateStr = '';
  m2StartDateStr = '';
  departmentM1Weight = 20;
  departmentM2Weight = 30;

  readonly scoreBands = [
    { level: 0, label: 'Mức 0', range: '0 - dưới 4.0' },
    { level: 1, label: 'Mức 1', range: '4.0 - dưới 5.5' },
    { level: 2, label: 'Mức 2', range: '5.5 - dưới 7.0' },
    { level: 3, label: 'Mức 3', range: '7.0 - dưới 8.5' },
    { level: 4, label: 'Mức 4', range: '8.5 - 10.0' },
  ];

  constructor(
    private evaluationService: EvaluationService,
    private authService: AuthService,
    private toastService: ToastService,
    private campaignService: CampaignService,
    @Inject(NZ_MODAL_DATA) data: RubricEvaluationFormData,
    private modalRef: NzModalRef<RubricEvaluationFormComponent, ModalResult>
  ) {
    this.selectedStudent = data.student;
    this.isReviewerMode = data.isReviewerMode;
    this.initialStage = data.initialStage;
    this.initialTab = data.initialTab;
  }

  ngOnInit(): void {
    if (!this.selectedStudent) return;
    this.criteria = [];
    this.existingEvaluation = null;
    this.generalComment = '';
    this.isReassessment = false;
    this.conclusion = 'PASSED';
    this.revisionResolved = false;
    this.finalResult = null;
    this.summaryEvaluations = [];
    this.selectedStage = this.isReviewerMode ? 'M2' : this.initialStage;
    this.activeTab = this.initialTab === 'SUMMARY' ? 'SUMMARY' : this.selectedStage;
    this.loadStudentDetail();
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
  }

  closeStudent(): void {
    if (!this.isSaving && !this.isLocking)
      this.modalRef.destroy(this.hasChanges ? { Success: true } : undefined);
  }

  onStageChange(stage: Stage): void {
    if (this.isSaving || this.isLocking || (this.isReviewerMode && stage !== 'M2')) return;
    this.selectedStage = stage;
    this.isReassessment = false;
    this.conclusion = 'PASSED';
    this.revisionResolved = false;
    this.criteria = [];
    this.generalComment = '';
    this.activeTab = stage;
    this.loadStudentDetail();
  }

  onSummaryTab(): void {
    if (this.isSaving || this.isLocking) return;
    this.activeTab = 'SUMMARY';
    this.loadSummaryData();
  }

  private loadStudentDetail(): void {
    if (!this.selectedStudent) return;
    this.isLoading = true;
    this.finalResult = null;
    this.summaryEvaluations = [];
    this.loadM2Moderation();
    const id = this.selectedStudent.id;
    this.reports = [];
    this.evaluationService
      .reports(id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({ next: (r) => (this.reports = r || []), error: () => (this.reports = []) });

    this.campaignService
      .getById(this.selectedStudent.campaign_id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (camp) => {
          this.campaign = camp;
          this.isCampaignActive = camp.status === 'ACTIVE';
          const parseDate = (str?: string) =>
            str ? new Date(str.includes(' ') ? str.replace(' ', 'T') : str) : null;
          const m1Start = parseDate(camp.m1_start_date);
          const m2Start =
            parseDate(camp.m2_start_date) ||
            (camp.end_date
              ? new Date(new Date(camp.end_date).getTime() - 7 * 24 * 3600 * 1000)
              : null);
          const now = new Date();
          this.isM1Open =
            !!m1Start &&
            now >= m1Start &&
            !!camp.m1_deadline &&
            now <= new Date(camp.m1_deadline.replace(' ', 'T'));
          this.isM2Open =
            !!m2Start &&
            now >= m2Start &&
            !!camp.m2_deadline &&
            now <= new Date(camp.m2_deadline.replace(' ', 'T'));
          this.m1StartDateStr = m1Start ? m1Start.toISOString().slice(0, 16).replace('T', ' ') : '';
          this.m2StartDateStr = m2Start ? m2Start.toISOString().slice(0, 16).replace('T', ' ') : '';
        },
        error: () => {
          this.isCampaignActive = false;
        },
      });

    this.evaluationService
      .studentClos(id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (clos) => {
          this.criteria = clos.map((clo: any, index: number) => this.buildCriterion(clo, index));
          this.applySavedScores();
        },
        error: (err) => {
          this.criteria = [];
          this.toastService.error(err.message || 'SV chưa được gán bộ CLO.');
        },
      });

    // Load existing evaluations
    this.evaluationService
      .findEvaluations(id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (evals) => {
          this.summaryEvaluations = Array.isArray(evals)
            ? evals
            : evals.data || evals.payload || [];
          const currentUser = this.authService.getCurrentUser();
          const myEval = this.summaryEvaluations.find(
            (e: any) =>
              e.evaluator_type === this.evaluatorType &&
              Number(e.evaluator_id) ===
                Number(
                  this.canScore ? currentUser?.userId : primarySupervisorId(this.selectedStudent)
                ) &&
              e.stage === this.selectedStage
          );
          this.existingEvaluation = myEval || null;
          this.conclusion = myEval?.conclusion || 'PASSED';
          this.revisionResolved = myEval?.revision_resolved === true;
          this.applySavedScores();
          if (myEval) {
            const scoreByClo = new Map<string, any>();
            (myEval.scores || []).forEach((s: any) =>
              scoreByClo.set(String(s.clo_code).toUpperCase(), s)
            );
            this.criteria.forEach((c) => {
              const score = scoreByClo.get(c.id.toUpperCase());
              if (score) {
                c.selectedScore = score.score_level;
                c.comment = score.comment || '';
              }
            });
            this.generalComment = myEval.general_comment || '';
          }
          this.isLoading = false;
        },
        error: () => {
          this.isLoading = false;
        },
      });

    this.evaluationService
      .getFinalResult(id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (fr) => {
          this.finalResult = fr || null;
        },
      });
  }

  private applySavedScores(): void {
    const scores = this.existingEvaluation?.scores || [];
    for (const c of this.criteria) {
      const s = scores.find((item: any) => item.clo_code === c.id);
      if (s) {
        c.selectedScore = s.score_level;
        c.comment = s.comment || '';
      }
    }
  }

  canReassess(): boolean {
    if (!this.canScore) return false;
    const e = this.existingEvaluation;
    if (!e || e.conclusion !== 'FAILED' || (e.reassessment_count || 0) >= 1 || !e.first_failed_at)
      return false;
    return Date.now() <= new Date(e.first_failed_at.replace(' ', 'T')).getTime() + 7 * 86400000;
  }

  private buildCriterion(clo: any, index: number): RubricCriterion {
    const levels = (clo.rubrics || []).map((r: any) => ({
      level: r.score_level,
      label: `Mức ${r.score_level}`,
      range: this.getLevelRange(r.score_level),
      description: r.description || '',
    }));
    return {
      id: clo.clo_code,
      name: `CLO: ${clo.clo_code}`,
      description: clo.description || '',
      alphaWeight: this.toNumber(clo.alpha_weight, 0),
      m1Weight: this.toNumber(clo.m1_weight, this.departmentM1Weight),
      m2Weight: this.toNumber(clo.m2_weight, this.departmentM2Weight),
      levels,
      selectedScore: null,
      comment: '',
    };
  }

  getLevelRange(level: number): string {
    const band = this.scoreBands.find((b) => b.level === level);
    return band ? band.range : '';
  }

  getActiveTabTitle(): string {
    if (this.activeTab === 'SUMMARY') return 'Tổng hợp điểm CLO';
    return this.activeTab === 'M1' ? 'Đánh giá mốc M1 (đầu kỳ)' : 'Đánh giá mốc M2 (giữa kỳ)';
  }

  getActiveTabSubtitle(): string {
    if (this.activeTab === 'SUMMARY')
      return 'Theo dõi điểm M1, M2, M3 của từng CLO. Điểm CLO = M1 × 20% + M2 × 30% + M3 × 50%; điểm học phần = tổng (điểm CLO × αi). Chỉ có điểm học phần khi đủ cả ba mốc.';
    const w = this.activeTab === 'M1' ? this.departmentM1Weight : this.departmentM2Weight;
    return `${this.evaluatorLabel} nộp phiếu riêng theo CLO/Rubric. Trọng số mốc: ${w}% tổng điểm học phần.`;
  }

  getStageLabel(): string {
    return this.selectedStage === 'M1' ? 'Mốc M1 (đầu kỳ)' : 'Mốc M2 (giữa kỳ)';
  }

  getStageWeight(criterion: RubricCriterion): number {
    return this.selectedStage === 'M1' ? criterion.m1Weight : criterion.m2Weight;
  }

  getStageAverageScore(criterion: RubricCriterion): number | null {
    return criterion.selectedScore ?? null;
  }

  getStageAverageScoreText(criterion: RubricCriterion): string {
    const v = this.getStageAverageScore(criterion);
    return v === null || v === undefined ? '—' : this.formatScore(v);
  }

  getStageResultBadgeClass(criterion: RubricCriterion): string {
    const v = this.getStageAverageScore(criterion);
    const level = this.getScoreLevel(v);
    if (level <= 0) return 'bg-red-100 text-red-700';
    if (level <= 1) return 'bg-orange-100 text-orange-700';
    if (level <= 2) return 'bg-amber-100 text-amber-700';
    if (level <= 3) return 'bg-green-100 text-green-700';
    return 'bg-emerald-100 text-emerald-700';
  }

  getScoreLevelName(score: number | null | undefined): string {
    if (score === null || score === undefined) return '—';
    return `Mức ${this.getScoreLevel(score)}`;
  }

  getScoreLevelRange(score: number | null | undefined): string {
    if (score === null || score === undefined) return '';
    const band = this.scoreBands.find((b) => b.level === this.getScoreLevel(score));
    return band ? band.range : '';
  }

  getScoreLevel(score: number | null | undefined): number {
    if (score === null || score === undefined || score < 4) return 0;
    if (score < 5.5) return 1;
    if (score < 7) return 2;
    if (score < 8.5) return 3;
    return 4;
  }

  getAverageScoreText(): string {
    const vals = this.criteria
      .map((c) => c.selectedScore)
      .filter((v): v is number => v !== null && v !== undefined);
    if (vals.length === 0) return '—';
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return this.formatScore(avg);
  }

  getProgressText(): string {
    const graded = this.criteria.filter(
      (c) => this.getStageWeight(c) > 0 && c.selectedScore !== null && c.selectedScore !== undefined
    ).length;
    return `${graded}/${this.criteria.length} CLO đã chấm`;
  }

  normalizeScore(criterion: RubricCriterion): void {
    if (criterion.selectedScore === null || criterion.selectedScore === undefined) return;
    const v = Math.min(10, Math.max(0, Number(criterion.selectedScore)));
    criterion.selectedScore = Math.round(v * 10) / 10;
  }

  getScoreInputClass(criterion: RubricCriterion): string {
    const v = criterion.selectedScore;
    if (v === null || v === undefined) return 'border-slate-300';
    const level = this.getScoreLevel(v);
    if (level <= 1) return 'border-red-300 bg-red-50';
    if (level <= 2) return 'border-amber-300 bg-amber-50';
    return 'border-emerald-300 bg-emerald-50';
  }

  isScoringLocked(): boolean {
    if (!this.canScore) return true;
    if (this.isReassessment && this.canReassess()) return false;
    if (!this.finalResult) return false;
    if (this.selectedStage === 'M1')
      return this.finalResult.m1_locked === true || this.finalResult.m1_gvhd_locked === true;
    return this.finalResult.m2_locked === true || this.finalResult.m2_gvhd_locked === true;
  }

  isStage1FullyLocked(): boolean {
    return this.finalResult?.m1_locked === true;
  }

  isStageManuallyLocked(): boolean {
    if (!this.finalResult) return false;
    if (this.selectedStage === 'M1') return this.finalResult.m1_gvhd_locked === true;
    return this.finalResult.m2_gvhd_locked === true;
  }

  canSubmit(): boolean {
    if (!this.canScore) return false;
    if (!this.isCampaignActive) return false;
    if (this.selectedStudent?.datn_info?.datn_status !== 'APPROVED') return false;
    if (this.isReassessment) return this.canReassess();
    if (this.isScoringLocked()) return false;
    if (this.selectedStage === 'M1') return this.isM1Open;
    if (this.selectedStage === 'M2')
      return !!this.selectedStudent?.m2_reviewer_id && this.isM2Open && this.isStage1FullyLocked();
    return false;
  }

  getCommentPlaceholder(): string {
    return this.selectedStage === 'M1'
      ? 'Nhận xét chung của GVHD cho mốc M1 (đầu kỳ)...'
      : `Nhận xét chung của ${this.evaluatorLabel} cho mốc M2 (giữa kỳ)...`;
  }

  submitEvaluation(): void {
    if (!this.selectedStudent || this.isSaving || this.isLocking) return;
    if (!this.canSubmit()) {
      this.toastService.error('Chưa đủ điều kiện nộp phiếu đánh giá cho mốc này.');
      return;
    }

    const scores = this.criteria
      .filter(
        (c) =>
          this.getStageWeight(c) > 0 && c.selectedScore !== null && c.selectedScore !== undefined
      )
      .map((c) => ({
        clo_code: c.id,
        score_level: Number(c.selectedScore),
        comment: c.comment || '',
      }));

    if (
      scores.length !== this.criteria.filter((c) => this.getStageWeight(c) > 0).length ||
      scores.length === 0
    ) {
      this.toastService.error('Vui lòng nhập điểm đầy đủ các CLO của mốc.');
      return;
    }

    const currentUser = this.authService.getCurrentUser();
    const request: EvaluationRequest = {
      student_campaign_id: this.selectedStudent.id,
      evaluator_type: this.evaluatorType,
      evaluator_id: Number(currentUser?.userId),
      stage: this.selectedStage,
      general_comment: this.generalComment,
      conclusion: this.conclusion,
      revision_resolved: this.revisionResolved,
      reassessment: this.isReassessment,
      scores,
    };

    this.isSaving = true;
    this.evaluationService
      .submitEvaluation(request)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: () => {
          this.toastService.success(`Đã nộp phiếu đánh giá mốc ${this.selectedStage} thành công!`);
          this.isSaving = false;
          this.loadStudentDetail();
          this.hasChanges = true;
        },
        error: (err) => {
          this.toastService.error(err.message || err.error?.message || 'Có lỗi khi nộp phiếu đánh giá.');
          this.isSaving = false;
        },
      });
  }

  lockCurrentStage(): void {
    if (!this.selectedStudent || !this.canScore || this.isSaving || this.isLocking) return;
    if (this.selectedStage === 'M2' && this.m2LockBlockReason) {
      this.toastService.error(this.m2LockBlockReason);
      return;
    }
    this.isLocking = true;
    this.evaluationService
      .lockFinalResultStage(this.selectedStudent.id, this.selectedStage, this.evaluatorType)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: () => {
          this.toastService.success(`Đã khóa điểm mốc ${this.selectedStage}.`);
          this.isLocking = false;
          this.loadStudentDetail();
          this.hasChanges = true;
        },
        error: (err) => {
          this.toastService.error(err.message || err.error?.message || 'Có lỗi khi khóa điểm.');
          this.loadM2Moderation();
          this.isLocking = false;
        },
      });
  }

  exportM1(): void {
    if (!this.selectedStudent) return;
    this.isExportingM1 = true;
    this.evaluationService
      .exportM1Datn03(this.selectedStudent.id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (blob) => {
          this.downloadBlob(blob, `DATN-03-${this.selectedStudent!.student_code}.docx`);
          this.isExportingM1 = false;
        },
        error: () => {
          this.toastService.error('Không thể xuất phiếu ĐATN-03.');
          this.isExportingM1 = false;
        },
      });
  }

  exportStageSummary(): void {
    if (!this.selectedStudent) return;
    this.evaluationService
      .exportStageDatn07(this.selectedStudent.id, this.selectedStage)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (blob) => this.downloadBlob(blob, `DATN-07-${this.selectedStage}.docx`),
        error: () => this.toastService.error('Chưa thể xuất tổng hợp CLO của mốc này.'),
      });
  }

  exportM2(): void {
    if (!this.selectedStudent) return;
    this.isExportingM2 = true;
    this.evaluationService
      .exportM2Datn04(this.selectedStudent.id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (blob) => {
          this.downloadBlob(blob, `DATN-04-${this.selectedStudent!.student_code}.docx`);
          this.isExportingM2 = false;
        },
        error: () => {
          this.toastService.error('Không thể xuất phiếu ĐATN-04.');
          this.isExportingM2 = false;
        },
      });
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  // ---- Summary ----
  loadSummaryData(): void {
    if (!this.selectedStudent) return;
    this.isSummaryLoading = true;
    this.loadM2Moderation();
    this.evaluationService
      .getFinalResult(this.selectedStudent.id)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (fr) => {
          this.finalResult = fr || null;
          this.isSummaryLoading = false;
        },
        error: () => {
          this.isSummaryLoading = false;
        },
      });
  }

  getSummaryRows(): any[] {
    return this.criteria.map((c) => {
      const outcome = this.finalResult?.clo_outcomes?.find((o: any) => o.code === c.id);
      return {
        criterion: c,
        m1: outcome?.m1 ?? null,
        m2: outcome?.m2 ?? null,
        m3: outcome?.m3 ?? null,
        cloScore: outcome?.score ?? null,
        contribution:
          outcome?.rawScore == null ? null : this.round2((outcome.rawScore * c.alphaWeight) / 100),
      };
    });
  }

  getSummaryHpScore(): number | null {
    return this.finalResult?.final_hp_score ?? null;
  }

  m2Evaluation(type: 'GVHD' | 'REVIEWER'): any {
    return this.summaryEvaluations.find((e) => e.stage === 'M2' && e.evaluator_type === type);
  }
  m2Score(code: string, type: 'GVHD' | 'REVIEWER'): number | null {
    return (
      this.m2Evaluation(type)?.scores?.find((s: any) => s.clo_code === code)?.score_level ?? null
    );
  }

  m2TotalScore(code: string): number | null {
    if (this.m2Score(code, 'GVHD') === null || this.m2Score(code, 'REVIEWER') === null)
      return null;
    // Use the server aggregate: it includes configured weights and agreed moderation scores.
    return this.finalResult?.clo_outcomes?.find((o: any) => o.code === code)?.m2 ?? null;
  }

  get pendingM2Moderation(): any[] {
    return this.m2Moderation.filter(
      (m) => m.flagged && (!m.note?.trim() || (m.target !== 'HP' && m.agreed_score == null))
    );
  }

  get m2LockBlockReason(): string {
    if (this.isLoading || this.isModerationLoading) return 'Đang kiểm tra điều kiện khóa M2.';
    if (!this.m2Evaluation('GVHD') || !this.m2Evaluation('REVIEWER'))
      return 'Cần đủ hai phiếu của GVHD và phản biện trước khi khóa M2.';
    if (this.moderationLoadError)
      return 'Chưa tải được thông tin hiệu chỉnh. Hãy cập nhật điểm để kiểm tra lại.';
    if (this.pendingM2Moderation.length)
      return `Chưa thể khóa M2: ${this.pendingM2Moderation
        .map((m) => `${m.target === 'HP' ? 'Điểm học phần đề nghị' : m.target} lệch ${m.spread} điểm`)
        .join('; ')}. Chủ tịch Hội đồng cần lập biên bản hiệu chỉnh.`;
    return '';
  }

  refreshScores(): void {
    if (!this.isSaving && !this.isLocking) this.loadStudentDetail();
  }

  private loadM2Moderation(): void {
    this.m2Moderation = [];
    this.moderationLoadError = false;
    if (this.selectedStage !== 'M2') return;
    this.isModerationLoading = true;
    this.evaluationService
      .moderation(this.selectedStudent.id, 'M2')
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (items) => {
          this.m2Moderation = items || [];
          this.isModerationLoading = false;
        },
        error: () => {
          this.moderationLoadError = true;
          this.isModerationLoading = false;
        },
      });
  }
  downloadReport(report: any): void {
    if (!report.file_url?.startsWith('/uploads/')) {
      this.toastService.error('Tệp không nằm trong kho hồ sơ.');
      return;
    }
    this.evaluationService
      .downloadEvidence(report.file_url)
      .pipe(takeUntil(this.destroyed$))
      .subscribe({
        next: (b) => this.downloadBlob(b, report.file_name),
        error: () => this.toastService.error('Không tải được tệp báo cáo.'),
      });
  }

  getNoVisibleCriteriaMessage(): string {
    return 'Chưa có cấu hình CLO/Rubric cho Bộ môn này trong đợt. Vui lòng liên hệ Khoa/Bộ môn.';
  }

  // ---- Helpers ----
  private round2(v: number): number {
    return Math.round(v * 100) / 100;
  }

  private formatScore(v: number): string {
    return v % 1 === 0 ? String(v) : String(Math.round(v * 10) / 10);
  }

  private toNumber(v: any, fallback: number): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
}
