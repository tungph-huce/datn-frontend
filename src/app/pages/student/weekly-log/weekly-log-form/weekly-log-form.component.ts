import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { forkJoin } from 'rxjs';
import { StudentCampaignResponse, WeeklyLogEvidence } from '../../../../core/models/base.model';
import { WeeklyLogRequest } from '../../../../core/models/request.model';
import { WeeklyLogService } from '../../../../core/services/weekly-log.service';
import { FileService } from '../../../../core/services/file.service';
import { ToastService } from '../../../../core/services/toast.service';
import { WeeklyLogView } from '../weekly-log.model';

interface EvidenceDraft extends WeeklyLogEvidence {
  isNew?: boolean;
}

@Component({
  standalone: false,
  selector: 'app-weekly-log-form',
  templateUrl: './weekly-log-form.component.html',
  styleUrls: ['./weekly-log-form.component.scss'],
})
export class WeeklyLogFormComponent implements OnChanges {
  @Input() campaign!: StudentCampaignResponse;
  @Input() activeLog!: WeeklyLogView;
  @Input() canAccess = false;
  @Output() saved = new EventEmitter<number>();
  @Output() busyChange = new EventEmitter<boolean>();
  isSaving = false;
  isUploading = false;
  activeLogTasks = '';
  activeLogResults = '';
  activeNextWork = '';
  activeCompletion: number | null = 0;
  activePeriodStart = '';
  activePeriodEnd = '';
  activeWorkMode: 'INDIVIDUAL' | 'GROUP' | 'MIXED' | '' = 'INDIVIDUAL';
  activeWorkHours: number | null = null;
  activeKnowledgeSkills = '';
  activeAdjustments = '';
  activeSelfAssessment = '';
  activeEvidence: EvidenceDraft[] = [];
  linkName = '';
  linkUrl = '';
  constructor(
    private toastService: ToastService,
    private weeklyLogService: WeeklyLogService,
    private fileService: FileService
  ) {}
  get activeWeekNumber(): number {
    return this.activeLog.weekNumber;
  }
  get isReadOnly(): boolean {
    return (
      ['COMPLETED', 'M3_EVALUATED', 'SUSPENDED'].includes(this.campaign?.status || '') ||
      this.activeLog?.status === 'confirmed'
    );
  }
  get hasSubmittedActiveLog(): boolean {
    return !!this.activeLog?.submittedAt;
  }
  ngOnChanges(): void {
    const record = this.activeLog?.record;
    this.activeLogTasks = record?.content || '';
    this.activeLogResults = record?.results || '';
    this.activeNextWork = record?.next_work || '';
    this.activeCompletion = record?.completion_percentage ?? 0;
    this.activePeriodStart = record?.period_start || '';
    this.activePeriodEnd = record?.period_end || '';
    this.activeWorkMode = record ? record.work_mode || '' : 'INDIVIDUAL';
    this.activeWorkHours = record?.work_hours ?? null;
    this.activeKnowledgeSkills = record?.knowledge_skills || '';
    this.activeAdjustments = record?.adjustments || '';
    this.activeSelfAssessment = record?.self_assessment || '';
    this.activeEvidence = (record?.evidence || []).map((item) => ({ ...item, isNew: false }));
    this.linkName = '';
    this.linkUrl = '';
  }
  addLink(): void {
    if (this.isReadOnly || this.isSaving || this.isUploading) return;
    try {
      const url = new URL(this.linkUrl.trim());
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
        throw new Error();
      if (
        this.activeEvidence.length >= 20 ||
        this.activeEvidence.some((item) => item.url === url.href)
      ) {
        this.toastService.error('Tối đa 20 minh chứng và không đính kèm trùng liên kết.');
        return;
      }
      this.activeEvidence.push({
        kind: 'LINK',
        url: url.href,
        name: (this.linkName.trim() || url.href).slice(0, 255),
      });
      this.linkName = '';
      this.linkUrl = '';
    } catch {
      this.toastService.error('Nhập liên kết http/https hợp lệ, không chứa thông tin đăng nhập.');
    }
  }
  uploadEvidence(event: Event): void {
    const input = event.target as HTMLInputElement,
      files = Array.from(input.files || []);
    input.value = '';
    if (!files.length || !this.campaign || this.isReadOnly || this.isSaving || this.isUploading)
      return;
    if (
      files.some((file) => file.size === 0 || file.size > 5 * 1024 * 1024) ||
      files.length + this.activeEvidence.length > 20
    ) {
      this.toastService.error('Mỗi tệp tối đa 5MB, không rỗng; tối đa 20 minh chứng.');
      return;
    }
    this.isUploading = true;
    this.emitBusy();
    forkJoin(
      files.map((file) => this.fileService.uploadFile(file, this.campaign!.id, 'Nhatky'))
    ).subscribe({
      next: (uploaded) => {
        this.activeEvidence.push(
          ...uploaded.map((file) => ({
            kind: 'FILE' as const,
            url: file.file_url,
            name: file.file_name,
            file_size: file.file_size,
            file_type: file.file_type,
            isNew: true,
          }))
        );
        this.isUploading = false;
        this.emitBusy();
        this.toastService.success('Đã tải tệp lên. Lưu nhật ký để gắn minh chứng vào hồ sơ.');
      },
      error: (error) => {
        this.isUploading = false;
        this.emitBusy();
        this.toastService.error(error.message || 'Không tải được tệp minh chứng.');
      },
    });
  }
  removeEvidence(index: number): void {
    if (!this.isReadOnly && !this.isSaving && !this.isUploading)
      this.activeEvidence.splice(index, 1);
  }
  downloadEvidence(item: EvidenceDraft): void {
    if (item.kind !== 'FILE' || item.isNew) return;
    this.fileService
      .downloadFile(item.url)
      .subscribe({
        next: (blob) => this.download(blob, item.name || 'Minh-chung'),
        error: () => this.toastService.error('Không tải được minh chứng.'),
      });
  }
  submitLog(submitForConfirmation = true): void {
    if (!this.campaign || !this.canAccess || this.isReadOnly || this.isSaving || this.isUploading)
      return;
    if (
      submitForConfirmation &&
      (!this.activeLogTasks.trim() ||
        !this.activeLogResults.trim() ||
        !this.activeNextWork.trim() ||
        this.activeCompletion == null)
    ) {
      this.toastService.error(
        'Vui lòng nhập đủ nội dung, kết quả, công việc tiếp theo và mức độ hoàn thành.'
      );
      return;
    }
    if (
      this.activeCompletion != null &&
      (!Number.isInteger(this.activeCompletion) ||
        this.activeCompletion < 0 ||
        this.activeCompletion > 100)
    ) {
      this.toastService.error('Mức độ hoàn thành phải là số nguyên từ 0 đến 100.');
      return;
    }
    if (
      this.activeWorkHours != null &&
      (!Number.isFinite(this.activeWorkHours) ||
        this.activeWorkHours < 0 ||
        this.activeWorkHours > 168)
    ) {
      this.toastService.error('Thời gian làm việc phải từ 0 đến 168 giờ mỗi tuần.');
      return;
    }
    if (
      !!this.activePeriodStart !== !!this.activePeriodEnd ||
      (this.activePeriodStart && this.activePeriodEnd < this.activePeriodStart)
    ) {
      this.toastService.error('Nhập đủ ngày bắt đầu/kết thúc và kiểm tra thứ tự ngày.');
      return;
    }
    const week = Number(this.activeWeekNumber);
    const payload: WeeklyLogRequest = {
      student_campaign_id: this.campaign.id,
      week_number: week,
      submit_for_confirmation: submitForConfirmation,
      content: this.activeLogTasks,
      results: this.activeLogResults,
      next_work: this.activeNextWork,
      completion_percentage: this.activeCompletion,
      period_start: this.activePeriodStart || null,
      period_end: this.activePeriodEnd || null,
      work_mode: this.activeWorkMode || null,
      work_hours: this.activeWorkHours,
      knowledge_skills: this.activeKnowledgeSkills,
      adjustments: this.activeAdjustments,
      self_assessment: this.activeSelfAssessment,
      evidence: this.activeEvidence.map(({ kind, url, name, file_size, file_type }) => ({
        kind,
        url,
        name,
        file_size,
        file_type,
      })),
    };
    this.isSaving = true;
    this.emitBusy();
    this.weeklyLogService.createOrUpdate(payload).subscribe({
      next: () => {
        this.isSaving = false;
        this.emitBusy();
        this.toastService.success(
          submitForConfirmation ? 'Đã gửi nhật ký chờ GVHD xác nhận.' : 'Đã lưu bản nháp nhật ký.'
        );
        this.saved.emit(week);
      },
      error: (error) => {
        this.isSaving = false;
        this.emitBusy();
        this.toastService.error(error.message || error.error?.message || 'Không thể lưu nhật ký.');
      },
    });
  }
  private emitBusy(): void {
    this.busyChange.emit(this.isSaving || this.isUploading);
  }
  private download(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
