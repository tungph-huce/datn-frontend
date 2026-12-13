import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { of, Subject } from 'rxjs';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { CampaignResponse } from '../../../../core/models/base.model';
import {
  CampaignService,
  CampaignTimelinePreviewResponse,
} from '../../../../core/services/campaign.service';
import { EvaluationService } from '../../../../core/services/evaluation.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ModalContentComponent } from '../../../../shared/components/modal-content/modal-content.component';
import {
  CampaignManagementFormComponent,
  CampaignFormData,
} from './campaign-management-form.component';

describe('CampaignManagementFormComponent', () => {
  let component: CampaignManagementFormComponent;
  let fixture: ComponentFixture<CampaignManagementFormComponent>;
  let campaigns: jasmine.SpyObj<CampaignService>;
  let toast: jasmine.SpyObj<ToastService>;
  let modalData: CampaignFormData;
  let modalRef: jasmine.SpyObj<NzModalRef>;
  const timeline: CampaignTimelinePreviewResponse = {
    week_count: 10,
    start_date: '2026-08-01T00:00:00',
    end_date: '2026-10-09T23:59:59',
    m1_start_date: '2026-08-08T00:00:00',
    m1_deadline: '2026-08-21T23:59:59',
    m2_start_date: '2026-09-19T00:00:00',
    m2_deadline: '2026-10-02T23:59:59',
    m3_start_date: '2026-10-03T00:00:00',
    m3_deadline: '2026-10-16T23:59:59',
    grade_deadline: '2026-10-16T23:59:59',
  };

  beforeEach(async () => {
    modalData = { id: null, isCreated: true };
    modalRef = jasmine.createSpyObj('NzModalRef', ['destroy']);
    campaigns = jasmine.createSpyObj('CampaignService', [
      'getCampaigns',
      'getById',
      'previewTimeline',
      'create',
      'update',
    ]);
    campaigns.getCampaigns.and.returnValue(of({ data: [], total: 0, current_page: 1 } as any));
    campaigns.previewTimeline.and.returnValue(of(timeline));
    campaigns.create.and.returnValue(of({ id: 1 } as CampaignResponse));
    campaigns.update.and.returnValue(of({ id: 1 } as CampaignResponse));
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [CampaignManagementFormComponent, ModalContentComponent],
      providers: [
        { provide: NZ_MODAL_DATA, useValue: modalData },
        { provide: NzModalRef, useValue: modalRef },
        { provide: CampaignService, useValue: campaigns },
        { provide: ToastService, useValue: toast },
        { provide: EvaluationService, useValue: {} },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CampaignManagementFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  async function chooseStartDate(value: string): Promise<void> {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#campaign-start');
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('starts with the bachelor system and a read-only calculated end date', () => {
    expect(component.formWeekCount).toBe(10);
    expect(fixture.nativeElement.querySelector('#campaign-end').readOnly).toBeTrue();
    expect(fixture.nativeElement.querySelector('#campaign-milestones')).toBeNull();
  });

  it('calculates the final day of week ten from the start date entered in the form', async () => {
    await chooseStartDate('2026-08-01');

    expect(component.formEndDate).toBe('2026-10-09');
    expect(fixture.nativeElement.querySelector('#campaign-end').value).toBe('2026-10-09');
    expect(campaigns.previewTimeline).toHaveBeenCalledWith({
      start_date: '2026-08-01T00:00:00',
      end_date: '2026-10-09T23:59:59',
      week_count: 10,
    });
    expect(component.formM3Deadline).toBe('2026-10-16');
  });

  it('recalculates immediately when switching between engineer and bachelor', async () => {
    await chooseStartDate('2026-08-01');
    const radios: NodeListOf<HTMLInputElement> = fixture.nativeElement.querySelectorAll(
      'input[name="campaign-degree"]'
    );
    radios[1].click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.formWeekCount).toBe(15);
    expect(component.formEndDate).toBe('2026-11-13');
    expect(campaigns.previewTimeline.calls.mostRecent().args[0].week_count).toBe(15);
    expect(campaigns.previewTimeline.calls.mostRecent().args[0].end_date).toBe(
      '2026-11-13T23:59:59'
    );

    radios[0].click();
    fixture.detectChanges();
    expect(component.formEndDate).toBe('2026-10-09');
  });

  it('also calculates when the engineer system is chosen before the start date', async () => {
    fixture.nativeElement.querySelectorAll('input[name="campaign-degree"]')[1].click();
    fixture.detectChanges();
    expect(component.formEndDate).toBe('');
    expect(campaigns.previewTimeline).not.toHaveBeenCalled();

    await chooseStartDate('2026-08-01');
    expect(component.formEndDate).toBe('2026-11-13');
  });

  [
    { start: '2028-02-01', end: '2028-04-10' },
    { start: '2026-12-01', end: '2027-02-08' },
  ].forEach(({ start, end }) => {
    it(`counts calendar days correctly from ${start} through ${end}`, async () => {
      await chooseStartDate(start);
      expect(component.formEndDate).toBe(end);
    });
  });

  it('clears the calculated end date and automatic milestones when the start is cleared', async () => {
    await chooseStartDate('2026-08-01');
    campaigns.previewTimeline.calls.reset();
    await chooseStartDate('');

    expect(component.formEndDate).toBe('');
    expect(component.formM1StartDate).toBe('');
    expect(component.formM2Deadline).toBe('');
    expect(component.formM3Deadline).toBe('');
    expect(campaigns.previewTimeline).not.toHaveBeenCalled();
  });

  it('keeps automatic end-date calculation active with manually edited milestones', () => {
    component.formM1StartDate = '2026-08-10';
    component.markTimelineEdited();
    component.formStartDate = '2026-08-01';
    component.formWeekCount = 15;
    component.onCampaignDateChange();

    expect(component.formEndDate).toBe('2026-11-13');
    expect(component.formM1StartDate).toBe('2026-08-10');
    expect(campaigns.previewTimeline).not.toHaveBeenCalled();
  });

  it('ignores an older preview after the start date changes', () => {
    const first = new Subject<CampaignTimelinePreviewResponse>();
    const latest = new Subject<CampaignTimelinePreviewResponse>();
    campaigns.previewTimeline.and.returnValues(first, latest);
    component.formStartDate = '2026-08-01';
    component.onCampaignDateChange();
    component.formStartDate = '2026-08-02';
    component.onCampaignDateChange();

    first.next(timeline);
    expect(component.formM1StartDate).toBe('');
    expect(component.isTimelinePreviewLoading).toBeTrue();
    latest.next({ ...timeline, m1_start_date: '2026-08-09T00:00:00' });
    expect(component.formM1StartDate).toBe('2026-08-09');
    expect(component.isTimelinePreviewLoading).toBeFalse();
  });

  it('does not overwrite a manual milestone with a pending automatic preview', () => {
    const pending = new Subject<CampaignTimelinePreviewResponse>();
    campaigns.previewTimeline.and.returnValue(pending);
    component.formStartDate = '2026-08-01';
    component.onCampaignDateChange();
    component.formM1StartDate = '2026-08-10';
    component.markTimelineEdited();
    pending.next(timeline);

    expect(component.formM1StartDate).toBe('2026-08-10');
    expect(component.isTimelinePreviewLoading).toBeFalse();
  });

  it('sends the calculated end date through the existing create API', () => {
    component.formName = 'Đợt ĐATN K64';
    component.formStartDate = '2026-08-01';
    component.formWeekCount = 15;
    component.onCampaignDateChange();
    component.saveCampaign();

    expect(campaigns.create).toHaveBeenCalledWith(
      jasmine.objectContaining({
        name: 'Đợt ĐATN K64',
        week_count: 15,
        start_date: '2026-08-01T00:00:00',
        end_date: '2026-11-13T23:59:59',
      })
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('preserves a stored campaign schedule when opening it for editing', () => {
    modalData.id = 7;
    modalData.isCreated = false;
    campaigns.getById.and.returnValue(
      of({
        id: 7,
        name: 'Đợt hiện có',
        week_count: 15,
        start_date: '2026-08-01 00:00:00',
        end_date: '2026-11-20 23:59:59',
        m1_start_date: '2026-08-10 00:00:00',
      } as CampaignResponse)
    );
    component.ngOnInit();

    expect(component.formEndDate).toBe('2026-11-20');
    expect(component.formM1StartDate).toBe('2026-08-10');
    expect(campaigns.previewTimeline).not.toHaveBeenCalled();
  });

  it('expands all three evaluation milestones together', () => {
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[aria-controls="campaign-milestones"]'
    );
    toggle.click();
    fixture.detectChanges();

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      fixture.nativeElement.querySelectorAll('#campaign-milestones input[type="date"]').length
    ).toBe(6);
  });

  it('cancels a pending preview when the modal closes and resets the next create form', () => {
    const pending = new Subject<CampaignTimelinePreviewResponse>();
    campaigns.previewTimeline.and.returnValue(pending);
    component.formStartDate = '2026-08-01';
    component.onCampaignDateChange();
    component.closeModal();
    component.resetForm();
    pending.next(timeline);

    expect(component.formStartDate).toBe('');
    expect(component.formEndDate).toBe('');
    expect(component.formM1StartDate).toBe('');
    expect(component.formWeekCount).toBe(10);
  });
});
