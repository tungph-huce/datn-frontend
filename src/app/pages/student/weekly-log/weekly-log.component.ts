import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { FileService } from '../../../core/services/file.service';
import { StudentCampaignResponse, WeeklyLogScheduleResponse, WeeklyLogResponse, WeeklyLogEvidence } from '../../../core/models/base.model';
import { WeeklyLogRequest } from '../../../core/models/request.model';
interface EvidenceDraft extends WeeklyLogEvidence {
    isNew?: boolean;
}
interface WeeklyLogView {
    id?: number;
    weekNumber: number;
    startDate?: string;
    endDate?: string;
    status: 'confirmed' | 'active' | 'locked';
    submittedAt?: string | null;
    tasks: string[];
    results: string;
    completionPercentage: number;
    isCollapsed: boolean;
    record?: WeeklyLogResponse;
}
@Component({ selector: 'app-weekly-log', templateUrl: './weekly-log.component.html', styleUrls: ['./weekly-log.component.scss'] })
export class WeeklyLogComponent implements OnInit {
    isLoading = true;
    isSaving = false;
    isUploading = false;
    isExporting = false;
    loadError = false;
    canAccess = false;
    schedule: WeeklyLogScheduleResponse | null = null;
    campaign: StudentCampaignResponse | null = null;
    logs: WeeklyLogView[] = [];
    availableWeeks: number[] = [];
    activeWeekNumber = 1;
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
    studentInfo = { name: 'Đang tải...', mssv: '...', department: '...', avatar: 'assets/default-avatar.png' };
    datnInfo = { name: 'Đang tải...', supervisor: 'Đang tải...' };
    constructor(private toastService: ToastService, private studentCampaignService: StudentCampaignService, private weeklyLogService: WeeklyLogService, private fileService: FileService) { }
    ngOnInit(): void { this.loadCampaign(); }
    get activeLog(): WeeklyLogView | undefined { return this.logs.find(log => log.weekNumber === Number(this.activeWeekNumber)); }
    get isReadOnly(): boolean { return ['COMPLETED', 'M3_EVALUATED', 'SUSPENDED'].includes(this.campaign?.status || '') || this.activeLog?.status === 'confirmed'; }
    get hasSubmittedActiveLog(): boolean { return !!this.activeLog?.submittedAt; }
    loadCampaign(): void {
        this.isLoading = true;
        this.studentCampaignService.getMyCampaigns().subscribe({ next: value => {
                const campaigns = Array.isArray(value) ? value : value?.data || value?.payload || [];
                if (!campaigns.length) {
                    this.isLoading = false;
                    return;
                }
                this.campaign = campaigns[0];
                this.studentInfo.name = this.campaign!.full_name;
                this.studentInfo.mssv = this.campaign!.student_code;
                this.datnInfo.name = this.campaign!.datn_info?.thesis_title || 'Chưa có đề tài';
                this.datnInfo.supervisor = this.campaign!.gvhd_name || 'Chưa phân công';
                const plans = this.campaign!.datn_plans || [];
                this.canAccess = plans.length > 0 && plans.every(p => p.gvhd_status === 'APPROVED');
                if (this.canAccess)
                    this.loadLogs();
                else
                    this.isLoading = false;
            }, error: () => { this.isLoading = false; this.loadError = true; this.toastService.error('Lỗi tải thông tin sinh viên.'); } });
    }
    loadLogs(preferredWeek?: number): void {
        if (!this.campaign)
            return;
        this.isLoading = true;
        this.loadError = false;
        forkJoin({ schedule: this.weeklyLogService.getSchedule(this.campaign.id), entries: this.weeklyLogService.findByStudentCampaign(this.campaign.id) }).subscribe({ next: ({ schedule, entries }) => {
                this.schedule = schedule;
                this.availableWeeks = Array.from({ length: schedule.week_count }, (_, i) => i + 1);
                const records: WeeklyLogResponse[] = Array.isArray(entries) ? entries : entries?.payload || entries?.data || [];
                this.logs = this.availableWeeks.map(week => {
                    const record = records.find(entry => entry.week_number === week);
                    return { id: record?.id, weekNumber: week, ...this.weekDates(week),
                        status: record?.supervisor_status === 'APPROVED' ? 'confirmed' : record ? 'active' : 'locked', submittedAt: record?.submitted_at, tasks: record?.content?.split('\n') || [],
                        results: record?.results || '', completionPercentage: record?.completion_percentage || 0, isCollapsed: true, record };
                });
                const selected = this.logs.find(log => log.weekNumber === preferredWeek) || this.logs.find(log => log.status !== 'confirmed') || this.logs[0];
                if (selected) {
                    this.activeWeekNumber = selected.weekNumber;
                    if (selected.status !== 'confirmed')
                        selected.status = 'active';
                    this.onWeekChange();
                }
                this.isLoading = false;
            }, error: () => { this.loadError = true; this.isLoading = false; this.toastService.error('Lỗi tải nhật ký.'); } });
    }
    private weekDates(week: number): {
        startDate?: string;
        endDate?: string;
    } {
        if (!this.schedule?.start_date)
            return {};
        const start = new Date(this.schedule.start_date.replace(' ', 'T'));
        start.setDate(start.getDate() + (week - 1) * 7);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        return { startDate: start.toLocaleDateString('vi-VN'), endDate: end.toLocaleDateString('vi-VN') };
    }
    onWeekChange(): void {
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
        this.activeEvidence = (record?.evidence || []).map(item => ({ ...item, isNew: false }));
        this.linkName = '';
        this.linkUrl = '';
    }
    selectWeek(week: number): void { if (this.isSaving || this.isUploading)
        return; this.activeWeekNumber = week; this.onWeekChange(); }
    addLink(): void {
        if (this.isReadOnly || this.isSaving || this.isUploading)
            return;
        try {
            const url = new URL(this.linkUrl.trim());
            if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
                throw new Error();
            if (this.activeEvidence.length >= 20 || this.activeEvidence.some(item => item.url === url.href)) {
                this.toastService.error('Tối đa 20 minh chứng và không đính kèm trùng liên kết.');
                return;
            }
            this.activeEvidence.push({ kind: 'LINK', url: url.href, name: (this.linkName.trim() || url.href).slice(0, 255) });
            this.linkName = '';
            this.linkUrl = '';
        }
        catch {
            this.toastService.error('Nhập liên kết http/https hợp lệ, không chứa thông tin đăng nhập.');
        }
    }
    uploadEvidence(event: Event): void {
        const input = event.target as HTMLInputElement, files = Array.from(input.files || []);
        input.value = '';
        if (!files.length || !this.campaign || this.isReadOnly || this.isSaving || this.isUploading)
            return;
        if (files.some(file => file.size === 0 || file.size > 5 * 1024 * 1024) || files.length + this.activeEvidence.length > 20) {
            this.toastService.error('Mỗi tệp tối đa 5MB, không rỗng; tối đa 20 minh chứng.');
            return;
        }
        this.isUploading = true;
        forkJoin(files.map(file => this.fileService.uploadFile(file, this.campaign!.id, 'Nhatky'))).subscribe({ next: uploaded => {
                this.activeEvidence.push(...uploaded.map(file => ({ kind: 'FILE' as const, url: file.file_url, name: file.file_name, file_size: file.file_size, file_type: file.file_type, isNew: true })));
                this.isUploading = false;
                this.toastService.success('Đã tải tệp lên. Lưu nhật ký để gắn minh chứng vào hồ sơ.');
            }, error: error => { this.isUploading = false; this.toastService.error(error.message || 'Không tải được tệp minh chứng.'); } });
    }
    removeEvidence(index: number): void { if (!this.isReadOnly && !this.isSaving && !this.isUploading)
        this.activeEvidence.splice(index, 1); }
    downloadEvidence(item: EvidenceDraft): void {
        if (item.kind !== 'FILE' || item.isNew)
            return;
        this.fileService.downloadFile(item.url).subscribe({ next: blob => this.download(blob, item.name || 'Minh-chung'), error: () => this.toastService.error('Không tải được minh chứng.') });
    }
    submitLog(submitForConfirmation = true): void {
        if (!this.campaign || !this.canAccess || this.isReadOnly || this.isSaving || this.isUploading || this.loadError)
            return;
        if (submitForConfirmation && (!this.activeLogTasks.trim() || !this.activeLogResults.trim() || !this.activeNextWork.trim() || this.activeCompletion == null)) {
            this.toastService.error('Vui lòng nhập đủ nội dung, kết quả, công việc tiếp theo và mức độ hoàn thành.');
            return;
        }
        if (this.activeCompletion != null && (!Number.isInteger(this.activeCompletion) || this.activeCompletion < 0 || this.activeCompletion > 100)) {
            this.toastService.error('Mức độ hoàn thành phải là số nguyên từ 0 đến 100.');
            return;
        }
        if (this.activeWorkHours != null && (!Number.isFinite(this.activeWorkHours) || this.activeWorkHours < 0 || this.activeWorkHours > 168)) {
            this.toastService.error('Thời gian làm việc phải từ 0 đến 168 giờ mỗi tuần.');
            return;
        }
        if (!!this.activePeriodStart !== !!this.activePeriodEnd || this.activePeriodStart && this.activePeriodEnd < this.activePeriodStart) {
            this.toastService.error('Nhập đủ ngày bắt đầu/kết thúc và kiểm tra thứ tự ngày.');
            return;
        }
        const week = Number(this.activeWeekNumber);
        const payload: WeeklyLogRequest = { student_campaign_id: this.campaign.id, week_number: week, submit_for_confirmation: submitForConfirmation,
            content: this.activeLogTasks, results: this.activeLogResults, next_work: this.activeNextWork, completion_percentage: this.activeCompletion,
            period_start: this.activePeriodStart || null, period_end: this.activePeriodEnd || null, work_mode: this.activeWorkMode || null, work_hours: this.activeWorkHours,
            knowledge_skills: this.activeKnowledgeSkills, adjustments: this.activeAdjustments, self_assessment: this.activeSelfAssessment,
            evidence: this.activeEvidence.map(({ kind, url, name, file_size, file_type }) => ({ kind, url, name, file_size, file_type })) };
        this.isSaving = true;
        this.weeklyLogService.createOrUpdate(payload).subscribe({ next: () => {
                this.isSaving = false;
                this.toastService.success(submitForConfirmation ? 'Đã gửi nhật ký chờ GVHD xác nhận.' : 'Đã lưu bản nháp nhật ký.');
                this.loadLogs(week);
            }, error: error => { this.isSaving = false; this.toastService.error(error.message || error.error?.message || 'Không thể lưu nhật ký.'); } });
    }
    exportDocx(): void {
        if (!this.campaign || this.isExporting)
            return;
        this.isExporting = true;
        this.weeklyLogService.exportDocx(this.campaign.id).subscribe({ next: blob => { this.download(blob, 'DATN-02-' + this.studentInfo.mssv + '.docx'); this.isExporting = false; },
            error: error => { this.isExporting = false; this.toastService.error(error.message || 'Không thể xuất Mẫu ĐATN-02.'); } });
    }
    private download(blob: Blob, name: string): void { const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
    toggleWeekCollapse(week: number): void { const log = this.logs.find(item => item.weekNumber === week); if (log)
        log.isCollapsed = !log.isCollapsed; }
}
