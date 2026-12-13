import { CommonModule } from '@angular/common';
import { By } from '@angular/platform-browser';
import { ReportReviewsViewComponent } from './report-reviews-view/report-reviews-view.component';
import { ReportReviewsFormComponent } from './report-reviews-form/report-reviews-form.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { ReportReviewsComponent } from './report-reviews.component';
import { FinalReportService } from '../../../core/services/final-report.service';
import { ToastService } from '../../../core/services/toast.service';
import { ReportReviewRow, ReportSubmissionResponse } from '../../../core/models/base.model';

describe('Teacher report review', () => {
  let reports: jasmine.SpyObj<FinalReportService>, toast: jasmine.SpyObj<ToastService>;
  const row = (id: number): ReportReviewRow => ({
    student_campaign_id: id,
    student_code: String(id),
    full_name: 'Sinh viên ' + id,
    class_name: '68A',
    campaign_id: 1,
    department_id: 1,
    campaign_name: 'Đợt ĐATN',
    can_review: true,
    thesis_title: 'Đề tài',
    submission: {
      id,
      student_campaign_id: id,
      revision: 1,
      review_status: 'PENDING',
      submitted_at: '2026-11-30 08:00:00',
      files: [1, 2].map((n) => ({
        id: id * 10 + n,
        student_campaign_id: id,
        file_name: 'report' + n + '.pdf',
        file_url: '/uploads/report' + n + '.pdf',
        file_size: 100,
        file_type: 'application/pdf',
        created_at: '2026-11-30',
      })),
    },
  });
  beforeEach(async () => {
    reports = jasmine.createSpyObj('FinalReportService', ['getTeacherReviews', 'review']);
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    reports.getTeacherReviews.and.returnValue(of([row(1), row(2)]));
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule, RouterTestingModule],
      declarations: [
        ReportReviewsComponent,
        ReportReviewsViewComponent,
        ReportReviewsFormComponent,
      ],
      providers: [
        { provide: FinalReportService, useValue: reports },
        { provide: ToastService, useValue: toast },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });
  function reviewForm(fixture: any): ReportReviewsFormComponent {
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(ReportReviewsFormComponent)).componentInstance;
  }

  it('lists submissions rather than counting every file as a separate request', () => {
    const fixture = TestBed.createComponent(ReportReviewsComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.filtered.length).toBe(2);
    expect(fixture.componentInstance.selected?.submission.files.length).toBe(2);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('2 lần nộp');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Xác nhận báo cáo');
  });
  it('requires a correction comment and prevents duplicate review clicks', () => {
    const fixture = TestBed.createComponent(ReportReviewsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    reviewForm(fixture).review('REVISION_REQUIRED');
    expect(reports.review).not.toHaveBeenCalled();
    const response = new Subject<ReportSubmissionResponse>();
    reports.review.and.returnValue(response);
    const form = reviewForm(fixture);
    form.comment = '  Bổ sung minh chứng  ';
    form.review('REVISION_REQUIRED');
    form.review('APPROVED');
    expect(reports.review).toHaveBeenCalledOnceWith(1, 'REVISION_REQUIRED', 'Bổ sung minh chứng');
    response.next({
      ...row(1).submission,
      review_status: 'REVISION_REQUIRED',
      supervisor_comment: 'Bổ sung minh chứng',
    });
    response.complete();
    fixture.detectChanges();
    expect(component.filtered.map((item) => item.student_campaign_id)).toEqual([2]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Bổ sung minh chứng');
    expect(component.selected?.can_review).toBeFalse();
  });
  it('keeps reviewed history accessible without allowing a second decision', () => {
    reports.getTeacherReviews.and.returnValue(
      of([
        {
          ...row(1),
          can_review: false,
          submission: { ...row(1).submission, review_status: 'APPROVED' },
        },
      ])
    );
    const fixture = TestBed.createComponent(ReportReviewsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.status = 'ALL';
    component.applyFilters();
    component.select(component.filtered[0]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('GVHD đã xác nhận');
    expect(fixture.debugElement.query(By.directive(ReportReviewsFormComponent))).toBeNull();
    expect(reports.review).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Mở đánh giá CLO');
  });
  it('retains the comment and pending request when saving a review fails', () => {
    const fixture = TestBed.createComponent(ReportReviewsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const response = new Subject<ReportSubmissionResponse>();
    reports.review.and.returnValue(response);
    const form = reviewForm(fixture);
    form.comment = 'Nhận xét cần lưu';
    form.review('APPROVED');
    response.error({ message: 'Lỗi kết nối' });
    expect(form.comment).toBe('Nhận xét cần lưu');
    expect(component.selected?.can_review).toBeTrue();
    expect(component.filtered.length).toBe(2);
    expect(component.isProcessing).toBeFalse();
  });
});
