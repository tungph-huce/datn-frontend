import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { FinalReportService } from '../../core/services/final-report.service';
import { StudentCampaignResponse, ReportReviewRow } from '../../core/models/base.model';
import { StudentCampaignService } from '../../core/services/student-campaign.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { CampaignService } from '../../core/services/campaign.service';
import { WeeklyLogService } from '../../core/services/weekly-log.service';
import { FileService } from '../../core/services/file.service';
import { TeacherDashboardComponent } from './teacher-dashboard/teacher-dashboard.component';
import { ApprovalRequestsComponent } from './approval-requests/approval-requests.component';
import { DatnPlanComponent } from '../student/datn-plan/datn-plan.component';
import { WeeklyLogComponent } from '../student/weekly-log/weekly-log.component';

describe('Teacher plan submission and approval flow', () => {
  let service: jasmine.SpyObj<StudentCampaignService>;
  let toast: jasmine.SpyObj<ToastService>;
  let campaigns: jasmine.SpyObj<CampaignService>;
  let weekly: jasmine.SpyObj<WeeklyLogService>;
  let reports: jasmine.SpyObj<FinalReportService>;
  const student = (id: number, state: 'PENDING' | 'APPROVED' | 'NONE'): StudentCampaignResponse => ({
    id, student_code: String(id), full_name: 'Sinh viên ' + id, class_name: '68A', campaign_id: 1, department_id: 1,
    status: state === 'APPROVED' ? 'IN_PROGRESS' : 'DATN_APPROVED',
    datn_info: { thesis_title: 'Đề tài', datn_status: 'APPROVED' },
    datn_plans: state === 'NONE' ? [] : Array.from({ length: 8 }, (_, i) => ({
      id: i + 1, week: i + 1, task: 'Công việc tuần ' + (i + 1), expected_result: 'Sản phẩm',
      evidence_form: 'Báo cáo', clo_mapped: 'CLO1', gvhd_status: state
    }))
  });
  const pending = student(1, 'PENDING');
  const declaration: StudentCampaignResponse = { ...student(5, 'NONE'), status: 'DATN_DECLARED', datn_info: { thesis_title: 'Đề tài mới', datn_status: 'PENDING' } };
  const report: ReportReviewRow = { student_campaign_id: 4, student_code: '4', full_name: 'Sinh viên 4', class_name: '68A',
    campaign_id: 1, department_id: 1, campaign_name: 'ĐATN', can_review: true,
    submission: { id: 90, student_campaign_id: 4, revision: 1, review_status: 'PENDING', submitted_at: '2026-11-30 10:00:00',
      files: [1, 2].map(id => ({ id, student_campaign_id: 4, file_name: `Báo cáo ${id}.pdf`, file_url: `/uploads/report${id}.pdf`,
        file_size: 20, file_type: 'application/pdf', created_at: '' })) } };

  beforeEach(async () => {
    reports = jasmine.createSpyObj('FinalReportService', ['getPending']);
    reports.getPending.and.returnValue(of([]));
    service = jasmine.createSpyObj('StudentCampaignService', ['getMyAssignedStudents', 'approveDatnInfo', 'approveDatnPlan', 'getMyCampaigns', 'submitDatnPlan']);
    toast = jasmine.createSpyObj('ToastService', ['success', 'error', 'warning']);
    campaigns = jasmine.createSpyObj('CampaignService', ['getCampaignOptions']);
    weekly = jasmine.createSpyObj('WeeklyLogService', ['getPending', 'approveWeeklyLog', 'findByStudentCampaign', 'createOrUpdate', 'getSchedule']);
    weekly.getSchedule.and.returnValue(of({ week_count: 10, start_date: '2026-01-05 00:00:00', end_date: null,
      plan_approved: true, required_log_weeks: [1, 2], required_logs_approved: false }));
    weekly.findByStudentCampaign.and.returnValue(of([])); weekly.createOrUpdate.and.returnValue(of({}));
    weekly.getPending.and.returnValue(of([])); weekly.approveWeeklyLog.and.returnValue(of({}));
    campaigns.getCampaignOptions.and.returnValue(of([{ id: 1, name: 'ĐATN' }]));
    service.getMyAssignedStudents.and.returnValue(of([pending, student(2, 'PENDING'), student(3, 'NONE'), student(4, 'APPROVED'), declaration]));
    service.getMyCampaigns.and.returnValue(of([]));
    service.approveDatnInfo.and.returnValue(of({})); service.approveDatnPlan.and.returnValue(of({}));
    service.submitDatnPlan.and.returnValue(of(pending.datn_plans));
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule, RouterTestingModule],
      declarations: [TeacherDashboardComponent, ApprovalRequestsComponent, DatnPlanComponent, WeeklyLogComponent],
      providers: [{ provide: StudentCampaignService, useValue: service }, { provide: ToastService, useValue: toast },
        { provide: CampaignService, useValue: campaigns }, { provide: WeeklyLogService, useValue: weekly },
        { provide: FinalReportService, useValue: reports },
        { provide: FileService, useValue: {} },
        { provide: AuthService, useValue: { getCurrentUser: () => ({ fullName: 'GVHD' }) } }],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
  });

  it('counts two submitted plans, not eight weeks per student or students with no plan', () => {
    const fixture = TestBed.createComponent(TeacherDashboardComponent); fixture.detectChanges();
    expect(fixture.componentInstance.pendingRequests).toEqual({ datn01: 1, datnPlan: 2, weeklyLogs: 0, finalReports: 0 });
    const alerts = fixture.componentInstance.studentAlerts;
    expect(alerts.find(a => a.mssv === '1').issue).toContain('chờ GVHD phê duyệt');
    expect(alerts.find(a => a.mssv === '2').issue).not.toContain('Chưa nộp');
    expect(alerts.find(a => a.mssv === '3').issue).toBe('Chưa nộp kế hoạch thực hiện ĐATN');
  });

  it('counts each submitted report dossier once and shows its correct pending alert', () => {
    reports.getPending.and.returnValue(of([report]));
    const fixture = TestBed.createComponent(TeacherDashboardComponent); fixture.detectChanges();
    expect(fixture.componentInstance.pendingRequests.finalReports).toBe(1);
    expect(fixture.componentInstance.studentAlerts.find(a => a.mssv === '4').issue).toContain('Báo cáo ĐATN đã nộp');
    const links = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];
    expect(links.some(link => link.getAttribute('href')?.includes('/teacher/report-reviews'))).toBeTrue();
  });

  it('includes the report in pending requests and opens its dedicated review instead of plan approval', () => {
    reports.getPending.and.returnValue(of([report]));
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    const component = fixture.componentInstance; component.filterType = 'FINAL_REPORT'; component.applyFilters();
    expect(component.filteredRequests.length).toBe(1);
    component.openRequest(component.filteredRequests[0]);
    expect(navigate).toHaveBeenCalledOnceWith(['/teacher/report-reviews'], { queryParams: { submission_id: 90 } });
    expect(component.showModal).toBeFalse(); expect(service.approveDatnPlan).not.toHaveBeenCalled();
  });

  it('lists submitted plans alongside declarations and renders all eight weeks', () => {
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    expect(fixture.componentInstance.requests.map(s => s.id)).toEqual([1, 2, 5]);
    fixture.componentInstance.openRequest(pending); fixture.detectChanges();
    expect(fixture.componentInstance.requestType).toBe('PLAN');
    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Chi tiết Kế hoạch thực hiện ĐATN');
    expect(html.textContent).toContain('Công việc tuần 8');
    expect(html.querySelectorAll('section').length).toBe(8);
    fixture.componentInstance.selectedCampaignId = 99; fixture.componentInstance.applyFilters();
    expect(fixture.componentInstance.filteredRequests.length).toBe(0);
  });

  it('approves a plan through the plan endpoint and removes it from the pending list', () => {
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    fixture.componentInstance.openRequest(pending); fixture.componentInstance.approve();
    expect(service.approveDatnPlan).toHaveBeenCalledOnceWith(1);
    expect(service.approveDatnInfo).not.toHaveBeenCalled();
    expect(fixture.componentInstance.requests.map(s => s.id)).toEqual([2, 5]);
    expect(fixture.componentInstance.showModal).toBeFalse();
  });

  it('keeps declaration approval on its own endpoint', () => {
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    fixture.componentInstance.openRequest(declaration); fixture.componentInstance.approve();
    expect(service.approveDatnInfo).toHaveBeenCalledOnceWith(5);
    expect(service.approveDatnPlan).not.toHaveBeenCalled();
  });

  it('prevents duplicate clicks and retains the request when approval fails', () => {
    const response = new Subject<any>(); service.approveDatnPlan.and.returnValue(response);
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    const component = fixture.componentInstance; component.openRequest(pending); component.approve(); component.approve();
    expect(service.approveDatnPlan).toHaveBeenCalledTimes(1);
    component.closeModal(); expect(component.showModal).toBeTrue();
    response.error({ error: { message: 'Lỗi phê duyệt' } });
    expect(component.requests.some(s => s.id === 1)).toBeTrue();
    expect(component.isProcessing).toBeFalse(); expect(toast.error).toHaveBeenCalledWith('Lỗi phê duyệt');
  });

  it('does not allow approval when the active campaign list is empty', () => {
    campaigns.getCampaignOptions.and.returnValue(of([]));
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    fixture.componentInstance.openRequest(pending); fixture.componentInstance.approve();
    expect(service.approveDatnPlan).not.toHaveBeenCalled();
  });

  it('updates student submission state immediately from the saved plan response', () => {
    const fixture = TestBed.createComponent(DatnPlanComponent); fixture.detectChanges();
    const component = fixture.componentInstance; component.campaign = student(1, 'NONE'); component.updateStatus();
    component.weeks.forEach(w => w.tasks = 'Công việc'); component.onSubmit();
    expect(component.campaign.datn_plans?.length).toBe(8);
    expect(component.status.label).toBe('Chờ duyệt'); expect(component.isLocked).toBeTrue();
  });

  const logEntry = (id: number, week: number) => ({
    student_campaign_id: 4, student_code: '4', full_name: 'Sinh viên 4', class_name: '68A', campaign_id: 1, department_id: 1,
    thesis_title: 'Đề tài nhật ký', weekly_log: { id, student_campaign_id: 4, week_number: week,
      content: 'Nội dung tuần ' + week, results: 'Kết quả tuần ' + week, completion_percentage: 100,
      supervisor_status: 'PENDING', submitted_at: '2026-11-26 10:00:00' }
  });

  it('counts weekly log requests on the dashboard and links to the weekly log filter', () => {
    weekly.getPending.and.returnValue(of([logEntry(81, 1), logEntry(82, 2)]));
    const fixture = TestBed.createComponent(TeacherDashboardComponent); fixture.detectChanges();
    expect(fixture.componentInstance.pendingRequests.weeklyLogs).toBe(2);
    expect(fixture.componentInstance.studentAlerts.find(a => a.mssv === '4').issue).toContain('tuần 1, 2');
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toContain('type=WEEKLY_LOG');
  });

  it('shows weekly details, saves the comment, and removes only the confirmed week', () => {
    weekly.getPending.and.returnValue(of([logEntry(81, 1), logEntry(82, 2)]));
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    const component = fixture.componentInstance;
    component.filterType = 'WEEKLY_LOG'; component.applyFilters();
    expect(component.filteredRequests.length).toBe(2);
    const request = component.filteredRequests[0]; component.openRequest(request); fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Nội dung tuần 1'); expect(html.textContent).toContain('Kết quả tuần 1');
    expect(html.textContent).toContain('100%');
    expect(html.querySelector('textarea[aria-label="Nhận xét xác nhận nhật ký"]')).not.toBeNull();
    component.supervisorComment = '  Hoàn thành tốt  '; component.approve();
    expect(weekly.approveWeeklyLog).toHaveBeenCalledOnceWith(81, 'Hoàn thành tốt');
    expect(service.approveDatnPlan).not.toHaveBeenCalled(); expect(service.approveDatnInfo).not.toHaveBeenCalled();
    expect(component.filteredRequests.length).toBe(1);
    expect(component.filteredRequests[0].weekly_log?.id).toBe(82);
    expect(component.requests.length).toBe(4);
    expect(component.showModal).toBeFalse();
  });

  it('retains a weekly request and comment when confirmation fails and prevents duplicate clicks', () => {
    weekly.getPending.and.returnValue(of([logEntry(81, 1)]));
    const response = new Subject<any>(); weekly.approveWeeklyLog.and.returnValue(response);
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    const component = fixture.componentInstance; component.openRequest(component.requests.find(r => !!r.weekly_log)!);
    component.supervisorComment = 'Cần ghi nhận'; component.approve(); component.approve();
    expect(weekly.approveWeeklyLog).toHaveBeenCalledTimes(1);
    response.error({ message: 'Lỗi xác nhận' });
    expect(component.requests.some(r => r.weekly_log?.id === 81)).toBeTrue();
    expect(component.supervisorComment).toBe('Cần ghi nhận'); expect(component.showModal).toBeTrue();
  });

  it('confirms the viewed revision and refreshes the queue when the student has resubmitted', () => {
    const entry = logEntry(81, 1);
    weekly.getPending.and.returnValue(of([{ ...entry, weekly_log: { ...entry.weekly_log, revision: 2 } }]));
    weekly.approveWeeklyLog.and.returnValue(throwError(() => ({ status: 409, message: 'Sinh viên đã gửi bản mới' })));
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    const component = fixture.componentInstance;
    component.openRequest(component.requests.find(r => !!r.weekly_log)!); component.approve();
    expect(weekly.approveWeeklyLog).toHaveBeenCalledOnceWith(81, '', 2);
    expect(component.showModal).toBeFalse(); expect(weekly.getPending).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledWith('Sinh viên đã gửi bản mới');
  });

  it('shows a load error instead of an empty queue when weekly requests fail to load', () => {
    weekly.getPending.and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(ApprovalRequestsComponent); fixture.detectChanges();
    expect(fixture.componentInstance.loadError).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Không thể tải yêu cầu');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Không có yêu cầu nào');
    weekly.getPending.and.returnValue(of([logEntry(81, 1)]));
    fixture.componentInstance.loadRequests(); expect(fixture.componentInstance.loadError).toBeFalse();
    expect(fixture.componentInstance.requests.length).toBe(4);
  });

  it('saves drafts separately from sending a weekly log for teacher confirmation', () => {
    const fixture = TestBed.createComponent(WeeklyLogComponent); fixture.detectChanges();
    const component = fixture.componentInstance;
    component.campaign = student(4, 'APPROVED'); component.canAccess = true; component.activeWeekNumber = 1;
    component.activeLogTasks = 'Công việc tuần 1'; component.submitLog(false);
    expect(weekly.createOrUpdate.calls.mostRecent().args[0].submit_for_confirmation).toBeFalse();
    component.activeLogTasks = 'Công việc tuần 1'; component.activeLogResults = 'Kết quả';
    component.activeNextWork = 'Kiểm thử tuần tiếp theo'; component.submitLog();
    expect(weekly.createOrUpdate.calls.mostRecent().args[0].submit_for_confirmation).toBeTrue();
  });
});
