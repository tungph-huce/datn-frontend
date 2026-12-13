import { Component, Input, OnChanges } from '@angular/core';
import { WeeklyLogEventResponse } from '../../../core/models/base.model';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
@Component({
  standalone: false,
  selector: 'app-weekly-log-history',
  template: `
  <section class="mt-4 border-t pt-3 text-sm">
    <button type="button" (click)="toggle()" class="font-medium text-blue-800 underline">{{expanded ? 'Ẩn lịch sử' : 'Xem lịch sử gửi và xác nhận'}}</button>
    <div *ngIf="expanded" class="mt-3 space-y-3">
      <p *ngIf="loading">Đang tải lịch sử...</p><p *ngIf="error" role="alert" class="text-red-700">Không thể tải lịch sử. <button type="button" (click)="load()" class="underline">Thử lại</button></p>
      <p *ngIf="!loading && !error && !events.length" class="text-slate-500">Nhật ký cũ chưa có lịch sử được ghi nhận trước khi nâng cấp.</p>
      <details *ngFor="let event of events" class="rounded border border-slate-200 p-3"><summary class="cursor-pointer font-medium">{{label(event.event_type)}} · Bản {{event.revision}} · {{event.occurred_at | date:'dd/MM/yyyy HH:mm'}}</summary>
        <p class="my-2 text-xs text-slate-500">{{event.actor_name || 'Dữ liệu cũ, chưa ghi nhận người thực hiện'}}</p>
        <p class="mb-2 whitespace-pre-wrap"><strong>Nội dung:</strong> {{event.snapshot.content || 'Chưa ghi nhận'}}</p>
        <p class="mb-2 whitespace-pre-wrap"><strong>Kết quả:</strong> {{event.snapshot.results || 'Chưa ghi nhận'}}</p>
        <p class="mb-2" *ngIf="event.snapshot.completion_percentage != null"><strong>Mức độ hoàn thành:</strong> {{event.snapshot.completion_percentage}}%</p>
        <app-weekly-log-details [log]="event.snapshot"></app-weekly-log-details>
        <p *ngIf="event.snapshot.supervisor_comment" class="mt-3 whitespace-pre-wrap"><strong>Nhận xét GVHD:</strong> {{event.snapshot.supervisor_comment}}</p>
      </details>
    </div>
  </section>`,
})
export class WeeklyLogHistoryComponent implements OnChanges {
  @Input()
  logId: number | null = null;
  @Input()
  revision?: number | null;
  expanded = false;
  loading = false;
  error = false;
  events: WeeklyLogEventResponse[] = [];
  private request = 0;
  private loaded = false;
  constructor(private service: WeeklyLogService) {}
  ngOnChanges(): void {
    this.request++;
    this.loaded = false;
    this.expanded = false;
    this.loading = false;
    this.error = false;
    this.events = [];
  }
  toggle(): void {
    this.expanded = !this.expanded;
    if (this.expanded && !this.loaded) this.load();
  }
  load(): void {
    if (!this.logId) return;
    const request = ++this.request;
    this.loading = true;
    this.error = false;
    this.service.getHistory(this.logId).subscribe({
      next: (events) => {
        if (request === this.request) {
          this.events = events;
          this.loaded = true;
          this.loading = false;
        }
      },
      error: () => {
        if (request === this.request) {
          this.error = true;
          this.loading = false;
        }
      },
    });
  }
  label(type: string): string {
    return (
      (
        {
          SUBMITTED: 'Sinh viên gửi xác nhận',
          APPROVED: 'GVHD xác nhận',
          DRAFT_SAVED: 'Lưu bản nháp',
          LEGACY_IMPORTED: 'Ghi nhận dữ liệu cũ',
        } as Record<string, string>
      )[type] || type
    );
  }
}
