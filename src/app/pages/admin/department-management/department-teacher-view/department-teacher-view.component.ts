import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { DepartmentResponse } from '../../../../core/models/base.model';
import { ToastService } from '../../../../core/services/toast.service';
import { Subscription } from 'rxjs';
import { UserResponse } from '../../../../core/models/base.model';
import { UserService } from '../../../../core/services/user.service';

export interface DepartmentTeacherViewData {
  department: DepartmentResponse;
}

@Component({
  standalone: false,
  selector: 'app-department-teacher-view',
  templateUrl: './department-teacher-view.component.html',
  styleUrls: ['./department-teacher-view.component.scss'],
})
export class DepartmentTeacherViewComponent implements OnInit, OnDestroy {
  selectedDeptForTeachers: DepartmentResponse;
  private teacherLoad?: Subscription;
  teachersInDept: UserResponse[] = [];

  teacherListSearchText = '';

  isTeacherListLoading = false;
  constructor(
    private toastService: ToastService,
    private userService: UserService,
    @Inject(NZ_MODAL_DATA) data: DepartmentTeacherViewData,
    private modalRef: NzModalRef<DepartmentTeacherViewComponent>
  ) {
    this.selectedDeptForTeachers = data.department;
  }
  ngOnInit(): void {
    this.loadTeachersForDept();
  }
  ngOnDestroy(): void {
    this.teacherLoad?.unsubscribe();
  }
  closeTeacherListModal(): void {
    this.modalRef.destroy();
  }
  loadTeachersForDept(): void {
    if (!this.selectedDeptForTeachers) return;
    this.isTeacherListLoading = true;
    this.teacherLoad?.unsubscribe();
    this.teacherLoad = this.userService
      .getUsers(
        { page: 1, limit: 100, searchText: this.teacherListSearchText },
        'GVHD',
        this.selectedDeptForTeachers.id
      )
      .subscribe({
        next: (res) => {
          this.teachersInDept = res.data || [];
          this.isTeacherListLoading = false;
        },
        error: () => {
          this.teachersInDept = [];
          this.isTeacherListLoading = false;
          this.toastService.error('Lỗi tải danh sách giảng viên');
        },
      });
  }
}
