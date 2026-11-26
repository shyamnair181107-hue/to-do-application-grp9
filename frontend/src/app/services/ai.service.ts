import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import {
  AiDailyPlanResponse,
  AiPrioritizeResponse,
  EnergyPeak,
  FocusMode,
} from '../models/ai.model';
import { Task, TaskPriority } from '../models/task.model';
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
  isApplying = signal<boolean>(false);

  prioritizeResult = signal<AiPrioritizeResponse | null>(null);
  dailyPlanResult = signal<AiDailyPlanResponse | null>(null);

  prioritizeTasks(focusMode: FocusMode = 'balanced', categoryFilter: string = 'all'): void {
    this.isPrioritizing.set(true);
    this.http
      .post<AiPrioritizeResponse>(`${this.API_URL}/prioritize`, {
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
          const msg = err.error?.message || 'Failed to run AI task prioritization.';
          this.toastService.show(msg, 'error');
        },
      });
  }

  generateDailyPlan(options: {
    startHour: number;
    endHour: number;
    breakMinutes: number;
    energyPeak: EnergyPeak;
    focusMode: FocusMode;
  }): void {
    this.isPlanning.set(true);
    this.http.post<AiDailyPlanResponse>(`${this.API_URL}/daily-plan`, options).subscribe({
      next: (res) => {
        this.dailyPlanResult.set(res);
        this.isPlanning.set(false);
      },
      error: (err) => {
        this.isPlanning.set(false);
        const msg = err.error?.message || 'Failed to generate AI daily plan.';
        this.toastService.show(msg, 'error');
      },
    });
  }

  applyPriorityUpdates(
    updates: { id: string; priority: TaskPriority }[],
    onSuccess?: () => void
  ): void {
    if (updates.length === 0) return;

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
