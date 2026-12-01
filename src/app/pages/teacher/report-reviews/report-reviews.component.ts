import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FinalReportService } from '../../../core/services/final-report.service';
import { ReportReviewRow, ReportReviewStatus } from '../../../core/models/base.model';
import { ToastService } from '../../../core/services/toast.service';
import { reportReviewLabel } from '../../../core/utils/report-review';

@Component({ selector: 'app-report-reviews', templateUrl: './report-reviews.component.html' })
export class ReportReviewsComponent implements OnInit {
  rows: ReportReviewRow[] = [];
  filtered: ReportReviewRow[] = [];
  selected: ReportReviewRow | null = null;
  status: ReportReviewStatus | 'ALL' = 'PENDING';
  query = '';
  isLoading = true;
  isProcessing = false;
  loadError = false;
  comment = '';
  statusLabel = reportReviewLabel;
  constructor(private reports: FinalReportService, private route: ActivatedRoute, private toast: ToastService) {}
  ngOnInit(): void { this.load(); }
  load(): void {
    this.isLoading = true; this.loadError = false;
    const selectedId = this.selected?.submission.id || Number(this.route.snapshot.queryParamMap.get('submission_id'));
    if (selectedId && !this.selected) this.status = 'ALL';
    this.reports.getTeacherReviews().subscribe({ next: rows => {
      this.rows = rows;
      this.applyFilters();
      const selected = selectedId ? rows.find(row => row.submission.id === selectedId) : this.filtered[0];
      this.select(selected || null); this.isLoading = false;
    }, error: () => { this.loadError = true; this.isLoading = false; } });
  }
  applyFilters(): void {
    const query = this.query.trim().toLocaleLowerCase('vi');
    this.filtered = this.rows.filter(row => (this.status === 'ALL' || row.submission.review_status === this.status)
      && (this.status !== 'PENDING' || row.can_review)
      && (!query || `${row.full_name} ${row.student_code} ${row.class_name} ${row.campaign_name} ${row.thesis_title || ''}`.toLocaleLowerCase('vi').includes(query)));
  }
  select(row: ReportReviewRow | null): void { if (!this.isProcessing) { this.selected = row; this.comment = ''; } }
  get history(): ReportReviewRow[] {
    return this.selected ? this.rows.filter(row => row.student_campaign_id === this.selected!.student_campaign_id)
      .sort((a,b) => b.submission.revision-a.submission.revision) : [];
  }
  review(decision: 'APPROVED' | 'REVISION_REQUIRED'): void {
    if (!this.selected?.can_review || this.isProcessing) return;
    if (decision === 'REVISION_REQUIRED' && !this.comment.trim()) { this.toast.error('Vui lòng ghi rõ nội dung cần chỉnh sửa.'); return; }
    if (this.comment.length > 2000) { this.toast.error('Nhận xét tối đa 2000 ký tự.'); return; }
    this.isProcessing = true;
    const selected = this.selected;
    this.reports.review(selected.submission.id, decision, this.comment.trim()).subscribe({ next: submission => {
      selected.submission = submission; selected.can_review = false;
      this.isProcessing = false; this.applyFilters();
      this.toast.success(decision === 'APPROVED' ? 'Đã xác nhận báo cáo và thông báo cho sinh viên.' : 'Đã gửi yêu cầu chỉnh sửa cho sinh viên.');
    }, error: err => { this.isProcessing = false; this.toast.error(err.message || 'Không thể lưu phản hồi báo cáo.'); if (err.status === 409) this.load(); } });
  }
}
