import { WeeklyLogResponse } from '../../../core/models/base.model';

export interface WeeklyLogView {
    id?: number;
    weekNumber: number;
    startDate?: string;
    endDate?: string;
    status: 'confirmed' | 'active' | 'locked';
    submittedAt?: string | null;
    tasks: string[];
    results: string;
    completionPercentage: number;
    isCollapsed: boolean;
    record?: WeeklyLogResponse;
}
