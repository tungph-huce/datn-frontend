import { CommonModule } from '@angular/common';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { FinalReportResponse } from '../../../core/models/base.model';
import { FileService } from '../../../core/services/file.service';
import { ReportFilesComponent } from './report-files.component';

describe('Protected report file viewer', () => {
  let files: jasmine.SpyObj<FileService>;
  const pdf: FinalReportResponse = {
    id: 1,
    student_campaign_id: 17,
    file_name: 'Thuyết minh.pdf',
    file_url: '/uploads/DATN/student/report.pdf',
    file_size: 20,
    file_type: 'application/pdf',
    created_at: '',
  };
  beforeEach(async () => {
    files = jasmine.createSpyObj('FileService', ['downloadFile']);
    files.downloadFile.and.returnValue(of(new Blob(['%PDF-1.4'], { type: 'application/pdf' })));
    await TestBed.configureTestingModule({
      imports: [CommonModule],
      declarations: [ReportFilesComponent],
      providers: [{ provide: FileService, useValue: files }],
    }).compileComponents();
  });

  it('opens an authenticated blob in the embedded viewer and releases it when closed', () => {
    spyOn(URL, 'createObjectURL').and.returnValue('blob:report-preview');
    const revoke = spyOn(URL, 'revokeObjectURL');
    const fixture = TestBed.createComponent(ReportFilesComponent);
    fixture.componentInstance.files = [pdf];
    fixture.detectChanges();
    fixture.componentInstance.view(pdf);
    fixture.detectChanges();
    expect(files.downloadFile).toHaveBeenCalledOnceWith(pdf.file_url);
    expect(
      (fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement).getAttribute('src')
    ).toBe('blob:report-preview');
    fixture.componentInstance.closePreview();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(revoke).toHaveBeenCalledOnceWith('blob:report-preview');
  });

  it('does not reopen a preview after closing or switching the selected submission', () => {
    const response = new Subject<Blob>();
    files.downloadFile.and.returnValue(response);
    const create = spyOn(URL, 'createObjectURL');
    const fixture = TestBed.createComponent(ReportFilesComponent);
    fixture.detectChanges();
    fixture.componentInstance.view(pdf);
    fixture.componentInstance.closePreview();
    response.next(new Blob());
    expect(create).not.toHaveBeenCalled();
    fixture.componentInstance.view(pdf);
    fixture.componentInstance.ngOnChanges();
    response.next(new Blob());
    expect(create).not.toHaveBeenCalled();
    expect(fixture.componentInstance.loading).toBeFalse();
  });

  it('downloads other file formats and retains the blob until the browser starts the download', fakeAsync(() => {
    spyOn(URL, 'createObjectURL').and.returnValue('blob:report-download');
    const revoke = spyOn(URL, 'revokeObjectURL');
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    const fixture = TestBed.createComponent(ReportFilesComponent);
    fixture.detectChanges();
    const archive = { ...pdf, file_name: 'Mã nguồn.zip' };
    expect(fixture.componentInstance.canPreview(archive)).toBeFalse();
    fixture.componentInstance.download(archive);
    expect(files.downloadFile).toHaveBeenCalledOnceWith(archive.file_url);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revoke).not.toHaveBeenCalled();
    tick(10000);
    expect(revoke).toHaveBeenCalledOnceWith('blob:report-download');
  }));

  it('shows a recoverable error when permission or connection prevents loading a file', () => {
    files.downloadFile.and.returnValue(throwError(() => ({ status: 403 })));
    const fixture = TestBed.createComponent(ReportFilesComponent);
    fixture.detectChanges();
    fixture.componentInstance.view(pdf);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Không thể mở tệp');
    expect(fixture.componentInstance.loading).toBeFalse();
    expect(fixture.componentInstance.preview).toBeNull();
  });
});
