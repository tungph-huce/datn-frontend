import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import {
  SurveyService,
  SurveyForm,
  SurveyQuestion,
} from '../../../../core/services/survey.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  standalone: false,
  selector: 'app-survey-dashboard-form',
  templateUrl: './survey-dashboard-form.component.html',
  styleUrls: ['./survey-dashboard-form.component.scss'],
})
export class SurveyDashboardFormComponent implements OnChanges {
  @Input() departmentCampaignId: number | null = null;
  @Input() forms: SurveyForm[] = [];
  @Input() defaultQuestions: SurveyQuestion[] = [];
  @Output() published = new EventEmitter<SurveyForm>();
  @Output() publishingChange = new EventEmitter<boolean>();
  isPublishing = false;
  editor = {
    title: 'Phiếu khảo sát sau học phần ĐATN (ĐATN-10)',
    opens: '',
    closes: '',
    mode: 'COMPLETED_STUDENT' as 'COMPLETED_STUDENT' | 'AFTER_CAMPAIGN',
    baseVersion: 0,
    questions: [] as SurveyQuestion[],
  };
  constructor(
    private surveyService: SurveyService,
    private toast: ToastService
  ) {}
  ngOnChanges(): void {
    this.prepareEditor();
  }

  prepareEditor(): void {
    const current = this.forms[0];
    this.editor = {
      title: current?.title || 'Phiếu khảo sát sau học phần ĐATN (ĐATN-10)',
      opens: current?.opens_at.replace(' ', 'T') || '',
      closes: current?.closes_at.replace(' ', 'T') || '',
      mode: current?.eligibility_mode || 'COMPLETED_STUDENT',
      baseVersion: current?.version || 0,
      questions: (current?.questions || this.defaultQuestions).map((q) => ({ ...q })),
    };
  }

  isCore(question: SurveyQuestion): boolean {
    return this.defaultQuestions.some((q) => q.id === question.id);
  }

  addQuestion(): void {
    this.editor.questions.push({ id: 'EXTRA_' + Date.now(), label: '', required: false });
  }

  removeQuestion(index: number): void {
    if (!this.isCore(this.editor.questions[index])) this.editor.questions.splice(index, 1);
  }

  publish(): void {
    if (!this.departmentCampaignId || this.isPublishing) return;
    if (
      !this.editor.title.trim() ||
      !this.editor.opens ||
      !this.editor.closes ||
      this.editor.questions.some((q) => !q.label.trim())
    ) {
      this.toast.error('Điền tên phiếu, thời gian mở/đóng và nội dung các câu hỏi.');
      return;
    }
    const toApi = (value: string) => value.replace('T', ' ') + (value.length === 16 ? ':00' : '');
    this.isPublishing = true;
    this.publishingChange.emit(true);
    this.surveyService
      .publish(this.departmentCampaignId, {
        title: this.editor.title,
        opens_at: toApi(this.editor.opens),
        closes_at: toApi(this.editor.closes),
        eligibility_mode: this.editor.mode,
        base_version: this.editor.baseVersion,
        questions: this.editor.questions.map((q) => ({ ...q })),
      })
      .subscribe({
        next: (form) => {
          this.isPublishing = false;
          this.publishingChange.emit(false);
          this.published.emit(form);
          this.toast.success('Đã phê duyệt và phát hành phiên bản khảo sát mới.');
        },
        error: (error) => {
          this.isPublishing = false;
          this.publishingChange.emit(false);
          this.toast.error(error.message || 'Không thể phát hành khảo sát.');
        },
      });
  }
}
