import { SurveyQuestion, SurveyResponse } from '../services/survey.service';

export const SURVEY_RATINGS = [
  { value: 1, label: 'Rất không đồng ý' },
  { value: 2, label: 'Không đồng ý' },
  { value: 3, label: 'Trung lập' },
  { value: 4, label: 'Đồng ý' },
  { value: 5, label: 'Rất đồng ý' },
];
export const LEGACY_SURVEY_RATINGS = [
  { value: 1, label: 'Rất tệ' },
  { value: 2, label: 'Không tốt' },
  { value: 3, label: 'Tạm ổn' },
  { value: 4, label: 'Hài lòng' },
  { value: 5, label: 'Rất tốt' },
];
const RATING_COLORS = ['#3366cc', '#dc3912', '#ff9900', '#109618', '#990099'];
export interface SurveyRatingCount {
  value: number;
  label: string;
  color: string;
  count: number;
  percentage: number;
}

/** SVG giúp giữ màu và nhãn biểu đồ khi in báo cáo. */
export function surveyPieSlices(distribution: SurveyRatingCount[]) {
  const total = distribution.reduce((sum, item) => sum + item.count, 0);
  if (!total) return [];
  let consumed = 0;
  return distribution
    .filter((item) => item.count > 0)
    .map((item) => {
      const start = (consumed / total) * Math.PI * 2;
      consumed += item.count;
      const end = (consumed / total) * Math.PI * 2,
        middle = (start + end) / 2;
      const position = (angle: number, radius: number) => ({
        x: +(128 + radius * Math.cos(angle)).toFixed(3),
        y: +(128 + radius * Math.sin(angle)).toFixed(3),
      });
      const first = position(start, 106),
        last = position(end, 106);
      const full = item.count === total;
      return {
        ...item,
        path: full
          ? 'M 234 128 A 106 106 0 1 1 22 128 A 106 106 0 1 1 234 128 Z'
          : `M 128 128 L ${first.x} ${first.y} A 106 106 0 ${item.count / total > 0.5 ? 1 : 0} 1 ${last.x} ${last.y} Z`,
        labelPosition: full ? { x: 128, y: 128 } : position(middle, 70),
        showLabel: item.percentage >= 5,
      };
    });
}
export const LEGACY_QUESTIONS: SurveyQuestion[] = [
  { id: 'sat_gvhd', label: 'Hướng dẫn từ GVHD (phiếu cũ)', required: false },
  { id: 'sat_dvtt', label: 'Cơ sở vật chất, tài liệu (phiếu cũ)', required: false },
  { id: 'sat_phuhop', label: 'Phù hợp chuyên môn (phiếu cũ)', required: false },
  { id: 'sat_dk', label: 'Điều kiện làm việc, an toàn (phiếu cũ)', required: false },
];
export function surveyAnswers(response: SurveyResponse): any {
  try {
    const parsed = JSON.parse(response.answers);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return {
      ...parsed,
      closAssessment: Array.isArray(parsed.closAssessment)
        ? parsed.closAssessment.filter((item: any) => item && typeof item === 'object')
        : [],
      criteriaList: Array.isArray(parsed.criteriaList)
        ? parsed.criteriaList.filter((item: any) => item && typeof item === 'object')
        : [],
      generalFeedback: typeof parsed.generalFeedback === 'string' ? parsed.generalFeedback : '',
      suggestions: typeof parsed.suggestions === 'string' ? parsed.suggestions : '',
    };
  } catch {
    return {};
  }
}
export function summarizeFeedback(
  responses: SurveyResponse[],
  questions: SurveyQuestion[],
  legacy = false
) {
  let sum = 0,
    total = 0,
    agree = 0;
  const details = questions.map((question) => {
    const values = responses
      .map((response) => {
        const data = surveyAnswers(response);
        return legacy ? data.generalSatisfaction?.[question.id] : data.ratings?.[question.id];
      })
      .filter((value): value is number => Number.isInteger(value) && value >= 1 && value <= 5);
    const questionSum = values.reduce((a, b) => a + b, 0),
      agreement = values.filter((value) => value >= 4).length;
    const distribution = (legacy ? LEGACY_SURVEY_RATINGS : SURVEY_RATINGS).map((option, index) => {
      const count = values.filter((value) => value === option.value).length;
      return {
        ...option,
        color: RATING_COLORS[index],
        count,
        percentage: values.length ? (count / values.length) * 100 : 0,
      };
    });
    sum += questionSum;
    total += values.length;
    agree += agreement;
    return {
      id: question.id,
      text: question.label,
      count: values.length,
      rating: values.length ? +(questionSum / values.length).toFixed(2) : null,
      agreement: values.length ? Math.round((agreement / values.length) * 100) : null,
      distribution,
    };
  });
  return {
    totalResponses: responses.length,
    averageRating: total ? +(sum / total).toFixed(2) : null,
    agreementRate: total ? Math.round((agree / total) * 100) : null,
    details,
  };
}
