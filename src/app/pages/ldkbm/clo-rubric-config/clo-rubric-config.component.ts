import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';
import { Component, OnInit } from '@angular/core';
import { of, switchMap } from 'rxjs';
import {
  DepartmentCampaignService,
  CloConfigRequest,
  CloItem,
  RubricItem,
} from '../../../core/services/department-campaign.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { CampaignResponse, DepartmentResponse } from '../../../core/models/base.model';
import { AuthService } from '../../../core/services/auth.service';
import { DepartmentService } from '../../../core/services/department.service';
import {
  TrainingProgram,
  TrainingProgramService,
} from '../../../core/services/training-program.service';
import {
  MILESTONE_WEIGHTS,
  hasRequiredMilestoneWeights,
} from '../../../core/config/milestone-weights';

@Component({
  standalone: false,
  selector: 'app-clo-rubric-config',
  templateUrl: './clo-rubric-config.component.html',
  styleUrls: ['./clo-rubric-config.component.scss'],
})
export class CloRubricConfigComponent implements OnInit {
  departments: DepartmentResponse[] = [];
  isLoadingDepartments = false;
  majors: any[] = [];
  majorId: number | null = null;
  cohort = '68';
  m3Weight: number = MILESTONE_WEIGHTS.m3;
  hasNonStandardWeights = false;
  isLoading = false;
  isSaving = false;
  campaigns: CampaignResponse[] = [];
  selectedCampaignId: number | null = null;
  departmentId: number | null = null;
  departmentCampaignId: number | null = null;
  programs: TrainingProgram[] = [];
  programId: number | null = null;
  isLoadingPrograms = false;
  programLoadError = false;
  completionRule = '';
  m1Weight: number = MILESTONE_WEIGHTS.m1;
  m2Weight: number = MILESTONE_WEIGHTS.m2;

  cloSets: any[] = [];
  selectedCloSetId: number | null = null;
  newCloSetName: string = '';

  cloCount: number = 7;
  hasDefinedCloCount: boolean = false;
  clos: CloItem[] = [];
  selectedCloIndex: number = 0;

  get selectedClo(): CloItem | null {
    return this.clos[this.selectedCloIndex] ?? null;
  }

  constructor(
    private departmentService: DepartmentService,
    private api: ApiService,
    private toastService: ToastService,
    private deptCampaignService: DepartmentCampaignService,
    private campaignService: CampaignService,
    private authService: AuthService,
    private programService: TrainingProgramService
  ) {}

  ngOnInit(): void {
    this.loadPrograms();
    const user = this.authService.getCurrentUser();
    if (user && user.departmentId) {
      this.isLoadingDepartments = true;
      this.departmentService
        .getById(user.departmentId)
        .pipe(
          switchMap((department) =>
            department.parent_id != null
              ? of([department])
              : this.departmentService.getChildren(department.id)
          )
        )
        .subscribe({
          next: (departments) => {
            this.departments = departments.filter((department) => department.parent_id != null);
            this.departmentId = this.departments[0]?.id ?? null;
            this.isLoadingDepartments = false;
            this.onDepartmentChange();
          },
          error: (err) => {
            this.isLoadingDepartments = false;
            this.toastService.error(err.message || 'Không thể tải danh sách bộ môn.');
          },
        });
    }
    this.loadCampaigns();
  }

  loadPrograms(): void {
    this.isLoadingPrograms = true;
    this.programLoadError = false;
    this.programService.getAll().subscribe({
      next: (programs) => {
        this.programs = programs;
        this.isLoadingPrograms = false;
      },
      error: (err) => {
        this.isLoadingPrograms = false;
        this.programLoadError = true;
        this.toastService.error(err.message || 'Không thể tải danh sách chương trình.');
      },
    });
  }

  get isProgramValid(): boolean {
    return (
      !this.isLoadingPrograms &&
      !this.programLoadError &&
      this.programs.some((program) => program.id === this.programId)
    );
  }

  loadCampaigns(): void {
    this.campaignService.getCampaignOptions().subscribe({
      next: (res) => {
        this.campaigns = res || [];
        if (this.campaigns.length > 0) {
          this.selectedCampaignId = this.campaigns[0].id;
          this.onCampaignChange();
        }
      },
    });
  }

