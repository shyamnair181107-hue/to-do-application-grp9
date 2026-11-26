import { Task, TaskCategory, TaskPriority, TaskStatus } from './task.model';

export type FocusMode = 'balanced' | 'deadline-first' | 'quick-wins' | 'deep-work';
export type EnergyPeak = 'morning' | 'afternoon' | 'evening';
export type UrgencyTag = 'Overdue' | 'Due Today' | 'Due Soon' | 'Scheduled' | 'Flexible';

export interface PrioritizedTask extends Task {
  aiScore: number;
  aiRank: number;
  urgencyTag: UrgencyTag;
  estimatedMinutes: number;
  recommendedPriority: TaskPriority;
  priorityMismatch: boolean;
  aiReasoning: string;
  suggestedAction: string;
}

export interface AiPrioritizeSummary {
  totalActive: number;
  totalCompleted: number;
  overdueCount: number;
  dueTodayCount: number;
  highImpactCount: number;
  quickWinsCount: number;
  priorityAdjustmentsSuggested: number;
  focusTip: string;
  engineMode: string;
}

export interface AiPrioritizeResponse {
  success: boolean;
  focusMode: FocusMode;
  generatedAt: string;
  prioritizedTasks: PrioritizedTask[];
  summary: AiPrioritizeSummary;
}

export interface DailyPlanBlock {
  id: string;
  type: 'task' | 'break';
  startTime: string;
  endTime: string;
  durationMinutes: number;
  taskId?: string;
  title: string;
  description?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  recommendedPriority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string;
  aiScore?: number;
  urgencyTag?: UrgencyTag;
  energyLevel: 'High' | 'Medium' | 'Low';
  tip: string;
}

export interface DailyPlanInsights {
  totalPlannedMinutes: number;
  breakMinutesTotal: number;
  focusBlocksCount: number;
  utilizationPercentage: number;
  completionForecast: string;
  coachingNote: string;
  engineMode: string;
}

export interface AiDailyPlanResponse {
  success: boolean;
  planDate: string;
  config: {
    startHour: number;
    endHour: number;
    breakMinutes: number;
    energyPeak: EnergyPeak;
    focusMode: FocusMode;
  };
  schedule: DailyPlanBlock[];
  unscheduledTasks: PrioritizedTask[];
  dailyInsights: DailyPlanInsights;
}
