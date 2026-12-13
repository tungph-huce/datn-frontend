import { AcademicMajorFormComponent } from './academic-major-form/academic-major-form.component';
import { AcademicCloBindingFormComponent } from './academic-clo-binding-form/academic-clo-binding-form.component';
import {
  AcademicReviewerFormComponent,
  AcademicReviewerFormData,
} from './academic-reviewer-form/academic-reviewer-form.component';
import { AcademicExternalSupervisorFormComponent } from './academic-external-supervisor-form/academic-external-supervisor-form.component';
import { AcademicCouncilFormComponent } from './academic-council-form/academic-council-form.component';
import { AcademicCouncilViewComponent } from './academic-council-view/academic-council-view.component';
import { AcademicCouncilAssignmentFormComponent } from './academic-council-assignment-form/academic-council-assignment-form.component';
import { Component, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { NzModalModule, NzModalRef, NzModalService } from 'ng-zorro-antd/modal';
import { Subject, takeUntil } from 'rxjs';
import { ModalResult } from '../../core/models/modal-result.model';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CampaignService } from '../../core/services/campaign.service';
import { DepartmentService } from '../../core/services/department.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-academic-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    NzModalModule,
    AcademicMajorFormComponent,
    AcademicCloBindingFormComponent,
    AcademicExternalSupervisorFormComponent,
    AcademicCouncilFormComponent,
    AcademicCouncilViewComponent,
    AcademicCouncilAssignmentFormComponent,
  ],
  templateUrl: './academic-management.component.html',
  styleUrls: ['./academic-management.component.scss'],
})
export class AcademicManagementComponent implements OnInit, OnDestroy {
  departments: any[] = [];
  campaigns: any[] = [];
  majors: any[] = [];
  sets: any[] = [];
  bindings: any[] = [];
  students: any[] = [];
  teachers: any[] = [];
  councils: any[] = [];
  departmentId: number | null = null;
  campaignId: number | null = null;
  dcId: number | null = null;
  query = '';
  private reviewerModal?: NzModalRef<AcademicReviewerFormComponent, ModalResult>;
  private readonly destroyed$ = new Subject<void>();
  constructor(
    private api: ApiService,
    private auth: AuthService,
    private campaignService: CampaignService,
    private departmentService: DepartmentService,
    private toast: ToastService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef
  ) {}
  ngOnInit() {
    const user = this.auth.getCurrentUser();
    this.departmentId = user?.departmentId || null;
    if (this.departmentId)
      this.departmentService.getById(this.departmentId).subscribe((d) => {
        this.departments = [d];
        this.departmentService
          .getChildren(d.id)
          .subscribe((children) => this.departments.push(...children));
        this.load();
      });
    else
      this.departmentService.getDepartments({ page: 1, limit: 100 }).subscribe((r) => {
        this.departments = r.data || [];
        for (const d of [...this.departments])
          this.departmentService.getChildren(d.id).subscribe((c) => this.departments.push(...c));
      });
    this.campaignService.getCampaignOptions().subscribe((c) => {
      this.campaigns = c;
      this.campaignId = c[0]?.id || null;
      this.load();
    });
  }
  get isLdkbm() {
    return this.auth.getRole() === 'LDKBM';
  }
  error = (e: any) => this.toast.error(e.message || 'Không thực hiện được thao tác.');
  load() {
    if (!this.departmentId) return;
    this.api
      .get<any[]>(`/base/academic/majors?department_id=${this.departmentId}`)
      .subscribe({ next: (r) => (this.majors = r), error: this.error });
    this.api
      .get<any[]>(`/base/academic/clo-sets?department_id=${this.departmentId}`)
      .subscribe({ next: (r) => (this.sets = r), error: this.error });
    this.search();
    if (!this.campaignId) return;
    this.api
      .get<any>(
        `/base/department-campaigns/find?campaign_id=${this.campaignId}&department_id=${this.departmentId}`
      )
      .subscribe({
        next: (r) => {
          this.dcId = r.id;
          this.api
            .get<any[]>(`/base/councils?department_campaign_id=${r.id}`)
            .subscribe((c) => (this.councils = c));
        },
        error: this.error,
      });
    this.api
      .get<
        any[]
      >(`/base/academic/cohort-clos?campaign_id=${this.campaignId}&department_id=${this.departmentId}`)
      .subscribe({ next: (r) => (this.bindings = r), error: this.error });
    this.api
      .get<any>(
        `/base/student-campaigns?campaign_id=${this.campaignId}&department_id=${this.departmentId}&page=1&limit=1000`
      )
      .subscribe({
        next: (r) =>
          (this.students = (r.data || r.content || []).map((s: any) => ({
            ...s,
            selected: false,
          }))),
        error: this.error,
      });
  }
  assignClo(s: any) {
    this.api.put(`/base/academic/students/${s.id}/clo`, {}).subscribe({
      next: () => {
        this.toast.success('Đã gán CLO riêng cho SV.');
        this.load();
      },
      error: this.error,
    });
  }
  setName(id: number) {
    return this.sets.find((s) => s.id === id)?.name || 'Chưa gán';
  }
  majorLabel(id: number) {
    return this.majors.find((m) => m.id === id)?.name || '';
  }
  search() {
    if (this.departmentId)
      this.api
        .get<
          any[]
        >(`/base/academic/supervisors?department_id=${this.departmentId}&q=${encodeURIComponent(this.query)}`)
        .subscribe({ next: (r) => (this.teachers = r), error: this.error });
  }
  invite(t: any) {
    this.api
      .post(
        `/base/student-campaigns/eligible-teachers/${t.id}?campaign_id=${this.campaignId}&department_id=${this.departmentId}`,
        {}
      )
      .subscribe({
        next: () => this.toast.success('Đã mời người hướng dẫn; có thể phân công ở danh sách SV.'),
        error: this.error,
      });
  }
  degreeLabel(d: string | null) {
    return d === 'TIEN_SI'
      ? 'TS'
      : d === 'THAC_SI'
        ? 'ThS'
        : d === 'DAI_HOC'
          ? 'ĐH'
          : 'chưa khai báo trình độ';
  }
  editReviewer(student: any): void {
    if (this.reviewerModal) return;
    const modal = this.modalService.create<
      AcademicReviewerFormComponent,
      AcademicReviewerFormData,
      ModalResult
    >({
      nzTitle: student.m2_reviewer_id
        ? 'Cập nhật phân công phản biện M2'
        : 'Phân công phản biện M2',
      nzViewContainerRef: this.viewContainerRef,
      nzContent: AcademicReviewerFormComponent,
      nzData: { student: { ...student } },
      nzFooter: null,
      nzClassName: 'w-modal-dialog',
      nzCentered: true,
      nzWidth: 800,
      nzMaskClosable: false,
      nzKeyboard: false,
      nzOnCancel: (instance) => (instance.isSavingReviewer ? false : undefined),
    });
    this.reviewerModal = modal;
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.reviewerModal = undefined;
      if (result?.Success) this.load();
    });
  }
  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
    this.reviewerModal?.destroy();
    this.reviewerModal = undefined;
  }
}
