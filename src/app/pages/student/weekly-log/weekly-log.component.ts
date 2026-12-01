import { ToastService } from '../../../core/services/toast.service';
import { Component, OnInit } from '@angular/core';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { StudentCampaignResponse, WeeklyLogScheduleResponse } from '../../../core/models/base.model';
import { WeeklyLogRequest } from '../../../core/models/request.model';
import { forkJoin } from 'rxjs';

interface Evidence {
  name: string;
  url: string;
  type: 'link' | 'image';
}

interface WeeklyLog {
  id?: number;
  submittedAt?: string | null;
  weekNumber: number;
  startDate?: string;
  endDate?: string;
  status: 'confirmed' | 'active' | 'locked';
  tasks: string[];
  results: string;
  evidences?: Evidence[];
  supervisorComment?: string;
  supervisorName?: string;
  supervisorDate?: string;
  completionPercentage?: number;
  isCollapsed?: boolean;
}

@Component({
  selector: 'app-weekly-log',
  templateUrl: './weekly-log.component.html',
  styleUrls: ['./weekly-log.component.scss']
})
export class WeeklyLogComponent implements OnInit {
  isLoading = true;
  isSaving = false;
  loadError = false;
  schedule: WeeklyLogScheduleResponse | null = null;
      campaign: StudentCampaignResponse | null = null;
  logs: WeeklyLog[] = [];

  studentInfo = {
    name: 'Đang tải...',
    mssv: '...',
    department: '...',
    avatar: 'assets/default-avatar.png'
  };

  datnInfo = {
    name: 'Đang tải...',
    supervisor: 'Đang tải...'
  };

  // Helper properties to bind active form inputs
  activeWeekNumber = 1;
  activeLogTasks: string = '';
  activeLogResults: string = '';
  activeCompletion: number = 0;
  canAccess = false; // Status Gate: chỉ mở khi PLAN_APPROVED trở lên

  // Options for weeks
  availableWeeks: number[] = [];

  constructor(private toastService: ToastService, private studentCampaignService: StudentCampaignService,
    private weeklyLogService: WeeklyLogService) {}

  ngOnInit(): void {
    this.loadCampaign();
  }

  loadCampaign() {
    this.studentCampaignService.getMyCampaigns().subscribe({
      next: (res) => {
        const campaigns = Array.isArray(res) ? res : (res.data || res.payload || []);
        if (campaigns.length > 0) {
          this.campaign = campaigns[0];
          this.studentInfo.name = this.campaign!.full_name;
          this.studentInfo.mssv = this.campaign!.student_code;
          
          if (this.campaign!.datn_info) {
            this.datnInfo.name = this.campaign!.datn_info.thesis_title || 'Chưa có đề tài';
            this.datnInfo.supervisor = this.campaign!.gvhd_name || 'Chưa phân công';
          }

          // Nhật ký chỉ mở khi kế hoạch thực hiện ĐATN đã được GVHD duyệt.
          const plans = this.campaign!.datn_plans || [];
          this.canAccess = plans.length > 0 && plans.every((plan: any) =>
            plan.gvhd_status === 'APPROVED'
          );

          if (this.canAccess) {
            this.loadLogs();
          } else {
            this.isLoading = false;
          }
        } else {
          this.isLoading = false;
        }
      },
      error: () => {
        this.toastService.error('Lỗi tải thông tin sinh viên.');
        this.isLoading = false;
      }
    });
  }

