import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FinalReportResponse } from '../../../core/models/base.model';
import { FileService } from '../../../core/services/file.service';

@Component({
  standalone: false,
  selector: 'app-report-files',
  templateUrl: './report-files.component.html',
})
export class ReportFilesComponent implements OnChanges, OnDestroy {
  @Input() files: FinalReportResponse[] = [];
  preview: SafeResourceUrl | null = null;
  previewName = '';
  loading = false;
  error = '';
  private objectUrl: string | null = null;
  private requestNumber = 0;
  constructor(
    private fileService: FileService,
    private sanitizer: DomSanitizer
  ) {}
  canPreview(file: FinalReportResponse): boolean {
    return /\.(pdf|png|jpe?g)$/i.test(file.file_name);
  }
  view(file: FinalReportResponse): void {
    this.closePreview();
    const request = ++this.requestNumber;
    this.loading = true;
    this.error = '';
    this.fileService.downloadFile(file.file_url).subscribe({
      next: (blob) => {
        if (request !== this.requestNumber) return;
        this.objectUrl = URL.createObjectURL(blob);
        this.preview = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
        this.previewName = file.file_name;
        this.loading = false;
      },
      error: () => {
        if (request === this.requestNumber) {
          this.loading = false;
          this.error = 'Không thể mở tệp. Vui lòng thử lại.';
        }
      },
    });
  }
  download(file: FinalReportResponse): void {
    this.error = '';
    this.fileService.downloadFile(file.file_url).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob),
          link = document.createElement('a');
        link.href = url;
        link.download = file.file_name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      },
      error: () => (this.error = 'Không thể tải tệp. Vui lòng thử lại.'),
    });
  }
  closePreview(): void {
    this.requestNumber++;
    this.loading = false;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.preview = null;
  }
  ngOnChanges(): void {
    this.requestNumber++;
    this.loading = false;
    this.error = '';
    this.closePreview();
  }
  ngOnDestroy(): void {
    this.requestNumber++;
    this.closePreview();
  }
}
