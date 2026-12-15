import { of } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EvaluationService } from '../../core/services/evaluation.service';
import { CouncilScoringFormComponent } from './council-scoring-form/council-scoring-form.component';

describe('Council M2 review management', () => {
  let component: CouncilScoringFormComponent;
  let api: any;
  let toast: any;
  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['get', 'put', 'post']);
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    api.get.and.callFake((path: string) =>
      of(path.includes('/final-result/') ? { m2_score: 7.5, clo_outcomes: [] } : [])
    );
    api.put.and.returnValue(of({ m2_reviewer_id: 2, m2_gvhd_weight: 40, m2_reviewer_weight: 60 }));
    component = new CouncilScoringFormComponent(
      api,
      { getCurrentUser: () => ({ userId: 1 }) } as any,
      toast,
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
  it('clamps typed points to 0–10 even when the bounded model value is unchanged', () => {
    const clo = { point: 10 };
    const input = document.createElement('input');
    input.type = 'number';
    input.value = '11';
    component.setScore(clo, 11, input);
    expect(clo.point).toBe(10);
    expect(input.value).toBe('10');
    component.setScore(clo, -2, input);
    expect(clo.point).toBe(0);
    expect(input.value).toBe('0');
    component.setScore(clo, 8.5, input);
    expect(clo.point).toBe(8.5);
  });
  it('keeps empty points empty and counts a zero score as entered', () => {
    const clo = { point: 7 };
    component.setScore(clo, null);
    expect(clo.point).toBeNull();
    component.clos = [clo, { point: 0 }, { point: 10 }, { point: NaN }];
    expect(component.scoredCloCount).toBe(2);
  });
  it('blocks incomplete, non-finite and out-of-range scores before submitting', () => {
    component.student = { id: 10 };
    for (const point of [null, undefined, NaN, Infinity, -1, 11, '8']) {
      component.clos = [{ clo_code: 'CLO1', point }];
      component.submit();
    }
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Chấm đủ các CLO trong khoảng 0–10.');
  });
  it('submits boundary values and prevents updates after M3 is locked', () => {
    component.student = { id: 10 };
    component.clos = [{ clo_code: 'CLO1', point: 0 }, { clo_code: 'CLO2', point: 10 }];
    api.post.and.returnValue(of({}));
    component.submit();
    expect(api.post).toHaveBeenCalledWith('/base/evaluations', jasmine.objectContaining({
      stage: 'M3', scores: [
        jasmine.objectContaining({ clo_code: 'CLO1', score_level: 0 }),
        jasmine.objectContaining({ clo_code: 'CLO2', score_level: 10 }),
      ],
    }));
    api.post.calls.reset();
    component.result = { m3_locked: true };
    component.submit();
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('Council scoring form display', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CouncilScoringFormComponent],
      providers: [
        { provide: ApiService, useValue: { get: () => of([]) } },
        { provide: AuthService, useValue: { getCurrentUser: () => ({ userId: 1 }) } },
        { provide: ToastService, useValue: { error: () => {}, success: () => {} } },
        { provide: EvaluationService, useValue: {} },
      ],
    }).compileComponents();
  });
  it('shows large aggregate scores including zero, while missing scores show a pending state', () => {
    const fixture = TestBed.createComponent(CouncilScoringFormComponent);
    fixture.detectChanges();
    fixture.componentInstance.student = { id: 10, full_name: 'Sinh viên mẫu', student_code: '123' };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.score-value').length).toBe(0);
    fixture.componentInstance.result = { m3_score: 0, final_hp_score: 10 };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.score-card-m3 .score-value').textContent).toContain('0.0');
    expect(fixture.nativeElement.querySelector('.score-card-course .score-value').textContent).toContain('10.0');
    expect(parseFloat(getComputedStyle(fixture.nativeElement.querySelector('.score-value')).fontSize)).toBeGreaterThanOrEqual(36);
    fixture.destroy();
  });
  it('constrains a score typed into the actual CLO input', async () => {
    const fixture = TestBed.createComponent(CouncilScoringFormComponent);
    fixture.detectChanges();
    fixture.componentInstance.student = { id: 10, full_name: 'Sinh viên mẫu' };
    fixture.componentInstance.clos = [{ clo_code: 'CLO1', point: 10, rubrics: [] }];
    fixture.detectChanges();
    await fixture.whenStable();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.score-input');
    input.value = '11';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(input.value).toBe('10');
    expect(fixture.componentInstance.clos[0].point).toBe(10);
    input.value = '-1';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(input.value).toBe('0');
    expect(fixture.componentInstance.clos[0].point).toBe(0);
    fixture.destroy();
  });
});
