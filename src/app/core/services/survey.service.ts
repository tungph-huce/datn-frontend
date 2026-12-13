import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import { Observable } from 'rxjs';
export interface SurveyQuestion {
  id: string;
  label: string;
  required: boolean;
}
export interface SurveyForm {
  id: number;
  department_campaign_id: number;
  version: number;
  title: string;
  questions: SurveyQuestion[];
  opens_at: string;
  closes_at: string;
  eligibility_mode: 'COMPLETED_STUDENT' | 'AFTER_CAMPAIGN';
  approved_by: number;
  approved_at: string;
}
export interface SurveyConfiguration {
  versions: SurveyForm[];
  default_questions: SurveyQuestion[];
}
export interface StudentSurveyForm {
  form: SurveyForm | null;
  response: SurveyResponse | null;
  can_submit: boolean;
  lock_reason: string | null;
}
export interface SurveyPublishRequest {
  title: string;
  opens_at: string;
  closes_at: string;
  eligibility_mode: 'COMPLETED_STUDENT' | 'AFTER_CAMPAIGN';
  base_version: number;
  questions: SurveyQuestion[];
}

export interface SurveyRequest {
  student_campaign_id: number;
  survey_type: 'STUDENT_FEEDBACK';
  answers: string; // JSON string representation
  form_id?: number;
}

export interface SurveyResponse {
  id: number;
  student_campaign_id: number;
  survey_type: string;
  answers: string;
  created_at: string;
  form_id?: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class SurveyService {
  constructor(private apiService: ApiService) {}

  getStudentForm(id: number): Observable<StudentSurveyForm> {
    return this.apiService.get(`/base/surveys/student-form?student_campaign_id=${id}`);
  }
  getConfiguration(id: number): Observable<SurveyConfiguration> {
    return this.apiService.get(`/base/surveys/forms?department_campaign_id=${id}`);
  }
  publish(id: number, request: SurveyPublishRequest): Observable<SurveyForm> {
    return this.apiService.post(`/base/surveys/forms/${id}/publish`, request);
  }

  submitSurvey(request: SurveyRequest): Observable<SurveyResponse> {
    return this.apiService.post<SurveyResponse>('/base/surveys', request);
  }

  getSurvey(studentCampaignId: number, surveyType: string): Observable<SurveyResponse> {
    return this.apiService.get<SurveyResponse>(`/base/surveys/${studentCampaignId}/${surveyType}`);
  }

  getSurveysByCampaign(departmentCampaignId: number): Observable<SurveyResponse[]> {
    return this.apiService.get<SurveyResponse[]>(
      `/base/surveys?department_campaign_id=${departmentCampaignId}`
    );
  }
}
