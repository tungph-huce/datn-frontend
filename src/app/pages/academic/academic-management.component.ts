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
import { StudentCampaignService } from '../../core/services/student-campaign.service';
import {
  StudentAssignmentTeacherFormComponent,
  StudentAssignmentTeacherFormData,
} from '../ldkbm/student-assignment/student-assignment-teacher-form/student-assignment-teacher-form.component';
import {
  COUNCIL_NOTICE_DAYS,
  councilLocked,
  councilScheduleNote,
  parseCouncilDate,
} from './council-schedule';

export type AcademicTab = 'majors' | 'students' | 'clo' | 'supervisors' | 'councils';
export type StudentFilter = 'all' | 'no-clo' | 'no-gvhd' | 'no-reviewer' | 'no-council';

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
  /** Toàn bộ GV của nhóm chuyên môn (không phụ thuộc ô tìm kiếm) — dùng cho form hội đồng và tra tên phản biện. */
  allTeachers: any[] = [];
  activeTab: AcademicTab = 'students';
  studentQuery = '';
  studentFilter: StudentFilter = 'all';
  majorFilter: number | null = null;
  bulkCouncilId: number | null = null;
  showCouncilForm = false;
  showExternalForm = false;
  campaignDetail: any = null;
  departmentId: number | null = null;
  campaignId: number | null = null;
  dcId: number | null = null;
  query = '';
  private reviewerModal?: NzModalRef<AcademicReviewerFormComponent, ModalResult>;
  private gvhdModal?: NzModalRef<StudentAssignmentTeacherFormComponent, ModalResult>;
  private readonly destroyed$ = new Subject<void>();
  constructor(
    private api: ApiService,
    private auth: AuthService,
    private campaignService: CampaignService,
    private departmentService: DepartmentService,
    private toast: ToastService,
    private modalService: NzModalService,
    private viewContainerRef: ViewContainerRef,
    private studentCampaignService: StudentCampaignService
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
    this.api
      .get<any[]>(`/base/academic/supervisors?department_id=${this.departmentId}&q=`)
      .subscribe({ next: (r) => (this.allTeachers = r || []), error: this.error });
    if (!this.campaignId) return;
    this.api
      .get<any>(`/base/campaigns/${this.campaignId}`)
      .subscribe({ next: (r) => (this.campaignDetail = r), error: () => (this.campaignDetail = null) });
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
    const target = this.defaultSetFor(s);
    this.modalService.confirm({
      nzTitle: 'Áp dụng bộ CLO mặc định cho sinh viên?',
      nzContent: `${s.full_name} (${s.student_code}) sẽ nhận bộ CLO ${
        target ? '“' + target + '”' : 'đang gán cho ngành/khóa trong đợt'
      }. Bộ CLO riêng hiện tại (nếu có) sẽ được thay thế.`,
      nzOkText: 'Áp dụng',
      nzCancelText: 'Hủy',
      nzCentered: true,
      nzOnOk: () => this.doAssignClo(s),
    });
  }
  private doAssignClo(s: any) {
    this.api.put(`/base/academic/students/${s.id}/clo`, {}).subscribe({
      next: () => {
        this.toast.success('Đã gán CLO riêng cho SV.');
        this.load();
      },
      error: this.error,
    });
  }
  defaultSetFor(s: any): string | null {
    const b = this.bindings.find((x) => x.major_id === s.major_id && x.cohort === s.cohort);
    return b ? this.setName(b.clo_set_id) : null;
  }

  // ----- Danh sách SV: lọc, thống kê, chọn hàng loạt -----
  get filteredStudents(): any[] {
    const q = this.studentQuery.trim().toLowerCase();
    return this.students.filter((s) => {
      if (this.majorFilter && s.major_id !== this.majorFilter) return false;
      if (this.studentFilter === 'no-clo' && s.clo_set_id) return false;
      if (this.studentFilter === 'no-gvhd' && this.hasGvhd(s)) return false;
      if (this.studentFilter === 'no-reviewer' && s.m2_reviewer_id) return false;
      if (this.studentFilter === 'no-council' && s.committee_id) return false;
      if (!q) return true;
      return [s.full_name, s.student_code, s.primary_gvhd_name, s.gvhd_name].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });
  }
  get stats() {
    const n = this.students.length;
    return {
      total: n,
      clo: this.students.filter((s) => s.clo_set_id).length,
      reviewer: this.students.filter((s) => s.m2_reviewer_id).length,
      council: this.students.filter((s) => s.committee_id).length,
    };
  }
  percent(part: number): number {
    return this.students.length ? Math.round((part / this.students.length) * 100) : 0;
  }
  showOnly(filter: StudentFilter) {
    this.activeTab = 'students';
    this.studentFilter = this.studentFilter === filter ? 'all' : filter;
  }
  get selectedStudents(): any[] {
    return this.students.filter((s) => s.selected);
  }
  get allFilteredSelected(): boolean {
    const rows = this.filteredStudents;
    return rows.length > 0 && rows.every((s) => s.selected);
  }
  toggleAll(checked: boolean) {
    for (const s of this.filteredStudents) s.selected = checked;
  }
  clearSelection() {
    for (const s of this.students) s.selected = false;
  }
  assignSelectedToCouncil() {
    const ids = this.selectedStudents.map((s) => s.id);
    if (!this.bulkCouncilId || !ids.length) return;
    this.api.post(`/base/councils/${this.bulkCouncilId}/students`, ids).subscribe({
      next: () => {
        this.toast.success(`Đã phân công ${ids.length} sinh viên vào hội đồng.`);
        this.bulkCouncilId = null;
        this.load();
      },
      error: this.error,
    });
  }
  hasGvhd(s: any): boolean {
    return !!(s.primary_gvhd_id || s.gvhd_ids?.length || s.gvhd_name);
  }
  gvhdName(s: any): string | null {
    return s.primary_gvhd_name || s.gvhd_name || null;
  }
  /** Trang phân công GVHD theo vai trò (LDKBM / Admin). */
  get gvhdAssignmentRoute(): string {
    return this.isLdkbm ? '/ldkbm/student-assignment' : '/admin/student-assignment';
  }
  councilLocked = (c: any) => councilLocked(c);
  councilNote = (c: any) => councilScheduleNote(c);
  get openCouncilCount(): number {
    return this.councils.filter((c) => !councilLocked(c)).length;
  }
  /** Khoảng lịch bảo vệ hợp lệ: trong mốc M3 của đợt và cách hôm nay ≥ 5 ngày (Điều 15.4). */
  get m3Window(): { start: string; end: string; earliest: Date; closed: boolean } | null {
    const c = this.campaignDetail;
    if (!c?.m3_start_date || !c?.m3_deadline) return null;
    const start = parseCouncilDate(c.m3_start_date)!;
    const end = parseCouncilDate(c.m3_deadline)!;
    const minNotice = new Date(Date.now() + COUNCIL_NOTICE_DAYS * 86_400_000);
    const earliest = start > minNotice ? start : minNotice;
    return { start: c.m3_start_date, end: c.m3_deadline, earliest, closed: earliest > end };
  }
  councilName(id: number | null): string | null {
    return id ? this.councils.find((c) => c.id === id)?.name || 'Hội đồng #' + id : null;
  }
  reviewerName(id: number | null): string | null {
    return id ? this.allTeachers.find((t) => t.id === id)?.full_name || null : null;
  }
  trackById = (_: number, row: any) => row.id;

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
      nzData: { student: { ...student }, departments: this.departments },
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
  /**
   * Mở popup Phân công GVHD (dùng lại form của trang Phân công GVHD ĐATN) ngay tại trang này.
   * Truyền 1 SV hoặc để trống để dùng các SV đang tick chọn.
   */
  openGvhdModal(student?: any): void {
    if (this.gvhdModal) return;
    const targets = student ? [student] : this.selectedStudents;
    if (!this.campaignId || !this.departmentId) {
      this.toast.error('Vui lòng chọn nhóm chuyên môn và đợt ĐATN trước.');
      return;
    }
    if (!targets.length) {
      this.toast.error('Hãy chọn ít nhất một sinh viên.');
      return;
    }
    const modal = this.modalService.create<
      StudentAssignmentTeacherFormComponent,
      StudentAssignmentTeacherFormData,
      ModalResult
    >({
      nzViewContainerRef: this.viewContainerRef,
      nzContent: StudentAssignmentTeacherFormComponent,
      nzData: {
        selectedCampaignId: this.campaignId,
        departmentId: this.departmentId,
        targetDepartmentId: targets[0].department_id || this.departmentId,
        selectedStudentIds: targets.map((t) => t.id),
        selectedStudentsForAssignment: targets,
        initialMode: 'MANUAL',
      },
      nzTitle: '',
      nzFooter: null,
      nzCentered: true,
      nzClosable: true,
      nzKeyboard: false,
      nzMaskClosable: false,
      nzClassName: 'w-modal-dialog',
      nzWidth: 672,
      nzOnCancel: (c) => (c.isLoading || c.isAutoApplying ? false : undefined),
    });
    this.gvhdModal = modal;
    let toUnassign: any[] | null = null;
    const sub = modal
      .getContentComponent()
      .unassignRequested.pipe(takeUntil(this.destroyed$), takeUntil(modal.afterClose))
      .subscribe((list) => {
        toUnassign = list;
        modal.destroy();
      });
    modal.afterClose.pipe(takeUntil(this.destroyed$)).subscribe((result) => {
      this.gvhdModal = undefined;
      sub.unsubscribe();
      if (toUnassign) this.confirmUnassignGvhd(toUnassign);
      if (result?.Success) {
        if (!student) this.clearSelection();
        this.load();
      }
    });
  }

  private confirmUnassignGvhd(list: any[]): void {
    this.modalService.confirm({
      nzTitle: 'Hủy phân công GVHD?',
      nzContent: `Bỏ toàn bộ GVHD của ${list.length} sinh viên đã chọn.`,
      nzOkText: 'Hủy phân công',
      nzOkDanger: true,
      nzCancelText: 'Quay lại',
      nzCentered: true,
      nzOnOk: () =>
        new Promise<void>((resolve) =>
          this.studentCampaignService
            .assignGvhd({ assignments: list.map((s) => ({ student_campaign_id: s.id, gvhd_ids: [] })) })
            .subscribe({
              next: () => {
                this.toast.success(`Đã hủy phân công GVHD cho ${list.length} sinh viên.`);
                this.load();
                resolve();
              },
              error: (e) => {
                this.error(e);
                resolve();
              },
            })
        ),
    });
  }

  ngOnDestroy(): void {
    this.destroyed$.next();
    this.destroyed$.complete();
    this.reviewerModal?.destroy();
    this.gvhdModal?.destroy();
    this.reviewerModal = undefined;
  }
}
