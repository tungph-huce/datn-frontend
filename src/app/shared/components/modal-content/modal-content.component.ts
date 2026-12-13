import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  standalone: false,
  selector: 'app-modal-content',
  templateUrl: './modal-content.component.html',
  styleUrls: ['./modal-content.component.scss'],
})
export class ModalContentComponent {
  @Input() title = '';
  @Input() saveText = 'Lưu lại';
  @Input() cancelText = 'Hủy bỏ';
  @Input() showFooter = true;
  @Input() saveButtonClass = '';
  @Input() busy = false;
  @Input() saveDisabled = false;
  @Output() close = new EventEmitter<void>();
  @Output() save = new EventEmitter<void>();
}
