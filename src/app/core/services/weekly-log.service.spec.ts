import { of } from 'rxjs';
import { ApiService } from './api.service';
import { WeeklyLogService } from './weekly-log.service';

describe('WeeklyLogService confirmation', () => {
  it('loads the authorized schedule for a specific student enrollment', () => {
    const api = jasmine.createSpyObj<ApiService>('ApiService', ['get']);
    api.get.and.returnValue(
      of({ week_count: 15, required_log_weeks: [1, 2], required_logs_approved: false })
    );
    new WeeklyLogService(api)
      .getSchedule(81)
      .subscribe((schedule) => expect(schedule.week_count).toBe(15));
    expect(api.get).toHaveBeenCalledOnceWith('/base/weekly-logs/schedule?student_campaign_id=81');
  });
  it('loads the teacher queue and sends Vietnamese comments in a JSON body', () => {
    const api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'patch']);
    api.get.and.returnValue(of([]));
    api.patch.and.returnValue(of({}));
    const service = new WeeklyLogService(api);
    service.getPending().subscribe();
    service.approveWeeklyLog(81, 'Hoàn thành tốt').subscribe();
    expect(api.get).toHaveBeenCalledOnceWith('/base/weekly-logs/pending');
    expect(api.patch).toHaveBeenCalledOnceWith('/base/weekly-logs/81/approve', {
      comment: 'Hoàn thành tốt',
    });
  });
});
