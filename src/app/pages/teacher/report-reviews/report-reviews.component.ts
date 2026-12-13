import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FinalReportService } from '../../../core/services/final-report.service';
import { ReportReviewRow, ReportReviewStatus } from '../../../core/models/base.model';
import { ReportReviewSaved } from './report-review-saved';
import { reportReviewLabel } from '../../../core/utils/report-review';

@Component({
  standalone: false,
  selector: 'app-report-reviews',
  templateUrl: './report-reviews.component.html',
})
export class ReportReviewsComponent implements OnInit {
  rows: ReportReviewRow[] = [];
  filtered: ReportReviewRow[] = [];
  selected: ReportReviewRow | null = null;
  status: ReportReviewStatus | 'ALL' = 'PENDING';
  query = '';
  isLoading = true;
  isProcessing = false;
  loadError = false;
  statusLabel = reportReviewLabel;
  constructor(
    private reports: FinalReportService,
    private route: ActivatedRoute
  ) {}
  ngOnInit(): void {
    this.load();
  }
  load(): void {
    this.isLoading = true;
    this.loadError = false;
    const selectedId =
      this.selected?.submission.id ||
      Number(this.route.snapshot.queryParamMap.get('submission_id'));
    if (selectedId && !this.selected) this.status = 'ALL';
    this.reports.getTeacherReviews().subscribe({
      next: (rows) => {
        this.rows = rows;
        this.applyFilters();
        const selected = selectedId
          ? rows.find((row) => row.submission.id === selectedId)
          : this.filtered[0];
        this.select(selected || null);
        this.isLoading = false;
      },
      error: () => {
        this.loadError = true;
        this.isLoading = false;
      },
    });
  }
  applyFilters(): void {
    const query = this.query.trim().toLocaleLowerCase('vi');
    this.filtered = this.rows.filter(
      (row) =>
        (this.status === 'ALL' || row.submission.review_status === this.status) &&
        (this.status !== 'PENDING' || row.can_review) &&
        (!query ||
          `${row.full_name} ${row.student_code} ${row.class_name} ${row.campaign_name} ${row.thesis_title || ''}`
            .toLocaleLowerCase('vi')
            .includes(query))
    );
  }
  select(row: ReportReviewRow | null): void {
    if (!this.isProcessing) {
      this.selected = row;
    }
  }
  get history(): ReportReviewRow[] {
    return this.selected
      ? this.rows
          .filter((row) => row.student_campaign_id === this.selected!.student_campaign_id)
          .sort((a, b) => b.submission.revision - a.submission.revision)
      : [];
  }
  onReviewed(result: ReportReviewSaved): void {
    result.row.submission = result.submission;
    result.row.can_review = false;
    this.applyFilters();
  }
}
