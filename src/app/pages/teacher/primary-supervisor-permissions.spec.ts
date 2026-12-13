import { of } from 'rxjs';
import { RubricEvaluationFormComponent } from './rubric-evaluation/rubric-evaluation-form/rubric-evaluation-form.component';
import { primarySupervisorId, isPrimarySupervisor } from '../../core/utils/supervisor-assignments';

describe('Primary supervisor grading permissions', () => {
  let evaluation: any;
  function form(userId: number): RubricEvaluationFormComponent {
    evaluation = jasmine.createSpyObj('EvaluationService', [
      'studentClos',
      'reports',
      'findEvaluations',
      'getFinalResult',
      'submitEvaluation',
      'lockFinalResultStage',
    ]);
    evaluation.studentClos.and.returnValue(
      of([
        {
          clo_code: 'CLO1',
          alpha_weight: 100,
          m1_weight: 20,
          m2_weight: 30,
          m3_weight: 50,
          rubrics: [],
        },
      ])
    );
    evaluation.reports.and.returnValue(of([]));
    evaluation.findEvaluations.and.returnValue(
      of([
        {
          evaluator_id: 3,
          evaluator_type: 'GVHD',
          stage: 'M1',
          conclusion: 'PASSED',
          scores: [{ clo_code: 'CLO1', score_level: 7.5 }],
        },
      ])
    );
    evaluation.getFinalResult.and.returnValue(of({ m1_score: 7.5, m1_locked: false }));
    evaluation.submitEvaluation.and.returnValue(of({}));
    evaluation.lockFinalResultStage.and.returnValue(of({}));
    const component = new RubricEvaluationFormComponent(
      evaluation,
      { getCurrentUser: () => ({ userId }) } as any,
      { error: () => {}, success: () => {} } as any,
      { getById: () => of({ status: 'ACTIVE' }) } as any,
      {
        student: {
          id: 10,
          campaign_id: 1,
          full_name: 'Sinh viên',
          gvhd_ids: [1, 2, 3],
          primary_gvhd_id: 3,
          datn_info: { datn_status: 'APPROVED' },
        } as any,
        initialStage: 'M1',
        initialTab: 'M1',
        isReviewerMode: false,
      },
      { destroy: () => {} } as any
    );
    component.ngOnInit();
    component.isM1Open = true;
    return component;
  }
  it('shows the primary score to a secondary supervisor and blocks write operations', () => {
    const component = form(1);
    expect(component.criteria[0].selectedScore).toBe(7.5);
    expect(component.canScore).toBeFalse();
    expect(component.isScoringLocked()).toBeTrue();
    component.submitEvaluation();
    component.lockCurrentStage();
    expect(evaluation.submitEvaluation).not.toHaveBeenCalled();
    expect(evaluation.lockFinalResultStage).not.toHaveBeenCalled();
  });
  it('allows the explicit primary to score even when another supervisor has a smaller id', () => {
    const component = form(3);
    expect(component.canScore).toBeTrue();
    expect(component.canSubmit()).toBeTrue();
    component.submitEvaluation();
    expect(evaluation.submitEvaluation).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ evaluator_id: 3, evaluator_type: 'GVHD', stage: 'M1' })
    );
  });
  it('supports single-supervisor legacy records without guessing a primary for ambiguous groups', () => {
    expect(primarySupervisorId({ gvhd_ids: [8] })).toBe(8);
    expect(primarySupervisorId({ gvhd_ids: [1, 2, 3] })).toBeNull();
    expect(isPrimarySupervisor({ gvhd_ids: [1, 2, 3], primary_gvhd_id: 3 }, 1)).toBeFalse();
  });
});
