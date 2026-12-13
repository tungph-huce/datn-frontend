import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { StudentCampaignService } from '../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../core/services/weekly-log.service';
import { WeeklyLogScheduleResponse } from '../../core/models/base.model';
import { FinalReportService } from '../../core/services/final-report.service';
import { DatnReportComponent } from './datn-report/datn-report.component';

describe('Report step access and refresh', () => {
  let students: jasmine.SpyObj<StudentCampaignService>;
  let weekly: jasmine.SpyObj<WeeklyLogService>;
  const approvedPlan = Array.from({ length: 8 }, (_, i) => ({
    week: i + 1,
    gvhd_status: 'APPROVED',
  }));
  const enrollment = {
    id: 17,
    campaign_id: 1,
    status: 'IN_PROGRESS',
    datn_info: { datn_status: 'APPROVED' },
    datn_plans: approvedPlan,
  };
  const schedule = (approved: boolean): WeeklyLogScheduleResponse => ({
    week_count: 10,
    start_date: '2027-01-26 00:00:00',
    end_date: null,
    plan_approved: true,
    required_log_weeks: [],
    required_logs_approved: approved,
    report_block_reason: approved ? null : 'Cần GVHD xác nhận nhật ký các tuần đến hạn: 8.',
  });
  const reportButton = (html: HTMLElement): HTMLButtonElement =>
    Array.from(html.querySelectorAll('button')).find((button) =>
      (button.textContent || '').includes('Báo cáo TK')
    )!;

  beforeEach(async () => {
    students = jasmine.createSpyObj('StudentCampaignService', ['getMyCampaigns']);
    weekly = jasmine.createSpyObj('WeeklyLogService', ['getSchedule', 'findByStudentCampaign']);
    const reports = jasmine.createSpyObj('FinalReportService', ['getFinalReports']);
    students.getMyCampaigns.and.returnValue(of([enrollment]));
    weekly.getSchedule.and.returnValue(of(schedule(false)));
    weekly.findByStudentCampaign.and.returnValue(of([]));
    reports.getFinalReports.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [CommonModule, RouterTestingModule],
      declarations: [DatnReportComponent],
      providers: [
        { provide: StudentCampaignService, useValue: students },
        { provide: WeeklyLogService, useValue: weekly },
        { provide: FinalReportService, useValue: reports },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  it('opens the final report from the actual stepper for a fully confirmed future campaign', () => {
    weekly.getSchedule.and.returnValue(of(schedule(true)));
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(reportButton(html).disabled).toBeFalse();
    reportButton(html).click();
    fixture.detectChanges();
    expect(html.querySelector('app-final-report')).not.toBeNull();
  });

  it('shows the reason and refreshes the disabled report button without destroying the open journal', () => {
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(reportButton(html).disabled).toBeTrue();
    expect(html.querySelector('[role="status"]')?.textContent).toContain('các tuần đến hạn: 8');
    const journal = html.querySelector('app-weekly-log');
    const response = new Subject<WeeklyLogScheduleResponse>();
    weekly.getSchedule.and.returnValue(response);
    const refresh = Array.from(html.querySelectorAll('button')).find((button) =>
      (button.textContent || '').includes('Cập nhật trạng thái')
    )!;
    refresh.click();
    fixture.detectChanges();
    expect(html.querySelector('app-weekly-log')).toBe(journal);
    expect(refresh.disabled).toBeTrue();
    response.next(schedule(true));
    response.complete();
    fixture.detectChanges();
    expect(reportButton(html).disabled).toBeFalse();
    expect(html.querySelector('app-weekly-log')).toBe(journal);
    reportButton(html).click();
    fixture.detectChanges();
    expect(html.querySelector('app-final-report')).not.toBeNull();
  });

  it('shows connection failures with a refresh action instead of claiming missing approval', () => {
    weekly.getSchedule.and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(DatnReportComponent);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[role="status"]')?.textContent).toContain(
      'Không thể kiểm tra điều kiện'
    );
    expect(html.textContent).toContain('Cập nhật trạng thái');
    expect(reportButton(html).disabled).toBeTrue();
  });
});
