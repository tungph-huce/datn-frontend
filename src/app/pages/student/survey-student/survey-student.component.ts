import { Component, OnInit } from '@angular/core';
import { SurveyService, StudentSurveyForm } from '../../../core/services/survey.service';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  LEGACY_QUESTIONS,
  SURVEY_RATINGS,
  surveyAnswers,
} from '../../../core/utils/survey-feedback';

@Component({
  standalone: false,
  selector: 'app-survey-student',
  templateUrl: './survey-student.component.html',
  styleUrls: ['./survey-student.component.scss'],
})
export class SurveyStudentComponent implements OnInit {
  isLoading = true;
  isSaving = false;
  loadError = false;
  isUnassigned = false;
  studentCampaignId: number | null = null;
  state: StudentSurveyForm | null = null;
  ratings: Record<string, number | null> = {};
  suggestions = '';
  ratingLabels = SURVEY_RATINGS;
  legacyDetails: { label: string; value: any }[] = [];
  constructor(
    private surveys: SurveyService,
    private students: StudentCampaignService,
    private toast: ToastService
  ) {}
  ngOnInit(): void {
    this.load();
  }
  get isSubmitted(): boolean {
    return !!this.state?.response;
  }
  get completed(): number {
    return (this.state?.form?.questions || []).filter(
      (q) =>
        q.required &&
        Number.isInteger(this.ratings[q.id]) &&
        this.ratings[q.id]! >= 1 &&
        this.ratings[q.id]! <= 5
    ).length;
  }
  get required(): number {
    return this.state?.form?.questions.filter((q) => q.required).length || 0;
  }
  get isFormValid(): boolean {
    return !!this.state?.form && this.completed === this.required;
  }
  load(): void {
    if (this.isSaving) return;
    this.isLoading = true;
    this.loadError = false;
    this.students.getMyCampaigns().subscribe({
      next: (value) => {
        const campaigns = Array.isArray(value) ? value : value?.payload || value?.data || [];
        if (!campaigns.length) {
          this.isUnassigned = true;
          this.isLoading = false;
          return;
        }
        this.studentCampaignId = campaigns[0].id;
        this.surveys.getStudentForm(this.studentCampaignId!).subscribe({
          next: (state) => {
            this.state = state;
            this.ratings = {};
            this.suggestions = '';
            this.legacyDetails = [];
            if (state.response) {
              const answers = surveyAnswers(state.response);
              this.ratings = answers.ratings || {};
              this.suggestions = answers.suggestions || '';
              if (!state.response.form_id) {
                this.legacyDetails = LEGACY_QUESTIONS.map((q) => ({
                  label: q.label,
                  value: answers.generalSatisfaction?.[q.id] ?? 'Chưa trả lời',
                }));
                for (const clo of answers.closAssessment || [])
                  this.legacyDetails.push({
                    label: clo.title || clo.id,
                    value: clo.level ?? 'Chưa trả lời',
                  });
                for (const [key, label] of [
                  ['skillsLearned', 'Kỹ năng học được'],
                  ['difficulties', 'Khó khăn gặp phải'],
                ]) {
                  if (answers.openFeedback?.[key])
                    this.legacyDetails.push({ label, value: answers.openFeedback[key] });
                }
                this.suggestions = answers.openFeedback?.suggestions || '';
              }
            }
            this.isLoading = false;
          },
          error: () => {
            this.loadError = true;
            this.isLoading = false;
          },
        });
      },
      error: () => {
        this.loadError = true;
        this.isLoading = false;
      },
    });
  }
  submitSurvey(): void {
    if (
      this.loadError ||
      this.isLoading ||
      !this.studentCampaignId ||
      !this.state?.can_submit ||
      !this.state.form ||
      this.isSaving ||
      this.isSubmitted
    )
      return;
    if (!this.isFormValid || this.suggestions.length > 5000) {
      this.toast.error('Vui lòng trả lời đủ câu hỏi bắt buộc; góp ý tối đa 5000 ký tự.');
      return;
    }
    this.isSaving = true;
    this.surveys
      .submitSurvey({
        student_campaign_id: this.studentCampaignId,
        survey_type: 'STUDENT_FEEDBACK',
        form_id: this.state.form.id,
        answers: JSON.stringify({ ratings: this.ratings, suggestions: this.suggestions }),
      })
      .subscribe({
        next: (response) => {
          this.state = {
            ...this.state!,
            response,
            can_submit: false,
            lock_reason: 'Bạn đã nộp khảo sát.',
          };
          this.isSaving = false;
          this.toast.success('Đã gửi phản hồi sau học phần. Cảm ơn bạn đã góp ý.');
        },
        error: (error) => {
          this.isSaving = false;
          this.toast.error(error.message || 'Không thể nộp khảo sát.');
          if (error.status === 409) this.load();
        },
      });
  }
}
