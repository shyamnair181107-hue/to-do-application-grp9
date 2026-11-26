import { TaskPriority, TaskStatus } from './task.model';

export type FocusMode = 'balanced' | 'deadline_first' | 'quick_wins';
export type AiRecommendedPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export type WorkloadLevel = 'Light' | 'Moderate' | 'Heavy' | 'Overloaded';

export interface AiTaskStats {
  totalTasks: number;
  activeCount: number;
  completedCount: number;
  overdueCount: number;
  dueTodayCount: number;
}

export interface PrioritizedTask {
  taskId: string;
  title: string;
  description: string;
  dueDate: string;
  currentPriority: TaskPriority;
  status: TaskStatus;
  category: string;
  recommendedPriority: AiRecommendedPriority;
  urgencyAssessment: string;
  explanation: string;
  recommendedAction: string;
  completionOrder: number;
  priorityChanged: boolean;
}

export interface AiPrioritizeResponse {
  success: boolean;
  engineMode: string;
  model: string;
  generatedAt: string;
  stats: AiTaskStats;
  summary: string;
  prioritizedTasks: PrioritizedTask[];
}

export interface DailyPlanBlock {
  type: 'task' | 'break';
  taskId: string | null;
  taskName: string;
  suggestedStartTime: string;
  suggestedEndTime: string;
  estimatedDurationMinutes: number;
  recommendedPriority: AiRecommendedPriority;
  reason: string;
}

export interface UnscheduledTask {
  taskId: string;
  taskName: string;
  reason: string;
}

export interface AiDailyPlanResponse {
  success: boolean;
  engineMode: string;
  model: string;
  generatedAt: string;
  stats: AiTaskStats;
  planDate: string;
  startTime: string;
  endTime: string;
  availableHours: number;
  breakMinutes: number;
  dailyProductivityGoal: string;
  durationAssumptionNote: string;
  breakRecommendations: string[];
  warnings: string[];
  schedule: DailyPlanBlock[];
  unscheduledTasks: UnscheduledTask[];
}

export interface TopFocusTask {
  taskId: string;
  title: string;
  recommendedPriority: AiRecommendedPriority;
  reason: string;
}

export interface ImmediateAttentionTask {
  taskId: string;
  title: string;
  dueDate: string;
  urgencyReason: string;
}

export interface AiInsightsResponse {
  success: boolean;
  engineMode: string;
  model: string;
  generatedAt: string;
  stats: AiTaskStats;
  dailyGoal: string;
  workloadLevel: WorkloadLevel;
  workloadAssessment: string;
  topThreeTasks: TopFocusTask[];
  immediateAttention: ImmediateAttentionTask[];
  taskManagementSuggestions: string[];
  productivityTips: string[];
  motivationalMessage: string;
}