  loadLogs() {
    if (!this.campaign) return;
    this.isLoading = true;
    this.loadError = false;
    forkJoin({
      schedule: this.weeklyLogService.getSchedule(this.campaign.id),
      entries: this.weeklyLogService.findByStudentCampaign(this.campaign.id)
    }).subscribe({
      next: ({ schedule, entries: res }) => {
        this.schedule = schedule;
        this.availableWeeks = Array.from({ length: schedule.week_count }, (_, i) => i + 1);
        const data = Array.isArray(res) ? res : (res.data || res.payload || []);
        
        // Hiển thị nhật ký theo số tuần của chính đợt sinh viên tham gia.
        this.logs = this.availableWeeks.map(weekNo => {
          const item = data.find((d: any) => d.week_number === weekNo);
          if (item) {
            let status: 'confirmed' | 'active' | 'locked' = 'locked';
            if (item.supervisor_status === 'APPROVED') status = 'confirmed';
            else status = 'active'; // PENDING or REJECTED can be edited

            return {
              id: item.id,
              submittedAt: item.submitted_at,
              weekNumber: weekNo,
              ...this.weekDates(weekNo),
              status: status,
              tasks: item.content ? item.content.split('\n') : [],
              results: item.results || '',
              completionPercentage: item.completion_percentage || 0,
              supervisorComment: item.supervisor_comment || '',
              supervisorName: this.datnInfo.supervisor,
              supervisorDate: item.updated_at,
              isCollapsed: status === 'confirmed'
            };
          } else {
             return {
               weekNumber: weekNo,
               ...this.weekDates(weekNo),
               status: 'locked',
               tasks: [],
               results: '',
               completionPercentage: 0,
               isCollapsed: true
             };
          }
        });

        // Determine which one is 'active'
        const firstUnconfirmed = this.logs.find(l => l.status !== 'confirmed');
        if (firstUnconfirmed) {
           firstUnconfirmed.status = 'active';
           this.activeWeekNumber = firstUnconfirmed.weekNumber;
           this.activeLogTasks = firstUnconfirmed.tasks.join('\n');
           this.activeLogResults = firstUnconfirmed.results;
           this.activeCompletion = firstUnconfirmed.completionPercentage || 0;
        }

        // Sort ascending or descending? The UI design usually shows latest first or chronological. Let's do ascending for a chronological timeline.
        // The original code: week 1 -> week 2 -> week 3
        this.logs.sort((a, b) => a.weekNumber - b.weekNumber);

        this.isLoading = false;
      },
      error: () => {
        this.loadError = true;
        this.toastService.error('Lỗi tải nhật ký.');
        this.isLoading = false;
      }
    });
  }

  private weekDates(week: number): { startDate?: string; endDate?: string } {
    if (!this.schedule?.start_date) return {};
    const start = new Date(this.schedule.start_date.replace(' ', 'T'));
    start.setDate(start.getDate() + (week - 1) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { startDate: start.toLocaleDateString('vi-VN'), endDate: end.toLocaleDateString('vi-VN') };
  }

  onWeekChange() {
    // If selecting an existing week, populate the form
    const existingLog = this.logs.find(l => l.weekNumber == this.activeWeekNumber);
    if (existingLog) {
      this.activeLogTasks = existingLog.tasks.join('\n');
      this.activeLogResults = existingLog.results;
      this.activeCompletion = existingLog.completionPercentage || 0;
    } else {
      this.activeLogTasks = '';
      this.activeLogResults = '';
      this.activeCompletion = 0;
    }
  }

  get hasSubmittedActiveLog(): boolean {
    return !!this.logs.find(l => l.weekNumber === Number(this.activeWeekNumber))?.submittedAt;
  }

  submitLog(submitForConfirmation = true) {
    if (!this.campaign) return;
    if (!this.activeLogTasks.trim()) {
      this.toastService.error('Vui lòng nhập nội dung công việc!');
      return;
    }

    this.isSaving = true;
    const payload: WeeklyLogRequest = {
      submit_for_confirmation: submitForConfirmation,
      student_campaign_id: this.campaign.id,
      week_number: Number(this.activeWeekNumber),
      content: this.activeLogTasks,
      results: this.activeLogResults,
      completion_percentage: this.activeCompletion
    };

    this.weeklyLogService.createOrUpdate(payload).subscribe({
      next: () => {
        this.toastService.success(submitForConfirmation ? 'Đã gửi nhật ký chờ GVHD xác nhận.' : 'Đã lưu bản nháp nhật ký.');
        this.isSaving = false;
        // Reload logs
        this.isLoading = true;
        this.loadLogs();
      },
      error: (err) => {
        this.toastService.error(err.error?.message || 'Có lỗi xảy ra khi lưu nhật ký.');
        this.isSaving = false;
      }
    });
  }

  toggleWeekCollapse(weekNumber: number) {
    const log = this.logs.find(l => l.weekNumber === weekNumber);
    if (log) {
      log.isCollapsed = !log.isCollapsed;
    }
  }
}
