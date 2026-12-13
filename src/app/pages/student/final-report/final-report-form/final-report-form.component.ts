import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { FileService } from '../../../../core/services/file.service';
import { FinalReportService } from '../../../../core/services/final-report.service';
import { FinalReportRequest, ReportItem } from '../../../../core/models/request.model';
import {
  FinalReportResponse,
  StudentCampaignResponse,
  ReportSubmissionResponse,
} from '../../../../core/models/base.model';
interface UploadingFile {
  name: string;
  progress: number;
  isUploading: boolean;
  sizeUploaded: string;
  totalSize: string;
}

@Component({
  standalone: false,
  selector: 'app-final-report-form',
  templateUrl: './final-report-form.component.html',
  styleUrls: ['./final-report-form.component.scss'],
})
export class FinalReportFormComponent implements OnChanges, OnDestroy {
  @Input() studentCampaign: StudentCampaignResponse | null = null;
  @Input() sourceFiles: FinalReportResponse[] = [];
  @Input() latestSubmission: ReportSubmissionResponse | null = null;
  @Input() canAccess = false;
  @Input() isReadOnly = true;
  @Output() saved = new EventEmitter<void>();
  @Output() draftStateChange = new EventEmitter<{ busy: boolean; pending: boolean }>();
  private requests = new Subscription();
  private uploadProgressInterval?: ReturnType<typeof setInterval>;
  private uploadCompletionTimeout?: ReturnType<typeof setTimeout>;
  isSaving = false;

  attachedFiles: FinalReportResponse[] = [];

  uploadingFile: UploadingFile | null = null;

  isAgreed: boolean = false;

  documentType = 'Baocao';

  readonly documentTypes = [
    { value: 'Baocao', label: 'Thuyết minh ĐATN (PDF bắt buộc)' },
    { value: 'Tomtat', label: 'Bản tóm tắt' },
    { value: 'Slides', label: 'Slide bảo vệ' },
    { value: 'Drawings', label: 'Bản vẽ / mô hình' },
    { value: 'Code', label: 'Mã nguồn' },
    { value: 'Data', label: 'Dữ liệu / bảng tính' },
    { value: 'Similarity', label: 'Kết quả kiểm tra trùng lặp' },
    { value: 'Forms', label: 'Phiếu, biên bản' },
    { value: 'Khac', label: 'Khác' },
  ];

