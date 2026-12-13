import { By } from '@angular/platform-browser';
import { WeeklyLogFormComponent } from './weekly-log-form/weekly-log-form.component';
import { WeeklyLogViewComponent } from './weekly-log-view/weekly-log-view.component';
import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { WeeklyLogResponse } from '../../../core/models/base.model';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { FileService } from '../../../core/services/file.service';
import { ToastService } from '../../../core/services/toast.service';
import { WeeklyLogComponent } from './weekly-log.component';
import { WeeklyLogHistoryComponent } from '../../../shared/components/weekly-log-history/weekly-log-history.component';
import { WeeklyLogDetailsComponent } from '../../../shared/components/weekly-log-details/weekly-log-details.component';

describe('A11 weekly journal evidence and submission', () => {
  let weekly: jasmine.SpyObj<WeeklyLogService>;
  let files: jasmine.SpyObj<FileService>;
  let toast: jasmine.SpyObj<ToastService>;
  const saved: WeeklyLogResponse = {
    id: 12,
    student_campaign_id: 7,
    week_number: 1,
    content: 'Phân tích bài toán',
    results: 'Mô hình dữ liệu',
    next_work: 'Viết API',
    completion_percentage: 70,
    supervisor_status: 'PENDING',
    revision: 1,
    submitted_at: '2026-12-02 09:00:00',
    period_start: '2026-12-01',
    period_end: '2026-12-07',
    work_hours: 12,
    work_mode: 'GROUP',
    knowledge_skills: 'Thiết kế dữ liệu',
    adjustments: 'Bổ sung chỉ mục',
    self_assessment: 'Đúng tiến độ',
    evidence: [
      {
        kind: 'FILE',
        url: '/uploads/journal.pdf',
        name: 'Minh chứng.pdf',
        file_size: 10,
        file_type: 'application/pdf',
      },
      { kind: 'LINK', url: 'https://example.com/demo', name: 'Bản chạy thử' },
    ],
  };

  beforeEach(async () => {
    weekly = jasmine.createSpyObj('WeeklyLogService', [
      'getSchedule',
      'findByStudentCampaign',
      'createOrUpdate',
      'getHistory',
    ]);
    files = jasmine.createSpyObj('FileService', ['uploadFile', 'downloadFile']);
    toast = jasmine.createSpyObj('ToastService', ['error', 'success']);
    weekly.getSchedule.and.returnValue(
      of({
        week_count: 10,
        start_date: null,
        end_date: null,
        plan_approved: true,
        required_log_weeks: [1],
        required_logs_approved: false,
      })
    );
    weekly.findByStudentCampaign.and.returnValue(of([]));
    weekly.createOrUpdate.and.returnValue(of({}));
    weekly.getHistory.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule],
      declarations: [
        WeeklyLogFormComponent,
        WeeklyLogViewComponent,
        WeeklyLogComponent,
        WeeklyLogHistoryComponent,
        WeeklyLogDetailsComponent,
      ],
      providers: [
        { provide: WeeklyLogService, useValue: weekly },
        { provide: FileService, useValue: files },
        { provide: ToastService, useValue: toast },
        {
          provide: StudentCampaignService,
          useValue: {
            getMyCampaigns: () =>
              of([
                {
                  id: 7,
                  student_code: 'SV7',
                  full_name: 'Sinh viên',
                  campaign_id: 1,
                  department_id: 1,
                  status: 'IN_PROGRESS',
                  datn_plans: [{ week: 1, task: 'Nhiệm vụ', gvhd_status: 'APPROVED' }],
                },
              ]),
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  it('allows an incomplete draft but requires next work and results before submission', () => {
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const component: WeeklyLogFormComponent = fixture.debugElement.query(
      By.directive(WeeklyLogFormComponent)
    ).componentInstance;
    component.activeLogTasks = 'Công việc';
    component.submitLog(false);
    expect(weekly.createOrUpdate.calls.mostRecent().args[0].submit_for_confirmation).toBeFalse();
    weekly.createOrUpdate.calls.reset();
    component.activeLogTasks = 'Công việc';
    component.activeLogResults = 'Kết quả';
    component.submitLog();
    expect(weekly.createOrUpdate).not.toHaveBeenCalled();
    component.activeNextWork = 'Thực hiện tiếp';
    component.submitLog();
    expect(weekly.createOrUpdate.calls.mostRecent().args[0].next_work).toBe('Thực hiện tiếp');
  });

  it('restores structured evidence and fields, and retains the prior view until save succeeds', () => {
    weekly.findByStudentCampaign.and.returnValue(of([saved]));
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const component: WeeklyLogFormComponent = fixture.debugElement.query(
      By.directive(WeeklyLogFormComponent)
    ).componentInstance;
    expect(component.activeNextWork).toBe('Viết API');
    expect(component.activeWorkHours).toBe(12);
    expect(fixture.nativeElement.textContent).toContain('Minh chứng.pdf');
    component.removeEvidence(0);
    expect(saved.evidence?.length).toBe(2);
    weekly.createOrUpdate.and.returnValue(throwError(() => ({ message: 'Không lưu được' })));
    component.submitLog();
    const body = weekly.createOrUpdate.calls.mostRecent().args[0];
    expect(body.evidence?.length).toBe(1);
    expect(body.evidence![0]).toEqual(jasmine.objectContaining(saved.evidence![1]));
    expect(body.work_mode).toBe('GROUP');
    expect(body.knowledge_skills).toBe('Thiết kế dữ liệu');
    expect(body.period_end).toBe('2026-12-07');
    expect(component.activeLog?.record?.evidence?.length).toBe(2);
    expect(component.isSaving).toBeFalse();
  });

  it('rejects unsafe links and oversized files, uploads journal evidence and persists its metadata', () => {
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const component: WeeklyLogFormComponent = fixture.debugElement.query(
      By.directive(WeeklyLogFormComponent)
    ).componentInstance;
    component.linkUrl = 'javascript:alert(1)';
    component.addLink();
    component.linkUrl = 'https://user:password@example.com';
    component.addLink();
    expect(component.activeEvidence).toEqual([]);
    component.linkUrl = 'https://example.com';
    component.linkName = 'Sản phẩm';
    component.addLink();
    const input = (file: File) => ({ target: { files: [file], value: '' } }) as unknown as Event;
    component.uploadEvidence(input(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.pdf')));
    expect(files.uploadFile).not.toHaveBeenCalled();
    const file = new File(['abc'], 'demo.pdf');
    files.uploadFile.and.returnValue(
      of({
        file_url: '/uploads/demo.pdf',
        file_name: 'demo.pdf',
        file_size: 3,
        file_type: 'application/pdf',
      })
    );
    component.uploadEvidence(input(file));
    expect(files.uploadFile).toHaveBeenCalledOnceWith(file, 7, 'Nhatky');
    component.submitLog(false);
    const evidence = weekly.createOrUpdate.calls.mostRecent().args[0].evidence!;
    expect(evidence.length).toBe(2);
    expect(evidence[1].file_size).toBe(3);
    expect('isNew' in evidence[1]).toBeFalse();
  });

  it('blocks changes to confirmed journals and retains their evidence for viewing', () => {
    weekly.findByStudentCampaign.and.returnValue(of([{ ...saved, supervisor_status: 'APPROVED' }]));
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.selectWeek(1);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.directive(WeeklyLogFormComponent))).toBeNull();
    expect(component.activeLog?.record?.evidence?.length).toBe(2);
    expect(weekly.createOrUpdate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Viết API');
    expect(fixture.nativeElement.querySelector('textarea')).toBeNull();
  });

  it('loads history on demand, retries failures and ignores responses from a previously selected week', () => {
    const fixture = TestBed.createComponent(WeeklyLogHistoryComponent);
    const component = fixture.componentInstance;
    component.logId = 12;
    fixture.detectChanges();
    expect(weekly.getHistory).not.toHaveBeenCalled();
    weekly.getHistory.and.returnValue(throwError(() => new Error('offline')));
    component.toggle();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Không thể tải lịch sử');
    const old = new Subject<any[]>();
    weekly.getHistory.and.returnValue(old);
    component.load();
    component.logId = 13;
    component.ngOnChanges();
    weekly.getHistory.and.returnValue(of([]));
    component.toggle();
    old.next([{ id: 1, snapshot: saved }]);
    expect(component.events).toEqual([]);
    expect(component.error).toBeFalse();
  });

  it('resets the editor for another week and blocks week changes during a save', () => {
    weekly.findByStudentCampaign.and.returnValue(of([saved]));
    const fixture = TestBed.createComponent(WeeklyLogComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.selectWeek(2);
    fixture.detectChanges();
    const editor: WeeklyLogFormComponent = fixture.debugElement.query(
      By.directive(WeeklyLogFormComponent)
    ).componentInstance;
    expect(editor.activeLogTasks).toBe('');
    expect(editor.activeEvidence).toEqual([]);
    editor.activeLogTasks = 'Nhật ký tuần hai';
    const response = new Subject<any>();
    weekly.createOrUpdate.and.returnValue(response);
    editor.submitLog(false);
    expect(page.isFormBusy).toBeTrue();
    page.selectWeek(1);
    expect(page.activeWeekNumber).toBe(2);
    response.next({});
    expect(page.isFormBusy).toBeFalse();
    expect(page.activeWeekNumber).toBe(2);
    expect(saved.content).toBe('Phân tích bài toán');
  });
});
