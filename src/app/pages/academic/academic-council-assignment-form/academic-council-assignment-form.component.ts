import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-academic-council-assignment-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './academic-council-assignment-form.component.html',
  styleUrls: ['./academic-council-assignment-form.component.scss'],
})
export class AcademicCouncilAssignmentFormComponent {
  @Output() saved = new EventEmitter<void>();
  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  @Input() councils: any[] = [];
  @Input() students: any[] = [];
  councilId: number | null = null;
  rescheduleDate = '';
  rescheduleRoom = '';

  assignCouncil(): void {
    const ids = this.students.filter((student) => student.selected).map((student) => student.id);
    if (!ids.length) {
      this.toast.error('Hãy chọn SV trong bảng.');
      return;
    }
    this.api.post(`/base/councils/${this.councilId}/students`, ids).subscribe({
      next: () => {
        this.toast.success('Đã phân công hội đồng.');
        this.saved.emit();
      },
      error: this.error,
    });
  }

  reschedule(): void {
    const date = this.rescheduleDate;
    this.api
      .put(`/base/councils/${this.councilId}/schedule`, {
        evaluation_date: date ? date.replace('T', ' ') + (date.length === 16 ? ':00' : '') : null,
        room: this.rescheduleRoom,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã cập nhật lịch và gửi thông báo.');
          this.saved.emit();
        },
        error: this.error,
      });
  }
}
