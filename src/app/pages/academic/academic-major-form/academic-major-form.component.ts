import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-academic-major-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './academic-major-form.component.html',
  styleUrls: ['./academic-major-form.component.scss'],
})
export class AcademicMajorFormComponent {
  @Output() saved = new EventEmitter<void>();
  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  @Input() departmentId: number | null = null;
  majorCode = '';
  majorName = '';

  createMajor(): void {
    this.api
      .post('/base/academic/majors', {
        department_id: this.departmentId,
        code: this.majorCode,
        name: this.majorName,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã thêm ngành.');
          this.saved.emit();
        },
        error: this.error,
      });
  }
}
