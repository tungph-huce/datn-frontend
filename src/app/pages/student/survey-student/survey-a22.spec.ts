import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { SurveyService, SurveyForm, SurveyResponse } from '../../../core/services/survey.service';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { ToastService } from '../../../core/services/toast.service';
import { SurveyStudentComponent } from './survey-student.component';

const ids = [
  'OBJECTIVES_CLO',
  'RUBRIC',
  'SUPERVISION',
  'MILESTONES',
  'DEFENSE',
  'COMPETENCIES',
  'ETHICS_SUSTAINABILITY',
  'DIGITAL_INFRASTRUCTURE',
];
export const surveyForm: SurveyForm = {
  id: 21,
  department_campaign_id: 10,
  version: 1,
  title: 'Phiếu ĐATN-10',
  questions: ids.map((id) => ({ id, label: id, required: true })),
  opens_at: '2030-03-01 12:00:00',
  closes_at: '2030-03-10 12:00:00',
  eligibility_mode: 'COMPLETED_STUDENT',
  approved_at: '2030-02-20 12:00:00',
  approved_by: 5,
};
export const surveyResponse: SurveyResponse = {
  id: 1,
  student_campaign_id: 17,
  survey_type: 'STUDENT_FEEDBACK',
  form_id: 21,
  created_at: '2030-03-02 12:00:00',
  answers: JSON.stringify({
    form_version: 1,
    ratings: Object.fromEntries(ids.map((id) => [id, 4])),
    suggestions: 'Làm rõ rubric',
  }),
};

describe('A22 student post-course survey', () => {
  let surveys: jasmine.SpyObj<SurveyService>;
  let toast: jasmine.SpyObj<ToastService>;
  beforeEach(async () => {
    surveys = jasmine.createSpyObj('SurveyService', ['getStudentForm', 'submitSurvey']);
    surveys.getStudentForm.and.returnValue(
      of({ form: structuredClone(surveyForm), response: null, can_submit: true, lock_reason: null })
    );
    toast = jasmine.createSpyObj('ToastService', ['error', 'success']);
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule],
      declarations: [SurveyStudentComponent],
      providers: [
        { provide: SurveyService, useValue: surveys },
        { provide: ToastService, useValue: toast },
        {
          provide: StudentCampaignService,
          useValue: { getMyCampaigns: () => of([{ id: 17, status: 'COMPLETED' }]) },
        },
      ],
    }).compileComponents();
  });
  it('uses server eligibility instead of inferring permission from the M2 date or student status', () => {
    surveys.getStudentForm.and.returnValue(
      of({
        form: surveyForm,
        response: null,
        can_submit: false,
        lock_reason: 'Chưa phê duyệt hoàn thành',
      })
    );
    const f = TestBed.createComponent(SurveyStudentComponent);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Chưa phê duyệt hoàn thành');
    f.componentInstance.submitSurvey();
    expect(surveys.submitSurvey).not.toHaveBeenCalled();
    expect((f.nativeElement.querySelector('fieldset') as HTMLFieldSetElement).disabled).toBeTrue();
  });
  it('renders all eight groups and requires their ratings before submitting a versioned response once', () => {
    const f = TestBed.createComponent(SurveyStudentComponent);
    f.detectChanges();
    const c = f.componentInstance;
    expect(f.nativeElement.querySelectorAll('fieldset').length).toBe(8);
    c.submitSurvey();
    expect(surveys.submitSurvey).not.toHaveBeenCalled();
    c.ratings = Object.fromEntries(ids.map((id) => [id, 4]));
    c.suggestions = 'Ý kiến cải tiến';
    const response = new Subject<SurveyResponse>();
    surveys.submitSurvey.and.returnValue(response);
    c.submitSurvey();
    c.submitSurvey();
    expect(surveys.submitSurvey).toHaveBeenCalledTimes(1);
    const payload = surveys.submitSurvey.calls.mostRecent().args[0];
    expect(payload.form_id).toBe(21);
    expect(Object.keys(JSON.parse(payload.answers).ratings).length).toBe(8);
    response.next(surveyResponse);
    f.detectChanges();
    expect(c.isSubmitted).toBeTrue();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Đã nộp lúc');
  });
  it('keeps draft answers on network failure and does not unlock on a failed eligibility request', () => {
    const f = TestBed.createComponent(SurveyStudentComponent);
    f.detectChanges();
    const c = f.componentInstance;
    c.ratings = Object.fromEntries(ids.map((id) => [id, 5]));
    c.suggestions = 'Giữ bản đang nhập';
    surveys.submitSurvey.and.returnValue(throwError(() => ({ status: 500, message: 'offline' })));
    c.submitSurvey();
    expect(c.suggestions).toBe('Giữ bản đang nhập');
    expect(c.isSaving).toBeFalse();
    expect(c.isSubmitted).toBeFalse();
    surveys.getStudentForm.and.returnValue(throwError(() => ({ status: 500 })));
    c.load();
    f.detectChanges();
    expect(c.loadError).toBeTrue();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Không thể tải trạng thái');
  });
  it('reads submitted responses after the window closes without presenting an editable form', () => {
    surveys.getStudentForm.and.returnValue(
      of({ form: surveyForm, response: surveyResponse, can_submit: false, lock_reason: 'Đã nộp' })
    );
    const f = TestBed.createComponent(SurveyStudentComponent);
    f.detectChanges();
    expect(f.componentInstance.suggestions).toBe('Làm rõ rubric');
    f.componentInstance.submitSurvey();
    expect(surveys.submitSurvey).not.toHaveBeenCalled();
  });
  it('keeps legacy feedback readable without inventing answers to the new eight questions', () => {
    const old = {
      ...surveyResponse,
      form_id: null,
      answers: JSON.stringify({
        generalSatisfaction: { sat_gvhd: 5 },
        openFeedback: { skillsLearned: 'Phân tích dữ liệu', suggestions: 'Bổ sung học liệu' },
      }),
    };
    surveys.getStudentForm.and.returnValue(
      of({ form: null, response: old, can_submit: false, lock_reason: 'Đã nộp' })
    );
    const f = TestBed.createComponent(SurveyStudentComponent);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Phản hồi theo phiếu cũ');
    expect((f.nativeElement as HTMLElement).textContent).toContain('Phân tích dữ liệu');
    expect(f.nativeElement.querySelectorAll('fieldset').length).toBe(0);
  });
});
