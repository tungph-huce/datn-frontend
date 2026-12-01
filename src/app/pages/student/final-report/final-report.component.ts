import { ToastService } from '../../../core/services/toast.service';
import { Component, OnInit } from '@angular/core';
import { StudentCampaignService } from '../../../core/services/student-campaign.service';
import { FileService } from '../../../core/services/file.service';
import { FinalReportService } from '../../../core/services/final-report.service';
import { FinalReportRequest, ReportItem } from '../../../core/models/request.model';
import { FinalReportResponse, StudentCampaignResponse, ReportSubmissionResponse } from '../../../core/models/base.model';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';
import { WeeklyLogService } from '../../../core/services/weekly-log.service';
import { forkJoin } from 'rxjs';
import { reportReviewLabel } from '../../../core/utils/report-review';

interface UploadingFile {
  name: string;
  progress: number;
  isUploading: boolean;
  sizeUploaded: string;
  totalSize: string;
}

@Component({
  selector: 'app-final-report',
  templateUrl: './final-report.component.html',
  styleUrls: ['./final-report.component.scss']
})
export class FinalReportComponent implements OnInit {
  isLoading = false;
  isSaving = false;
  studentCampaign: StudentCampaignResponse | null = null;
  attachedFiles: FinalReportResponse[] = [];
  submissions: ReportSubmissionResponse[] = [];
  reportLoadError = false;
  reviewLabel = reportReviewLabel;
  uploadingFile: UploadingFile | null = null;

