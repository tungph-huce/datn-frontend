import { Stage, Tab } from './rubric-evaluation.models';
import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../core/models/modal-result.model';
import {
  RubricEvaluationFormComponent,
  RubricEvaluationFormData,
} from './rubric-evaluation-form/rubric-evaluation-form.component';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { EvaluationService } from '../../../core/services/evaluation.service';
import { AuthService } from '../../../core/services/auth.service';
import { CampaignResponse, StudentCampaignResponse } from '../../../core/models/base.model';
import { ToastService } from '../../../core/services/toast.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { ActivatedRoute } from '@angular/router';
import { isPrimarySupervisor } from '../../../core/utils/supervisor-assignments';

@Component({
  standalone: false,
  selector: 'app-rubric-evaluation',
  templateUrl: './rubric-evaluation.component.html',
  styleUrls: ['./rubric-evaluation.component.scss'],
})
export class RubricEvaluationComponent implements OnInit, OnDestroy {
  isReviewerMode = false;
  get evaluatorType(): 'GVHD' | 'REVIEWER' {
    return this.isReviewerMode ? 'REVIEWER' : 'GVHD';
  }
  isLoading = true;

  allStudents: StudentCampaignResponse[] = [];
  students: StudentCampaignResponse[] = [];
  campaigns: CampaignResponse[] = [];
  availableCampaigns: CampaignResponse[] = [];
  searchTerm = '';
  selectedGradingStatus = '';
  selectedCampaignId: number | null = null;
  private evaluationModal?: NzModalRef<RubricEvaluationFormComponent, ModalResult>;
  private destroyed$ = new Subject<void>();

  initialStage: Stage = 'M1';
  initialTab: Tab = 'M1';

  currentPage = 1;
  pageSize = 10;
  totalItems = 0;
  paginatedStudents: StudentCampaignResponse[] = [];

  private pendingStudentCampaignId: number | null = null;
  private pendingStage: Stage | null = null;
  private pendingTab: Tab | null = null;

  columns = [
    { key: 'STT', label: 'STT', width: '60px', align: 'center' },
    { key: 'student_code', label: 'Mã SV', width: '120px' },
    { key: 'full_name', label: 'Họ và tên' },
    { key: 'first_name', label: 'Tên', width: '110px' },
    { key: 'thesis', label: 'Đề tài ĐATN' },
    { key: 'gradingStatus', label: 'Trạng thái', width: '150px', align: 'center' },
    { key: 'actions', label: 'Thao tác', align: 'center', width: '150px' },
  ];

  constructor(
    private studentCampaignService: StudentCampaignService,
    private evaluationService: EvaluationService,
    private authService: AuthService,
    private toastService: ToastService,
    private campaignService: CampaignService,
    private route: ActivatedRoute,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}

  ngOnInit(): void {
    this.isReviewerMode = this.route.snapshot.data['reviewer'] === true;
    this.readNavigationContext();
    if (this.isReviewerMode) {
      this.initialStage = 'M2';
      this.initialTab = 'M2';
      this.pendingStage = 'M2';
    }
    this.loadCampaigns();
    this.loadEligibleStudents();
  }

  loadCampaigns(): void {
    this.campaignService.getCampaignOptions('ACTIVE').subscribe({
      next: (res) => {
        this.campaigns = res || [];
        this.refreshAvailableCampaigns();
        this.filterStudents();
      },
      error: () => {
        this.campaigns = [];
        this.refreshAvailableCampaigns();
        this.filterStudents();
      },
    });
  }

  loadEligibleStudents(): void {
    this.isLoading = true;
    (this.isReviewerMode
      ? this.evaluationService.myReviewStudents()
      : this.studentCampaignService.getMyGuidedStudents()
    ).subscribe({
      next: (res) => {
        const all = Array.isArray(res) ? res : res.data || res.payload || [];
        this.allStudents = all
          .filter((s: any) => s.status !== 'SUSPENDED')
          .map((s: any) => ({ ...s, gradingStatus: 'Đang tải...' }))
          .sort((a: any, b: any) => this.compareStudentsByName(a, b));
        this.refreshAvailableCampaigns();
        this.filterStudents();
        this.isLoading = false;
        this.openPendingGuidedStudentIfNeeded();
        this.checkAllEvaluationsStatus();
      },
      error: () => {
        this.isLoading = false;
        this.toastService.error('Lỗi tải danh sách sinh viên.');
      },
    });
  }

  checkAllEvaluationsStatus(): void {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser || this.allStudents.length === 0) return;

    const studentIds = this.allStudents
      .map((student) => Number(student.id))
      .filter((id) => Number.isFinite(id));

