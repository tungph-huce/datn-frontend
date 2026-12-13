import { ToastService } from '../../../core/services/toast.service';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  standalone: false,
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent {
  email = '';
  password = '';
  accountType: 'STUDENT' | 'STAFF' = 'STUDENT';
  showPassword = false;
  isLoading = false;
  constructor(
    private toastService: ToastService,
    private authService: AuthService,
    private router: Router
  ) {}

  onSubmit() {
    if (!this.email || !this.password) {
      this.toastService.error('Vui lòng nhập đầy đủ email/MSSV và mật khẩu');
      return;
    }

    this.isLoading = true;
    this.authService
      .login({
        email: this.accountType === 'STAFF' ? this.email : '',
        code: this.accountType === 'STUDENT' ? this.getStudentLoginCode() : undefined,
        account_type: this.accountType,
        password: this.password,
      })
      .subscribe({
        next: () => {
          this.isLoading = false;
          // Điều hướng về dashboard tương ứng với role
          const dashboardRoute = this.authService.getRoleDashboardRoute();
          this.router.navigate([dashboardRoute]);
        },
        error: (err: any) => {
          this.isLoading = false;
          // Backend trả { status: 0, message: "..." } — ApiService formatErrors trả error.error
          this.toastService.error(
            err?.message || err?.error?.message || 'Tài khoản hoặc mật khẩu không chính xác.'
          );
        },
      });
  }

  private getStudentLoginCode(): string {
    return this.email.trim().toUpperCase();
  }
}
