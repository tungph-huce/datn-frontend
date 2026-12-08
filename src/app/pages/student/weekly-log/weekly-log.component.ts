import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { StudentCampaignResponse, WeeklyLogScheduleResponse, WeeklyLogResponse } from '../../../core/models/base.model';
import { WeeklyLogView } from './weekly-log.model';

@Component({ standalone: false, selector: 'app-weekly-log', templateUrl: './weekly-log.component.html', styleUrls: ['./weekly-log.component.scss'] })
export class WeeklyLogComponent implements OnInit {
    isLoading = true;
    isFormBusy = false;
    isExporting = false;
    loadError = false;
    canAccess = false;
    schedule: WeeklyLogScheduleResponse | null = null;
    campaign: StudentCampaignResponse | null = null;
    logs: WeeklyLogView[] = [];
    availableWeeks: number[] = [];
    activeWeekNumber = 1;
    studentInfo = { name: 'Đang tải...', mssv: '...', department: '...', avatar: 'assets/default-avatar.png' };
    datnInfo = { name: 'Đang tải...', supervisor: 'Đang tải...' };
    constructor(private toastService: ToastService, private studentCampaignService: StudentCampaignService, private weeklyLogService: WeeklyLogService) { }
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
        this.activeWeekNumber = Number(this.activeWeekNumber);
    }
    selectWeek(week: number): void {
        if (this.isFormBusy) return;
        this.activeWeekNumber = week;
    }
    exportDocx(): void {
        if (!this.campaign || this.isExporting)
            return;
        this.isExporting = true;
        this.weeklyLogService.exportDocx(this.campaign.id).subscribe({ next: blob => { this.download(blob, 'DATN-02-' + this.studentInfo.mssv + '.docx'); this.isExporting = false; },
            error: error => { this.isExporting = false; this.toastService.error(error.message || 'Không thể xuất Mẫu ĐATN-02.'); } });
    }
    private download(blob: Blob, name: string): void { const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
}
