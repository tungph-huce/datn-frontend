import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { FinalReportFormComponent } from './final-report-form/final-report-form.component';
import { FinalReportViewComponent } from './final-report-view/final-report-view.component';
import { RouterTestingModule } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { FinalReportComponent } from './final-report.component';
import { FinalReportService } from '../../../core/services/final-report.service';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { FileService } from '../../../core/services/file.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { ReportSubmissionResponse, FinalReportResponse } from '../../../core/models/base.model';

describe('Student report feedback and resubmission', () => {
  let reports: jasmine.SpyObj<FinalReportService>;
  const file = (id: number): FinalReportResponse => ({
    id,
    student_campaign_id: 17,
    file_name: 'report' + id + '.pdf',
    file_url: '/uploads/report' + id + '.pdf',
    file_size: 100,
    file_type: 'application/pdf',
    created_at: '2026-11-30',
  });
  const submission = (
    status: 'PENDING' | 'REVISION_REQUIRED' | 'APPROVED'
  ): ReportSubmissionResponse => ({
    id: 1,
    student_campaign_id: 17,
    revision: 1,
    review_status: status,
    submitted_at: '2026-11-30',
    supervisor_comment: 'Bổ sung kết quả thử nghiệm',
    files: [file(1), file(2)],
  });
  beforeEach(async () => {
    reports = jasmine.createSpyObj('FinalReportService', [
      'getFinalReports',
      'getSubmissions',
      'submitFinalReports',
      'deleteFinalReport',
    ]);
    reports.getFinalReports.and.returnValue(of([file(1), file(2)]));
    reports.getSubmissions.and.returnValue(of([submission('REVISION_REQUIRED')]));
    const students = jasmine.createSpyObj('StudentCampaignService', ['getMyCampaigns']);
    students.getMyCampaigns.and.returnValue(
      of([{ id: 17, status: 'IN_PROGRESS', datn_plans: [{ week: 1, gvhd_status: 'APPROVED' }] }])
    );
    const weekly = jasmine.createSpyObj('WeeklyLogService', ['getSchedule']);
    weekly.getSchedule.and.returnValue(of({ required_logs_approved: true }));
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule, RouterTestingModule],
      declarations: [FinalReportComponent, FinalReportFormComponent, FinalReportViewComponent],
      providers: [
        { provide: FinalReportService, useValue: reports },
        { provide: StudentCampaignService, useValue: students },
        { provide: WeeklyLogService, useValue: weekly },
        { provide: FileService, useValue: {} },
        { provide: AuthService, useValue: {} },
        {
          provide: ToastService,
          useValue: jasmine.createSpyObj('ToastService', ['success', 'error']),
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });
  it('shows the supervisor request and submits a new file set without deleting the old version', () => {
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const form: FinalReportFormComponent = fixture.debugElement.query(
      By.directive(FinalReportFormComponent)
    ).componentInstance;
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Bổ sung kết quả thử nghiệm'
    );
    expect(component.isReadOnly).toBeFalse();
    form.deleteFile(0, file(1));
    expect(component.latestSubmission?.files.length).toBe(2);
    expect(reports.deleteFinalReport).not.toHaveBeenCalled();
    form.attachedFiles.push(file(0));
    const next: ReportSubmissionResponse = {
      ...submission('PENDING'),
      id: 2,
      revision: 2,
      files: [file(2), file(3)],
    };
    reports.submitFinalReports.and.returnValue(of([file(3)]));
    reports.getSubmissions.and.returnValue(of([next, submission('REVISION_REQUIRED')]));
    form.submitReport();
    fixture.detectChanges();
    const payload = reports.submitFinalReports.calls.mostRecent().args[0];
    expect(payload.retained_report_ids).toEqual([2]);
    expect(payload.reports.length).toBe(1);
    expect(component.isReadOnly).toBeTrue();
    expect(component.submissions.length).toBe(2);
    expect(component.studentCampaign?.status).toBe('IN_PROGRESS');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Lịch sử lần 1');
  });
  it('locks submission and file removal while the report is waiting for the teacher', () => {
    reports.getSubmissions.and.returnValue(of([submission('PENDING')]));
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const form: FinalReportFormComponent = fixture.debugElement.query(
      By.directive(FinalReportFormComponent)
    ).componentInstance;
    expect(component.isReadOnly).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Chờ GVHD xem xét');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="file"]')
        ?.disabled
    ).toBeTrue();
    form.deleteFile(0, file(1));
    form.submitReport();
    expect(form.attachedFiles.length).toBe(2);
    expect(reports.submitFinalReports).not.toHaveBeenCalled();
  });
  it('restores the current submission after removing a file from a revision draft', () => {
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const form: FinalReportFormComponent = fixture.debugElement.query(
      By.directive(FinalReportFormComponent)
    ).componentInstance;
    form.deleteFile(0, file(1));
    expect(form.hasPendingFiles()).toBeTrue();
    form.restoreFiles();
    expect(form.attachedFiles.length).toBe(2);
    expect(form.hasPendingFiles()).toBeFalse();
    expect(component.latestSubmission?.files.length).toBe(2);
  });
  it('refreshes teacher feedback without marking the student as graded', () => {
    reports.getSubmissions.and.returnValue(of([submission('PENDING')]));
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const form: FinalReportFormComponent = fixture.debugElement.query(
      By.directive(FinalReportFormComponent)
    ).componentInstance;
    reports.getSubmissions.and.returnValue(of([submission('APPROVED')]));
    component.loadAccessAndReports();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('GVHD đã xác nhận');
    expect(component.studentCampaign?.status).toBe('IN_PROGRESS');
    expect(component.isReadOnly).toBeFalse();
  });
  it('blocks editing when report state cannot be loaded and permits retry', () => {
    reports.getSubmissions.and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const form: FinalReportFormComponent = fixture.debugElement.query(
      By.directive(FinalReportFormComponent)
    ).componentInstance;
    expect(component.reportLoadError).toBeTrue();
    expect(component.isReadOnly).toBeTrue();
    form.attachedFiles.push(file(0));
    form.submitReport();
    expect(reports.submitFinalReports).not.toHaveBeenCalled();
    reports.getSubmissions.and.returnValue(of([submission('PENDING')]));
    component.loadFinalReports();
    expect(component.reportLoadError).toBeFalse();
    expect(component.latestSubmission?.review_status).toBe('PENDING');
  });
});
