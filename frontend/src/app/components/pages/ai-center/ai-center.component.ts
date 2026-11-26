import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AiService } from '../../../services/ai.service';
import { AuthService } from '../../../services/auth.service';
import { TaskService } from '../../../services/task.service';
import { AiRecommendedPriority, FocusMode, PrioritizedTask } from '../../../models/ai.model';
import { PriorityBadgeComponent } from '../../tasks/priority-badge/priority-badge.component';
import { CategoryBadgeComponent } from '../../tasks/category-badge/category-badge.component';
import { StatusBadgeComponent } from '../../tasks/status-badge/status-badge.component';

type AiSection = 'overview' | 'prioritizer' | 'planner' | 'insights';

@Component({
  selector: 'app-ai-center',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    PriorityBadgeComponent,
    CategoryBadgeComponent,
    StatusBadgeComponent,
  ],
  template: `
    <div class="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      <!-- Top AI Center Header -->
      <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div class="space-y-1.5">
          <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200/80 text-[#5243E4] text-[11px] font-bold">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
            <span>Powered by Google Gemini AI</span>
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] tracking-tight">
            AI Productivity Center
          </h2>
          <p class="text-xs sm:text-sm text-gray-500 max-w-2xl">
            Smart task prioritization, personalized daily time-blocking, and actionable productivity insights tailored to your active tasks.
          </p>
        </div>

        <!-- 4-Section Switcher -->
        <div class="flex flex-wrap items-center gap-1.5 bg-[#F8F7FD] p-1.5 rounded-xl border border-gray-200/80 self-start xl:self-auto shrink-0">
          <button
            type="button"
            (click)="activeSection.set('overview')"
            class="px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
            [ngClass]="activeSection() === 'overview' ? 'bg-[#5243E4] text-white shadow-xs' : 'text-gray-600 hover:text-[#1E1B4B] hover:bg-white'"
          >
            AI Overview
          </button>
          <button
            type="button"
            (click)="activeSection.set('prioritizer')"
            class="px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
            [ngClass]="activeSection() === 'prioritizer' ? 'bg-[#5243E4] text-white shadow-xs' : 'text-gray-600 hover:text-[#1E1B4B] hover:bg-white'"
          >
            Smart Prioritizer
          </button>
          <button
            type="button"
            (click)="activeSection.set('planner')"
            class="px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
            [ngClass]="activeSection() === 'planner' ? 'bg-[#5243E4] text-white shadow-xs' : 'text-gray-600 hover:text-[#1E1B4B] hover:bg-white'"
          >
            Daily Planner
          </button>
          <button
            type="button"
            (click)="activeSection.set('insights')"
            class="px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
            [ngClass]="activeSection() === 'insights' ? 'bg-[#5243E4] text-white shadow-xs' : 'text-gray-600 hover:text-[#1E1B4B] hover:bg-white'"
          >
            Productivity Insights
          </button>
        </div>
      </div>

      <!-- Outdated Recommendations Notice -->
      @if (isStale()) {
        <div class="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="text-xs sm:text-sm text-amber-800 font-medium">
            Your task list has changed since the last AI analysis. Refresh to keep recommendations up to date.
          </div>
          <button
            type="button"
            (click)="refreshCurrentSection()"
            class="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
          >
            Refresh AI Analysis
          </button>
        </div>
      }

      <!-- SECTION A: AI OVERVIEW -->
      @if (activeSection() === 'overview') {
        <div class="space-y-6">
          <!-- Summary Banner -->
          <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 class="text-lg font-extrabold text-[#1E1B4B]">
                Welcome back, {{ userName() }}
              </h3>
              <p class="text-sm text-gray-500 mt-1">
                You have <span class="font-bold text-[#1E1B4B]">{{ activeTaskCount() }}</span> pending/in-progress task(s)
                and <span class="font-bold text-rose-600">{{ overdueTaskCount() }}</span> overdue task(s).
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                (click)="runAllOverviewAnalysis()"
                [disabled]="aiService.isLoadingInsights() || activeTaskCount() === 0"
                class="px-4 py-2.5 rounded-xl bg-[#5243E4] text-white text-xs font-bold hover:bg-[#4335C9] transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                @if (aiService.isLoadingInsights()) {
                  <span class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span>Analyzing with Gemini...</span>
                } @else {
                  <span>Generate AI Daily Briefing</span>
                }
              </button>
            </div>
          </div>

          <!-- Stats Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs">
              <div class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Pending / Active</div>
              <div class="text-2xl font-extrabold text-[#1E1B4B] mt-1">{{ activeTaskCount() }}</div>
              <div class="text-xs text-gray-400 mt-1">Tasks eligible for AI scheduling</div>
            </div>
            <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs">
              <div class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Overdue</div>
              <div class="text-2xl font-extrabold text-rose-600 mt-1">{{ overdueTaskCount() }}</div>
              <div class="text-xs text-gray-400 mt-1">Past due date requiring attention</div>
            </div>
            <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs">
              <div class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Completed</div>
              <div class="text-2xl font-extrabold text-emerald-600 mt-1">{{ completedTaskCount() }}</div>
              <div class="text-xs text-gray-400 mt-1">Finished in your current list</div>
            </div>
          </div>

          @if (aiService.insightsError()) {
            <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="text-sm text-rose-700 font-medium">{{ aiService.insightsError() }}</div>
              <button
                type="button"
                (click)="runAllOverviewAnalysis()"
                class="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          }

          @if (aiService.insightsResult(); as insights) {
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <!-- AI Daily Goal -->
              <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold uppercase tracking-wider text-[#5243E4]">AI Daily Goal</span>
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#5243E4]">
                    Workload: {{ insights.workloadLevel }}
                  </span>
                </div>
                <p class="text-base font-bold text-[#1E1B4B]">{{ insights.dailyGoal }}</p>
                <p class="text-xs sm:text-sm text-gray-600">{{ insights.workloadAssessment }}</p>
              </div>

              <!-- Immediate Attention -->
              <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-3">
                <span class="text-xs font-bold uppercase tracking-wider text-rose-600">Immediate Attention</span>
                @if (insights.immediateAttention.length === 0) {
                  <p class="text-sm text-gray-500">No urgent bottlenecks detected right now.</p>
                } @else {
                  <div class="space-y-2.5">
                    @for (item of insights.immediateAttention; track item.taskId) {
                      <div class="p-3 rounded-xl bg-rose-50/70 border border-rose-100">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-sm font-bold text-[#1E1B4B]">{{ item.title }}</span>
                          @if (item.dueDate) {
                            <span class="text-[11px] font-semibold text-rose-700">Due {{ item.dueDate }}</span>
                          }
                        </div>
                        <p class="text-xs text-gray-600 mt-1">{{ item.urgencyReason }}</p>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          }

          <!-- Quick Launch Cards -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              (click)="activeSection.set('prioritizer')"
              class="text-left bg-white rounded-2xl p-5 border border-gray-200/80 hover:border-[#5243E4]/50 shadow-xs transition-all cursor-pointer"
            >
              <div class="text-sm font-extrabold text-[#1E1B4B]">Smart Task Prioritizer &rarr;</div>
              <p class="text-xs text-gray-500 mt-1">Rank active tasks with Critical/High/Medium/Low recommendations and review before applying.</p>
            </button>
            <button
              type="button"
              (click)="activeSection.set('planner')"
              class="text-left bg-white rounded-2xl p-5 border border-gray-200/80 hover:border-[#5243E4]/50 shadow-xs transition-all cursor-pointer"
            >
              <div class="text-sm font-extrabold text-[#1E1B4B]">Smart Daily Planner &rarr;</div>
              <p class="text-xs text-gray-500 mt-1">Build a conflict-checked time-blocked schedule with breaks for any date.</p>
            </button>
            <button
              type="button"
              (click)="activeSection.set('insights')"
              class="text-left bg-white rounded-2xl p-5 border border-gray-200/80 hover:border-[#5243E4]/50 shadow-xs transition-all cursor-pointer"
            >
              <div class="text-sm font-extrabold text-[#1E1B4B]">Productivity Insights &rarr;</div>
              <p class="text-xs text-gray-500 mt-1">See your top 3 focus tasks, workload analysis, and practical tips.</p>
            </button>
          </div>
        </div>
      }

      <!-- SECTION B: SMART TASK PRIORITIZER -->
      @if (activeSection() === 'prioritizer') {
        <div class="space-y-6">
          <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">Focus Strategy</label>
                <select
                  [(ngModel)]="focusMode"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm font-medium text-[#1E1B4B] focus:outline-none focus:ring-2 focus:ring-[#5243E4]/20"
                >
                  <option value="balanced">Balanced (Deadlines + Impact)</option>
                  <option value="deadline_first">Deadline First (Urgency Focus)</option>
                  <option value="quick_wins">Quick Wins (Momentum First)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">Category Filter</label>
                <select
                  [(ngModel)]="categoryFilter"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm font-medium text-[#1E1B4B] focus:outline-none focus:ring-2 focus:ring-[#5243E4]/20"
                >
                  <option value="all">All Categories</option>
                  @for (cat of availableCategories(); track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              @if (changedPriorityItems().length > 0) {
                <button
                  type="button"
                  (click)="applyAllRecommendedPriorities()"
                  [disabled]="aiService.isApplying()"
                  class="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Apply All Recommended ({{ changedPriorityItems().length }})
                </button>
              }
              <button
                type="button"
                (click)="runPrioritizer()"
                [disabled]="aiService.isPrioritizing()"
                class="px-5 py-2.5 rounded-xl bg-[#5243E4] text-white text-xs font-bold hover:bg-[#4335C9] transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                @if (aiService.isPrioritizing()) {
                  <span class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span>Prioritizing...</span>
                } @else {
                  <span>Prioritize Tasks with Gemini</span>
                }
              </button>
            </div>
          </div>

          @if (aiService.prioritizeError()) {
            <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="text-sm text-rose-700 font-medium">{{ aiService.prioritizeError() }}</div>
              <button
                type="button"
                (click)="runPrioritizer()"
                class="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          }

          @if (aiService.prioritizeResult(); as res) {
            <div class="bg-purple-50/70 border border-purple-200/70 rounded-2xl p-4 text-xs sm:text-sm text-[#1E1B4B]">
              <span class="font-bold">AI Strategy Summary:</span> {{ res.summary }}
            </div>

            @if (res.prioritizedTasks.length === 0) {
              <div class="bg-white rounded-2xl p-10 border border-gray-200/80 text-center space-y-2">
                <p class="text-base font-bold text-[#1E1B4B]">No active tasks found</p>
                <p class="text-xs text-gray-500">Add a pending task in My Tasks to receive AI prioritization.</p>
                <a routerLink="/tasks" class="inline-block mt-2 px-4 py-2 rounded-xl bg-[#5243E4] text-white text-xs font-bold">Go to My Tasks</a>
              </div>
            } @else {
              <div class="space-y-4">
                @for (item of res.prioritizedTasks; track item.taskId) {
                  <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs space-y-3">
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div class="flex items-start gap-3">
                        <div class="w-8 h-8 rounded-xl bg-[#5243E4] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                          #{{ item.completionOrder }}
                        </div>
                        <div>
                          <h4 class="text-base font-extrabold text-[#1E1B4B]">{{ item.title }}</h4>
                          <div class="flex flex-wrap items-center gap-2 mt-1.5">
                            <span
                              class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
                              [ngClass]="getAiPriorityClass(item.recommendedPriority)"
                            >
                              AI: {{ item.recommendedPriority }}
                            </span>
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              {{ item.urgencyAssessment }}
                            </span>
                            <app-category-badge [category]="$any(item.category)"></app-category-badge>
                            <app-status-badge [status]="item.status"></app-status-badge>
                            @if (item.dueDate) {
                              <span class="text-xs text-gray-500">Due: {{ item.dueDate }}</span>
                            }
                          </div>
                        </div>
                      </div>

                      <div class="flex items-center gap-2 shrink-0">
                        <span class="text-[11px] text-gray-500">Current:</span>
                        <app-priority-badge [priority]="item.currentPriority"></app-priority-badge>
                        @if (item.priorityChanged) {
                          <button
                            type="button"
                            (click)="applySinglePriority(item)"
                            [disabled]="aiService.isApplying()"
                            class="px-3 py-1.5 rounded-lg bg-[#5243E4] text-white text-xs font-bold hover:bg-[#4335C9] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Accept ({{ item.recommendedPriority === 'Critical' ? 'High' : item.recommendedPriority }})
                          </button>
                        }
                      </div>
                    </div>

                    <div class="bg-[#F8F7FD] rounded-xl p-3.5 space-y-1.5 text-xs">
                      <p class="text-gray-700"><span class="font-bold text-[#1E1B4B]">Why:</span> {{ item.explanation }}</p>
                      <p class="text-[#5243E4]"><span class="font-bold">Recommended Action:</span> {{ item.recommendedAction }}</p>
                    </div>
                  </div>
                }
              </div>
            }
          } @else if (!aiService.isPrioritizing() && !aiService.prioritizeError()) {
            <div class="bg-white rounded-2xl p-10 border border-gray-200/80 text-center space-y-2">
              <p class="text-base font-bold text-[#1E1B4B]">Ready to prioritize your tasks</p>
              <p class="text-xs text-gray-500">Click "Prioritize Tasks with Gemini" above to analyze deadlines, urgency, and workload.</p>
            </div>
          }
        </div>
      }

      <!-- SECTION C: SMART DAILY PLANNER -->
      @if (activeSection() === 'planner') {
        <div class="space-y-6">
          <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">Planning Date</label>
                <input
                  type="date"
                  [(ngModel)]="planDate"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm text-[#1E1B4B]"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">Start Time</label>
                <input
                  type="time"
                  [(ngModel)]="startTime"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm text-[#1E1B4B]"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">End Time</label>
                <input
                  type="time"
                  [(ngModel)]="endTime"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm text-[#1E1B4B]"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">Break Duration (min)</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  [(ngModel)]="breakMinutes"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm text-[#1E1B4B]"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-600 mb-1.5">Default Task Duration (min)</label>
                <input
                  type="number"
                  min="15"
                  max="240"
                  [(ngModel)]="defaultTaskDurationMinutes"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#F8F7FD] text-sm text-[#1E1B4B]"
                />
              </div>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <p class="text-xs text-gray-500">
                Available working hours: <span class="font-bold text-[#1E1B4B]">{{ computedAvailableHours() }}</span> hrs.
                Tasks without an explicit duration use your configurable default ({{ defaultTaskDurationMinutes }} min).
              </p>
              <button
                type="button"
                (click)="runDailyPlanner()"
                [disabled]="aiService.isPlanning()"
                class="px-5 py-2.5 rounded-xl bg-[#5243E4] text-white text-xs font-bold hover:bg-[#4335C9] transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2 shrink-0"
              >
                @if (aiService.isPlanning()) {
                  <span class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span>Generating Schedule...</span>
                } @else {
                  <span>{{ aiService.dailyPlanResult() ? 'Regenerate Daily Plan' : 'Generate Daily Plan' }}</span>
                }
              </button>
            </div>
          </div>

          @if (aiService.planError()) {
            <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="text-sm text-rose-700 font-medium">{{ aiService.planError() }}</div>
              <button
                type="button"
                (click)="runDailyPlanner()"
                class="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          }

          @if (aiService.dailyPlanResult(); as plan) {
            @if (plan.warnings.length > 0) {
              <div class="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1">
                <div class="text-xs font-bold text-amber-800 uppercase">Schedule Warnings</div>
                @for (w of plan.warnings; track w) {
                  <p class="text-xs text-amber-700">&bull; {{ w }}</p>
                }
              </div>
            }

            <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-bold uppercase tracking-wider text-[#5243E4]">Daily Productivity Goal ({{ plan.planDate }})</span>
                <span class="text-xs text-gray-500">{{ plan.startTime }} - {{ plan.endTime }} ({{ plan.availableHours }}h)</span>
              </div>
              <p class="text-base font-extrabold text-[#1E1B4B]">{{ plan.dailyProductivityGoal }}</p>
              @if (plan.durationAssumptionNote) {
                <p class="text-xs text-gray-500">{{ plan.durationAssumptionNote }}</p>
              }
            </div>

            <!-- Timeline -->
            @if (plan.schedule.length === 0) {
              <div class="bg-white rounded-2xl p-10 border border-gray-200/80 text-center text-sm text-gray-500">
                No tasks scheduled. Add pending tasks in My Tasks and regenerate.
              </div>
            } @else {
              <div class="space-y-3">
                @for (block of plan.schedule; track $index) {
                  <div
                    class="rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    [ngClass]="block.type === 'break' ? 'bg-emerald-50/60 border-emerald-200/80' : 'bg-white border-gray-200/80 shadow-xs'"
                  >
                    <div class="flex items-start gap-4">
                      <div class="min-w-[110px] text-xs font-extrabold text-[#5243E4] bg-purple-50 px-3 py-1.5 rounded-lg text-center">
                        {{ block.suggestedStartTime }} - {{ block.suggestedEndTime }}
                        <div class="text-[10px] font-semibold text-gray-500">{{ block.estimatedDurationMinutes }} min</div>
                      </div>
                      <div>
                        <div class="flex flex-wrap items-center gap-2">
                          <h4 class="text-sm font-extrabold text-[#1E1B4B]">{{ block.taskName }}</h4>
                          @if (block.type === 'task') {
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border" [ngClass]="getAiPriorityClass(block.recommendedPriority)">
                              {{ block.recommendedPriority }}
                            </span>
                          } @else {
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Break</span>
                          }
                        </div>
                        <p class="text-xs text-gray-600 mt-1">{{ block.reason }}</p>
                      </div>
                    </div>
                  </div>
                }
              </div>
            }

            @if (plan.breakRecommendations.length > 0 || plan.unscheduledTasks.length > 0) {
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs space-y-2">
                  <h4 class="text-xs font-bold uppercase tracking-wider text-gray-500">Break Recommendations</h4>
                  @for (b of plan.breakRecommendations; track b) {
                    <p class="text-xs text-gray-700">&bull; {{ b }}</p>
                  }
                </div>
                <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs space-y-2">
                  <h4 class="text-xs font-bold uppercase tracking-wider text-gray-500">Unscheduled Tasks ({{ plan.unscheduledTasks.length }})</h4>
                  @if (plan.unscheduledTasks.length === 0) {
                    <p class="text-xs text-gray-500">All active tasks fit within your selected schedule.</p>
                  } @else {
                    @for (u of plan.unscheduledTasks; track u.taskId) {
                      <div class="text-xs text-gray-700">
                        <span class="font-bold text-[#1E1B4B]">{{ u.taskName }}:</span> {{ u.reason }}
                      </div>
                    }
                  }
                </div>
              </div>
            }
          }
        </div>
      }

      <!-- SECTION D: PRODUCTIVITY INSIGHTS -->
      @if (activeSection() === 'insights') {
        <div class="space-y-6">
          <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 class="text-base font-extrabold text-[#1E1B4B]">AI Productivity Insights &amp; Coaching</h3>
              <p class="text-xs text-gray-500 mt-1">Based strictly on your current task records in TaskFlow.</p>
            </div>
            <button
              type="button"
              (click)="aiService.getProductivityInsights()"
              [disabled]="aiService.isLoadingInsights()"
              class="px-5 py-2.5 rounded-xl bg-[#5243E4] text-white text-xs font-bold hover:bg-[#4335C9] transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2 shrink-0"
            >
              @if (aiService.isLoadingInsights()) {
                <span class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                <span>Analyzing...</span>
              } @else {
                <span>{{ aiService.insightsResult() ? 'Refresh Insights' : 'Generate Insights' }}</span>
              }
            </button>
          </div>

          @if (aiService.insightsError()) {
            <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-center justify-between gap-3">
              <span class="text-sm text-rose-700 font-medium">{{ aiService.insightsError() }}</span>
              <button type="button" (click)="aiService.getProductivityInsights()" class="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer">
                Retry
              </button>
            </div>
          }

          @if (aiService.insightsResult(); as insights) {
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <!-- Top 3 Tasks -->
              <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-3">
                <h4 class="text-xs font-bold uppercase tracking-wider text-[#5243E4]">Top 3 Tasks to Focus On</h4>
                @if (insights.topThreeTasks.length === 0) {
                  <p class="text-xs text-gray-500">No active tasks to highlight.</p>
                } @else {
                  <div class="space-y-3">
                    @for (t of insights.topThreeTasks; track t.taskId; let idx = $index) {
                      <div class="p-3.5 rounded-xl bg-[#F8F7FD] border border-gray-200/70">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-sm font-bold text-[#1E1B4B]">{{ idx + 1 }}. {{ t.title }}</span>
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border" [ngClass]="getAiPriorityClass(t.recommendedPriority)">
                            {{ t.recommendedPriority }}
                          </span>
                        </div>
                        <p class="text-xs text-gray-600 mt-1">{{ t.reason }}</p>
                      </div>
                    }
                  </div>
                }
              </div>

              <!-- Workload & Motivation -->
              <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div>
                  <div class="flex items-center justify-between">
                    <h4 class="text-xs font-bold uppercase tracking-wider text-[#5243E4]">Workload Assessment</h4>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#5243E4]">
                      {{ insights.workloadLevel }}
                    </span>
                  </div>
                  <p class="text-sm text-gray-700 mt-2">{{ insights.workloadAssessment }}</p>
                </div>

                <div class="p-4 rounded-xl bg-purple-50/70 border border-purple-200/70">
                  <div class="text-[11px] font-bold uppercase text-[#5243E4] mb-1">Daily Motivation</div>
                  <p class="text-sm font-medium text-[#1E1B4B]">"{{ insights.motivationalMessage }}"</p>
                </div>
              </div>

              <!-- Suggestions -->
              <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-2.5">
                <h4 class="text-xs font-bold uppercase tracking-wider text-gray-500">Task Management Suggestions</h4>
                @for (s of insights.taskManagementSuggestions; track s) {
                  <p class="text-xs sm:text-sm text-gray-700">&bull; {{ s }}</p>
                }
              </div>

              <!-- Productivity Tips -->
              <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-2.5">
                <h4 class="text-xs font-bold uppercase tracking-wider text-gray-500">Practical Productivity Tips</h4>
                @for (tip of insights.productivityTips; track tip) {
                  <p class="text-xs sm:text-sm text-gray-700">&bull; {{ tip }}</p>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class AiCenterComponent implements OnInit {
  aiService = inject(AiService);
  private authService = inject(AuthService);
  private taskService = inject(TaskService);

  activeSection = signal<AiSection>('overview');
  focusMode: FocusMode = 'balanced';
  categoryFilter = 'all';

  planDate = new Date().toISOString().split('T')[0];
  startTime = '09:00';
  endTime = '17:00';
  breakMinutes = 15;
  defaultTaskDurationMinutes = 45;

  private lastAnalyzedSignature = signal<string | null>(null);

  userName = computed(() => this.authService.currentUser()?.name || 'there');

  activeTaskCount = computed(
    () => this.taskService.tasks().filter((t) => !t.completed && t.status !== 'Completed').length
  );

  completedTaskCount = computed(
    () => this.taskService.tasks().filter((t) => t.completed || t.status === 'Completed').length
  );

  overdueTaskCount = computed(() => {
    const today = new Date().toISOString().split('T')[0];
    return this.taskService
      .tasks()
      .filter((t) => !t.completed && t.status !== 'Completed' && t.dueDate && t.dueDate < today).length;
  });

  availableCategories = computed(() => {
    const set = new Set(this.taskService.tasks().map((t) => t.category || 'Other'));
    return Array.from(set);
  });

  changedPriorityItems = computed(() => {
    const items = this.aiService.prioritizeResult()?.prioritizedTasks || [];
    return items.filter((t) => t.priorityChanged);
  });

  currentTasksSignature = computed(() =>
    this.taskService
      .tasks()
      .map((t) => `${t.id}:${t.status}:${t.priority}:${t.dueDate}`)
      .join('|')
  );

  isStale = computed(() => {
    const sig = this.lastAnalyzedSignature();
    if (!sig) return false;
    return sig !== this.currentTasksSignature();
  });

  ngOnInit(): void {
    this.taskService.fetchTasks();
  }

  computedAvailableHours(): string {
    const [sh, sm] = this.startTime.split(':').map(Number);
    const [eh, em] = this.endTime.split(':').map(Number);
    if (isNaN(sh) || isNaN(eh)) return '0.0';
    const diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
    return diff > 0 ? diff.toFixed(1) : '0.0';
  }

  runAllOverviewAnalysis(): void {
    this.lastAnalyzedSignature.set(this.currentTasksSignature());
    this.aiService.getProductivityInsights();
  }

  runPrioritizer(): void {
    this.lastAnalyzedSignature.set(this.currentTasksSignature());
    this.aiService.prioritizeTasks(this.focusMode, this.categoryFilter);
  }

  runDailyPlanner(): void {
    this.lastAnalyzedSignature.set(this.currentTasksSignature());
    this.aiService.generateDailyPlan({
      planDate: this.planDate,
      startTime: this.startTime,
      endTime: this.endTime,
      breakMinutes: this.breakMinutes,
      defaultTaskDurationMinutes: this.defaultTaskDurationMinutes,
    });
  }

  refreshCurrentSection(): void {
    const section = this.activeSection();
    if (section === 'prioritizer') this.runPrioritizer();
    else if (section === 'planner') this.runDailyPlanner();
    else this.runAllOverviewAnalysis();
  }

  applySinglePriority(item: PrioritizedTask): void {
    this.aiService.applyPriorityUpdates(
      [{ id: item.taskId, priority: item.recommendedPriority }],
      () => this.runPrioritizer()
    );
  }

  applyAllRecommendedPriorities(): void {
    const updates = this.changedPriorityItems().map((t) => ({
      id: t.taskId,
      priority: t.recommendedPriority,
    }));
    this.aiService.applyPriorityUpdates(updates, () => this.runPrioritizer());
  }

  getAiPriorityClass(priority: AiRecommendedPriority): string {
    switch (priority) {
      case 'Critical':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      case 'High':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'Medium':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
  }
}