  onDepartmentChange(): void {
    this.majorId = null;
    this.majors = [];
    if (!this.departmentId) return;
    this.api
      .get<any[]>(`/base/academic/majors?department_id=${this.departmentId}`)
      .subscribe((r) => (this.majors = r));
    this.onCampaignChange();
  }

  hasExistingConfig: boolean = false;
  isEditingName: boolean = false;
  currentCloSetId: number | null = null;
  currentCloSetName: string = '';

  onCampaignChange(): void {
    if (!this.selectedCampaignId || !this.departmentId) return;

    this.isLoading = true;
    this.programId = null;
    this.hasNonStandardWeights = false;
    this.showConfig = false;
    this.hasDefinedCloCount = false;
    this.hasExistingConfig = false;
    this.isEditingName = false;
    this.currentCloSetId = null;
    this.currentCloSetName = '';

    // Tìm hoặc tạo DepartmentCampaign
    this.deptCampaignService.findOrCreate(this.selectedCampaignId, this.departmentId).subscribe({
      next: (res: any) => {
        this.departmentCampaignId = res.id;
        this.programId = res.program_id ?? null;
        this.completionRule = res.completion_rule || '';
        this.currentCloSetId = res.clo_set_id || null;

        this.hasNonStandardWeights = !hasRequiredMilestoneWeights(
          res.m1_weight,
          res.m2_weight,
          res.m3_weight
        );
        this.m1Weight = MILESTONE_WEIGHTS.m1;
        this.m2Weight = MILESTONE_WEIGHTS.m2;
        this.m3Weight = MILESTONE_WEIGHTS.m3;
        if (this.departmentCampaignId) {
          this.loadCloSets();
          this.loadCloConfigs();
        } else {
          this.toastService.error('Không thể xác định luồng Đợt ĐATN của Khoa.');
          this.isLoading = false;
        }
      },
      error: (err: any) => {
        this.toastService.error('Lỗi hệ thống: ' + (err.message || ''));
        this.isLoading = false;
      },
    });
  }

  loadCloSets(): void {
    if (!this.departmentId) return;
    this.deptCampaignService.getCloSets(this.departmentId).subscribe({
      next: (res: any) => {
        this.cloSets = Array.isArray(res) ? res : res.data || res.payload || [];
        // Tìm tên của bộ CLO hiện tại nếu có
        if (this.currentCloSetId) {
          const currentSet = this.cloSets.find((s) => s.id === this.currentCloSetId);
          if (currentSet) {
            this.currentCloSetName = currentSet.name;
          }
        }
      },
    });
  }

  applyCloSet(): void {
    if (!this.departmentCampaignId || !this.selectedCloSetId) return;
    this.isLoading = true;
    this.deptCampaignService
      .applyCloSet(this.departmentCampaignId, this.selectedCloSetId)
      .subscribe({
        next: () => {
          this.toastService.success('Đã áp dụng bộ CLO thành công');
          this.currentCloSetId = this.selectedCloSetId;
          const currentSet = this.cloSets.find((s) => s.id === this.currentCloSetId);
          if (currentSet) this.currentCloSetName = currentSet.name;
          this.loadCloConfigs();
        },
        error: (err) => {
          this.isLoading = false;
          this.toastService.error(err.message || 'Lỗi khi áp dụng bộ CLO');
        },
      });
  }

  showConfig: boolean = false;

  loadCloConfigs(): void {
    if (!this.departmentCampaignId) return;

    this.deptCampaignService.getCloConfigs(this.departmentCampaignId).subscribe({
      next: (res: any) => {
        const data = Array.isArray(res) ? res : res.data || res.payload || [];

        if (data.length > 0) {
          this.clos = data.map((clo: any) => {
            this.hasNonStandardWeights ||= !hasRequiredMilestoneWeights(
              clo.m1_weight,
              clo.m2_weight,
              clo.m3_weight
            );
            return {
              ...clo,
              m1_weight: MILESTONE_WEIGHTS.m1,
              m2_weight: MILESTONE_WEIGHTS.m2,
              m3_weight: MILESTONE_WEIGHTS.m3,
              rubrics: [...(clo.rubrics || [])].sort(
                (a: any, b: any) => a.score_level - b.score_level
              ),
            };
          });
          this.selectedCloIndex = 0;
          this.showConfig = true; // Auto show if existing configs exist
          this.hasDefinedCloCount = true;
          this.hasExistingConfig = true;
        } else {
          this.clos = [];
          this.showConfig = false; // Hide UI until user chooses
          this.hasDefinedCloCount = false;
          this.hasExistingConfig = false;
        }

        this.isLoading = false;
      },
      error: (err) => {
        this.toastService.error('Lỗi tải cấu hình CLO: ' + (err.message || ''));
        this.isLoading = false;
      },
    });
  }

