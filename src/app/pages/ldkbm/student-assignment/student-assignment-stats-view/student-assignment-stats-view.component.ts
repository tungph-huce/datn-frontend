import { Component, Inject, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { StudentCampaignService } from '../../../../core/services/student-campaign.service';
import { ToastService } from '../../../../core/services/toast.service';
import { AssignmentStatsResponse } from '../../../../core/models/request.model';

export interface StudentAssignmentStatsViewData {
  selectedCampaignId: number;
  departmentId: number;
}

@Component({
  standalone: false,
  selector: 'app-student-assignment-stats-view',
  templateUrl: './student-assignment-stats-view.component.html',
  styleUrls: ['./student-assignment-stats-view.component.scss'],
})
export class StudentAssignmentStatsViewComponent implements OnInit {
  readonly selectedCampaignId: number;
  readonly departmentId: number;
  assignmentStats: AssignmentStatsResponse[] = [];
  isStatsLoading = false;
  constructor(
    @Inject(NZ_MODAL_DATA) data: StudentAssignmentStatsViewData,
    private modal: NzModalRef<StudentAssignmentStatsViewComponent>,
    private studentCampaignService: StudentCampaignService,
    private toastService: ToastService
  ) {
    this.selectedCampaignId = data.selectedCampaignId;
    this.departmentId = data.departmentId;
  }

  closeModal(): void {
    this.modal.destroy();
  }

  ngOnInit(): void {
    if (!this.selectedCampaignId || !this.departmentId) {
      this.showError('Vui lòng chọn đợt ĐATN và kiểm tra khoa/bộ môn trước.');
      return;
    }

    this.isStatsLoading = true;
    this.assignmentStats = [];
    this.studentCampaignService
      .getAssignmentStats(this.selectedCampaignId, this.departmentId)
      .subscribe({
        next: (res) => {
          this.assignmentStats = res || [];
          this.isStatsLoading = false;
        },
        error: (err) => {
          this.showError(err.message || 'Lỗi tải thống kê phân công GVHD');
          this.isStatsLoading = false;
        },
      });
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }
}
