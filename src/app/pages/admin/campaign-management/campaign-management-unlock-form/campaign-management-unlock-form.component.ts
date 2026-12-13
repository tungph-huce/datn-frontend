import { Component, Inject } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ModalResult } from '../../../../core/models/modal-result.model';
import { CampaignResponse } from '../../../../core/models/base.model';
import { EvaluationService } from '../../../../core/services/evaluation.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  standalone: false,
  selector: 'app-campaign-management-unlock-form',
  templateUrl: './campaign-management-unlock-form.component.html',
  styleUrls: ['./campaign-management-unlock-form.component.scss'],
})
export class CampaignManagementUnlockFormComponent {
  unlockStage: 'M1' | 'M2' | 'M3' | 'ALL' = 'M1';
  unlockReason = '';
  isUnlocking = false;

  constructor(
    private evaluationService: EvaluationService,
    private toastService: ToastService,
    @Inject(NZ_MODAL_DATA) readonly campaign: CampaignResponse,
    private modalRef: NzModalRef<CampaignManagementUnlockFormComponent, ModalResult>
  ) {}

  closeUnlockModal(): void {
    if (this.isUnlocking) return;
    this.modalRef.destroy();
  }

  confirmUnlockGrade(): void {
    if (!this.campaign || this.isUnlocking) {
      return;
    }
    this.isUnlocking = true;
    this.evaluationService
      .unlockCampaignGrade(this.campaign.id, {
        stage: this.unlockStage,
        reason: this.unlockReason.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.isUnlocking = false;
          this.toastService.success(res?.message || 'Mở khóa điểm thành công');
          this.modalRef.destroy({ Success: true });
        },
        error: (err) => {
          this.isUnlocking = false;
          this.toastService.error(err?.message || 'Mở khóa điểm thất bại');
        },
      });
  }
}
