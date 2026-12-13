import { of } from 'rxjs';
import { CouncilScoringFormComponent } from './council-scoring-form/council-scoring-form.component';

describe('Council M2 review management', () => {
  let component: CouncilScoringFormComponent;
  let api: any;
  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['get', 'put']);
    api.get.and.callFake((path: string) =>
      of(path.includes('/final-result/') ? { m2_score: 7.5, clo_outcomes: [] } : [])
    );
    api.put.and.returnValue(of({ m2_reviewer_id: 2, m2_gvhd_weight: 40, m2_reviewer_weight: 60 }));
    component = new CouncilScoringFormComponent(
      api,
      { getCurrentUser: () => ({ userId: 1 }) } as any,
      { success: () => {}, error: () => {} } as any,
      {} as any
    );
    component.council = { id: 5, members: [{ user_id: 1, role: 'PRESIDENT' }] };
    component.assessmentStage = 'M2';
  });
  it('loads moderation for M2 and saves an explicit reviewer assignment', () => {
    component.select({ id: 10 });
    expect(api.get).toHaveBeenCalledWith('/base/evaluations/moderation/10?stage=M2');
    expect(api.get).toHaveBeenCalledWith('/base/m2-reviews/10/candidates');
    component.reviewerId = 2;
    component.gvhdWeight = 40;
    component.reviewerWeight = 60;
    component.assignReviewer();
    expect(api.put).toHaveBeenCalledWith('/base/m2-reviews/10/assignment', {
      reviewer_id: 2,
      gvhd_weight: 40,
      reviewer_weight: 60,
    });
  });
  it('blocks zero reviewer contribution and incorrect totals', () => {
    component.student = { id: 10 };
    component.reviewerId = 2;
    component.gvhdWeight = 100;
    component.reviewerWeight = 0;
    expect(component.validM2Weights).toBeFalse();
    component.assignReviewer();
    expect(api.put).not.toHaveBeenCalled();
    component.gvhdWeight = 60;
    component.reviewerWeight = 60;
    expect(component.validM2Weights).toBeFalse();
  });
});
