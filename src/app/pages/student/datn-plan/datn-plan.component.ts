import { ToastService } from '../../../core/services/toast.service';
import { Component, OnInit } from '@angular/core';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { DatnPlanRequest } from '../../../core/models/request.model';
import { StudentCampaignResponse } from '../../../core/models/base.model';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';

interface WeekPlan {
  weekNumber: number;
  tasks: string;
  expectedResults: string;
  evidences: string;
}

@Component({
  standalone: false,
  selector: 'app-datn-plan',
  templateUrl: './datn-plan.component.html',
  styleUrls: ['./datn-plan.component.scss'],
})
export class DatnPlanComponent implements OnInit {
  isLoading = true;
  isSaving = false;
  campaign: StudentCampaignResponse | null = null;
  isLocked = false;
  canAccess = false;

  status = {
    label: 'Chưa có kế hoạch',
    message: 'Bạn chưa nộp kế hoạch ĐATN',
  };

  weekCount = 0;
  weeks: WeekPlan[] = [];

  constructor(
    private toastService: ToastService,
    private studentCampaignService: StudentCampaignService,
    private weeklyLogService: WeeklyLogService
  ) {}

  ngOnInit(): void {
    this.loadCampaign();
  }

  loadCampaign() {
    this.studentCampaignService.getMyCampaigns().subscribe({
      next: (res) => {
        const campaigns = Array.isArray(res) ? res : res.data || res.payload || [];
        if (campaigns.length > 0) {
          this.campaign = campaigns[0];
          this.weeklyLogService.getSchedule(this.campaign!.id).subscribe({
            next: (schedule) => {
              this.weekCount = schedule.week_count;
              const plans = this.campaign!.datn_plans || [];
              const weeks =
                plans.length > 0
                  ? plans.map((plan) => plan.week).sort((a, b) => a - b)
                  : Array.from({ length: this.weekCount }, (_, i) => i + 1);
              this.weeks = weeks.map((weekNumber) => ({
                weekNumber,
                tasks: '',
                expectedResults: '',
                evidences: '',
              }));
              this.populatePlans();
              this.updateStatus();
              this.isLoading = false;
            },
            error: () => {
              this.toastService.error(
                'Không thể tải lịch kế hoạch của đợt ĐATN. Vui lòng tải lại.'
              );
              this.isLoading = false;
            },
          });
          return;
        }
        this.isLoading = false;
      },
      error: () => {
        this.toastService.error('Lỗi tải dữ liệu');
        this.isLoading = false;
      },
    });
  }

  updateStatus() {
    if (!this.campaign) return;

    const plans = this.campaign.datn_plans || [];
    const hasPlans = plans.length > 0;
    const allApproved = hasPlans && plans.every((plan: any) => plan.gvhd_status === 'APPROVED');

    if (allApproved) {
      this.status.label = 'Đã duyệt';
      this.status.message = 'Kế hoạch thực hiện ĐATN đã được GVHD phê duyệt';
      this.isLocked = true;
      this.canAccess = true;
    } else if (hasPlans) {
      this.status.label = 'Chờ duyệt';
      this.status.message = 'Đang chờ GVHD duyệt kế hoạch thực hiện ĐATN';
      this.isLocked = true;
      this.canAccess = true;
    } else if (this.campaign.datn_info?.datn_status === 'APPROVED') {
      this.status.label = 'Chưa nộp';
      this.status.message = 'Vui lòng nộp kế hoạch thực hiện ĐATN';
      this.isLocked = false;
      this.canAccess = true;
    } else {
      this.status.label = 'Chưa bắt đầu';
      this.status.message = 'Cần hoàn thành và được duyệt Nhiệm vụ ĐATN (ĐATN-01) trước';
      this.isLocked = true;
      this.canAccess = false;
    }
  }

  populatePlans() {
    if (this.campaign?.datn_plans && this.campaign.datn_plans.length > 0) {
      this.campaign.datn_plans.forEach((plan: any) => {
        const weekObj = this.weeks.find((w) => w.weekNumber === plan.week);
        if (weekObj) {
          weekObj.tasks = plan.task || '';
          weekObj.expectedResults = plan.expected_result || '';
          weekObj.evidences = plan.evidence_form || '';
        }
      });
    }
  }

  onSubmit() {
    if (!this.campaign || this.isLocked) return;

    // Validate
    const hasEmptyTask = this.weeks.some((w) => !w.tasks || w.tasks.trim() === '');
    if (hasEmptyTask) {
      this.toastService.error(
        `Vui lòng nhập đầy đủ nội dung công việc cho cả ${this.weeks.length} tuần trong kế hoạch.`
      );
      return;
    }

    const payload: DatnPlanRequest = {
      student_campaign_id: this.campaign.id,
      plans: this.weeks.map((w) => ({
        week: w.weekNumber,
        task: w.tasks,
        expected_result: w.expectedResults || '',
        evidence_form: w.evidences || '',
        clo_mapped: '',
      })),
    };

    this.isSaving = true;
    this.studentCampaignService.submitDatnPlan(payload).subscribe({
      next: (plans) => {
        this.toastService.success('Nộp kế hoạch thành công!');
        this.isSaving = false;
        this.isLocked = true;
        this.campaign!.datn_plans = plans;
        this.updateStatus();
      },
      error: (err: any) => {
        this.toastService.error(err.error?.message || 'Có lỗi xảy ra khi nộp kế hoạch.');
        this.isSaving = false;
      },
    });
  }
}
