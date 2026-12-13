import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-academic-clo-binding-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './academic-clo-binding-form.component.html',
  styleUrls: ['./academic-clo-binding-form.component.scss'],
})
export class AcademicCloBindingFormComponent {
  @Output() saved = new EventEmitter<void>();
  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  @Input() campaignId: number | null = null;
  @Input() majors: any[] = [];
  @Input() sets: any[] = [];
  majorId: number | null = null;
  cohort = '68';
  setId: number | null = null;

  get matchingSets(): any[] {
    return this.sets.filter((set) => set.major_id === this.majorId && set.cohort === this.cohort);
  }

  bind(): void {
    this.api
      .post('/base/academic/cohort-clos', {
        campaign_id: this.campaignId,
        major_id: this.majorId,
        cohort: this.cohort,
        clo_set_id: this.setId,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã gán CLO cho ngành/khóa trong đợt.');
          this.saved.emit();
        },
        error: this.error,
      });
  }
}
