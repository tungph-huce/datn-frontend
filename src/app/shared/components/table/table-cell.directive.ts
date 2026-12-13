import { Directive, Input, TemplateRef } from '@angular/core';

@Directive({
  standalone: false,
  selector: '[appTableCell]',
})
export class TableCellDirective {
  @Input('appTableCell') colKey!: string;

  constructor(public templateRef: TemplateRef<any>) {}
}
