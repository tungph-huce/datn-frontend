import { Component, Input } from '@angular/core';
import { WeeklyLogResponse } from '../../../../core/models/base.model';

@Component({
  standalone: false,
    selector: 'app-weekly-log-view',
    templateUrl: './weekly-log-view.component.html',
    styleUrls: ['./weekly-log-view.component.scss']
})
export class WeeklyLogViewComponent {
    @Input() entry: WeeklyLogResponse | null = null;
}
