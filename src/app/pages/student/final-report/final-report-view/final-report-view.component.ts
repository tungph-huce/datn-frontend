import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ReportSubmissionResponse } from '../../../../core/models/base.model';
import { reportReviewLabel } from '../../../../core/utils/report-review';

@Component({
  standalone: false,
  selector: 'app-final-report-view',
  templateUrl: './final-report-view.component.html',
  styleUrls: ['./final-report-view.component.scss'],
})
export class FinalReportViewComponent {
  @Input() submissions: ReportSubmissionResponse[] = [];
  @Input() isLoading = false;
  @Input() canAccess = false;
  @Input() isReadOnly = false;
  @Input() submissionLockReason = '';
  @Input() refreshDisabled = false;
  @Output() refresh = new EventEmitter<void>();
  readonly reviewLabel = reportReviewLabel;
  get latestSubmission(): ReportSubmissionResponse | null {
    return this.submissions[0] || null;
  }
}