    this.evaluationService.findEvaluationsByStudents(studentIds).subscribe({
      next: (res) => {
        const evaluations = Array.isArray(res) ? res : res.data || res.payload || [];
        const byStudent = this.groupEvaluationsByStudent(evaluations);
        this.allStudents.forEach((student) => {
          const evals = byStudent.get(Number(student.id)) || [];
          (student as any).gradingStatus =
            !this.isReviewerMode && !this.canScoreStudent(student)
              ? 'GVHD phụ — Chỉ xem'
              : this.resolveGradingStatus(evals);
        });
        this.filterStudents();
      },
      error: () => {
        this.allStudents.forEach((student) => ((student as any).gradingStatus = 'Lỗi trạng thái'));
        this.filterStudents();
      },
    });
  }

  private groupEvaluationsByStudent(evaluations: any[]): Map<number, any[]> {
    const grouped = new Map<number, any[]>();
    evaluations.forEach((evaluation: any) => {
      const id = Number(evaluation.student_campaign_id);
      if (!Number.isFinite(id)) return;
      const list = grouped.get(id) || [];
      list.push(evaluation);
      grouped.set(id, list);
    });
    return grouped;
  }

  canScoreStudent(student: StudentCampaignResponse): boolean {
    return (
      this.isReviewerMode || isPrimarySupervisor(student, this.authService.getCurrentUser()?.userId)
    );
  }
  private resolveGradingStatus(evaluations: any[]): string {
    const currentUser = this.authService.getCurrentUser();
    const myEvals = evaluations.filter(
      (e: any) =>
        e.evaluator_type === this.evaluatorType &&
        Number(e.evaluator_id) === Number(currentUser?.userId)
    );
    const hasM1 = myEvals.some((e: any) => e.stage === 'M1');
    const hasM2 = myEvals.some((e: any) => e.stage === 'M2');
    if (this.isReviewerMode) return hasM2 ? 'Đã chấm phản biện M2' : 'Chưa chấm phản biện M2';
    if (hasM1 && hasM2) return 'Hoàn tất chấm điểm';
    if (hasM1) return 'Đã chấm M1';
    if (hasM2) return 'Đã chấm M2';
    return 'Chưa chấm';
  }

  filterStudents(): void {
    let result = [...this.allStudents];

    if (this.selectedCampaignId !== null) {
      const campaignId = Number(this.selectedCampaignId);
      result = result.filter((s) => Number(s.campaign_id) === campaignId);
    } else if (this.campaigns.length > 0) {
      const activeIds = new Set(this.campaigns.map((c) => Number(c.id)));
      result = result.filter((s) => activeIds.has(Number(s.campaign_id)));
    }

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase().trim();
      result = result.filter(
        (s) =>
          (s.full_name && s.full_name.toLowerCase().includes(term)) ||
          (s.student_code && s.student_code.toLowerCase().includes(term)) ||
          (s.datn_info?.thesis_title && s.datn_info.thesis_title.toLowerCase().includes(term))
      );
    }

    if (this.selectedGradingStatus) {
      result = result.filter((s) => (s as any).gradingStatus === this.selectedGradingStatus);
    }

    this.students = result;
    this.totalItems = result.length;

    const totalPages = Math.ceil(this.totalItems / this.pageSize) || 1;
    if (this.currentPage > totalPages) this.currentPage = totalPages;

    this.paginate();
  }

  paginate(): void {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    this.paginatedStudents = this.students.slice(startIndex, startIndex + this.pageSize);
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.filterStudents();
  }

  private refreshAvailableCampaigns(): void {
    const assignedIds = new Set(
      this.allStudents.map((s) => Number(s.campaign_id)).filter((id) => Number.isFinite(id))
    );
    this.availableCampaigns = this.campaigns.filter((c) => assignedIds.has(Number(c.id)));
    if (this.selectedCampaignId !== null && !assignedIds.has(Number(this.selectedCampaignId))) {
      this.selectedCampaignId = null;
      this.onFilterChange();
    }
  }

  private compareStudentsByName(a: StudentCampaignResponse, b: StudentCampaignResponse): number {
    const fa = this.getStudentFirstName(a).localeCompare(this.getStudentFirstName(b), 'vi', {
      sensitivity: 'base',
    });
    if (fa !== 0) return fa;
    return (a.student_code || '').localeCompare(b.student_code || '', 'vi', { numeric: true });
  }

  getStudentFirstName(student: StudentCampaignResponse): string {
    if (student.first_name) return student.first_name;
    const parts = (student.full_name || '').trim().split(/\s+/).filter(Boolean);
    return parts.length > 1 ? parts[parts.length - 1] : student.full_name || '';
  }

  getStudentLastName(student: StudentCampaignResponse): string {
    if (student.last_name) return student.last_name;
    const parts = (student.full_name || '').trim().split(/\s+/).filter(Boolean);
    return parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
  }

  selectStudent(student: StudentCampaignResponse): void {
    if (this.evaluationModal) return;
    this.initialStage = this.isReviewerMode ? 'M2' : this.pendingStage || 'M1';
    this.initialTab = this.pendingTab || this.initialStage;
    const modal = this.modalService.create<
      RubricEvaluationFormComponent,
      RubricEvaluationFormData,
      ModalResult
    >({
      nzTitle: '',
      nzContent: RubricEvaluationFormComponent,
      nzData: {
        student,
        isReviewerMode: this.isReviewerMode,
        initialStage: this.initialStage,
        initialTab: this.initialTab,
      },
      nzViewContainerRef: this.viewContainerRef,
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzBodyStyle: { padding: '0' },
      nzWidth: 896,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzOnCancel: (instance) => {
        if (!instance.isSaving && !instance.isLocking) instance.closeStudent();
        return false;
      },
    });
    this.evaluationModal = modal;
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.evaluationModal = undefined;
      this.pendingStudentCampaignId = null;
      this.pendingStage = null;
      this.pendingTab = null;
      if (result?.Success) this.checkAllEvaluationsStatus();
    });
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
    this.evaluationModal?.destroy();
  }

  private readNavigationContext(): void {
    this.route.queryParams.pipe(takeUntil(this.destroyed$)).subscribe((params) => {
      if (params['student']) this.pendingStudentCampaignId = Number(params['student']);
      if (params['stage']) this.pendingStage = params['stage'] === 'M2' ? 'M2' : 'M1';
      if (params['tab'] === 'SUMMARY') this.pendingTab = 'SUMMARY';
    });
  }

  private openPendingGuidedStudentIfNeeded(): void {
    if (!this.pendingStudentCampaignId) return;
    const found = this.allStudents.find((s) => Number(s.id) === this.pendingStudentCampaignId);
    if (found) {
      this.selectStudent(found);
    }
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.paginate();
  }
}
