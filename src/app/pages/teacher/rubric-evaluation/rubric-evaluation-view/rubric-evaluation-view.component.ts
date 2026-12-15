import { Component, Input } from '@angular/core';
import { RubricCriterion } from '../rubric-evaluation.models';

@Component({
  standalone: false,
  selector: 'app-rubric-evaluation-view',
  templateUrl: './rubric-evaluation-view.component.html',
  styleUrls: ['./rubric-evaluation-view.component.scss'],
})
export class RubricEvaluationViewComponent {
  @Input() rows: {
    criterion: RubricCriterion;
    m1?: number | null;
    m2?: number | null;
    m3?: number | null;
    cloScore: number | null;
    contribution: number | null;
  }[] = [];
  @Input() isSummaryLoading = false;
  @Input() courseScore: number | null = null;
  @Input() emptyMessage = '';

  formatSummaryScore(value: number | null | undefined): string {
    if (value === null || value === undefined) return '—';
    const rounded = Math.round(value * 100) / 100;
    return String(rounded);
  }

  formatSummaryContribution(value: number | null | undefined): string {
    return this.formatSummaryScore(value);
  }

  getScoreLevelName(score: number | null | undefined): string {
    if (score === null || score === undefined) return '—';
    return `Mức ${score < 4 ? 0 : score < 5.5 ? 1 : score < 7 ? 2 : score < 8.5 ? 3 : 4}`;
  }
}
