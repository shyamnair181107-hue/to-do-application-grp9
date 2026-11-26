import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import {
  AiDailyPlanResponse,
  AiInsightsResponse,
  AiPrioritizeResponse,
  AiRecommendedPriority,
  FocusMode,
} from '../models/ai.model';
import { Task } from '../models/task.model';
import { TaskService } from './task.service';
import { ToastService } from './toast.service';

@Injectable({
  providedIn: 'root',
})
export class AiService {
  private http = inject(HttpClient);
  private taskService = inject(TaskService);
  private toastService = inject(ToastService);

  private readonly API_URL = `${environment.apiUrl}/ai`;

  isPrioritizing = signal<boolean>(false);
  isPlanning = signal<boolean>(false);
  isLoadingInsights = signal<boolean>(false);
  isApplying = signal<boolean>(false);

  prioritizeError = signal<string | null>(null);
  planError = signal<string | null>(null);
  insightsError = signal<string | null>(null);

  prioritizeResult = signal<AiPrioritizeResponse | null>(null);
  dailyPlanResult = signal<AiDailyPlanResponse | null>(null);
  insightsResult = signal<AiInsightsResponse | null>(null);

  prioritizeTasks(focusMode: FocusMode = 'balanced', categoryFilter: string = 'all'): void {
    if (this.isPrioritizing()) return;
    this.isPrioritizing.set(true);
    this.prioritizeError.set(null);

    this.http
      .post<AiPrioritizeResponse>(`${this.API_URL}/prioritize-tasks`, {
        focusMode,
        categoryFilter,
      })
      .subscribe({
        next: (res) => {
          this.prioritizeResult.set(res);
          this.isPrioritizing.set(false);
        },
        error: (err) => {
          this.isPrioritizing.set(false);
          const msg = err.error?.message || 'Failed to prioritize tasks with Google Gemini.';
          this.prioritizeError.set(msg);
          this.toastService.show(msg, 'error');
        },
      });
  }

  generateDailyPlan(options: {
    planDate: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    defaultTaskDurationMinutes: number;
  }): void {
    if (this.isPlanning()) return;
    this.isPlanning.set(true);
    this.planError.set(null);

    this.http.post<AiDailyPlanResponse>(`${this.API_URL}/daily-plan`, options).subscribe({
      next: (res) => {
        this.dailyPlanResult.set(res);
        this.isPlanning.set(false);
      },
      error: (err) => {
        this.isPlanning.set(false);
        const msg = err.error?.message || 'Failed to generate daily plan with Google Gemini.';
        this.planError.set(msg);
        this.toastService.show(msg, 'error');
      },
    });
  }

  getProductivityInsights(): void {
    if (this.isLoadingInsights()) return;
    this.isLoadingInsights.set(true);
    this.insightsError.set(null);

    this.http.post<AiInsightsResponse>(`${this.API_URL}/productivity-insights`, {}).subscribe({
      next: (res) => {
        this.insightsResult.set(res);
        this.isLoadingInsights.set(false);
      },
      error: (err) => {
        this.isLoadingInsights.set(false);
        const msg = err.error?.message || 'Failed to load productivity insights from Google Gemini.';
        this.insightsError.set(msg);
        this.toastService.show(msg, 'error');
      },
    });
  }

  applyPriorityUpdates(
    updates: { id: string; priority: AiRecommendedPriority }[],
    onSuccess?: () => void
  ): void {
    if (updates.length === 0 || this.isApplying()) return;

    this.isApplying.set(true);
    this.http
      .post<{ success: boolean; message: string; updatedTasks: Task[] }>(
        `${this.API_URL}/apply-priorities`,
        { updates }
      )
      .subscribe({
        next: (res) => {
          if (res.updatedTasks?.length) {
            const updatedMap = new Map(res.updatedTasks.map((t) => [t.id, t]));
            this.taskService.tasks.update((prev) =>
              prev.map((t) => updatedMap.get(t.id) || t)
            );
          }
          this.toastService.show(res.message || 'AI priorities applied!', 'success');
          this.isApplying.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this.isApplying.set(false);
          const msg = err.error?.message || 'Failed to apply priority updates.';
          this.toastService.show(msg, 'error');
        },
      });
  }
}