  startCreatingNew(): void {
    this.showConfig = true;
    this.m1Weight = MILESTONE_WEIGHTS.m1;
    this.m2Weight = MILESTONE_WEIGHTS.m2;
    this.m3Weight = MILESTONE_WEIGHTS.m3;
    this.hasNonStandardWeights = false;
    this.hasDefinedCloCount = false;
    this.newCloSetName = '';
    this.clos = [];
    this.cloCount = 7;
    this.selectedCloIndex = 0;
  }

  defineCloCount(): void {
    const count = Number(this.cloCount);
    if (!Number.isInteger(count) || count <= 0 || count > 20) {
      this.showError('Số lượng CLO phải từ 1 đến 20.');
      return;
    }

    this.clos = Array.from({ length: count }, (_, index) => this.createEmptyClo(index + 1));
    this.distributeAlphaWeights();
    this.selectedCloIndex = 0;
    this.hasDefinedCloCount = true;
  }

  distributeAlphaWeights(): void {
    if (this.clos.length === 0) return;

    const base = Math.floor((100 / this.clos.length) * 100) / 100;
    let assigned = 0;
    this.clos.forEach((clo, index) => {
      if (index === this.clos.length - 1) {
        clo.alpha_weight = Number((100 - assigned).toFixed(2));
      } else {
        clo.alpha_weight = base;
        assigned += base;
      }
    });
  }

  createEmptyClo(index?: number): CloItem {
    return {
      clo_code: index ? `CLO${index}` : '',
      required_for_completion: index === 1 || index === 2,
      description: '',
      alpha_weight: 0,
      m1_weight: MILESTONE_WEIGHTS.m1,
      m2_weight: MILESTONE_WEIGHTS.m2,
      m3_weight: MILESTONE_WEIGHTS.m3,
      gvhd_beta: 100,
      rubrics: [0, 1, 2, 3, 4].map((level) => ({
        score_level: level,
        description: `Mức ${level}`,
      })),
    };
  }

  addClo(): void {
    this.clos.push(this.createEmptyClo(this.clos.length + 1));
    this.selectedCloIndex = this.clos.length - 1;
  }

  removeClo(index: number): void {
    this.clos.splice(index, 1);
    if (index < this.selectedCloIndex) {
      this.selectedCloIndex--;
    } else if (this.selectedCloIndex >= this.clos.length) {
      this.selectedCloIndex = Math.max(0, this.clos.length - 1);
    }
  }

  addRubric(clo: CloItem): void {
    clo.rubrics.push({ score_level: 0, description: '' });
  }

  removeRubric(clo: CloItem, rubricIndex: number): void {
    clo.rubrics.splice(rubricIndex, 1);
  }

  get totalAlphaWeight(): number {
    return this.clos.reduce((sum, clo) => sum + (clo.alpha_weight || 0), 0);
  }

  get isAlphaWeightValid(): boolean {
    return Number.isFinite(this.totalAlphaWeight) && Math.abs(this.totalAlphaWeight - 100) <= 0.01;
  }

  get saveStatusMessage(): string {
    if (this.isSaving) return 'Đang lưu bộ CLO và các tiêu chí đánh giá.';
    if (this.isLoading) return 'Đang tải cấu hình của đợt ĐATN đã chọn.';
    if (this.clos.length === 0) return 'Tạo danh sách CLO để bắt đầu cấu hình.';
    if (!this.isAlphaWeightValid) return 'Điều chỉnh tổng Alpha về 100% hoặc chọn Chia đều Alpha.';
    if (!this.isStageWeightValid || !this.areCloStageWeightsValid)
      return 'Trọng số M1 / M2 / M3 phải lần lượt là 20% / 30% / 50%.';
    if (!this.isProgramValid) return 'Chọn chương trình đào tạo để tiếp tục lưu.';
    return 'Trọng số hợp lệ. Kiểm tra thông tin trước khi lưu bộ CLO mới.';
  }

