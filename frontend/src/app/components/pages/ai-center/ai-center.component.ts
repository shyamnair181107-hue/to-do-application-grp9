import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AiService } from '../../../services/ai.service';
import { TaskService } from '../../../services/task.service';
import { EnergyPeak, FocusMode, PrioritizedTask } from '../../../models/ai.model';
import { PriorityBadgeComponent } from '../../tasks/priority-badge/priority-badge.component';
import { CategoryBadgeComponent } from '../../tasks/category-badge/category-badge.component';
import { StatusBadgeComponent } from '../../tasks/status-badge/status-badge.component';

type AiTab = 'prioritizer' | 'planner';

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
      <!-- Top AI Banner -->
      <div class="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1.5">
          <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200/80 text-[#5243E4] text-[11px] font-bold">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
            <span>{{ engineLabel() }}</span>
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] tracking-tight">
            AI Smart Task Prioritizer &amp; Daily Planner
          </h2>
          <p class="text-xs sm:text-sm text-gray-500 max-w-2xl">
            Automatically rank your active tasks by urgency, effort, and impact—then generate an energy-aligned daily time-blocked schedule.
          </p>
        </div>

        <!-- Mode Switcher Tabs -->
        <div class="flex items-center gap-2 bg-[#F8F7FD] p-1.5 rounded-xl border border-gray-200/80 self-start lg:self-auto shrink-0">
          <button
            type="button"
            (click)="activeTab.set('prioritizer')"
            class="px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            [ngClass]="
              activeTab() === 'prioritizer'
                ? 'bg-[#5243E4] text-white shadow-xs'
                : 'text-gray-600 hover:text-[#1E1B4B] hover:bg-white'
            "
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12"></path>
            </svg>
            <span>Smart Prioritizer</span>
          </button>

          <button
            type="button"
            (click)="switchToPlanner()"
            class="px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            [ngClass]="
              activeTab() === 'planner'
                ? 'bg-[#5243E4] text-white shadow-xs'
                : 'text-gray-600 hover:text-[#1E1B4B] hover:bg-white'
            "
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" stroke-width="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6" stroke-width="2"></line>
              <line x1="8" y1="2" x2="8" y2="6" stroke-width="2"></line>
              <line x1="3" y1="10" x2="21" y2="10" stroke-width="2"></line>
            </svg>
            <span>Daily Planner</span>
          </button>
        </div>
      </div>

      <!-- Summary Metric Cards -->
      @if (aiService.prioritizeResult(); as pRes) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs flex items-center gap-4">
            <div class="w-11 h-11 rounded-xl bg-purple-50 text-[#5243E4] flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2"></path>
              </svg>
            </div>
            <div>
              <span class="text-2xl font-extrabold text-[#1E1B4B] block leading-none">
                {{ pRes.summary.totalActive }}
              </span>
              <span class="text-xs font-semibold text-gray-500 mt-1 block">Active Analyzed</span>
            </div>
          </div>

          <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs flex items-center gap-4">
            <div class="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <div>
              <span class="text-2xl font-extrabold text-[#1E1B4B] block leading-none">
                {{ pRes.summary.overdueCount + pRes.summary.dueTodayCount }}
              </span>
              <span class="text-xs font-semibold text-gray-500 mt-1 block">Urgent / Overdue</span>
            </div>
          </div>

          <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs flex items-center gap-4">
            <div class="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
            </div>
            <div>
              <span class="text-2xl font-extrabold text-[#1E1B4B] block leading-none">
                {{ pRes.summary.highImpactCount }}
              </span>
              <span class="text-xs font-semibold text-gray-500 mt-1 block">High-Impact Tasks</span>
            </div>
          </div>

          <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs flex items-center gap-4">
            <div class="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7"></path>
              </svg>
            </div>
            <div>
              <span class="text-2xl font-extrabold text-[#1E1B4B] block leading-none">
                {{ pRes.summary.quickWinsCount }}
              </span>
              <span class="text-xs font-semibold text-gray-500 mt-1 block">Quick Wins (&le;30m)</span>
            </div>
          </div>
        </div>
      }

      <!-- TAB 1: SMART TASK PRIORITIZER -->
      @if (activeTab() === 'prioritizer') {
        <div class="space-y-5">
          <!-- Controls Toolbar -->
          <div class="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex flex-wrap items-center gap-3">
              <div>
                <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Focus Strategy
                </label>
                <select
                  [ngModel]="focusMode()"
                  (ngModelChange)="onFocusModeChange($event)"
                  class="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl text-gray-700 font-semibold focus:border-[#5243E4] focus:outline-none cursor-pointer"
                >
                  <option value="balanced">Balanced Impact</option>
                  <option value="deadline-first">Deadline First</option>
                  <option value="quick-wins">Quick Wins First</option>
                  <option value="deep-work">Deep Work Focus</option>
                </select>
              </div>

              <div>
                <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Category Scope
                </label>
                <select
                  [ngModel]="categoryFilter()"
                  (ngModelChange)="onCategoryFilterChange($event)"
                  class="px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl text-gray-700 font-semibold focus:border-[#5243E4] focus:outline-none cursor-pointer"
                >
                  <option value="all">All Categories</option>
                  <option value="Work">Work</option>
                  <option value="Study">Study</option>
                  <option value="Personal">Personal</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              @if (suggestedUpdatesCount() > 0) {
                <button
                  type="button"
                  (click)="applyAllRecommendedPriorities()"
                  [disabled]="aiService.isApplying()"
                  class="px-4 py-2.5 bg-purple-50 hover:bg-purple-100 text-[#5243E4] border border-purple-200 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  Apply {{ suggestedUpdatesCount() }} Priority Suggestion{{ suggestedUpdatesCount() === 1 ? '' : 's' }}
                </button>
              }

              <button
                type="button"
                (click)="runPrioritizer()"
                [disabled]="aiService.isPrioritizing()"
                class="px-4 py-2.5 bg-[#5243E4] hover:bg-[#4332D4] active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-button flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                <svg class="w-4 h-4" [class.animate-spin]="aiService.isPrioritizing()" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
                </svg>
                <span>{{ aiService.isPrioritizing() ? 'Analyzing...' : 'Re-Analyze Tasks' }}</span>
              </button>
            </div>
          </div>

          <!-- AI Coaching Tip -->
          @if (aiService.prioritizeResult()?.summary?.focusTip; as tip) {
            <div class="bg-[#FAF9FF] border border-purple-200/80 rounded-2xl p-4 flex items-start gap-3">
              <div class="w-8 h-8 rounded-xl bg-[#5243E4] text-white flex items-center justify-center shrink-0 mt-0.5">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
                </svg>
              </div>
              <div>
                <p class="text-xs font-bold text-[#1E1B4B]">AI Focus Coach</p>
                <p class="text-xs sm:text-sm text-gray-600 mt-0.5">{{ tip }}</p>
              </div>
            </div>
          }

          <!-- Prioritized Task List -->
          @if (aiService.isPrioritizing() && !aiService.prioritizeResult()) {
            <div class="bg-white rounded-2xl p-12 border border-gray-200/80 text-center space-y-2">
              <p class="text-sm font-bold text-[#1E1B4B]">Analyzing your task backlog...</p>
              <p class="text-xs text-gray-500">Scoring deadlines, effort, and momentum.</p>
            </div>
          } @else if (prioritizedTasks().length === 0) {
            <div class="bg-white rounded-2xl p-12 border border-dashed border-gray-200 text-center space-y-3">
              <p class="text-sm font-bold text-[#1E1B4B]">No active tasks to prioritize</p>
              <p class="text-xs text-gray-500">Create a new task or switch category filters to see AI recommendations.</p>
              <button
                type="button"
                (click)="taskService.openCreateModal()"
                class="px-4 py-2 bg-[#5243E4] hover:bg-[#4332D4] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Create New Task
              </button>
            </div>
          } @else {
            <div class="space-y-3.5">
              @for (item of prioritizedTasks(); track item.id) {
                <div class="bg-white rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-xs hover:border-[#5243E4]/40 transition-all">
                  <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <!-- Left: Rank + Details -->
                    <div class="flex items-start gap-3.5 min-w-0 flex-1">
                      <div
                        class="w-9 h-9 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0"
                        [ngClass]="
                          item.aiRank <= 3
                            ? 'bg-[#5243E4] text-white'
                            : 'bg-purple-50 text-[#5243E4] border border-purple-200/80'
                        "
                      >
                        #{{ item.aiRank }}
                      </div>

                      <div class="min-w-0 flex-1 space-y-1.5">
                        <div class="flex flex-wrap items-center gap-2">
                          <h3 class="text-sm sm:text-base font-bold text-[#1E1B4B] truncate">
                            {{ item.title }}
                          </h3>
                          <span
                            class="text-[11px] font-bold px-2 py-0.5 rounded-full"
                            [ngClass]="getScoreBadgeClass(item.aiScore)"
                          >
                            AI Score: {{ item.aiScore }}/100
                          </span>
                          <span
                            class="text-[11px] font-semibold px-2 py-0.5 rounded-full border"
                            [ngClass]="getUrgencyBadgeClass(item.urgencyTag)"
                          >
                            {{ item.urgencyTag }}
                          </span>
                        </div>

                        <p class="text-xs text-gray-600">
                          <span class="font-semibold text-[#5243E4]">Why ranked here:</span>
                          {{ item.aiReasoning }}
                        </p>

                        <div class="flex flex-wrap items-center gap-2 pt-1">
                          <app-status-badge [status]="item.status" [interactive]="false" />
                          <app-priority-badge [priority]="item.priority" size="xs" />
                          <app-category-badge [category]="item.category" size="xs" />
                          <span class="text-[11px] font-medium text-gray-500 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-md">
                            ~{{ item.estimatedMinutes }} min
                          </span>
                          @if (item.dueDate) {
                            <span class="text-[11px] font-medium text-gray-500">
                              Due: {{ item.dueDate }}
                            </span>
                          }
                        </div>
                      </div>
                    </div>

                    <!-- Right: Action Buttons -->
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                      @if (item.priorityMismatch) {
                        <button
                          type="button"
                          (click)="applySinglePriority(item)"
                          [disabled]="aiService.isApplying()"
                          class="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          Set {{ item.recommendedPriority }}
                        </button>
                      }

                      @if (item.status !== 'In Progress') {
                        <button
                          type="button"
                          (click)="startTask(item)"
                          class="px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-50 text-[#5243E4] hover:bg-purple-100 transition-colors cursor-pointer"
                        >
                          Start
                        </button>
                      }

                      <button
                        type="button"
                        (click)="completeTask(item)"
                        class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                      >
                        Done
                      </button>

                      <button
                        type="button"
                        (click)="taskService.openEditModal(item)"
                        class="px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- TAB 2: AI DAILY PLANNER -->
      @if (activeTab() === 'planner') {
        <div class="space-y-6">
          <!-- Planner Configuration Bar -->
          <div class="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
              <div>
                <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Start Hour
                </label>
                <select
                  [ngModel]="startHour()"
                  (ngModelChange)="startHour.set(+$event)"
                  class="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl text-gray-700 font-semibold focus:border-[#5243E4] focus:outline-none cursor-pointer"
                >
                  <option [value]="7">07:00 AM</option>
                  <option [value]="8">08:00 AM</option>
                  <option [value]="9">09:00 AM</option>
                  <option [value]="10">10:00 AM</option>
                </select>
              </div>

              <div>
                <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  End Hour
                </label>
                <select
                  [ngModel]="endHour()"
                  (ngModelChange)="endHour.set(+$event)"
                  class="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl text-gray-700 font-semibold focus:border-[#5243E4] focus:outline-none cursor-pointer"
                >
                  <option [value]="17">05:00 PM</option>
                  <option [value]="18">06:00 PM</option>
                  <option [value]="19">07:00 PM</option>
                  <option [value]="21">09:00 PM</option>
                </select>
              </div>

              <div>
                <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Energy Peak
                </label>
                <select
                  [ngModel]="energyPeak()"
                  (ngModelChange)="energyPeak.set($event)"
                  class="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl text-gray-700 font-semibold focus:border-[#5243E4] focus:outline-none cursor-pointer"
                >
                  <option value="morning">Morning Peak</option>
                  <option value="afternoon">Afternoon Peak</option>
                  <option value="evening">Evening Peak</option>
                </select>
              </div>

              <div>
                <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Break Buffer
                </label>
                <select
                  [ngModel]="breakMinutes()"
                  (ngModelChange)="breakMinutes.set(+$event)"
                  class="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl text-gray-700 font-semibold focus:border-[#5243E4] focus:outline-none cursor-pointer"
                >
                  <option [value]="10">10 minutes</option>
                  <option [value]="15">15 minutes</option>
                  <option [value]="20">20 minutes</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              (click)="runDailyPlanner()"
              [disabled]="aiService.isPlanning()"
              class="px-5 py-2.5 bg-[#5243E4] hover:bg-[#4332D4] active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-button flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shrink-0"
            >
              <svg class="w-4 h-4" [class.animate-spin]="aiService.isPlanning()" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
              <span>{{ aiService.isPlanning() ? 'Building Plan...' : 'Generate Daily Plan' }}</span>
            </button>
          </div>

          @if (aiService.dailyPlanResult(); as plan) {
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <!-- Left: Time-Blocked Schedule (8 cols) -->
              <div class="lg:col-span-8 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="text-base font-bold text-[#1E1B4B]">
                    Recommended Schedule ({{ plan.planDate }})
                  </h3>
                  <span class="text-xs font-semibold text-gray-500">
                    {{ plan.dailyInsights.focusBlocksCount }} focus blocks &bull; {{ plan.dailyInsights.totalPlannedMinutes }} min planned
                  </span>
                </div>

                @if (plan.schedule.length === 0) {
                  <div class="bg-white rounded-2xl p-10 border border-dashed border-gray-200 text-center text-xs text-gray-500">
                    No active tasks available to schedule for today.
                  </div>
                } @else {
                  <div class="space-y-3">
                    @for (block of plan.schedule; track block.id) {
                      @if (block.type === 'break') {
                        <div class="bg-[#FAF9FF] border border-dashed border-purple-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                          <div class="flex items-center gap-3">
                            <span class="text-xs font-bold text-[#5243E4] whitespace-nowrap">
                              {{ block.startTime }} – {{ block.endTime }}
                            </span>
                            <span class="text-xs font-semibold text-gray-700">
                              {{ block.title }} ({{ block.durationMinutes }}m)
                            </span>
                          </div>
                          <span class="text-[11px] text-gray-500 hidden sm:inline">{{ block.tip }}</span>
                        </div>
                      } @else {
                        <div class="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs hover:border-[#5243E4]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div class="space-y-1 min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                              <span class="text-xs font-extrabold text-[#5243E4] bg-purple-50 px-2.5 py-0.5 rounded-lg border border-purple-100">
                                {{ block.startTime }} – {{ block.endTime }}
                              </span>
                              <span class="text-[11px] font-semibold text-gray-400">
                                {{ block.durationMinutes }} min &bull; {{ block.energyLevel }} Energy
                              </span>
                            </div>

                            <h4 class="text-sm font-bold text-[#1E1B4B] truncate">
                              {{ block.title }}
                            </h4>
                            <p class="text-xs text-gray-500">{{ block.tip }}</p>

                            <div class="flex flex-wrap items-center gap-2 pt-1">
                              @if (block.priority) {
                                <app-priority-badge [priority]="block.priority" size="xs" />
                              }
                              @if (block.category) {
                                <app-category-badge [category]="block.category" size="xs" />
                              }
                            </div>
                          </div>

                          @if (block.taskId) {
                            <div class="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                (click)="toggleBlockTask(block.taskId)"
                                class="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                              >
                                Mark Done
                              </button>
                            </div>
                          }
                        </div>
                      }
                    }
                  </div>
                }
              </div>

              <!-- Right: Insights & Deferred Backlog (4 cols) -->
              <div class="lg:col-span-4 space-y-5">
                <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs space-y-3">
                  <h3 class="text-sm font-bold text-[#1E1B4B]">Daily Plan Insights</h3>
                  <p class="text-xs text-gray-600 leading-relaxed">
                    {{ plan.dailyInsights.coachingNote }}
                  </p>
                  <div class="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100">
                    <div>
                      <span class="text-[10px] font-bold text-gray-400 uppercase block">Utilization</span>
                      <span class="text-lg font-extrabold text-[#5243E4]">
                        {{ plan.dailyInsights.utilizationPercentage }}%
                      </span>
                    </div>
                    <div>
                      <span class="text-[10px] font-bold text-gray-400 uppercase block">Forecast</span>
                      <span class="text-lg font-extrabold text-emerald-600">
                        {{ plan.dailyInsights.completionForecast }}
                      </span>
                    </div>
                  </div>
                </div>

                <div class="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs space-y-3">
                  <div class="flex items-center justify-between">
                    <h3 class="text-sm font-bold text-[#1E1B4B]">Deferred to Tomorrow</h3>
                    <span class="text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                      {{ plan.unscheduledTasks.length }}
                    </span>
                  </div>

                  @if (plan.unscheduledTasks.length === 0) {
                    <p class="text-xs text-gray-500">All active tasks fit within today's schedule!</p>
                  } @else {
                    <div class="space-y-2">
                      @for (t of plan.unscheduledTasks; track t.id) {
                        <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between gap-2">
                          <span class="text-xs font-semibold text-gray-700 truncate">{{ t.title }}</span>
                          <app-priority-badge [priority]="t.priority" size="xs" />
                        </div>
                      }
                    </div>
                  }
                </div>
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
  taskService = inject(TaskService);

  activeTab = signal<AiTab>('prioritizer');
  focusMode = signal<FocusMode>('balanced');
  categoryFilter = signal<string>('all');

  startHour = signal<number>(9);
  endHour = signal<number>(18);
  energyPeak = signal<EnergyPeak>('morning');
  breakMinutes = signal<number>(15);

  prioritizedTasks = computed(() => this.aiService.prioritizeResult()?.prioritizedTasks || []);

  suggestedUpdatesCount = computed(
    () => this.prioritizedTasks().filter((t) => t.priorityMismatch).length
  );

  engineLabel = computed(
    () =>
      this.aiService.prioritizeResult()?.summary?.engineMode ||
      this.aiService.dailyPlanResult()?.dailyInsights?.engineMode ||
      'Smart Heuristic Engine'
  );

  ngOnInit(): void {
    this.runPrioritizer();
  }

  runPrioritizer(): void {
    this.aiService.prioritizeTasks(this.focusMode(), this.categoryFilter());
  }

  onFocusModeChange(mode: FocusMode): void {
    this.focusMode.set(mode);
    this.runPrioritizer();
  }

  onCategoryFilterChange(category: string): void {
    this.categoryFilter.set(category);
    this.runPrioritizer();
  }

  switchToPlanner(): void {
    this.activeTab.set('planner');
    if (!this.aiService.dailyPlanResult()) {
      this.runDailyPlanner();
    }
  }

  runDailyPlanner(): void {
    this.aiService.generateDailyPlan({
      startHour: this.startHour(),
      endHour: this.endHour(),
      breakMinutes: this.breakMinutes(),
      energyPeak: this.energyPeak(),
      focusMode: this.focusMode(),
    });
  }

  applySinglePriority(task: PrioritizedTask): void {
    this.aiService.applyPriorityUpdates(
      [{ id: task.id, priority: task.recommendedPriority }],
      () => this.runPrioritizer()
    );
  }

  applyAllRecommendedPriorities(): void {
    const updates = this.prioritizedTasks()
      .filter((t) => t.priorityMismatch)
      .map((t) => ({ id: t.id, priority: t.recommendedPriority }));

    this.aiService.applyPriorityUpdates(updates, () => this.runPrioritizer());
  }

  startTask(task: PrioritizedTask): void {
    this.taskService.updateStatus(task.id, 'In Progress');
    setTimeout(() => this.runPrioritizer(), 350);
  }

  completeTask(task: PrioritizedTask): void {
    this.taskService.toggleComplete(task.id);
    setTimeout(() => this.runPrioritizer(), 350);
  }

  toggleBlockTask(taskId: string): void {
    this.taskService.toggleComplete(taskId);
    setTimeout(() => {
      this.runDailyPlanner();
      this.runPrioritizer();
    }, 350);
  }

  getScoreBadgeClass(score: number): string {
    if (score >= 75) return 'bg-rose-50 text-rose-700 border border-rose-200';
    if (score >= 55) return 'bg-purple-50 text-[#5243E4] border border-purple-200';
    return 'bg-slate-100 text-slate-600 border border-slate-200';
  }

  getUrgencyBadgeClass(tag: string): string {
    if (tag === 'Overdue') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (tag === 'Due Today') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (tag === 'Due Soon') return 'bg-purple-50 text-[#5243E4] border-purple-200';
    return 'bg-gray-50 text-gray-600 border-gray-200';
  }
}