  isAgreed: boolean = false;
  /** Loại tài liệu theo Điều 9.4b; thuyết minh PDF là bắt buộc (Điều 9.2). */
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
    { value: 'Khac', label: 'Khác' }
  ];
  readonly acceptedTypes = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.zip,.rar,.7z,.dwg,.dxf,.ifc,.rvt,.png,.jpg,.jpeg';
  canAccess = false; // Kế hoạch được duyệt và các nhật ký đến hạn đã được xác nhận.
  accessMessage = '';

  constructor(private toastService: ToastService, private studentCampaignService: StudentCampaignService,
    private fileService: FileService,
    private finalReportService: FinalReportService,
    private authService: AuthService,
    private weeklyLogService: WeeklyLogService) {}

  ngOnInit(): void {
    this.loadMyCampaign();
  }

  loadMyCampaign(): void {
    this.isLoading = true;
    this.studentCampaignService.getMyCampaigns().subscribe({
      next: (res) => {
        const campaigns = Array.isArray(res) ? res : (res.data || res.payload || []);
        if (campaigns.length > 0) {
          this.studentCampaign = campaigns[0];
          const plans = this.studentCampaign!.datn_plans || [];
          const planApproved = plans.length > 0 && plans.every((plan: any) =>
            plan.gvhd_status === 'APPROVED'
          );
          if (!planApproved) {
            this.canAccess = false;
            this.accessMessage = 'Bạn cần có kế hoạch ĐATN được GVHD phê duyệt đầy đủ.';
            this.isLoading = false;
            return;
          }
          this.loadAccessAndReports();
        } else {
          this.isLoading = false;
        }
      },
      error: () => {
        this.accessMessage = 'Không thể tải hồ sơ ĐATN. Vui lòng thử lại.';
        this.isLoading = false;
      }
    });
  }

  loadAccessAndReports(): void {
    if (!this.studentCampaign) return;

    this.weeklyLogService.getSchedule(this.studentCampaign.id).subscribe({
      next: (schedule) => {
        this.canAccess = schedule.required_logs_approved;
        this.accessMessage = schedule.report_block_reason || 'Cần GVHD xác nhận đủ các nhật ký theo kế hoạch trước khi nộp báo cáo.';
        this.loadFinalReports();
      },
      error: () => {
        this.canAccess = false;
        this.accessMessage = 'Không thể kiểm tra điều kiện nộp báo cáo. Vui lòng thử lại.';
        this.isLoading = false;
      }
    });
  }

  loadFinalReports(): void {
    if (!this.studentCampaign) return;
    this.isLoading = true;
    this.reportLoadError = false;
    
    forkJoin({ files: this.finalReportService.getFinalReports(this.studentCampaign.id),
      submissions: this.finalReportService.getSubmissions(this.studentCampaign.id) }).subscribe({
      next: ({ files, submissions }) => {
        this.submissions = [...submissions].sort((a,b) => b.revision-a.revision);
        this.attachedFiles = [...(this.latestSubmission?.files || this.unwrapList(files))];
        this.isLoading = false;
      },
      error: () => {
        this.reportLoadError = true;
        this.isLoading = false;
      }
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
      totalSize: (file.size / (1024 * 1024)).toFixed(2) + ' MB'
    };

    // Simulate progress
    const interval = setInterval(() => {
      if (this.uploadingFile && this.uploadingFile.progress < 90) {
        this.uploadingFile.progress += 10;
        this.uploadingFile.sizeUploaded = ((this.uploadingFile.progress / 100) * parseFloat(this.uploadingFile.totalSize)).toFixed(2) + ' MB';
      }
    }, 200);

    this.fileService.uploadFile(file, this.studentCampaign!.id, this.documentType).subscribe({
      next: (res) => {
        clearInterval(interval);
        const fileRes = res;
        
        if (this.uploadingFile) {
          this.uploadingFile.progress = 100;
          this.uploadingFile.sizeUploaded = this.uploadingFile.totalSize;
        }

        setTimeout(() => {
          this.uploadingFile = null;
          // Add to temporary list (haven't submitted to final_reports yet)
          const newReport: FinalReportResponse = {
            id: 0, // Temp ID
            student_campaign_id: this.studentCampaign!.id,
            file_name: fileRes.file_name,
            file_url: fileRes.file_url,
            file_size: fileRes.file_size,
            file_type: fileRes.file_type,
            created_at: new Date().toISOString()
          };
          this.attachedFiles.push(newReport);
        }, 500);
      },
      error: (err) => {
        clearInterval(interval);
        this.uploadingFile = null;
        this.showError('Lỗi khi tải file: ' + (err.error?.message || err.message));
      }
    });
  }

  deleteFile(index: number, report: FinalReportResponse): void {
    if (this.isReadOnly || this.isSaving) return;
    // Bỏ khỏi bản chuẩn bị nộp; tệp trong lịch sử đã nộp vẫn được giữ nguyên.
    this.attachedFiles.splice(index, 1);
  }

  submitReport(): void {
    if (!this.studentCampaign || !this.canAccess || this.isReadOnly || this.isSaving || this.uploadingFile) return;
    const pendingFiles = this.getPendingFiles();
    if (!this.hasPendingFiles()) {
      this.showError('Vui lòng thêm tệp mới hoặc cập nhật danh sách tệp trước khi nộp.');
      return;
    }

    if (!this.attachedFiles.some(f => (f.file_url || '').toLowerCase().endsWith('.pdf'))) {
      this.showError('Hồ sơ phải có file thuyết minh định dạng PDF (Điều 9.2).');
      return;
    }

    const reports: ReportItem[] = pendingFiles.map(f => ({
      file_name: f.file_name,
      file_url: f.file_url,
      file_size: f.file_size,
      file_type: f.file_type
    }));

    const request: FinalReportRequest = {
      student_campaign_id: this.studentCampaign.id,
      reports: reports,
      retained_report_ids: this.attachedFiles.filter(file => file.id > 0).map(file => file.id)
    };

    this.isSaving = true;
    this.finalReportService.submitFinalReports(request).subscribe({
      next: (res) => {
        this.isSaving = false;
        this.attachedFiles = [
          ...this.attachedFiles.filter(file => file.id > 0),
          ...this.unwrapList(res)
        ];
        this.isAgreed = false;
        this.showSuccess('Đã gửi báo cáo cho GVHD xem xét.');
        this.loadFinalReports();
      },
      error: (err) => {
        this.isSaving = false;
        this.showError('Lỗi khi nộp báo cáo: ' + (err.error?.message || err.message));
      }
    });
  }

  hasSubmittedReport(): boolean {
    return this.attachedFiles.some(file => file.id > 0);
  }

  hasPendingFiles(): boolean {
    if (this.getPendingFiles().length > 0) return true;
    const ids = this.attachedFiles.filter(file => file.id > 0).map(file => file.id);
    const previous = this.latestSubmission?.files.map(file => file.id) || [];
    return !!this.latestSubmission && (ids.length !== previous.length || ids.some(id => !previous.includes(id)));
  }

  get latestSubmission(): ReportSubmissionResponse | null { return this.submissions[0] || null; }
  restoreFiles(): void {
    if (!this.isSaving && !this.uploadingFile) this.attachedFiles = [...(this.latestSubmission?.files || [])];
  }
  get isReadOnly(): boolean {
    return this.reportLoadError || this.isLoading || this.latestSubmission?.review_status === 'PENDING'
      || ['M3_EVALUATED', 'COMPLETED'].includes(this.studentCampaign?.status || '');
  }
  get submissionLockReason(): string {
    if (this.reportLoadError) return 'Không thể tải trạng thái báo cáo. Vui lòng tải lại trước khi chỉnh sửa.';
    return ['M3_EVALUATED', 'COMPLETED'].includes(this.studentCampaign?.status || '')
      ? 'Hồ sơ đã được dùng chấm bảo vệ hoặc công nhận hoàn thành. Bạn có thể xem lại các tệp và phản hồi.'
      : 'Báo cáo đang chờ GVHD xem xét. Bạn sẽ nhận được thông báo khi GVHD phản hồi.';
  }

  getReportStatusLabel(): string {
    return this.hasSubmittedReport() ? 'Đã nộp' : 'Chưa nộp';
  }

  private getPendingFiles(): FinalReportResponse[] {
    return this.attachedFiles.filter(file => !file.id || file.id <= 0);
  }

  private unwrapList(value: any): FinalReportResponse[] {
    return Array.isArray(value) ? value : (value?.data || value?.payload || []);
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

  getFileUrl(fileUrl: string): string {
    if (!fileUrl) return '#';
    if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
    return `${environment.apiUrl}${fileUrl}`;
  }

  downloadReport(file: FinalReportResponse): void {
    if (!file.file_url.startsWith('/uploads/')) {
      this.toastService.error('Đường dẫn báo cáo không hợp lệ.'); return;
    }
    this.fileService.downloadFile(file.file_url).subscribe({
      next: blob => {
        // Gắn thẻ <a> vào DOM và thu hồi URL sau khi trình duyệt bắt đầu tải; thu hồi ngay sẽ làm hỏng tệp ở một số trình duyệt.
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a'); link.href = url; link.download = file.file_name;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      },
      error: () => this.toastService.error('Không thể tải báo cáo.')
    });
  }

  showError(msg: string): void {
    this.toastService.error(msg);
  }

  showSuccess(msg: string): void {
    this.toastService.success(msg);
  }
}
