import { Component, OnInit } from '@angular/core';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  standalone: false,
  selector: 'app-notification-management',
  templateUrl: './notification-management.component.html',
  styleUrls: ['./notification-management.component.scss'],
})
export class NotificationManagementComponent implements OnInit {
  isLoadingHistory = false;

  historyNotifications: any[] = [];

  historyTotal = 0;

  historyPage = 1;

  historyLimit = 10;
  constructor(private notificationService: NotificationService) {}
  ngOnInit(): void {
    this.loadHistory();
  }
  onNotificationSent(): void {
    setTimeout(() => this.loadHistory(), 1000);
  }
  loadHistory(): void {
    this.isLoadingHistory = true;
    this.notificationService.getNotifications(this.historyPage, this.historyLimit).subscribe({
      next: (res) => {
        this.historyNotifications = res.data || [];
        this.historyTotal = res.total || 0;
        this.isLoadingHistory = false;
      },
      error: () => {
        this.isLoadingHistory = false;
      },
    });
  }

  onPageChange(page: number): void {
    this.historyPage = page;
    this.loadHistory();
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
}
