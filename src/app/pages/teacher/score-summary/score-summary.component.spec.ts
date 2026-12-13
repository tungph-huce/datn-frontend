import { ScoreSummaryComponent } from './score-summary.component';

describe('M2 score export aggregates', () => {
  const component = new ScoreSummaryComponent(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any
  );
  const clo = { clo_code: 'CLO1', gvhd_beta: 100 };
  it('exports both marks and the moderated API score for M2', () => {
    const detail = {
      evaluations: [
        { stage: 'M2', evaluator_type: 'GVHD', scores: [{ clo_code: 'CLO1', score_level: 6 }] },
        {
          stage: 'M2',
          evaluator_type: 'REVIEWER',
          scores: [{ clo_code: 'CLO1', score_level: 8.1 }],
        },
      ],
      finalResult: { clo_outcomes: [{ code: 'CLO1', m2: 7.5 }] },
    };
    expect((component as any).getStageData(detail, clo, 'M2')).toEqual(
      jasmine.objectContaining({ gvhdScore: 6, reviewerScore: 8.1, stageAverage: 7.5 })
    );
  });
  it('keeps the aggregate empty while the reviewer sheet is missing', () => {
    const detail = {
      evaluations: [
        { stage: 'M2', evaluator_type: 'GVHD', scores: [{ clo_code: 'CLO1', score_level: 8 }] },
      ],
      finalResult: { clo_outcomes: [{ code: 'CLO1', m2: null }] },
    };
    expect((component as any).getStageData(detail, clo, 'M2').stageAverage).toBeNull();
  });
});
