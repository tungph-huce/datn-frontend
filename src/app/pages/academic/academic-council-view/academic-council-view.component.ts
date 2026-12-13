import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-academic-council-view',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './academic-council-view.component.html',
  styleUrls: ['./academic-council-view.component.scss'],
})
export class AcademicCouncilViewComponent {
  @Input() councils: any[] = [];
  roleLabel(role: string): string {
    return role === 'PRESIDENT' ? 'Chủ tịch' : role === 'SECRETARY' ? 'Thư ký' : 'Ủy viên';
  }
  degreeLabel(degree: string | null): string {
    return degree === 'TIEN_SI'
      ? 'TS'
      : degree === 'THAC_SI'
        ? 'ThS'
        : degree === 'DAI_HOC'
          ? 'ĐH'
          : 'chưa khai báo trình độ';
  }
}