  get totalStageWeight(): number {
    return Number(((this.m1Weight || 0) + (this.m2Weight || 0) + (this.m3Weight || 0)).toFixed(2));
  }

  get isStageWeightValid(): boolean {
    return this.stageWeightsValid([this.m1Weight, this.m2Weight, this.m3Weight]);
  }

  get areCloStageWeightsValid(): boolean {
    return this.clos.every((clo) =>
      this.stageWeightsValid([clo.m1_weight, clo.m2_weight, clo.m3_weight ?? 0])
    );
  }

  totalCloStageWeight(clo: CloItem): number {
    return Number(((clo.m1_weight || 0) + (clo.m2_weight || 0) + (clo.m3_weight || 0)).toFixed(2));
  }

  onStageWeightChange(
    stage: 1 | 2 | 3,
    value: number | null,
    input: HTMLInputElement,
    clo?: CloItem
  ): void {
    // Read-only fields also restore their canonical value if an input event is dispatched programmatically.
    const expected = [MILESTONE_WEIGHTS.m1, MILESTONE_WEIGHTS.m2, MILESTONE_WEIGHTS.m3][stage - 1];
    input.value = String(expected);
  }

  private stageWeightsValid(weights: number[]): boolean {
    return hasRequiredMilestoneWeights(weights[0], weights[1], weights[2]);
  }

  applyPreset(clo: CloItem, presetType: string): void {
    switch (presetType) {
      case 'scale-5':
        clo.rubrics = [
          {
            score_level: 0,
            description: 'Mức 0 (<4): Kém (0.0đ) - Hoàn toàn không đạt yêu cầu chuẩn đầu ra.',
          },
          {
            score_level: 1,
            description:
              'Mức 1 (4 - 5.4): Yếu (4.5đ) - Chưa đạt chuẩn đầu ra hoặc cần nhiều hướng dẫn.',
          },
          {
            score_level: 2,
            description:
              'Mức 2 (5.5 - 6.9): Trung bình (6.0đ) - Đạt chuẩn đầu ra ở mức cơ bản, hoàn thành công việc được giao.',
          },
          {
            score_level: 3,
            description:
              'Mức 3 (7 - 8.4): Khá (7.5đ) - Áp dụng tốt chuẩn đầu ra, làm việc độc lập tương đối ổn định.',
          },
          {
            score_level: 4,
            description:
              'Mức 4 (>=8.5): Tốt/Xuất sắc (9.0đ) - Vận dụng sáng tạo và xuất sắc chuẩn đầu ra, chủ động giải quyết vấn đề.',
          },
        ];
        break;
      case 'scale-10':
        clo.rubrics = [
          {
            score_level: 0.0,
            description: 'Mức 0 (<4): Kém (0.0đ) - Hoàn toàn không đạt yêu cầu chuẩn đầu ra.',
          },
          {
            score_level: 4.5,
            description:
              'Mức 1 (4 - 5.4): Yếu (4.5đ) - Chưa đạt chuẩn đầu ra hoặc cần nhiều hướng dẫn.',
          },
          {
            score_level: 6.0,
            description:
              'Mức 2 (5.5 - 6.9): Trung bình (6.0đ) - Đạt chuẩn đầu ra ở mức cơ bản, hoàn thành công việc được giao.',
          },
          {
            score_level: 7.5,
            description:
              'Mức 3 (7 - 8.4): Khá (7.5đ) - Áp dụng tốt chuẩn đầu ra, làm việc độc lập tương đối ổn định.',
          },
          {
            score_level: 9.0,
            description:
              'Mức 4 (>=8.5): Tốt/Xuất sắc (9.0đ) - Vận dụng sáng tạo và xuất sắc chuẩn đầu ra, chủ động giải quyết vấn đề.',
          },
        ];
        break;
    }
  }

