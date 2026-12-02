import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { CampaignService } from '../../../core/services/campaign.service';
import { DepartmentCampaignService } from '../../../core/services/department-campaign.service';
import { DepartmentService } from '../../../core/services/department.service';
import { SurveyService, SurveyForm, SurveyQuestion, SurveyResponse } from '../../../core/services/survey.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { CampaignResponse, DepartmentResponse } from '../../../core/models/base.model';
import { FinalResultService } from '../../../core/services/final-result.service';
import { LEGACY_QUESTIONS, summarizeFeedback, surveyAnswers, surveyPieSlices } from '../../../core/utils/survey-feedback';
import * as XLSX from 'xlsx';

@Component({ selector: 'app-survey-dashboard', templateUrl: './survey-dashboard.component.html', styleUrls: ['./survey-dashboard.component.scss'] })
export class SurveyDashboardComponent implements OnInit {
  isLoading = true; loadError = false; isPublishing = false;
  campaigns: CampaignResponse[] = []; departments: DepartmentResponse[] = [];
  selectedCampaignId: number | null = null; departmentId: number | null = null; departmentCampaignId: number | null = null;
  surveys: SurveyResponse[] = []; studentsList: any[] = []; forms: SurveyForm[] = []; defaultQuestions: SurveyQuestion[] = [];
  selectedVersion: number | 'LEGACY' = 'LEGACY';
  editor = { title: 'Phiếu khảo sát sau học phần ĐATN (ĐATN-10)', opens: '', closes: '',
    mode: 'COMPLETED_STUDENT' as 'COMPLETED_STUDENT' | 'AFTER_CAMPAIGN', baseVersion: 0, questions: [] as SurveyQuestion[] };
  private requestNumber = 0;
  private readonly percentageFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
  constructor(private campaignsApi: CampaignService, private departmentsApi: DepartmentService,
    private deptCampaigns: DepartmentCampaignService, private surveyService: SurveyService,
    private results: FinalResultService, private auth: AuthService, private toast: ToastService) {}
  ngOnInit(): void {
    const id = this.auth.getCurrentUser()?.departmentId;
    if (!id) { this.isLoading = false; this.loadError = true; return; }
    forkJoin({ campaigns: this.campaignsApi.getCampaignOptions(), department: this.departmentsApi.getById(id), children: this.departmentsApi.getChildren(id) })
      .subscribe({ next: data => {
        this.campaigns = data.campaigns as CampaignResponse[]; this.departments = [data.department, ...data.children];
        this.departmentId = data.children[0]?.id || id; this.selectedCampaignId = this.campaigns[0]?.id || null;
        this.onCampaignChange();
      }, error: () => { this.isLoading = false; this.loadError = true; } });
  }
  onCampaignChange(): void {
    if (this.isPublishing) return;
    const request = ++this.requestNumber;
    this.departmentCampaignId = null; this.loadError = false; this.surveys = []; this.forms = [];
    if (!this.selectedCampaignId || !this.departmentId) { this.isLoading = false; return; }
    this.isLoading = true;
    this.deptCampaigns.findOrCreate(Number(this.selectedCampaignId), Number(this.departmentId)).subscribe({ next: dc => {
      if (request !== this.requestNumber) return;
      forkJoin({ configuration: this.surveyService.getConfiguration(dc.id), surveys: this.surveyService.getSurveysByCampaign(dc.id),
        students: this.results.getFinalResultsByCampaign(dc.id) }).subscribe({ next: data => {
        if (request !== this.requestNumber) return;
        this.departmentCampaignId = dc.id; this.forms = data.configuration.versions; this.defaultQuestions = data.configuration.default_questions;
        this.surveys = data.surveys; this.studentsList = data.students;
        this.selectedVersion = this.forms[0]?.id || 'LEGACY'; this.prepareEditor(); this.isLoading = false;
      }, error: () => { if (request === this.requestNumber) { this.loadError = true; this.isLoading = false; } } });
    }, error: () => { if (request === this.requestNumber) { this.loadError = true; this.isLoading = false; } } });
  }
  prepareEditor(): void {
    const current = this.forms[0];
    this.editor = { title: current?.title || 'Phiếu khảo sát sau học phần ĐATN (ĐATN-10)', opens: current?.opens_at.replace(' ', 'T') || '',
      closes: current?.closes_at.replace(' ', 'T') || '', mode: current?.eligibility_mode || 'COMPLETED_STUDENT', baseVersion: current?.version || 0,
      questions: (current?.questions || this.defaultQuestions).map(q => ({ ...q })) };
  }
  isCore(question: SurveyQuestion): boolean { return this.defaultQuestions.some(q => q.id === question.id); }
  addQuestion(): void { this.editor.questions.push({ id: 'EXTRA_' + Date.now(), label: '', required: false }); }
  removeQuestion(index: number): void { if (!this.isCore(this.editor.questions[index])) this.editor.questions.splice(index, 1); }
  publish(): void {
    if (!this.departmentCampaignId || this.isPublishing || this.isLoading || this.loadError) return;
    if (!this.editor.title.trim() || !this.editor.opens || !this.editor.closes || this.editor.questions.some(q => !q.label.trim())) {
      this.toast.error('Điền tên phiếu, thời gian mở/đóng và nội dung các câu hỏi.'); return;
    }
    const toApi = (value: string) => value.replace('T', ' ') + (value.length === 16 ? ':00' : '');
    this.isPublishing = true;
    this.surveyService.publish(this.departmentCampaignId, { title: this.editor.title, opens_at: toApi(this.editor.opens), closes_at: toApi(this.editor.closes),
      eligibility_mode: this.editor.mode, base_version: this.editor.baseVersion, questions: this.editor.questions.map(q => ({ ...q })) }).subscribe({ next: form => {
      this.forms = [form, ...this.forms]; this.selectedVersion = form.id; this.prepareEditor(); this.isPublishing = false;
      this.toast.success('Đã phê duyệt và phát hành phiên bản khảo sát mới.');
    }, error: error => { this.isPublishing = false; this.toast.error(error.message || 'Không thể phát hành khảo sát.'); } });
  }
  get selectedForm(): SurveyForm | null { return this.forms.find(f => f.id === this.selectedVersion) || null; }
  get selectedSurveys(): SurveyResponse[] { return this.surveys.filter(s => s.survey_type === 'STUDENT_FEEDBACK'
    && (this.selectedVersion === 'LEGACY' ? !s.form_id : s.form_id === this.selectedVersion)); }
  get questions(): SurveyQuestion[] { return this.selectedForm?.questions || LEGACY_QUESTIONS; }
  get studentStats() { return summarizeFeedback(this.selectedSurveys, this.questions, this.selectedVersion === 'LEGACY'); }
  get questionCharts() { return this.studentStats.details.map(item => ({ ...item, slices: surveyPieSlices(item.distribution) })); }
  percentage(value: number): string { return this.percentageFormatter.format(value) + '%'; }
  trackQuestion(_index: number, item: { id: string }): string { return item.id; }
  get ratingCaption(): string { return this.selectedVersion === 'LEGACY' ? 'Mức hài lòng trung bình (phiếu cũ, 1–5)' : 'Mức đồng ý trung bình (1–5)'; }
  get positiveCaption(): string { return this.selectedVersion === 'LEGACY' ? 'Câu trả lời mức 4–5 (phiếu cũ)' : 'Câu trả lời đồng ý/rất đồng ý'; }
  get companySurveys(): SurveyResponse[] { return this.surveys.filter(s => s.survey_type === 'COMPANY_FEEDBACK'); }
  get supplementaryRows() { return this.companySurveys.map(response => {
    const student = this.studentsList.find(s => s.student_campaign_id === response.student_campaign_id), answers = surveyAnswers(response);
    return { id: response.id, student: student ? `${student.full_name} (${student.student_code})` : 'Sinh viên trong đợt',
      submitted: response.created_at, comment: answers.generalFeedback || '', criteria: (answers.criteriaList || []).map((c: any) => ({
        title: c.title || c.text || 'Tiêu chí ' + c.id, level: c.level ?? 'Chưa trả lời' })) };
  }); }
  get legacyCount(): number { return this.surveys.filter(s => s.survey_type === 'STUDENT_FEEDBACK' && !s.form_id).length; }
  get feedbackRows() { return this.selectedSurveys.map(response => ({ id: response.id, submitted: response.created_at,
    suggestions: this.selectedVersion === 'LEGACY' ? surveyAnswers(response).openFeedback?.suggestions : surveyAnswers(response).suggestions })); }
  exportRows(): Record<string, any>[] {
    return this.selectedSurveys.map((response, index) => {
      const answers = surveyAnswers(response), student = this.studentsList.find(s => s.student_campaign_id === response.student_campaign_id);
      const row: Record<string, any> = { STT: index + 1, 'Mã SV': student?.student_code || '', 'Họ tên': student?.full_name || '',
        'Phiên bản': this.selectedForm?.version || 'Phiếu cũ', 'Tên phiếu': this.selectedForm?.title || 'Phiếu cũ', 'Thời gian nộp': response.created_at };
      for (const question of this.questions) row[question.id + ' — ' + question.label] = this.selectedVersion === 'LEGACY'
        ? answers.generalSatisfaction?.[question.id] ?? '' : answers.ratings?.[question.id] ?? '';
      row['Góp ý/đề xuất cải tiến'] = this.selectedVersion === 'LEGACY' ? answers.openFeedback?.suggestions || '' : answers.suggestions || '';
      if (this.selectedVersion === 'LEGACY') {
        row['Kỹ năng học được'] = answers.openFeedback?.skillsLearned || ''; row['Khó khăn gặp phải'] = answers.openFeedback?.difficulties || '';
        for (const clo of answers.closAssessment || []) { row['Tự đánh giá ' + clo.id + ' (phiếu cũ, mức 0–4)'] = clo.level ?? ''; row['Minh chứng ' + clo.id] = clo.evidence || ''; }
      }
      return row;
    });
  }
  exportExcel(): void {
    if (this.isLoading || this.loadError || !this.departmentCampaignId) return;
    const stats = this.studentStats, wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { 'Nội dung': 'Phiên bản', 'Giá trị': this.selectedForm?.version || 'Phiếu cũ' },
      { 'Nội dung': 'Tổng phản hồi', 'Giá trị': stats.totalResponses },
      { 'Nội dung': this.ratingCaption, 'Giá trị': stats.averageRating ?? '' },
      { 'Nội dung': this.positiveCaption + ' (%)', 'Giá trị': stats.agreementRate ?? '' },
      { 'Nội dung': 'Mục đích', 'Giá trị': 'Phản hồi cải tiến học phần, lưu riêng với điểm CLO theo Rubric.' }
    ]), 'Tổng quan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stats.details.map(q => ({ 'Câu hỏi': q.text, 'Số câu trả lời': q.count,
      'Trung bình (1–5)': q.rating ?? '', [this.positiveCaption + ' (%)']: q.agreement ?? '' }))), 'Tổng hợp câu hỏi');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.exportRows()), 'Phản hồi sinh viên');
    if (this.companySurveys.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.companySurveys.map(response => ({
      'Hồ sơ SV': response.student_campaign_id, 'Thời gian nộp': response.created_at, 'Nhận xét bổ sung': surveyAnswers(response).generalFeedback || '',
      ...Object.fromEntries((surveyAnswers(response).criteriaList || []).map((c: any) => ['Tiêu chí ' + c.id + ' (mức 0–4)', c.level ?? '']))
    }))), 'Phản hồi bổ sung');
    XLSX.writeFile(wb, `KhaoSat_DATN10_${this.departmentCampaignId}_${this.selectedForm?.version || 'cu'}.xlsx`);
  }
  printReport(): void { window.print(); }
}
