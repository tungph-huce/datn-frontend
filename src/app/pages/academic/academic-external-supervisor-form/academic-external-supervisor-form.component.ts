import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-academic-external-supervisor-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './academic-external-supervisor-form.component.html',
  styleUrls: ['./academic-external-supervisor-form.component.scss'],
})
export class AcademicExternalSupervisorFormComponent {
  @Output() saved = new EventEmitter<void>();
  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  @Input() departmentId: number | null = null;
  @Input() campaignId: number | null = null;
  external = {
    full_name: '',
    email: '',
    organization: '',
    position: '',
    expertise: '',
    phone: '',
    password: '',
    academic_degree: 'THAC_SI',
  };

  addExternal(): void {
    this.api
      .post('/base/academic/external-supervisors', {
        ...this.external,
        department_id: this.departmentId,
        campaign_id: this.campaignId,
      })
      .subscribe({
        next: () => {
          this.external.password = '';
          this.toast.success('Đã tạo tài khoản và mời người hướng dẫn ngoài trường.');
          this.saved.emit();
        },
        error: this.error,
      });
  }
}
