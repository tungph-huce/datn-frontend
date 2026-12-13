import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { CouncilScoringFormComponent } from './council-scoring-form/council-scoring-form.component';

@Component({
  selector: 'app-council-scoring',
  standalone: true,
  imports: [CommonModule, FormsModule, CouncilScoringFormComponent],
  templateUrl: './council-scoring.component.html',
  styleUrls: ['./council-scoring.component.scss'],
})
export class CouncilScoringComponent implements OnInit {
  councils: any[] = [];
  students: any[] = [];
  councilId: number | null = null;
  student: any = null;
  assessmentStage: 'M2' | 'M3' = 'M3';
  isSaving = false;
  get council(): any {
    return this.councils.find((council) => council.id === this.councilId);
  }
  get myRole(): string | undefined {
    return this.council?.members?.find(
      (member: any) => member.user_id === this.auth.getCurrentUser()?.userId
    )?.role;
  }
  constructor(
    private api: ApiService,
    private auth: AuthService,
    private toast: ToastService
  ) {}
  error = (error: any) => this.toast.error(error.message || 'Không thực hiện được thao tác.');
  ngOnInit(): void {
    this.api
      .get<any[]>('/base/councils')
      .subscribe({ next: (councils) => (this.councils = councils), error: this.error });
  }
  loadStudents(): void {
    if (this.isSaving) return;
    this.student = null;
    this.api
      .get<any[]>(`/base/councils/${this.councilId}/students`)
      .subscribe({ next: (students) => (this.students = students), error: this.error });
  }
  select(student: any): void {
    if (!this.isSaving) this.student = student;
  }
}
