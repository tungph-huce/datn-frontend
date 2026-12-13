import { NgModule } from '@angular/core';
import { RoleManagementComponent } from './pages/admin/role-management/role-management.component';
import { WeeklyLogDetailsComponent } from './shared/components/weekly-log-details/weekly-log-details.component';
import { WeeklyLogHistoryComponent } from './shared/components/weekly-log-history/weekly-log-history.component';
import { FirstLoginPasswordComponent } from './shared/components/first-login-password/first-login-password.component';
import { ProgramManagementComponent } from './pages/admin/program-management/program-management.component';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { ModalContentComponent } from './shared/components/modal-content/modal-content.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { HeaderComponent } from './layout/header/header.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { CampaignManagementComponent } from './pages/admin/campaign-management/campaign-management.component';
import { CampaignManagementFormComponent } from './pages/admin/campaign-management/campaign-management-form/campaign-management-form.component';
import { CampaignManagementUnlockFormComponent } from './pages/admin/campaign-management/campaign-management-unlock-form/campaign-management-unlock-form.component';
import { CloRubricConfigComponent } from './pages/ldkbm/clo-rubric-config/clo-rubric-config.component';
import { StudentAssignmentComponent } from './pages/ldkbm/student-assignment/student-assignment.component';
import { DatnDeclarationComponent } from './pages/student/datn-declaration/datn-declaration.component';
import { PaginationComponent } from './shared/components/pagination/pagination.component';
import { ModalComponent } from './shared/components/modal/modal.component';
import { DatnPlanComponent } from './pages/student/datn-plan/datn-plan.component';
import { WeeklyLogComponent } from './pages/student/weekly-log/weekly-log.component';
import { FinalReportComponent } from './pages/student/final-report/final-report.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { LdkbmLayoutComponent } from './layout/ldkbm-layout/ldkbm-layout.component';
import { StudentLayoutComponent } from './layout/student-layout/student-layout.component';
import { TeacherLayoutComponent } from './layout/teacher-layout/teacher-layout.component';
import { RubricEvaluationComponent } from './pages/teacher/rubric-evaluation/rubric-evaluation.component';
import { ScoreSummaryComponent } from './pages/teacher/score-summary/score-summary.component';
import { SurveyStudentComponent } from './pages/student/survey-student/survey-student.component';
import { SurveyDashboardComponent } from './pages/ldkbm/survey-dashboard/survey-dashboard.component';
import { GeneralDashboardComponent } from './pages/ldkbm/general-dashboard/general-dashboard.component';
import { AuthInterceptor } from './core/interceptors/auth.interceptor';
import { ApprovalRequestsComponent } from './pages/teacher/approval-requests/approval-requests.component';
import { StudentDashboardComponent } from './pages/student/student-dashboard/student-dashboard.component';
import { StudentGradeReportComponent } from './pages/student/student-dashboard/student-grade-report.component';
import { TeacherDashboardComponent } from './pages/teacher/teacher-dashboard/teacher-dashboard.component';
import { ManageStudentsComponent } from './pages/teacher/manage-students/manage-students.component';
import { AdminDashboardComponent } from './pages/admin/admin-dashboard/admin-dashboard.component';
import { AuthLayoutComponent } from './layout/auth-layout/auth-layout.component';
import { LoginComponent } from './pages/auth/login/login.component';
import { RegisterComponent } from './pages/auth/register/register.component';
import { DepartmentManagementComponent } from './pages/admin/department-management/department-management.component';
import { UserManagementComponent } from './pages/admin/user-management/user-management.component';
import { SystemSettingsComponent } from './pages/admin/system-settings/system-settings.component';
import { NotificationManagementComponent } from './pages/admin/notification-management/notification-management.component';
import { LdkbmScoreSummaryComponent } from './pages/ldkbm/score-summary/score-summary.component';
import { SetupPasswordComponent } from './pages/auth/setup-password/setup-password.component';
import { ReactiveFormsModule } from '@angular/forms';
import { StatusBadgeComponent } from './shared/components/status-badge/status-badge.component';
import { DatnReportComponent } from './pages/student/datn-report/datn-report.component';
import { WelcomeHeaderComponent } from './shared/components/welcome-header/welcome-header.component';
import { MetricCardComponent } from './shared/components/metric-card/metric-card.component';
import { DashboardLoadingComponent } from './shared/components/dashboard-loading/dashboard-loading.component';
import { ToastComponent } from './shared/components/toast/toast.component';
import { TableComponent } from './shared/components/table/table.component';
import { TableCellDirective } from './shared/components/table/table-cell.directive';
import { ReportFilesComponent } from './shared/components/report-files/report-files.component';
import { ReportReviewsComponent } from './pages/teacher/report-reviews/report-reviews.component';
import { MajorManagementComponent } from './pages/ldkbm/major-management/major-management.component';


