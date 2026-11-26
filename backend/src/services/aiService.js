/**
 * AI Smart Task Prioritizer & Daily Planner Service
 *
 * Provides intelligent task scoring, priority recommendations, and
 * energy-aware daily time-blocking. Supports optional external LLM
 * enhancement (GEMINI_API_KEY) with a deterministic smart engine
 * fallback so it always works reliably offline or without API keys.
 */

const PRIORITY_WEIGHTS = {
  High: 30,
  Medium: 18,
  Low: 8,
};

const CATEGORY_EFFORT_DEFAULTS = {
  Work: 60,
  Study: 50,
  Personal: 30,
  Other: 30,
};

function getTodayDateString() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function diffDaysFromToday(dueDateStr, todayStr) {
  if (!dueDateStr) return null;
  const due = new Date(`${dueDateStr}T00:00:00`);
  const today = new Date(`${todayStr}T00:00:00`);
  if (Number.isNaN(due.getTime()) || Number.isNaN(today.getTime())) return null;
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function estimateTaskMinutes(task) {
  const text = `${task.title || ''} ${task.description || ''}`.toLowerCase();

  // Explicit duration hint in title/description (e.g., "30-minute", "15 min", "2 hours")
  const minMatch = text.match(/(\d+)\s*(?:-| )?(?:min|minute|minutes)\b/);
  if (minMatch) {
    const mins = parseInt(minMatch[1], 10);
    if (mins >= 10 && mins <= 180) return mins;
  }
  const hrMatch = text.match(/(\d+)\s*(?:-| )?(?:hr|hour|hours)\b/);
  if (hrMatch) {
    const mins = parseInt(hrMatch[1], 10) * 60;
    if (mins >= 30 && mins <= 240) return mins;
  }

  // Keyword heuristics
  if (/\b(presentation|architecture|report|exam|project|deliverables|deploy|audit|refactor)\b/.test(text)) {
    return 75;
  }
  if (/\b(practice|study|review|implement|assignment|sprint|checkup)\b/.test(text)) {
    return 50;
  }
  if (/\b(walk|clean|read|email|call|reply|sync|organize)\b/.test(text)) {
    return 25;
  }

  const base = CATEGORY_EFFORT_DEFAULTS[task.category] || 40;
  if (task.priority === 'High') return Math.min(90, base + 15);
  if (task.priority === 'Low') return Math.max(20, base - 10);
  return base;
}

function formatTimeFromMinutes(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

function scoreTask(task, todayStr, focusMode = 'balanced') {
  const daysDiff = diffDaysFromToday(task.dueDate, todayStr);
  const estimatedMinutes = estimateTaskMinutes(task);
  let score = 20;
  const reasons = [];

  // 1. Due date urgency
  let urgencyTag = 'Flexible';
  if (daysDiff !== null) {
    if (daysDiff < 0) {
      const overdueDays = Math.abs(daysDiff);
      score += Math.min(42, 32 + overdueDays * 2);
      urgencyTag = 'Overdue';
      reasons.push(`Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`);
    } else if (daysDiff === 0) {
      score += 34;
      urgencyTag = 'Due Today';
      reasons.push('Due today');
    } else if (daysDiff <= 2) {
      score += 24;
      urgencyTag = 'Due Soon';
      reasons.push(`Due in ${daysDiff} day${daysDiff === 1 ? '' : 's'}`);
    } else if (daysDiff <= 7) {
      score += 14;
      urgencyTag = 'Scheduled';
      reasons.push(`Due within ${daysDiff} days`);
    } else {
      score += 6;
      urgencyTag = 'Scheduled';
    }
  } else {
    reasons.push('No hard deadline set');
  }

  // 2. Priority weight
  score += PRIORITY_WEIGHTS[task.priority] || 15;
  if (task.priority === 'High') {
    reasons.push('Marked High priority');
  }

  // 3. Momentum bonus for In Progress
  if (task.status === 'In Progress') {
    score += 10;
    reasons.push('Already in progress (momentum bonus)');
  }

  // 4. Focus mode adjustments
  if (focusMode === 'deadline-first') {
    if (urgencyTag === 'Overdue' || urgencyTag === 'Due Today') score += 12;
  } else if (focusMode === 'quick-wins') {
    if (estimatedMinutes <= 30) {
      score += 18;
      reasons.push(`Quick win (~${estimatedMinutes} min)`);
    } else if (estimatedMinutes >= 60) {
      score -= 8;
    }
  } else if (focusMode === 'deep-work') {
    if (estimatedMinutes >= 45 || task.category === 'Work' || task.category === 'Study') {
      score += 14;
      reasons.push('High-impact deep work item');
    }
  }

  const finalScore = Math.max(1, Math.min(99, Math.round(score)));

  // Recommended priority
  let recommendedPriority = 'Medium';
  if (finalScore >= 72 || urgencyTag === 'Overdue' || urgencyTag === 'Due Today') {
    recommendedPriority = 'High';
  } else if (finalScore < 42) {
    recommendedPriority = 'Low';
  }

  let suggestedAction = 'Schedule this week';
  if (urgencyTag === 'Overdue' || finalScore >= 80) {
    suggestedAction = 'Start immediately';
  } else if (urgencyTag === 'Due Today' || finalScore >= 65) {
    suggestedAction = 'Prioritize today';
  } else if (estimatedMinutes <= 30) {
    suggestedAction = 'Batch as quick win';
  }

  return {
    ...task,
    aiScore: finalScore,
    urgencyTag,
    estimatedMinutes,
    recommendedPriority,
    priorityMismatch: recommendedPriority !== task.priority,
    aiReasoning: reasons.join(' • '),
    suggestedAction,
  };
}

/**
 * Optional Gemini API enhancement when GEMINI_API_KEY is configured.
 * Falls back cleanly to deterministic scoring if unavailable or on error.
 */
async function tryGeminiReasoningEnhancement(prioritizedTasks, focusMode) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || prioritizedTasks.length === 0) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const compactTasks = prioritizedTasks.slice(0, 8).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      status: t.status,
      category: t.category,
      dueDate: t.dueDate || 'none',
      aiScore: t.aiScore,
    }));

    const prompt = `You are TaskFlow's AI Productivity Coach. Focus mode: "${focusMode}".
Given these prioritized tasks JSON: ${JSON.stringify(compactTasks)}
Return ONLY valid JSON with shape:
{"focusTip":"one concise sentence coaching tip","reasons":{"<id>":"short 6-12 word reason"}}`;

    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
      }),
    });

    clearTimeout(timeout);
    if (!response.ok) return null;

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const aiService = {
  async prioritizeTasks(tasks, options = {}) {
    const focusMode = ['balanced', 'deadline-first', 'quick-wins', 'deep-work'].includes(options.focusMode)
      ? options.focusMode
      : 'balanced';
    const categoryFilter = options.categoryFilter || 'all';
    const todayStr = getTodayDateString();

    let activeTasks = tasks.filter((t) => t.status !== 'Completed');
    if (categoryFilter !== 'all') {
      activeTasks = activeTasks.filter(
        (t) => (t.category || '').toLowerCase() === categoryFilter.toLowerCase()
      );
    }

    const scored = activeTasks
      .map((t) => scoreTask(t, todayStr, focusMode))
      .sort((a, b) => {
        if (b.aiScore !== a.aiScore) return b.aiScore - a.aiScore;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      })
      .map((t, index) => ({
        ...t,
        aiRank: index + 1,
      }));

    let engineMode = 'Smart Heuristic Engine';
    let focusTip = 'Start with your #1 ranked task to build momentum and clear critical deadlines early.';

    const overdueCount = scored.filter((t) => t.urgencyTag === 'Overdue').length;
    const dueTodayCount = scored.filter((t) => t.urgencyTag === 'Due Today').length;
    const highImpactCount = scored.filter((t) => t.aiScore >= 70).length;
    const quickWinsCount = scored.filter((t) => t.estimatedMinutes <= 30).length;

    if (overdueCount > 0) {
      focusTip = `You have ${overdueCount} overdue task${overdueCount > 1 ? 's' : ''}. Clear "${scored[0]?.title}" first to relieve deadline pressure.`;
    } else if (focusMode === 'quick-wins' && quickWinsCount > 0) {
      focusTip = `Batch your ${quickWinsCount} quick-win task${quickWinsCount > 1 ? 's' : ''} in the next hour to build rapid momentum.`;
    } else if (scored.length === 0) {
      focusTip = 'All tasks in this view are completed! Add new goals or enjoy your clear schedule.';
    }

    const llmEnhancement = await tryGeminiReasoningEnhancement(scored, focusMode);
    if (llmEnhancement) {
      engineMode = 'Gemini AI + Smart Scoring';
      if (llmEnhancement.focusTip) focusTip = llmEnhancement.focusTip;
      if (llmEnhancement.reasons && typeof llmEnhancement.reasons === 'object') {
        for (const item of scored) {
          if (llmEnhancement.reasons[item.id]) {
            item.aiReasoning = llmEnhancement.reasons[item.id];
          }
        }
      }
    }

    return {
      focusMode,
      generatedAt: new Date().toISOString(),
      prioritizedTasks: scored,
      summary: {
        totalActive: scored.length,
        totalCompleted: tasks.filter((t) => t.status === 'Completed').length,
        overdueCount,
        dueTodayCount,
        highImpactCount,
        quickWinsCount,
        priorityAdjustmentsSuggested: scored.filter((t) => t.priorityMismatch).length,
        focusTip,
        engineMode,
      },
    };
  },

  async generateDailyPlan(tasks, options = {}) {
    const startHour = Math.max(6, Math.min(14, parseInt(options.startHour ?? 9, 10)));
    const endHour = Math.max(startHour + 2, Math.min(22, parseInt(options.endHour ?? 18, 10)));
    const breakMinutes = Math.max(5, Math.min(30, parseInt(options.breakMinutes ?? 15, 10)));
    const energyPeak = ['morning', 'afternoon', 'evening'].includes(options.energyPeak)
      ? options.energyPeak
      : 'morning';
    const focusMode = options.focusMode || 'balanced';

    const prioritization = await this.prioritizeTasks(tasks, { focusMode });
    const candidates = prioritization.prioritizedTasks;

    const totalWindowMinutes = (endHour - startHour) * 60;
    let cursorMinutes = startHour * 60;
    const endMinutes = endHour * 60;

    // Order candidates to align heavy tasks with peak energy window
    const heavyTasks = candidates.filter((t) => t.estimatedMinutes >= 45 || t.recommendedPriority === 'High');
    const lightTasks = candidates.filter((t) => !heavyTasks.includes(t));

    let orderedForDay = [];
    if (energyPeak === 'morning') {
      orderedForDay = [...heavyTasks, ...lightTasks];
    } else if (energyPeak === 'afternoon') {
      const morningWarmup = lightTasks.slice(0, 1);
      orderedForDay = [...morningWarmup, ...heavyTasks, ...lightTasks.slice(1)];
    } else {
      orderedForDay = [...lightTasks, ...heavyTasks];
    }

    const schedule = [];
    const scheduledIds = new Set();
    let focusBlocksCount = 0;
    let totalPlannedMinutes = 0;
    let breakMinutesTotal = 0;
    let blockIndex = 1;

    for (const task of orderedForDay) {
      const duration = Math.min(90, Math.max(20, task.estimatedMinutes));
      if (cursorMinutes + duration > endMinutes) {
        continue;
      }

      const hourOfBlock = Math.floor(cursorMinutes / 60);
      let energyLevel = 'Medium';
      if (
        (energyPeak === 'morning' && hourOfBlock < 12) ||
        (energyPeak === 'afternoon' && hourOfBlock >= 12 && hourOfBlock < 16) ||
        (energyPeak === 'evening' && hourOfBlock >= 16)
      ) {
        energyLevel = 'High';
      } else if (hourOfBlock >= 17) {
        energyLevel = 'Low';
      }

      schedule.push({
        id: `block-${blockIndex++}`,
        type: 'task',
        startTime: formatTimeFromMinutes(cursorMinutes),
        endTime: formatTimeFromMinutes(cursorMinutes + duration),
        durationMinutes: duration,
        taskId: task.id,
        title: task.title,
        description: task.description,
        category: task.category,
        priority: task.priority,
        recommendedPriority: task.recommendedPriority,
        status: task.status,
        dueDate: task.dueDate,
        aiScore: task.aiScore,
        urgencyTag: task.urgencyTag,
        energyLevel,
        tip: task.aiReasoning || task.suggestedAction,
      });

      scheduledIds.add(task.id);
      cursorMinutes += duration;
      totalPlannedMinutes += duration;
      focusBlocksCount++;

      // Insert smart break between tasks if there is room
      if (
        cursorMinutes + breakMinutes + 20 <= endMinutes &&
        focusBlocksCount < orderedForDay.length
      ) {
        schedule.push({
          id: `break-${blockIndex++}`,
          type: 'break',
          startTime: formatTimeFromMinutes(cursorMinutes),
          endTime: formatTimeFromMinutes(cursorMinutes + breakMinutes),
          durationMinutes: breakMinutes,
          title: focusBlocksCount % 2 === 0 ? 'Recharge & Stretch Break' : 'Short Hydration Break',
          energyLevel: 'Low',
          tip: 'Step away from the screen to reset focus before the next block.',
        });
        cursorMinutes += breakMinutes;
        breakMinutesTotal += breakMinutes;
      }
    }

    const unscheduledTasks = candidates.filter((t) => !scheduledIds.has(t.id));
    const utilization = totalWindowMinutes > 0
      ? Math.round((totalPlannedMinutes / totalWindowMinutes) * 100)
      : 0;

    let coachingNote = `Planned ${focusBlocksCount} focus block${focusBlocksCount === 1 ? '' : 's'} aligned with your ${energyPeak} energy peak.`;
    if (candidates.length === 0) {
      coachingNote = 'No pending tasks to schedule today. Use this open time for planning or rest!';
    } else if (unscheduledTasks.length > 0) {
      coachingNote += ` ${unscheduledTasks.length} lower-urgency task${unscheduledTasks.length === 1 ? '' : 's'} safely deferred to keep your day realistic.`;
    }

    return {
      planDate: getTodayDateString(),
      config: { startHour, endHour, breakMinutes, energyPeak, focusMode },
      schedule,
      unscheduledTasks,
      dailyInsights: {
        totalPlannedMinutes,
        breakMinutesTotal,
        focusBlocksCount,
        utilizationPercentage: utilization,
        completionForecast: focusBlocksCount > 0 ? `${Math.min(100, 75 + Math.round(utilization / 4))}%` : '100%',
        coachingNote,
        engineMode: prioritization.summary.engineMode,
      },
    };
  },
};

module.exports = aiService;
