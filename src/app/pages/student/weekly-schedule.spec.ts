import { By } from '@angular/platform-browser';
import { WeeklyLogFormComponent } from './weekly-log/weekly-log-form/weekly-log-form.component';
import { WeeklyLogViewComponent } from './weekly-log/weekly-log-view/weekly-log-view.component';
import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { StudentCampaignResponse, WeeklyLogScheduleResponse } from '../../core/models/base.model';
import { StudentCampaignService } from '../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../core/services/weekly-log.service';
import { ToastService } from '../../core/services/toast.service';
import { FileService } from '../../core/services/file.service';
import { FinalReportService } from '../../core/services/final-report.service';
import { AuthService } from '../../core/services/auth.service';
import { WeeklyLogComponent } from './weekly-log/weekly-log.component';
import { DatnPlanComponent } from './datn-plan/datn-plan.component';
import { DatnReportComponent } from './datn-report/datn-report.component';
import { FinalReportComponent } from './final-report/final-report.component';
import { FinalReportFormComponent } from './final-report/final-report-form/final-report-form.component';
import { FinalReportViewComponent } from './final-report/final-report-view/final-report-view.component';

describe('Student campaign weekly schedule', () => {
  let students: jasmine.SpyObj<StudentCampaignService>;
  let weekly: jasmine.SpyObj<WeeklyLogService>;
  let reports: jasmine.SpyObj<FinalReportService>;
  let toast: jasmine.SpyObj<ToastService>;
  const plan = (week: number) => ({
    id: week,
    week,
    task: `Công việc tuần ${week}`,
    expected_result: 'Kết quả',
    evidence_form: '',
    clo_mapped: '',
    gvhd_status: 'APPROVED',
  });
  const enrollment = (weeks = 15): StudentCampaignResponse => ({
    id: 7,
    campaign_id: 1,
    department_id: 1,
    student_code: 'SV7',
    full_name: 'Sinh viên',
    class_name: '68A',
    status: 'IN_PROGRESS',
    datn_info: { thesis_title: 'Đề tài', datn_status: 'APPROVED' },
    datn_plans: Array.from({ length: weeks }, (_, i) => plan(i + 1)),
  });
  const schedule = (weeks = 15, approved = false): WeeklyLogScheduleResponse => ({
    week_count: weeks,
    start_date: '2026-09-07 00:00:00',
    end_date: null,
    plan_approved: true,
    required_log_weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    required_logs_approved: approved,
  });
  const entries = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      week_number: i + 1,
      supervisor_status: 'APPROVED',
      content: `Nhật ký đã duyệt ${i + 1}`,
      results: 'Kết quả',
      completion_percentage: 100,
    }));

  beforeEach(async () => {
    students = jasmine.createSpyObj('StudentCampaignService', ['getMyCampaigns', 'submitDatnPlan']);
    weekly = jasmine.createSpyObj('WeeklyLogService', [
      'getSchedule',
      'findByStudentCampaign',
      'createOrUpdate',
    ]);
    reports = jasmine.createSpyObj('FinalReportService', [
      'getFinalReports',
      'submitFinalReports',
      'getSubmissions',
    ]);
    reports.getSubmissions.and.returnValue(of([]));
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    students.getMyCampaigns.and.returnValue(of([enrollment()]));
    students.submitDatnPlan.and.returnValue(of([]));
    weekly.getSchedule.and.returnValue(of(schedule()));
    weekly.findByStudentCampaign.and.returnValue(of(entries(8)));
    weekly.createOrUpdate.and.returnValue(of({}));
    reports.getFinalReports.and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule, RouterTestingModule],
      declarations: [
        WeeklyLogFormComponent,
        WeeklyLogViewComponent,
        WeeklyLogComponent,
        DatnPlanComponent,
        DatnReportComponent,
        FinalReportComponent,
        FinalReportFormComponent,
        FinalReportViewComponent,
      ],
      providers: [
        { provide: StudentCampaignService, useValue: students },
        { provide: WeeklyLogService, useValue: weekly },
        { provide: FinalReportService, useValue: reports },
        { provide: ToastService, useValue: toast },
        { provide: FileService, useValue: {} },
        { provide: AuthService, useValue: {} },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(DatnReportComponent, { set: { template: '' } });
    await TestBed.compileComponents();
  });

  it('renders fifteen journal weeks while preserving the eight confirmed entries', () => {
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.availableWeeks.length).toBe(15);
    expect(component.logs.filter((log) => log.status === 'confirmed').length).toBe(8);
    expect(component.logs.find((log) => log.weekNumber === 9)?.status).toBe('active');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Đợt ĐATN 15 tuần');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Tuần 15');
  });

  it('opens week fifteen after fourteen confirmations and sends that week to the API', () => {
    weekly.findByStudentCampaign.and.returnValue(of(entries(14)));
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.activeWeekNumber).toBe(15);
    const editor: WeeklyLogFormComponent = fixture.debugElement.query(
      By.directive(WeeklyLogFormComponent)
    ).componentInstance;
    editor.activeLogTasks = 'Hoàn thành tuần cuối';
    editor.activeLogResults = 'Kết quả';
    editor.activeNextWork = 'Chuẩn bị báo cáo cuối';
    editor.submitLog();
    expect(weekly.createOrUpdate.calls.mostRecent().args[0].week_number).toBe(15);
  });

  it('renders ten weeks for a ten-week campaign instead of using fifteen globally', () => {
    weekly.getSchedule.and.returnValue(of(schedule(10)));
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.availableWeeks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(fixture.componentInstance.logs.some((log) => log.weekNumber === 11)).toBeFalse();
  });

  it('builds and submits all fifteen weeks for a new plan', () => {
    students.getMyCampaigns.and.returnValue(of([{ ...enrollment(), datn_plans: [] }]));
    const fixture = TestBed.createComponent(DatnPlanComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.weeks.length).toBe(15);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('đợt 15 tuần');
    component.weeks.forEach((week) => (week.tasks = 'Nhiệm vụ'));
    component.onSubmit();
    const payload = students.submitDatnPlan.calls.mostRecent().args[0];
    expect(payload.plans.length).toBe(15);
    expect(payload.plans[14].week).toBe(15);
  });

  it('requires the last week of a new ten-week plan to be filled', () => {
    students.getMyCampaigns.and.returnValue(of([{ ...enrollment(), datn_plans: [] }]));
    weekly.getSchedule.and.returnValue(of(schedule(10)));
    const fixture = TestBed.createComponent(DatnPlanComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.weeks.slice(0, 9).forEach((week) => (week.tasks = 'Nhiệm vụ'));
    component.onSubmit();
    expect(students.submitDatnPlan).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      'Vui lòng nhập đầy đủ nội dung công việc cho cả 10 tuần trong kế hoạch.'
    );
  });

  it('keeps an existing approved eight-period plan intact in a fifteen-week campaign', () => {
    students.getMyCampaigns.and.returnValue(of([enrollment(8)]));
    const fixture = TestBed.createComponent(DatnPlanComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.weekCount).toBe(15);
    expect(fixture.componentInstance.weeks.length).toBe(8);
    expect(fixture.componentInstance.weeks[7].tasks).toBe('Công việc tuần 8');
    expect(fixture.componentInstance.isLocked).toBeTrue();
  });

  it('keeps reports locked when eight entries are approved but another due period is missing', () => {
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.weeklyLogs.length).toBe(8);
    expect(fixture.componentInstance.maxUnlockedStep).toBe('ĐATN-02');
  });

  it('unlocks the report step from the API due-period decision despite a pending future journal', () => {
    weekly.getSchedule.and.returnValue(of(schedule(15, true)));
    weekly.findByStudentCampaign.and.returnValue(
      of([...entries(10), { week_number: 15, supervisor_status: 'PENDING' }])
    );
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.maxUnlockedStep).toBe('BAO_CAO');
  });

  it('uses the same due-period decision on the final report screen', () => {
    weekly.getSchedule.and.returnValue(of(schedule(15, true)));
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.canAccess).toBeTrue();
    expect(reports.getFinalReports).toHaveBeenCalledWith(7);
  });

  it('opens reports for a fully confirmed plan before any weekly deadline', () => {
    weekly.getSchedule.and.returnValue(
      of({
        ...schedule(10, true),
        required_log_weeks: [],
        missing_log_weeks: [],
        report_block_reason: null,
      })
    );
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.maxUnlockedStep).toBe('BAO_CAO');
    const final = TestBed.createComponent(FinalReportComponent);
    final.detectChanges();
    expect(final.componentInstance.canAccess).toBeTrue();
  });

  it('displays the backend reason when a report is locked', () => {
    const reason = 'Cần GVHD xác nhận nhật ký các tuần đến hạn: 10.';
    weekly.getSchedule.and.returnValue(
      of({ ...schedule(), report_block_reason: reason, missing_log_weeks: [10] })
    );
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.reportLockReason).toBe(reason);
    const final = TestBed.createComponent(FinalReportComponent);
    final.detectChanges();
    expect(final.componentInstance.accessMessage).toBe(reason);
  });

  it('rechecks confirmations on focus and keeps the student on the current form', () => {
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.currentStep).toBe('ĐATN-02');
    weekly.getSchedule.and.returnValue(of({ ...schedule(10, true), required_log_weeks: [] }));
    component.refreshOnFocus();
    expect(component.isUnlocked('BAO_CAO')).toBeTrue();
    expect(component.currentStep).toBe('ĐATN-02');
    expect(students.getMyCampaigns).toHaveBeenCalledTimes(2);
    component.setStep('BAO_CAO');
    expect(component.currentStep).toBe('BAO_CAO');
  });

  it('reports a schedule error separately from missing supervisor approval', () => {
    weekly.getSchedule.and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.workflowLoadError).toBeTrue();
    expect(fixture.componentInstance.reportLockReason).toContain('Không thể kiểm tra điều kiện');
  });

  it('does not mark milestone M2 as evaluated when the student only submits a report', () => {
    weekly.getSchedule.and.returnValue(of(schedule(15, true)));
    const file = {
      id: 0,
      student_campaign_id: 7,
      file_name: 'report.pdf',
      file_url: '/uploads/report.pdf',
      file_size: 20,
      file_type: 'application/pdf',
      created_at: '2026-11-30',
    };
    reports.submitFinalReports.and.returnValue(of([{ ...file, id: 20 }]));
    reports.getFinalReports.and.returnValue(of([{ ...file, id: 20 }]));
    const fixture = TestBed.createComponent(FinalReportComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const form: FinalReportFormComponent = fixture.debugElement.query(
      By.directive(FinalReportFormComponent)
    ).componentInstance;
    form.attachedFiles = [file];
    form.submitReport();
    expect(component.studentCampaign?.status).toBe('IN_PROGRESS');
    expect(component.hasSubmittedReport()).toBeTrue();
  });

  it('shows a retry message when the schedule cannot load', () => {
    weekly.getSchedule.and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.loadError).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Không thể tải lịch và nhật ký'
    );
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Tuần 15');
  });
});
