import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-academic-council-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './academic-council-form.component.html',
  styleUrls: ['./academic-council-form.component.scss'],
})
export class AcademicCouncilFormComponent {
  @Output() saved = new EventEmitter<void>();
  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  @Input() dcId: number | null = null;
  @Input() teachers: any[] = [];
  councilName = '';
  councilDate = '';
  councilRoom = '';
  memberRows: any[] = [
    { user_id: null, role: 'PRESIDENT', weight: null },
    { user_id: null, role: 'SECRETARY', weight: null },
    { user_id: null, role: 'MEMBER', weight: null },
  ];

  degreeLabel(degree: string | null): string {
    return degree === 'TIEN_SI'
      ? 'TS'
      : degree === 'THAC_SI'
        ? 'ThS'
        : degree === 'DAI_HOC'
          ? 'ĐH'
          : 'chưa khai báo trình độ';
  }

  weightTotal(): number | null {
    const weights = this.memberRows.filter(
      (member) => member.weight !== null && member.weight !== '' && member.weight !== undefined
    );
    return weights.length ? weights.reduce((sum, member) => sum + Number(member.weight), 0) : null;
  }

  createCouncil(): void {
    const members = this.memberRows.map((member) => ({
      user_id: member.user_id,
      role: member.role,
      weight: member.weight === '' || member.weight === undefined ? null : member.weight,
    }));
    this.api
      .post('/base/councils', {
        department_campaign_id: this.dcId,
        name: this.councilName,
        members,
        evaluation_date: this.councilDate
          ? this.councilDate.replace('T', ' ') + (this.councilDate.length === 16 ? ':00' : '')
          : null,
        room: this.councilRoom || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã tạo hội đồng.');
          this.saved.emit();
        },
        error: this.error,
      });
  }
}
