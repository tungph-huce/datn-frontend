import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ReportReviewRow } from '../../../../core/models/base.model';
import { reportReviewLabel } from '../../../../core/utils/report-review';
import { ReportReviewSaved } from '../report-review-saved';

@Component({
  standalone: false,
  selector: 'app-report-reviews-view',
  templateUrl: './report-reviews-view.component.html',
  styleUrls: ['./report-reviews-view.component.scss'],
})
export class ReportReviewsViewComponent {
  @Input() row!: ReportReviewRow;
  @Input() history: ReportReviewRow[] = [];
  @Input() isProcessing = false;
  @Output() select = new EventEmitter<ReportReviewRow>();
  @Output() processingChange = new EventEmitter<boolean>();
  @Output() reviewed = new EventEmitter<ReportReviewSaved>();
  @Output() reload = new EventEmitter<void>();
  statusLabel = reportReviewLabel;
}
