import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { Subscription } from 'rxjs';
import { StudentCampaignService } from '../../../../core/services/student-campaign.service';
import { StudentCampaignResponse } from '../../../../core/models/base.model';
import { ToastService } from '../../../../core/services/toast.service';
import { CampaignService } from '../../../../core/services/campaign.service';
import { AuthService } from '../../../../core/services/auth.service';
import { isPrimarySupervisor } from '../../../../core/utils/supervisor-assignments';

export interface ManageStudentsViewData {
  student: StudentCampaignResponse;
  campaignActive: boolean;
}

@Component({
  standalone: false,
  selector: 'app-manage-students-view',
  templateUrl: './manage-students-view.component.html',
  styleUrls: ['./manage-students-view.component.scss'],
})
export class ManageStudentsViewComponent implements OnInit, OnDestroy {
  selectedStudent: StudentCampaignResponse;
  campaignActive: boolean;
  private hasChanges = false;
  isApproving = false;
  activeTab = 'company';
  isLoadingTimeline = false;
  milestones: any[] = [];
  progressPercent = 0;
  currentWeek = 1;
  totalWeeks = 8;
  private timelineSubscription?: Subscription;
  private approvalSubscription?: Subscription;
  private closeTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private studentCampaignService: StudentCampaignService,
    private toastService: ToastService,
    private campaignService: CampaignService,
    @Inject(NZ_MODAL_DATA) data: ManageStudentsViewData,
    private modalRef: NzModalRef<ManageStudentsViewComponent, ModalResult>,
    private authService: AuthService
  ) {
    this.selectedStudent = data.student;
    this.campaignActive = data.campaignActive;
  }
  get canManageSupervision(): boolean {
    return isPrimarySupervisor(this.selectedStudent, this.authService.getCurrentUser()?.userId);
  }

  ngOnDestroy(): void {
    this.timelineSubscription?.unsubscribe();
    this.approvalSubscription?.unsubscribe();
    if (this.closeTimer) clearTimeout(this.closeTimer);
  }

  isCampaignActive(_campaignId: number): boolean {
    return this.campaignActive;
  }
  closeModal(): void {
    if (!this.isApproving) this.modalRef.destroy(this.hasChanges ? { Success: true } : undefined);
  }

  ngOnInit(): void {
    if (!this.selectedStudent) return;
    const student = this.selectedStudent;
    this.timelineSubscription?.unsubscribe();
    this.activeTab = 'company';
    this.milestones = [];
    this.progressPercent = 0;
    this.currentWeek = 1;
    this.isLoadingTimeline = true;

    this.timelineSubscription = this.campaignService.getById(student.campaign_id).subscribe({
      next: (camp) => {
        this.calculateTimelineMilestones(camp, student);

        let start: Date;
        let end: Date;
        if (camp.start_date && camp.end_date) {
          const normalizedStart = camp.start_date.includes(' ')
            ? camp.start_date.replace(' ', 'T')
            : camp.start_date;
          const normalizedEnd = camp.end_date.includes(' ')
            ? camp.end_date.replace(' ', 'T')
            : camp.end_date;
          start = new Date(normalizedStart);
          end = new Date(normalizedEnd);
        } else {
          const createdStr = student.created_at || new Date().toISOString();
          const normalizedCreated = createdStr.includes(' ')
            ? createdStr.replace(' ', 'T')
            : createdStr;
          start = new Date(normalizedCreated);
          end = new Date(start.getTime() + 8 * 7 * 24 * 60 * 60 * 1000);
        }

        const now = new Date();
        if (now < start) {
          this.progressPercent = 0;
          this.currentWeek = 1;
        } else if (now > end) {
          this.progressPercent = 100;
          this.currentWeek = this.totalWeeks;
        } else {
          const totalMs = end.getTime() - start.getTime();
          const elapsedMs = now.getTime() - start.getTime();
          this.progressPercent = Math.min(100, Math.round((elapsedMs / totalMs) * 100));

          const msInWeek = 7 * 24 * 60 * 60 * 1000;
          this.currentWeek = Math.min(this.totalWeeks, Math.floor(elapsedMs / msInWeek) + 1);
        }
        this.isLoadingTimeline = false;
      },
      error: () => {
        this.isLoadingTimeline = false;
      },
    });
  }

  calculateTimelineMilestones(camp: any, studentCampaign: any) {
    const parseDate = (dateStr?: string) => {
      if (!dateStr) return null;
      const norm = dateStr.includes(' ') ? dateStr.replace(' ', 'T') : dateStr;
      return new Date(norm);
    };

    const formatDateRange = (start: Date | null, end: Date | null): string => {
      if (!start || !end) return 'Chưa cấu hình';
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${pad(start.getDate())}/${pad(start.getMonth() + 1)} - ${pad(end.getDate())}/${pad(end.getMonth() + 1)}`;
    };

    const now = new Date();
    const status = studentCampaign.status;

    const mConfigs = [
      {
        key: 'datn01',
        title: 'Kê khai Nhiệm vụ ĐATN',
        code: 'ĐATN-01',
        description: 'Sinh viên kê khai đề tài, mục tiêu, phạm vi và sản phẩm ĐATN; GVHD xác nhận.',
        startDate: parseDate(camp.m1_start_date),
        deadline: parseDate(camp.m1_deadline),
        isCompleted: [
          'DATN_APPROVED',
          'IN_PROGRESS',
          'M1_EVALUATED',
          'M2_EVALUATED',
          'M3_EVALUATED',
          'COMPLETED',
        ].includes(status),
        isPending: status === 'DATN_DECLARED',
        icon: 'assignment',
      },
      {
        key: 'm1',
        title: 'Đánh giá mốc M1 (đầu kỳ)',
        code: 'M1',
        description:
          'GVHD đánh giá tiến độ đầu kỳ theo CLO/Rubric, lập phiếu đánh giá mốc M1 (ĐATN-03).',
        startDate: parseDate(camp.m1_start_date),
        deadline: parseDate(camp.m1_deadline),
        isCompleted: ['M1_EVALUATED', 'M2_EVALUATED', 'M3_EVALUATED', 'COMPLETED'].includes(status),
        isPending: status === 'IN_PROGRESS' || status === 'DATN_APPROVED',
        icon: 'rate_review',
      },
      {
        key: 'm2',
        title: 'Đánh giá mốc M2 (giữa kỳ)',
        code: 'M2',
        description:
          'GVHD đánh giá tiến độ giữa kỳ theo CLO/Rubric, lập phiếu đánh giá mốc M2 (ĐATN-04).',
        startDate: parseDate(camp.m2_start_date),
        deadline: parseDate(camp.m2_deadline),
        isCompleted: ['M2_EVALUATED', 'M3_EVALUATED', 'COMPLETED'].includes(status),
        isPending: status === 'M1_EVALUATED',
        icon: 'rate_review',
      },
      {
        key: 'final',
        title: 'Nộp Báo cáo & Tổng hợp điểm',
        code: 'ĐATN-08',
        description:
          'Sinh viên nộp báo cáo tổng kết; Khoa tổng hợp điểm CLO và duyệt kết quả ĐATN.',
        startDate: parseDate(camp.m2_deadline),
        deadline: parseDate(camp.end_date),
        isCompleted: ['COMPLETED'].includes(status),
        isPending: status === 'M2_EVALUATED',
        icon: 'description',
      },
    ];

    this.milestones = mConfigs.map((m) => {
      let state: 'LOCKED' | 'UPCOMING' | 'IN_PROGRESS' | 'OVERDUE' | 'PENDING' | 'COMPLETED' =
        'LOCKED';
      let stateLabel = 'Chưa mở';
      let warningMessage = '';

      if (m.isCompleted) {
        state = 'COMPLETED';
        stateLabel = 'Đã hoàn thành';
      } else if (m.isPending) {
        state = 'PENDING';
        stateLabel = 'Đang chờ duyệt';
      } else {
        const start = m.startDate;
        const deadline = m.deadline;

        if (start && now < start) {
          state = 'UPCOMING';
          stateLabel = 'Sắp diễn ra';
        } else if (start && deadline && now >= start && now <= deadline) {
          state = 'IN_PROGRESS';
          stateLabel = 'Đang diễn ra';

          const diffMs = deadline.getTime() - now.getTime();
          const diffDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
          if (diffDays <= 3 && diffDays >= 0) {
            warningMessage = `Sắp hết hạn! Còn lại ${diffDays} ngày.`;
          }
        } else if (deadline && now > deadline) {
          state = 'OVERDUE';
          stateLabel = 'Đã quá hạn nộp';
          warningMessage = 'Đã trễ hạn nộp!';
        }
      }

      return {
        ...m,
        dateLabel: formatDateRange(m.startDate, m.deadline),
        state,
        stateLabel,
        warningMessage,
      };
    });
  }

  approveDatn(): void {
    if (!this.selectedStudent || this.isApproving || !this.canManageSupervision) return;

    this.isApproving = true;
    this.approvalSubscription = this.studentCampaignService
      .approveDatnInfo(this.selectedStudent.id)
      .subscribe({
        next: () => {
          this.toastService.success('Đã duyệt Nhiệm vụ ĐATN (ĐATN-01) thành công!');
          this.isApproving = false;

          // Update local status
          if (this.selectedStudent) {
            this.selectedStudent.status = 'DATN_APPROVED';
            this.hasChanges = true;
          }

          this.closeTimer = setTimeout(() => this.closeModal(), 1500);
        },
        error: (err: any) => {
          const msg = err.error?.message || 'Có lỗi xảy ra khi duyệt.';
          this.toastService.error(msg);
          this.isApproving = false;
        },
      });
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'IMPORTED':
        return 'bg-slate-100 text-slate-600';
      case 'DATN_DECLARED':
        return 'bg-amber-100 text-amber-700';
      case 'DATN_APPROVED':
        return 'bg-blue-100 text-blue-700';
      case 'IN_PROGRESS':
        return 'bg-emerald-100 text-[#008A5E] border border-emerald-200';
      case 'M1_EVALUATED':
        return 'bg-indigo-100 text-indigo-700';
      case 'M2_EVALUATED':
        return 'bg-cyan-100 text-cyan-700';
      case 'COMPLETED':
        return 'bg-green-100 text-green-700';
      case 'SUSPENDED':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'IMPORTED':
        return 'Chưa kê khai';
      case 'DATN_DECLARED':
        return 'Chờ duyệt ĐATN-01';
      case 'DATN_APPROVED':
        return 'Đã duyệt ĐATN-01';
      case 'IN_PROGRESS':
        return 'Đang thực hiện ĐATN';
      case 'M1_EVALUATED':
        return 'Đã đánh giá M1';
      case 'M2_EVALUATED':
        return 'Đã đánh giá M2';
      case 'COMPLETED':
        return 'Hoàn thành';
      case 'SUSPENDED':
        return 'Tạm ngưng';
      default:
        return status;
    }
  }
}
