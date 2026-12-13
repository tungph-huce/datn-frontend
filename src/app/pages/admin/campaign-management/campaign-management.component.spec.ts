import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { OverlayContainer } from '@angular/cdk/overlay';
import { NzModalModule, NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { of, Subject, throwError } from 'rxjs';
import { CampaignResponse } from '../../../core/models/base.model';
import {
  CampaignService,
  CampaignTimelinePreviewResponse,
} from '../../../core/services/campaign.service';
import { EvaluationService } from '../../../core/services/evaluation.service';
import { ToastService } from '../../../core/services/toast.service';
import { ModalContentComponent } from '../../../shared/components/modal-content/modal-content.component';
import { CampaignManagementComponent } from './campaign-management.component';
import { CampaignManagementFormComponent } from './campaign-management-form/campaign-management-form.component';
import { CampaignManagementUnlockFormComponent } from './campaign-management-unlock-form/campaign-management-unlock-form.component';

describe('CampaignManagementComponent dynamic modals', () => {
  let component: CampaignManagementComponent;
  let fixture: ComponentFixture<CampaignManagementComponent>;
  let campaigns: jasmine.SpyObj<CampaignService>;
  let modals: NzModalService;
  let overlay: OverlayContainer;

  beforeEach(async () => {
    campaigns = jasmine.createSpyObj('CampaignService', [
      'getCampaigns',
      'getById',
      'previewTimeline',
      'create',
      'update',
    ]);
    campaigns.getCampaigns.and.returnValue(of({ data: [], total: 0, current_page: 1 } as any));
    campaigns.getById.and.returnValue(
      of({
        id: 7,
        name: 'Đợt hiện có',
        semester: 1,
        start_date: '2026-08-01',
        end_date: '2026-10-09',
      } as CampaignResponse)
    );
    campaigns.create.and.returnValue(of({ id: 1 } as CampaignResponse));
    campaigns.update.and.returnValue(of({ id: 7 } as CampaignResponse));
    await TestBed.configureTestingModule({
      imports: [FormsModule, NzModalModule, NoopAnimationsModule],
      declarations: [
        CampaignManagementComponent,
        CampaignManagementFormComponent,
        CampaignManagementUnlockFormComponent,
        ModalContentComponent,
      ],
      providers: [
        { provide: CampaignService, useValue: campaigns },
        { provide: EvaluationService, useValue: {} },
        {
          provide: ToastService,
          useValue: jasmine.createSpyObj('ToastService', ['success', 'error']),
        },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
    modals = TestBed.inject(NzModalService);
    overlay = TestBed.inject(OverlayContainer);
    fixture = TestBed.createComponent(CampaignManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(fakeAsync(() => {
    fixture.destroy();
    tick(500);
    overlay.ngOnDestroy();
  }));

  function modal(): NzModalRef<CampaignManagementFormComponent> {
    return modals.openModals[0];
  }

  it('displays a centered popup with a backdrop above the page sidebar', fakeAsync(() => {
    const sidebar = document.createElement('aside');
    sidebar.style.cssText =
      'position:fixed;inset:0 auto 0 0;width:75px;z-index:50;background:black';
    document.body.appendChild(sidebar);
    try {
      component.onAddOrUpdate(null, true);
      fixture.detectChanges();
      tick(500);

      const container = overlay.getContainerElement();
      const panel = container.querySelector<HTMLElement>('.ant-modal')!;
      const content = container.querySelector<HTMLElement>('.ant-modal-content')!;
      const backdrop = container.querySelector<HTMLElement>('.ant-modal-mask')!;
      const wrap = container.querySelector<HTMLElement>('.ant-modal-wrap')!;
      const bounds = panel.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      expect(getComputedStyle(container).position).toBe('fixed');
      expect(Number(getComputedStyle(container).zIndex)).toBeGreaterThan(50);
      expect(getComputedStyle(wrap).position).toBe('fixed');
      expect(wrap.getBoundingClientRect().width).toBe(viewportWidth);
      expect(wrap.getBoundingClientRect().height).toBe(viewportHeight);
      // Allow the native dialog's scrollbar gutter and responsive margins.
      expect(Math.abs(bounds.left + bounds.width / 2 - viewportWidth / 2)).toBeLessThanOrEqual(16);
      expect(Math.abs(bounds.top + bounds.height / 2 - viewportHeight / 2)).toBeLessThanOrEqual(16);
      expect(getComputedStyle(content).backgroundColor).toBe('rgb(255, 255, 255)');
      expect(getComputedStyle(backdrop).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
      expect(container.contains(document.elementFromPoint(20, viewportHeight / 2))).toBeTrue();
      expect(
        content.contains(document.elementFromPoint(viewportWidth / 2, viewportHeight / 2))
      ).toBeTrue();
      const contentBounds = content.getBoundingClientRect();
      const closeBounds = container
        .querySelector<HTMLElement>('.ant-modal-close')!
        .getBoundingClientRect();
      const iconBounds = container
        .querySelector<SVGElement>('.ant-modal-close-icon svg')!
        .getBoundingClientRect();
      expect(closeBounds.top - contentBounds.top).toBe(12);
      expect(contentBounds.right - closeBounds.right).toBe(12);
      expect(
        Math.abs(iconBounds.left + iconBounds.width / 2 - closeBounds.left - closeBounds.width / 2)
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(iconBounds.top + iconBounds.height / 2 - closeBounds.top - closeBounds.height / 2)
      ).toBeLessThanOrEqual(1);
    } finally {
      sidebar.remove();
    }
  }));

  it('loads an edit form through nzData and refreshes once after successful close', fakeAsync(() => {
    component.onAddOrUpdate(7, false);
    fixture.detectChanges();
    const ref = modal();
    expect(ref.getConfig().nzData).toEqual({ id: 7, isCreated: false });
    expect(ref.getConfig().nzMaskClosable).toBeFalse();
    expect(ref.getConfig().nzKeyboard).toBeFalse();
    expect(campaigns.getById).toHaveBeenCalledOnceWith(7);
    expect(overlay.getContainerElement().querySelector('#campaign-name')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-campaign-management-form')).toBeNull();

    ref.getContentComponent().formName = 'Đợt đã cập nhật';
    ref.getContentComponent().saveCampaign();
    tick(500);
    expect(campaigns.update).toHaveBeenCalledWith(
      7,
      jasmine.objectContaining({ name: 'Đợt đã cập nhật' })
    );
    expect(campaigns.create).not.toHaveBeenCalled();
    expect(campaigns.getCampaigns).toHaveBeenCalledTimes(2);
    expect(modals.openModals.length).toBe(0);
  }));

  it('cancels the preview and starts a clean create form without reloading on cancel', fakeAsync(() => {
    const preview = new Subject<CampaignTimelinePreviewResponse>();
    campaigns.previewTimeline.and.returnValue(preview);
    component.onAddOrUpdate(null, true);
    fixture.detectChanges();
    const previous = modal().getContentComponent();
    previous.formName = 'Nội dung chưa lưu';
    previous.formStartDate = '2026-08-01';
    previous.onCampaignDateChange();
    previous.closeModal();
    tick(500);
    expect(preview.observed).toBeFalse();

    component.onAddOrUpdate(null, true);
    fixture.detectChanges();
    const next = modal().getContentComponent();
    expect(next).not.toBe(previous);
    expect(next.formName).toBe('');
    expect(next.formStartDate).toBe('');
    expect(campaigns.getCampaigns).toHaveBeenCalledTimes(1);
    expect(campaigns.getById).not.toHaveBeenCalled();
  }));

  it('blocks the native close button during save and refreshes when the request completes', fakeAsync(() => {
    const response = new Subject<CampaignResponse>();
    campaigns.create.and.returnValue(response);
    component.onAddOrUpdate(null, true);
    fixture.detectChanges();
    const ref = modal();
    const editor = ref.getContentComponent();
    editor.formName = 'Đợt mới';
    editor.formStartDate = '2026-08-01';
    editor.formEndDate = '2026-10-09';
    editor.saveCampaign();
    ref.triggerCancel();
    flushMicrotasks();
    tick(500);
    expect(modals.openModals).toContain(ref);
    expect(ref.getContentComponent()).toBe(editor);

    response.next({ id: 1 } as CampaignResponse);
    fixture.detectChanges();
    tick(500);
    expect(modals.openModals.length).toBe(0);
    expect(campaigns.getCampaigns).toHaveBeenCalledTimes(2);
  }));

  it('prevents saving an edit when its details fail to load', fakeAsync(() => {
    campaigns.getById.and.returnValue(throwError(() => new Error('offline')));
    component.onAddOrUpdate(7, false);
    fixture.detectChanges();
    const editor = modal().getContentComponent();
    editor.formName = 'Thông tin chưa được tải';
    editor.formStartDate = '2026-08-01';
    editor.formEndDate = '2026-10-09';
    editor.saveCampaign();
    expect(editor.loadError).toBeTrue();
    expect(campaigns.update).not.toHaveBeenCalled();
    expect(campaigns.create).not.toHaveBeenCalled();
  }));
});