import { DepartmentManagementFormComponent } from './pages/admin/department-management/department-management-form/department-management-form.component';
import { DepartmentTeacherFormComponent } from './pages/admin/department-management/department-teacher-form/department-teacher-form.component';
import { DepartmentTeacherViewComponent } from './pages/admin/department-management/department-teacher-view/department-teacher-view.component';
import { NotificationManagementFormComponent } from './pages/admin/notification-management/notification-management-form/notification-management-form.component';
import { ProgramManagementFormComponent } from './pages/admin/program-management/program-management-form/program-management-form.component';
import { UserManagementFormComponent } from './pages/admin/user-management/user-management-form/user-management-form.component';
import { MajorManagementFormComponent } from './pages/ldkbm/major-management/major-management-form/major-management-form.component';
import { StudentAssignmentFormComponent } from './pages/ldkbm/student-assignment/student-assignment-form/student-assignment-form.component';
import { StudentAssignmentStatsViewComponent } from './pages/ldkbm/student-assignment/student-assignment-stats-view/student-assignment-stats-view.component';
import { StudentAssignmentTeacherFormComponent } from './pages/ldkbm/student-assignment/student-assignment-teacher-form/student-assignment-teacher-form.component';
import { SurveyDashboardFormComponent } from './pages/ldkbm/survey-dashboard/survey-dashboard-form/survey-dashboard-form.component';
import { WeeklyLogFormComponent } from './pages/student/weekly-log/weekly-log-form/weekly-log-form.component';
import { WeeklyLogViewComponent } from './pages/student/weekly-log/weekly-log-view/weekly-log-view.component';
import { ApprovalRequestsViewComponent } from './pages/teacher/approval-requests/approval-requests-view/approval-requests-view.component';
import { ManageStudentsViewComponent } from './pages/teacher/manage-students/manage-students-view/manage-students-view.component';
import { ReportReviewsFormComponent } from './pages/teacher/report-reviews/report-reviews-form/report-reviews-form.component';
import { ReportReviewsViewComponent } from './pages/teacher/report-reviews/report-reviews-view/report-reviews-view.component';

import { RubricEvaluationFormComponent } from './pages/teacher/rubric-evaluation/rubric-evaluation-form/rubric-evaluation-form.component';
import { RubricEvaluationViewComponent } from './pages/teacher/rubric-evaluation/rubric-evaluation-view/rubric-evaluation-view.component';

import { FinalReportFormComponent } from './pages/student/final-report/final-report-form/final-report-form.component';
import { FinalReportViewComponent } from './pages/student/final-report/final-report-view/final-report-view.component';

@NgModule({
  declarations: [
    RoleManagementComponent,
    ModalContentComponent,
    FinalReportFormComponent,
    FinalReportViewComponent,
    RubricEvaluationFormComponent,
    RubricEvaluationViewComponent,
    DepartmentManagementFormComponent,
    DepartmentTeacherFormComponent,
    DepartmentTeacherViewComponent,
    NotificationManagementFormComponent,
    ProgramManagementFormComponent,
    UserManagementFormComponent,
    MajorManagementFormComponent,
    StudentAssignmentFormComponent,
    StudentAssignmentStatsViewComponent,
    StudentAssignmentTeacherFormComponent,
    SurveyDashboardFormComponent,
    WeeklyLogFormComponent,
    WeeklyLogViewComponent,
    ApprovalRequestsViewComponent,
    ManageStudentsViewComponent,
    ReportReviewsFormComponent,
    ReportReviewsViewComponent,
    WeeklyLogDetailsComponent, WeeklyLogHistoryComponent,
    ReportFilesComponent,
    ReportReviewsComponent,
    FirstLoginPasswordComponent,
    ProgramManagementComponent,
    TableComponent,
    TableCellDirective,
    AppComponent,
    HeaderComponent,
    SidebarComponent,
    MainLayoutComponent,
    CampaignManagementComponent,
    CampaignManagementFormComponent,
    CampaignManagementUnlockFormComponent,
    CloRubricConfigComponent,
    StudentAssignmentComponent,
    MajorManagementComponent,
    DatnDeclarationComponent,
    PaginationComponent,
    ModalComponent,
    DatnPlanComponent,
    WeeklyLogComponent,
    FinalReportComponent,
    AdminLayoutComponent,
    LdkbmLayoutComponent,
    StudentLayoutComponent,
    TeacherLayoutComponent,
    RubricEvaluationComponent,
    ScoreSummaryComponent,
    SurveyStudentComponent,
    SurveyDashboardComponent,
    GeneralDashboardComponent,
    ApprovalRequestsComponent,
    StudentDashboardComponent,
    StudentGradeReportComponent,
    TeacherDashboardComponent,
    ManageStudentsComponent,
    AdminDashboardComponent,
    AuthLayoutComponent,
    LoginComponent,
    RegisterComponent,
    DepartmentManagementComponent,
    UserManagementComponent,
    SystemSettingsComponent,
    NotificationManagementComponent,
    LdkbmScoreSummaryComponent,
    SetupPasswordComponent,
    StatusBadgeComponent,
    DatnReportComponent,
    WelcomeHeaderComponent,
    MetricCardComponent,
    DashboardLoadingComponent,
    ToastComponent
    
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    NzModalModule,
    CommonModule,
    AppRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    HttpClientModule
  ],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
