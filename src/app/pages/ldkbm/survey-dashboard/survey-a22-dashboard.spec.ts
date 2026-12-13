import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SurveyDashboardFormComponent } from './survey-dashboard-form/survey-dashboard-form.component';
import { of, Subject } from 'rxjs';
import { SurveyDashboardComponent } from './survey-dashboard.component';
import { SurveyService, SurveyForm } from '../../../core/services/survey.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { DepartmentService } from '../../../core/services/department.service';
import { DepartmentCampaignService } from '../../../core/services/department-campaign.service';
import { FinalResultService } from '../../../core/services/final-result.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { surveyForm, surveyResponse } from '../../student/survey-student/survey-a22.spec';

describe('A22 survey management and versioned reporting', () => {
  let surveys: jasmine.SpyObj<SurveyService>;
  beforeEach(async () => {
    surveys = jasmine.createSpyObj('SurveyService', [
      'getConfiguration',
      'getSurveysByCampaign',
      'publish',
    ]);
    surveys.getConfiguration.and.returnValue(
      of({
        versions: [structuredClone(surveyForm)],
        default_questions: structuredClone(surveyForm.questions),
      })
    );
    surveys.getSurveysByCampaign.and.returnValue(
      of([
        surveyResponse,
        {
          ...surveyResponse,
          id: 2,
          form_id: null,
          answers: '{"generalSatisfaction":{"sat_gvhd":1}}',
        },
        { ...surveyResponse, id: 3, survey_type: 'COMPANY_FEEDBACK', form_id: null },
      ])
    );
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule],
      declarations: [SurveyDashboardComponent, SurveyDashboardFormComponent],
      providers: [
        { provide: SurveyService, useValue: surveys },
        {
          provide: CampaignService,
          useValue: { getCampaignOptions: () => of([{ id: 1, name: 'Đợt' }]) },
        },
        {
          provide: DepartmentService,
          useValue: {
            getById: () => of({ id: 1, name: 'Khoa' }),
            getChildren: () => of([{ id: 2, name: 'Bộ môn' }]),
          },
        },
        { provide: DepartmentCampaignService, useValue: { findOrCreate: () => of({ id: 10 }) } },
        {
          provide: FinalResultService,
          useValue: {
            getFinalResultsByCampaign: () =>
              of([{ student_campaign_id: 17, student_code: 'SV17', full_name: 'SV' }]),
          },
        },
        { provide: AuthService, useValue: { getCurrentUser: () => ({ departmentId: 1 }) } },
        {
          provide: ToastService,
          useValue: jasmine.createSpyObj('ToastService', ['error', 'success']),
        },
      ],
    }).compileComponents();
  });
  it('shows only the selected form version and excludes legacy and supplementary feedback from its metrics', () => {
    const f = TestBed.createComponent(SurveyDashboardComponent);
    f.detectChanges();
    const c = f.componentInstance;
    expect(c.departmentId).toBe(2);
    expect(c.studentStats.totalResponses).toBe(1);
    expect(c.studentStats.averageRating).toBe(4);
    expect(c.studentStats.agreementRate).toBe(100);
    expect(c.legacyCount).toBe(1);
    expect(c.companySurveys.length).toBe(1);
    c.selectedVersion = 'LEGACY';
    expect(c.studentStats.totalResponses).toBe(1);
    expect(c.studentStats.averageRating).toBe(1);
    expect((f.nativeElement as HTMLElement).textContent).not.toContain('Đạt chuẩn đầu ra');
  });
  it('publishes a new version with its approved dates while preserving the original definition and responses', () => {
    const f = TestBed.createComponent(SurveyDashboardComponent);
    f.detectChanges();
    const c = f.componentInstance;
    const form = f.debugElement.query(By.directive(SurveyDashboardFormComponent))
      .componentInstance as SurveyDashboardFormComponent;
    form.editor.questions[0].label = 'Mục tiêu học phần đã được giải thích';
    const saved = new Subject<SurveyForm>();
    surveys.publish.and.returnValue(saved);
    form.publish();
    form.publish();
    expect(surveys.publish).toHaveBeenCalledTimes(1);
    const request = surveys.publish.calls.mostRecent().args[1];
    expect(request.base_version).toBe(1);
    expect(request.opens_at).toBe('2030-03-01 12:00:00');
    expect(c.forms[0].questions[0].label).toBe('OBJECTIVES_CLO');
    saved.next({ ...surveyForm, id: 22, version: 2, questions: request.questions });
    expect(c.forms.length).toBe(2);
    expect(c.studentStats.totalResponses).toBe(0);
    expect(c.studentStats.averageRating).toBeNull();
    c.selectedVersion = 21;
    expect(c.studentStats.totalResponses).toBe(1);
    expect(c.isPublishing).toBeFalse();
  });
  it('exports ratings with the selected version labels and preserves legacy details separately', () => {
    const f = TestBed.createComponent(SurveyDashboardComponent);
    f.detectChanges();
    const c = f.componentInstance;
    const rows = c.exportRows();
    expect(rows.length).toBe(1);
    expect(rows[0]['Phiên bản']).toBe(1);
    expect(rows[0]['RUBRIC — RUBRIC']).toBe(4);
    expect(rows[0]['Góp ý/đề xuất cải tiến']).toBe('Làm rõ rubric');
    c.selectedVersion = 'LEGACY';
    expect(c.exportRows()[0]['Phiên bản']).toBe('Phiếu cũ');
  });
  it('shows a question card with an accessible pie, percentage label and five legend choices', () => {
    const f = TestBed.createComponent(SurveyDashboardComponent);
    f.detectChanges();
    const cards = f.nativeElement.querySelectorAll(
      '.survey-question-card'
    ) as NodeListOf<HTMLElement>;
    expect(cards.length).toBe(8);
    expect(cards[0].querySelector('h3')?.textContent).toContain('Câu 1.');
    expect(cards[0].textContent).toContain('1 câu trả lời');
    expect(cards[0].querySelector('svg[role="img"]')).not.toBeNull();
    expect(cards[0].querySelectorAll('.survey-pie-slice').length).toBe(1);
    expect(cards[0].querySelector('.survey-pie-label')?.textContent).toBe('100%');
    expect(cards[0].querySelectorAll('.survey-pie-legend li').length).toBe(5);
    expect(cards[0].textContent).toContain('Rất không đồng ý');
    expect(cards[0].textContent).toContain('Rất đồng ý');
    f.componentInstance.selectedVersion = 'LEGACY';
    f.detectChanges();
    const legacy = f.nativeElement.querySelectorAll(
      '.survey-question-card'
    ) as NodeListOf<HTMLElement>;
    expect(legacy[0].textContent).toContain('Rất tệ');
    expect(legacy[1].querySelector('svg')).toBeNull();
    expect(legacy[1].textContent).toContain('Chưa có câu trả lời');
  });
});
