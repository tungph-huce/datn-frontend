import { of, Subject } from 'rxjs';
import { RubricEvaluationComponent } from './rubric-evaluation.component';
import { RubricEvaluationFormComponent } from './rubric-evaluation-form/rubric-evaluation-form.component';

describe('M2 reviewer scoring', () => {
  let component: RubricEvaluationFormComponent;
  let list: RubricEvaluationComponent;
  let evaluation: any;
  let students: any;
  let toast: any;
  let modalService: any;
  let modalRef: any;
  let afterClose: Subject<any>;
  const student: any = {
    id: 10,
    campaign_id: 20,
    department_id: 30,
    student_code: '123468',
    full_name: 'Sinh viên',
    status: 'M1_EVALUATED',
    m2_reviewer_id: 2,
    datn_info: { datn_status: 'APPROVED' },
  };
  beforeEach(() => {
    const clo = {
      clo_code: 'CLO1',
      description: 'Chuẩn đầu ra',
      alpha_weight: 100,
      m1_weight: 20,
      m2_weight: 30,
      m3_weight: 50,
      rubrics: [],
    };
    evaluation = jasmine.createSpyObj('EvaluationService', [
      'myReviewStudents',
      'studentClos',
      'findEvaluations',
      'findEvaluationsByStudents',
      'getFinalResult',
      'reports',
      'submitEvaluation',
      'lockFinalResultStage',
      'downloadEvidence',
    ]);
    evaluation.myReviewStudents.and.returnValue(of([student]));
    evaluation.studentClos.and.returnValue(of([clo]));
    evaluation.findEvaluations.and.returnValue(
      of([
        {
          stage: 'M2',
          evaluator_id: 1,
          evaluator_type: 'GVHD',
          conclusion: 'PASSED',
          scores: [{ clo_code: 'CLO1', score_level: 5 }],
        },
        {
          stage: 'M2',
          evaluator_id: 2,
          evaluator_type: 'REVIEWER',
          conclusion: 'PASSED',
          scores: [{ clo_code: 'CLO1', score_level: 8 }],
        },
      ])
    );
    evaluation.findEvaluationsByStudents.and.returnValue(of([]));
    evaluation.getFinalResult.and.returnValue(of({ m1_locked: true, m2_locked: false }));
    evaluation.reports.and.returnValue(of([]));
    evaluation.submitEvaluation.and.returnValue(of({}));
    evaluation.lockFinalResultStage.and.returnValue(of({}));
    students = jasmine.createSpyObj('StudentCampaignService', ['getMyGuidedStudents']);
    students.getMyGuidedStudents.and.returnValue(of([]));
    toast = jasmine.createSpyObj('ToastService', ['error', 'success']);
    const campaigns: any = {
      getCampaignOptions: () => of([]),
      getById: () => of({ status: 'ACTIVE' }),
    };
    const route: any = { snapshot: { data: { reviewer: true } }, queryParams: of({}) };
    afterClose = new Subject<any>();
    modalRef = jasmine.createSpyObj('NzModalRef', ['destroy'], { afterClose });
    modalService = jasmine.createSpyObj('NzModalService', ['create']);
    modalService.create.and.returnValue(modalRef);
    list = new RubricEvaluationComponent(
      students,
      evaluation,
      { getCurrentUser: () => ({ userId: 2 }) } as any,
      toast,
      campaigns,
      route,
      modalService,
      {} as any
    );
    component = new RubricEvaluationFormComponent(
      evaluation,
      { getCurrentUser: () => ({ userId: 2 }) } as any,
      toast,
      campaigns,
      { student: { ...student }, isReviewerMode: true, initialStage: 'M2', initialTab: 'M2' },
      modalRef
    );
  });
  function openReviewer() {
    list.ngOnInit();
    component.ngOnInit();
    component.isM2Open = true;
  }
  it('uses the assigned reviewer list and cannot switch to M1', () => {
    list.ngOnInit();
    expect(evaluation.myReviewStudents).toHaveBeenCalled();
    expect(students.getMyGuidedStudents).not.toHaveBeenCalled();
    expect(list.initialStage).toBe('M2');
    component.selectedStudent = { ...student };
    component.ngOnInit();
    component.onStageChange('M1');
    expect(component.selectedStage).toBe('M2');
  });
  it('opens an injected grading modal and refreshes list status once on successful close', () => {
    list.ngOnInit();
    const initialLoads = evaluation.findEvaluationsByStudents.calls.count();
    list.selectStudent({ ...student });
    const options = modalService.create.calls.mostRecent().args[0];
    expect(options.nzContent).toBe(RubricEvaluationFormComponent);
    expect(options.nzData).toEqual(
      jasmine.objectContaining({
        isReviewerMode: true,
        initialStage: 'M2',
        student: jasmine.objectContaining({ id: 10 }),
      })
    );
    expect(options.nzFooter).toBeNull();
    afterClose.next({ Success: true });
    afterClose.complete();
    expect(evaluation.findEvaluationsByStudents.calls.count()).toBe(initialLoads + 1);
  });
  it('does not refresh the list when the grading modal closes without changes', () => {
    list.ngOnInit();
    const initialLoads = evaluation.findEvaluationsByStudents.calls.count();
    list.selectStudent({ ...student });
    afterClose.next(undefined);
    afterClose.complete();
    expect(evaluation.findEvaluationsByStudents.calls.count()).toBe(initialLoads);
  });

  it('restores only the reviewer own sheet and sends REVIEWER with M2', () => {
    openReviewer();
    expect(component.criteria[0].selectedScore).toBe(8);
    component.criteria[0].selectedScore = 7.5;
    component.submitEvaluation();
    expect(evaluation.submitEvaluation).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({
        student_campaign_id: 10,
        evaluator_id: 2,
        evaluator_type: 'REVIEWER',
        stage: 'M2',
        scores: [jasmine.objectContaining({ clo_code: 'CLO1', score_level: 7.5 })],
      })
    );
  });
  it('requires an assigned reviewer and a locked M1 before submission', () => {
    openReviewer();
    expect(component.canSubmit()).toBeTrue();
    component.selectedStudent = { ...student, m2_reviewer_id: undefined };
    expect(component.canSubmit()).toBeFalse();
    component.selectedStudent = { ...student };
    component.finalResult.m1_locked = false;
    expect(component.canSubmit()).toBeFalse();
  });
  it('locks with the current reviewer role and respects the shared M2 lock', () => {
    openReviewer();
    component.lockCurrentStage();
    expect(evaluation.lockFinalResultStage).toHaveBeenCalledOnceWith(10, 'M2', 'REVIEWER');
    component.finalResult = { m1_locked: true, m2_locked: true, m2_gvhd_locked: true };
    expect(component.isScoringLocked()).toBeTrue();
    expect(component.canSubmit()).toBeFalse();
  });
  it('uses the API aggregate instead of publishing the current sheet as the course score', () => {
    openReviewer();
    expect(component.getSummaryHpScore()).toBeNull();
    component.finalResult = {
      final_hp_score: 7.2,
      clo_outcomes: [{ code: 'CLO1', score: 7.2, rawScore: 7.24 }],
    };
    expect(component.getSummaryRows()[0].cloScore).toBe(7.2);
    expect(component.getSummaryHpScore()).toBe(7.2);
    expect(component.m2Score('CLO1', 'GVHD')).toBe(5);
    expect(component.m2Score('CLO1', 'REVIEWER')).toBe(8);
  });
  it('does not send file requests to links outside the protected upload store', () => {
    component.downloadReport({
      file_url: 'https://example.com/report.pdf',
      file_name: 'report.pdf',
    });
    expect(evaluation.downloadEvidence).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
