import { summarizeFeedback, surveyAnswers, surveyPieSlices } from './survey-feedback';
import { SurveyResponse } from '../services/survey.service';

describe('Survey response aggregation', () => {
  const response = (rating: any): SurveyResponse => ({
    id: 1,
    student_campaign_id: 1,
    survey_type: 'STUDENT_FEEDBACK',
    form_id: 21,
    created_at: '',
    answers: JSON.stringify({ ratings: { RUBRIC: rating } }),
  });
  const questions = [
    { id: 'RUBRIC', label: 'Rubric dễ hiểu', required: true },
    { id: 'DEFENSE', label: 'Bảo vệ công bằng', required: true },
  ];
  it('counts agreement from valid survey ratings and leaves missing answers without a numeric score', () => {
    const stats = summarizeFeedback(
      [response(5), response(3), response('5'), response(0)],
      questions
    );
    expect(stats.averageRating).toBe(4);
    expect(stats.agreementRate).toBe(50);
    expect(stats.details[0].count).toBe(2);
    expect(stats.details[1].rating).toBeNull();
    expect(stats.details[1].agreement).toBeNull();
  });
  it('keeps old satisfaction keys separate from the new questionnaire', () => {
    const old = {
      ...response(5),
      form_id: null,
      answers: '{"generalSatisfaction":{"sat_gvhd":5}}',
    };
    expect(summarizeFeedback([old], questions).averageRating).toBeNull();
    expect(
      summarizeFeedback([old], [{ id: 'sat_gvhd', label: 'Phiếu cũ', required: false }], true)
        .averageRating
    ).toBe(5);
  });
  it('tolerates malformed legacy arrays without losing the remaining survey report', () => {
    const old = {
      ...response(5),
      answers: '{"criteriaList":{},"closAssessment":"invalid","generalFeedback":{"bad":true}}',
    };
    expect(surveyAnswers(old).criteriaList).toEqual([]);
    expect(surveyAnswers(old).closAssessment).toEqual([]);
    expect(surveyAnswers(old).generalFeedback).toBe('');
    expect(summarizeFeedback([old], questions).averageRating).toBeNull();
  });
  it('calculates each pie from valid answers to that question and includes unselected rating levels', () => {
    const stats = summarizeFeedback(
      [response(5), response(3), response(3), response(null), response('5'), response(6)],
      questions
    );
    const question = stats.details[0];
    expect(question.count).toBe(3);
    expect(question.distribution.map((item) => item.count)).toEqual([0, 0, 2, 0, 1]);
    expect(question.distribution[2].percentage).toBeCloseTo(200 / 3, 8);
    expect(question.distribution.reduce((sum, item) => sum + item.percentage, 0)).toBeCloseTo(
      100,
      8
    );
    const slices = surveyPieSlices(question.distribution);
    expect(slices.length).toBe(2);
    expect(
      slices.every((slice) => !slice.path.includes('NaN') && slice.path.endsWith(' Z'))
    ).toBeTrue();
    expect(
      stats.details[1].distribution.every((item) => item.count === 0 && item.percentage === 0)
    ).toBeTrue();
    expect(surveyPieSlices(stats.details[1].distribution)).toEqual([]);
  });
  it('renders a complete circle and centered percentage when everyone chooses the same rating', () => {
    const stats = summarizeFeedback([response(4), response(4)], questions);
    const slices = surveyPieSlices(stats.details[0].distribution);
    expect(slices.length).toBe(1);
    expect(slices[0].percentage).toBe(100);
    expect(slices[0].path.match(/A 106 106/g)?.length).toBe(2);
    expect(slices[0].labelPosition).toEqual({ x: 128, y: 128 });
    expect(slices[0].showLabel).toBeTrue();
  });
});