  isPresetActive(clo: CloItem, presetType: string): boolean {
    if (!clo.rubrics || clo.rubrics.length !== 5) return false;

    if (presetType === 'scale-5') {
      return clo.rubrics[0].score_level === 0 && clo.rubrics[4].score_level === 4;
    }
    if (presetType === 'scale-10') {
      return clo.rubrics[0].score_level === 0 && clo.rubrics[4].score_level === 9.0;
    }
    return false;
  }

  saveConfigs(): void {
    if (!this.departmentCampaignId || this.isSaving || this.isLoading) return;
    if (!this.isProgramValid) {
      this.showError('Vui lòng chọn chương trình hợp lệ trước khi lưu cấu hình CLO & Rubric.');
      return;
    }
    if (!this.majorId || !/^[0-9]{2}$/.test(this.cohort)) {
      this.showError('Chọn ngành và khóa gồm hai chữ số.');
      return;
    }

    // Validate
    let totalAlpha = 0;
    for (let i = 0; i < this.clos.length; i++) {
      const clo = this.clos[i];
      if (!clo.clo_code || !clo.clo_code.trim()) {
        this.showError(`CLO thứ ${i + 1} chưa có mã CLO.`);
        return;
      }
      totalAlpha += clo.alpha_weight || 0;

      if (!this.stageWeightsValid([clo.m1_weight, clo.m2_weight, clo.m3_weight ?? 0])) {
        this.showError(
          `Trọng số M1 / M2 / M3 của ${clo.clo_code} phải lần lượt là 20% / 30% / 50%.`
        );
        return;
      }

      const totalBeta = clo.gvhd_beta || 0;
      if (Math.abs(totalBeta - 100) > 0.01) {
        this.showError(`Trọng số Beta GVHD của ${clo.clo_code} phải bằng 100%.`);
        return;
      }

      if (!clo.rubrics || clo.rubrics.length === 0) {
        this.showError(
          `CLO ${clo.clo_code} chưa có tiêu chí Rubric nào. Vui lòng thêm ít nhất 1 tiêu chí.`
        );
        return;
      }

      const scoreLevels = new Set<number>();
      for (const r of clo.rubrics) {
        if (r.score_level === null || r.score_level === undefined) {
          this.showError(`CLO ${clo.clo_code} có tiêu chí chưa nhập Mức điểm.`);
          return;
        }
        if (scoreLevels.has(r.score_level)) {
          this.showError(
            `CLO ${clo.clo_code} có Mức điểm ${r.score_level} bị trùng lặp. Mỗi tiêu chí phải có mức điểm duy nhất.`
          );
          return;
        }
        scoreLevels.add(r.score_level);
      }
    }

    if (!this.isStageWeightValid) {
      this.showError('Trọng số M1 / M2 / M3 phải lần lượt là 20% / 30% / 50%.');
      return;
    }

    if (this.clos.length > 0 && Math.abs(totalAlpha - 100) > 0.01) {
      this.showError('Tổng trọng số Alpha của tất cả các CLO phải bằng 100%.');
      return;
    }

    if (!this.newCloSetName || !this.newCloSetName.trim()) {
      this.showError('Vui lòng nhập tên cho bộ CLO mới.');
      return;
    }

    const request: CloConfigRequest = {
      major_id: this.majorId || undefined,
      cohort: this.cohort,
      program_id: this.programId!,
      completion_rule: this.completionRule || undefined,
      department_campaign_id: this.departmentCampaignId,
      m1_weight: this.m1Weight,
      m2_weight: this.m2Weight,
      m3_weight: this.m3Weight,
      clo_set_name: this.newCloSetName,
      clos: this.clos,
    };

    this.isSaving = true;
    this.deptCampaignService.saveCloConfigs(request).subscribe({
      next: () => {
        this.isSaving = false;
        this.showSuccess('Đã lưu cấu hình CLO & Rubric thành công!');
        this.newCloSetName = ''; // Reset input
        this.loadCloSets(); // reload dropdown
        this.loadCloConfigs(); // reload configs
      },
      error: (err) => {
        this.isSaving = false;
        this.showError(err.message || 'Lỗi khi lưu cấu hình');
      },
    });
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
}
