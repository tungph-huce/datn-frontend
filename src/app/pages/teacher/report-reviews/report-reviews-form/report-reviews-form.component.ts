import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FinalReportService } from '../../../../core/services/final-report.service';
import { ReportReviewRow } from '../../../../core/models/base.model';
import { ToastService } from '../../../../core/services/toast.service';
import { ReportReviewSaved } from '../report-review-saved';

@Component({
  standalone: false,
  selector: 'app-report-reviews-form',
  templateUrl: './report-reviews-form.component.html',
  styleUrls: ['./report-reviews-form.component.scss'],
})
export class ReportReviewsFormComponent implements OnChanges {
  @Input() row!: ReportReviewRow;
  @Output() processingChange = new EventEmitter<boolean>();
  @Output() reviewed = new EventEmitter<ReportReviewSaved>();
  @Output() reload = new EventEmitter<void>();
  comment = '';
  isProcessing = false;

  constructor(
    private reports: FinalReportService,
    private toast: ToastService
  ) {}
  ngOnChanges(): void {
    this.comment = '';
  }
  private setProcessing(value: boolean): void {
    this.isProcessing = value;
    this.processingChange.emit(value);
  }
  review(decision: 'APPROVED' | 'REVISION_REQUIRED'): void {
    if (!this.row?.can_review || this.isProcessing) return;
    if (decision === 'REVISION_REQUIRED' && !this.comment.trim()) {
      this.toast.error('Vui lòng ghi rõ nội dung cần chỉnh sửa.');
      return;
    }
    if (this.comment.length > 2000) {
      this.toast.error('Nhận xét tối đa 2000 ký tự.');
      return;
    }
    this.setProcessing(true);
    const selected = this.row;
    this.reports.review(selected.submission.id, decision, this.comment.trim()).subscribe({
      next: (submission) => {
        this.setProcessing(false);
        this.reviewed.emit({ row: selected, submission });
        this.toast.success(
          decision === 'APPROVED'
            ? 'Đã xác nhận báo cáo và thông báo cho sinh viên.'
            : 'Đã gửi yêu cầu chỉnh sửa cho sinh viên.'
        );
      },
      error: (err) => {
        this.setProcessing(false);
        this.toast.error(err.message || 'Không thể lưu phản hồi báo cáo.');
        if (err.status === 409) this.reload.emit();
      },
    });
  }
}
