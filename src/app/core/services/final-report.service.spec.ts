import { of } from 'rxjs';
import { ApiService } from './api.service';
import { FinalReportService } from './final-report.service';

describe('FinalReportService review API', () => {
  it('uses the protected submission, queue and review endpoints', () => {
    const api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post']);
    api.get.and.returnValue(of([]));
    api.post.and.returnValue(of({}));
    const service = new FinalReportService(api);
    service.getPending().subscribe();
    service.getTeacherReviews().subscribe();
    service.getSubmissions(17).subscribe();
    service.review(22, 'REVISION_REQUIRED', 'Bổ sung kết quả').subscribe();
    expect(api.get.calls.allArgs()).toEqual([
      ['/base/final-reports/pending'],
      ['/base/final-reports/reviews'],
      ['/base/final-reports/submissions?student_campaign_id=17'],
    ]);
    expect(api.post).toHaveBeenCalledOnceWith('/base/final-reports/submissions/22/review', {
      decision: 'REVISION_REQUIRED',
      comment: 'Bổ sung kết quả',
    });
  });
});