  readonly acceptedTypes =
    '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.zip,.rar,.7z,.dwg,.dxf,.ifc,.rvt,.png,.jpg,.jpeg';
  constructor(
    private toastService: ToastService,
    private fileService: FileService,
    private finalReportService: FinalReportService
  ) {}
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['sourceFiles']) this.attachedFiles = [...this.sourceFiles];
  }
  ngOnDestroy(): void {
    this.requests.unsubscribe();
    clearInterval(this.uploadProgressInterval);
    clearTimeout(this.uploadCompletionTimeout);
  }
  private emitDraftState(): void {
    this.draftStateChange.emit({
      busy: this.isSaving || this.uploadingFile !== null,
      pending: this.hasPendingFiles(),
    });
  }
  onFileSelected(event: any): void {
    if (!this.canAccess || this.isReadOnly || this.isSaving || this.uploadingFile) return;
    const file: File = event.target.files[0];
    if (!file) return;

    // Check size limit (50MB)
    if (file.size > 50 * 1024 * 1024) {
      this.showError('File vượt quá dung lượng 50MB cho phép.');
      return;
    }

    this.uploadingFile = {
      name: file.name,
      progress: 0,
      isUploading: true,
      sizeUploaded: '0 MB',
      totalSize: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
    };

    // Simulate progress
    this.uploadProgressInterval = setInterval(() => {
      if (this.uploadingFile && this.uploadingFile.progress < 90) {
        this.uploadingFile.progress += 10;
        this.uploadingFile.sizeUploaded =
          ((this.uploadingFile.progress / 100) * parseFloat(this.uploadingFile.totalSize)).toFixed(
            2
          ) + ' MB';
      }
    }, 200);

    this.requests.add(
      this.fileService.uploadFile(file, this.studentCampaign!.id, this.documentType).subscribe({
        next: (res) => {
          clearInterval(this.uploadProgressInterval);
          const fileRes = res;

          if (this.uploadingFile) {
            this.uploadingFile.progress = 100;
            this.uploadingFile.sizeUploaded = this.uploadingFile.totalSize;
          }

          this.uploadCompletionTimeout = setTimeout(() => {
            this.uploadingFile = null;
            // Add to temporary list (haven't submitted to final_reports yet)
            const newReport: FinalReportResponse = {
              id: 0, // Temp ID
              student_campaign_id: this.studentCampaign!.id,
              file_name: fileRes.file_name,
              file_url: fileRes.file_url,
              file_size: fileRes.file_size,
              file_type: fileRes.file_type,
              created_at: new Date().toISOString(),
            };
            this.attachedFiles.push(newReport);
            this.emitDraftState();
          }, 500);
        },
        error: (err) => {
          clearInterval(this.uploadProgressInterval);
          this.uploadingFile = null;
          this.emitDraftState();
          this.showError('Lỗi khi tải file: ' + (err.error?.message || err.message));
        },
      })
    );
    this.emitDraftState();
  }
  deleteFile(index: number, report: FinalReportResponse): void {
    if (this.isReadOnly || this.isSaving) return;
    // Bỏ khỏi bản chuẩn bị nộp; tệp trong lịch sử đã nộp vẫn được giữ nguyên.
    this.attachedFiles.splice(index, 1);
    this.emitDraftState();
  }
  submitReport(): void {
    if (
      !this.studentCampaign ||
      !this.canAccess ||
      this.isReadOnly ||
      this.isSaving ||
      this.uploadingFile
    )
      return;
    const pendingFiles = this.getPendingFiles();
    if (!this.hasPendingFiles()) {
      this.showError('Vui lòng thêm tệp mới hoặc cập nhật danh sách tệp trước khi nộp.');
      return;
    }

    if (!this.attachedFiles.some((f) => (f.file_url || '').toLowerCase().endsWith('.pdf'))) {
      this.showError('Hồ sơ phải có file thuyết minh định dạng PDF (Điều 9.2).');
      return;
    }

    const reports: ReportItem[] = pendingFiles.map((f) => ({
      file_name: f.file_name,
      file_url: f.file_url,
      file_size: f.file_size,
      file_type: f.file_type,
    }));

    const request: FinalReportRequest = {
      student_campaign_id: this.studentCampaign.id,
      reports: reports,
      retained_report_ids: this.attachedFiles.filter((file) => file.id > 0).map((file) => file.id),
    };

    this.isSaving = true;
    this.emitDraftState();
    this.requests.add(
      this.finalReportService.submitFinalReports(request).subscribe({
        next: (res) => {
          this.isSaving = false;
          this.attachedFiles = [
            ...this.attachedFiles.filter((file) => file.id > 0),
            ...this.unwrapList(res),
          ];
          this.isAgreed = false;
          this.showSuccess('Đã gửi báo cáo cho GVHD xem xét.');
          this.emitDraftState();
          this.saved.emit();
        },
        error: (err) => {
          this.isSaving = false;
          this.emitDraftState();
          this.showError('Lỗi khi nộp báo cáo: ' + (err.error?.message || err.message));
        },
      })
    );
  }
  hasSubmittedReport(): boolean {
    return this.attachedFiles.some((file) => file.id > 0);
  }

  hasPendingFiles(): boolean {
    if (this.getPendingFiles().length > 0) return true;
    const ids = this.attachedFiles.filter((file) => file.id > 0).map((file) => file.id);
    const previous = this.latestSubmission?.files.map((file) => file.id) || [];
    return (
      !!this.latestSubmission &&
      (ids.length !== previous.length || ids.some((id) => !previous.includes(id)))
    );
  }
  restoreFiles(): void {
    if (!this.isSaving && !this.uploadingFile) {
      this.attachedFiles = [...(this.latestSubmission?.files || [])];
      this.emitDraftState();
    }
  }
  getReportStatusLabel(): string {
    return this.hasSubmittedReport() ? 'Đã nộp' : 'Chưa nộp';
  }

  private getPendingFiles(): FinalReportResponse[] {
    return this.attachedFiles.filter((file) => !file.id || file.id <= 0);
  }

  private unwrapList(value: any): FinalReportResponse[] {
    return Array.isArray(value) ? value : value?.data || value?.payload || [];
  }

  getFileIcon(fileName: string): string {
    if (fileName.endsWith('.pdf')) return 'picture_as_pdf';
    if (fileName.endsWith('.zip') || fileName.endsWith('.rar')) return 'folder_zip';
    if (fileName.endsWith('.doc') || fileName.endsWith('.docx')) return 'description';
    return 'insert_drive_file';
  }

  formatSize(bytes: number): string {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  downloadReport(file: FinalReportResponse): void {
    if (!file.file_url.startsWith('/uploads/')) {
      this.toastService.error('Đường dẫn báo cáo không hợp lệ.');
      return;
    }
    this.fileService.downloadFile(file.file_url).subscribe({
      next: (blob) => {
        // Gắn thẻ <a> vào DOM và thu hồi URL sau khi trình duyệt bắt đầu tải; thu hồi ngay sẽ làm hỏng tệp ở một số trình duyệt.
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.file_name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      },
      error: () => this.toastService.error('Không thể tải báo cáo.'),
    });
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
}
