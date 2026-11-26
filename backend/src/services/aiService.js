const geminiService = require('./geminiService');

const CACHE_TTL_MS = 2 * 60 * 1000;
const responseCache = new Map();

function buildTasksSignature(allTasks) {
  return allTasks
    .map((t) => `${t.id}:${t.status}:${t.priority}:${t.dueDate || ''}:${t.title}`)
    .join('|');
}

function getCachedResponse(cacheKey) {
  const entry = responseCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(cacheKey);
    return null;
  }
  return entry.value;
}

function setCachedResponse(cacheKey, value) {
  if (responseCache.size > 100) {
    const firstKey = responseCache.keys().next().value;
    responseCache.delete(firstKey);
  }
  responseCache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function computeStats(allTasks) {
  const today = new Date().toISOString().split('T')[0];
  const activeTasks = allTasks.filter((t) => !t.completed && t.status !== 'Completed');
  const completedTasks = allTasks.filter((t) => t.completed || t.status === 'Completed');
  const overdueCount = activeTasks.filter((t) => t.dueDate && t.dueDate < today).length;
  const dueTodayCount = activeTasks.filter((t) => t.dueDate && t.dueDate === today).length;

  return {
    totalTasks: allTasks.length,
    activeCount: activeTasks.length,
    completedCount: completedTasks.length,
    overdueCount,
    dueTodayCount,
  };
}

const getActiveModel = () => process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

async function prioritizeTasks(allTasks, options = {}, geminiOptions = {}) {
  const stats = computeStats(allTasks);
  let activeTasks = allTasks.filter((t) => !t.completed && t.status !== 'Completed');

  if (options.categoryFilter && options.categoryFilter !== 'all') {
    activeTasks = activeTasks.filter(
      (t) => (t.category || 'Other').toLowerCase() === options.categoryFilter.toLowerCase()
    );
  }

  if (activeTasks.length === 0) {
    return {
      engineMode: 'Google Gemini AI',
      model: getActiveModel(),
      generatedAt: new Date().toISOString(),
      stats,
      summary: 'You have no pending tasks to prioritize.',
      prioritizedTasks: [],
    };
  }

  const cacheKey = !geminiOptions.client
    ? `prio:${buildTasksSignature(activeTasks)}:${options.focusMode || 'balanced'}:${options.categoryFilter || 'all'}`
    : null;
  if (cacheKey) {
    const cached = getCachedResponse(cacheKey);
    if (cached) return cached;
  }

  const result = await geminiService.prioritizeTasks(activeTasks, {
    focusMode: options.focusMode || 'balanced',
    ...geminiOptions,
  });

  const payload = {
    engineMode: 'Google Gemini AI',
    model: getActiveModel(),
    generatedAt: new Date().toISOString(),
    stats,
    summary: result.summary,
    prioritizedTasks: result.prioritizedTasks,
  };
  if (cacheKey) setCachedResponse(cacheKey, payload);
  return payload;
}

async function generateDailyPlan(allTasks, config = {}, geminiOptions = {}) {
  const stats = computeStats(allTasks);
  const activeTasks = allTasks.filter((t) => !t.completed && t.status !== 'Completed');

  const today = new Date().toISOString().split('T')[0];
  const planDate = config.planDate && geminiService.DATE_REGEX.test(config.planDate) ? config.planDate : today;
  const startTime = config.startTime && geminiService.TIME_REGEX.test(config.startTime) ? config.startTime : '09:00';
  const endTime = config.endTime && geminiService.TIME_REGEX.test(config.endTime) ? config.endTime : '17:00';

  const startMin = geminiService.parseTimeToMinutes(startTime);
  const endMin = geminiService.parseTimeToMinutes(endTime);
  const availableHours = Number(((endMin - startMin) / 60).toFixed(2));

  const normalizedConfig = {
    planDate,
    startTime,
    endTime,
    availableHours,
    breakMinutes: Math.max(0, Math.min(60, Number(config.breakMinutes ?? 15))),
    defaultTaskDurationMinutes: Math.max(15, Math.min(240, Number(config.defaultTaskDurationMinutes ?? 45))),
  };

  if (activeTasks.length === 0) {
    return {
      engineMode: 'Google Gemini AI',
      model: getActiveModel(),
      generatedAt: new Date().toISOString(),
      stats,
      ...normalizedConfig,
      dailyProductivityGoal: 'No active tasks pending. Add tasks to generate a daily schedule.',
      durationAssumptionNote: '',
      breakRecommendations: [],
      warnings: [],
      schedule: [],
      unscheduledTasks: [],
    };
  }

  const cacheKey = !geminiOptions.client
    ? `plan:${buildTasksSignature(activeTasks)}:${JSON.stringify(normalizedConfig)}`
    : null;
  if (cacheKey) {
    const cached = getCachedResponse(cacheKey);
    if (cached) return cached;
  }

  const plan = await geminiService.generateDailyPlan(activeTasks, normalizedConfig, geminiOptions);

  const payload = {
    engineMode: 'Google Gemini AI',
    model: getActiveModel(),
    generatedAt: new Date().toISOString(),
    stats,
    ...plan,
  };
  if (cacheKey) setCachedResponse(cacheKey, payload);
  return payload;
}

async function getProductivityInsights(allTasks, geminiOptions = {}) {
  const stats = computeStats(allTasks);
  const activeTasks = allTasks.filter((t) => !t.completed && t.status !== 'Completed');

  if (activeTasks.length === 0) {
    return {
      engineMode: 'Google Gemini AI',
      model: getActiveModel(),
      generatedAt: new Date().toISOString(),
      stats,
      dailyGoal: 'All active tasks are complete! Take a moment to plan your next milestone.',
      workloadLevel: 'Light',
      workloadAssessment: 'You currently have 0 pending tasks.',
      topThreeTasks: [],
      immediateAttention: [],
      taskManagementSuggestions: ['Create new tasks as upcoming work arrives to keep your backlog organized.'],
      productivityTips: ['Review completed work before starting your next sprint.'],
      motivationalMessage: 'Great job staying on top of your task list!',
    };
  }

  const cacheKey = !geminiOptions.client ? `insights:${buildTasksSignature(allTasks)}` : null;
  if (cacheKey) {
    const cached = getCachedResponse(cacheKey);
    if (cached) return cached;
  }

  const insights = await geminiService.getProductivityInsights(allTasks, geminiOptions);

  const payload = {
    engineMode: 'Google Gemini AI',
    model: getActiveModel(),
    generatedAt: new Date().toISOString(),
    stats,
    ...insights,
  };
  if (cacheKey) setCachedResponse(cacheKey, payload);
  return payload;
}

module.exports = {
  prioritizeTasks,
  generateDailyPlan,
  getProductivityInsights,
  computeStats,
};
