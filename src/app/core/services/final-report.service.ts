import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import { Observable } from 'rxjs';
import { FinalReportRequest } from '../models/request.model';
import {
  FinalReportResponse,
  ReportReviewRow,
  ReportSubmissionResponse,
} from '../models/base.model';

@Injectable({
  providedIn: 'root',
})
export class FinalReportService {
  constructor(private apiService: ApiService) {}

  getPending(): Observable<ReportReviewRow[]> {
    return this.apiService.get<ReportReviewRow[]>('/base/final-reports/pending');
  }
  getTeacherReviews(): Observable<ReportReviewRow[]> {
    return this.apiService.get<ReportReviewRow[]>('/base/final-reports/reviews');
  }
  getSubmissions(studentId: number): Observable<ReportSubmissionResponse[]> {
    return this.apiService.get<ReportSubmissionResponse[]>(
      `/base/final-reports/submissions?student_campaign_id=${studentId}`
    );
  }
  review(
    id: number,
    decision: 'APPROVED' | 'REVISION_REQUIRED',
    comment: string
  ): Observable<ReportSubmissionResponse> {
    return this.apiService.post<ReportSubmissionResponse>(
      `/base/final-reports/submissions/${id}/review`,
      { decision, comment }
    );
  }

  submitFinalReports(request: FinalReportRequest): Observable<FinalReportResponse[]> {
    return this.apiService.post<FinalReportResponse[]>('/base/final-reports', request);
  }

  getFinalReports(studentCampaignId: number): Observable<FinalReportResponse[]> {
    return this.apiService.get<FinalReportResponse[]>(
      `/base/final-reports?student_campaign_id=${studentCampaignId}`
    );
  }

  deleteFinalReport(id: number): Observable<any> {
    return this.apiService.delete<any>(`/base/final-reports/${id}`);
  }
}
