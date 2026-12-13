import { Component, Input, OnChanges } from '@angular/core';
import { FinalReportResponse, WeeklyLogResponse } from '../../../core/models/base.model';
@Component({
  standalone: false,
  selector: 'app-weekly-log-details',
  template: `
  <div *ngIf="log as entry" class="space-y-3 text-sm">
    <div><h4 class="font-semibold">Công việc tiếp theo</h4><p class="whitespace-pre-wrap rounded border border-slate-200 p-3">{{entry.next_work || 'Chưa ghi nhận trong nhật ký cũ.'}}</p></div>
    <div class="grid gap-3 sm:grid-cols-2">
      <p *ngIf="entry.period_start"><strong>Thời gian thực hiện:</strong> {{entry.period_start | date:'dd/MM/yyyy'}} – {{entry.period_end | date:'dd/MM/yyyy'}}</p>
      <p *ngIf="entry.work_mode"><strong>Loại công việc:</strong> {{entry.work_mode === 'GROUP' ? 'Theo nhóm' : entry.work_mode === 'MIXED' ? 'Cá nhân và nhóm' : 'Cá nhân'}}</p>
      <p *ngIf="entry.work_hours != null"><strong>Thời gian làm việc:</strong> {{entry.work_hours}} giờ</p>
    </div>
    <p *ngIf="entry.knowledge_skills" class="whitespace-pre-wrap"><strong>Kiến thức/kỹ năng áp dụng:</strong> {{entry.knowledge_skills}}</p>
    <p *ngIf="entry.adjustments" class="whitespace-pre-wrap"><strong>Nội dung cần bổ sung, chỉnh sửa:</strong> {{entry.adjustments}}</p>
    <p *ngIf="entry.self_assessment" class="whitespace-pre-wrap"><strong>Tự đánh giá và rút kinh nghiệm:</strong> {{entry.self_assessment}}</p>
    <section *ngIf="files.length || links.length" class="space-y-2"><h4 class="font-semibold">Minh chứng</h4><app-report-files [files]="files"></app-report-files>
      <a *ngFor="let link of links" [href]="link.url" target="_blank" rel="noopener noreferrer" class="block break-all text-blue-800 underline">{{link.name || link.url}}</a>
    </section>
  </div>`,
})
export class WeeklyLogDetailsComponent implements OnChanges {
  @Input()
  log: WeeklyLogResponse | null = null;
  files: FinalReportResponse[] = [];
  links: {
    url: string;
    name?: string;
  }[] = [];
  ngOnChanges(): void {
    const evidence = this.log?.evidence || [];
    this.files = evidence
      .filter((item) => item.kind === 'FILE')
      .map((item) => ({
        id: 0,
        student_campaign_id: this.log!.student_campaign_id,
        file_name: item.name || 'Minh chứng',
        file_url: item.url,
        file_size: item.file_size || 0,
        file_type: item.file_type || '',
        created_at: '',
      }));
    this.links = evidence.filter((item) => item.kind === 'LINK' && /^https?:\/\//i.test(item.url));
  }
}
