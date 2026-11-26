const { GoogleGenAI } = require('@google/genai');

const VALID_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

class GeminiServiceError extends Error {
  constructor(message, statusCode = 502, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey.includes('your_gemini_api_key')) {
    throw new GeminiServiceError(
      'Google Gemini API key is not configured. Set GEMINI_API_KEY in backend environment variables.',
      503,
      'GEMINI_NOT_CONFIGURED'
    );
  }
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

function getModelName() {
  return process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
}

function getModelCandidates(explicitModel) {
  if (explicitModel) return [explicitModel];
  const candidates = [
    getModelName(),
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
    'gemini-3.5-flash-lite',
  ];
  return [...new Set(candidates.filter(Boolean))];
}

function stripMarkdownFences(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  return rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function parseTimeToMinutes(timeStr) {
  if (typeof timeStr !== 'string' || !TIME_REGEX.test(timeStr)) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

async function callSingleModel(client, model, prompt, timeoutMs) {
  let timer;
  try {
    const response = await Promise.race([
      client.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new GeminiServiceError('Google Gemini API request timed out. Please try again.', 504, 'GEMINI_TIMEOUT'));
        }, timeoutMs);
      }),
    ]);

    const rawText =
      typeof response?.text === 'string'
        ? response.text
        : response?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    const cleaned = stripMarkdownFences(rawText);
    if (!cleaned) {
      throw new GeminiServiceError('Google Gemini returned an empty response.', 502, 'GEMINI_EMPTY_RESPONSE');
    }

    try {
      return JSON.parse(cleaned);
    } catch {
      throw new GeminiServiceError('Google Gemini returned malformed JSON output.', 502, 'GEMINI_INVALID_JSON');
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callGeminiJson(prompt, options = {}) {
  const timeoutMs = options.timeoutMs || 45000;
  const client = options.client || createGeminiClient();
  const candidates = getModelCandidates(options.model);

  let lastError = null;
  for (const model of candidates) {
    try {
      return await callSingleModel(client, model, prompt, timeoutMs);
    } catch (err) {
      if (err instanceof GeminiServiceError && err.code === 'GEMINI_INVALID_JSON') {
        lastError = err;
        continue;
      }

      const msg = String(err?.message || err || 'Unknown Gemini error');
      const status = err?.status || err?.statusCode;

      if (status === 401 || status === 403 || /api key|permission|unauthorized/i.test(msg)) {
        throw new GeminiServiceError(
          'Google Gemini API authentication failed. Verify GEMINI_API_KEY in backend configuration.',
          502,
          'GEMINI_AUTH_ERROR'
        );
      }

      if (status === 503 || /503|unavailable|high demand|overloaded/i.test(msg)) {
        lastError = new GeminiServiceError(
          'Google Gemini model is temporarily experiencing high demand. Please retry in a few seconds.',
          503,
          'GEMINI_UNAVAILABLE'
        );
        console.warn(`[Gemini] Model ${model} unavailable (503), trying next fallback model...`);
        continue;
      }

      if (status === 404 || /not found|no longer available/i.test(msg)) {
        lastError = new GeminiServiceError(`Gemini model ${model} is unavailable.`, 502, 'GEMINI_MODEL_UNAVAILABLE');
        console.warn(`[Gemini] Model ${model} not found (404), trying next fallback model...`);
        continue;
      }

      if (status === 429 || /rate limit|quota|resource_exhausted/i.test(msg)) {
        lastError = new GeminiServiceError(
          'Google Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
          429,
          'GEMINI_RATE_LIMIT'
        );
        continue;
      }

      if (/fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND/i.test(msg) || err?.code === 'GEMINI_TIMEOUT') {
        lastError = err instanceof GeminiServiceError
          ? err
          : new GeminiServiceError(`Network error contacting Google Gemini: ${msg}`, 502, 'GEMINI_NETWORK_ERROR');
        console.warn(`[Gemini] Transient error on ${model} (${msg}), trying next fallback model...`);
        continue;
      }

      throw new GeminiServiceError(
        `Google Gemini API request failed: ${msg}`,
        502,
        'GEMINI_UPSTREAM_ERROR'
      );
    }
  }

  throw lastError || new GeminiServiceError('Google Gemini API request failed.', 502, 'GEMINI_UPSTREAM_ERROR');
}

function sanitizeTasksForPrompt(tasks) {
  return tasks.map((t) => ({
    id: String(t.id),
    title: t.title,
    description: t.description || '',
    dueDate: t.dueDate || null,
    currentPriority: t.priority || 'Medium',
    status: t.status || 'Pending',
    category: t.category || 'Other',
    estimatedDurationMinutes: t.estimatedDuration || null,
  }));
}

async function prioritizeTasks(tasks, options = {}) {
  const today = new Date().toISOString().split('T')[0];
  const focusMode = options.focusMode || 'balanced';
  const taskPayload = sanitizeTasksForPrompt(tasks);

  const prompt = `You are TaskFlow AI, an expert productivity and task prioritization assistant.
Analyze ONLY the provided pending/in-progress tasks for the authenticated user.
Today's date is ${today}. Focus mode requested: "${focusMode}".

Rules:
1. Do NOT invent missing task details or create new task IDs.
2. Return an entry for EVERY task ID provided in the input list, with NO duplicate taskIds.
3. recommendedPriority MUST be exactly one of: "Critical", "High", "Medium", "Low".
4. Consider dueDate (including overdue tasks), currentPriority, status, description, and category.
5. completionOrder must be unique integers starting from 1.

Input Tasks JSON:
${JSON.stringify(taskPayload, null, 2)}

Return strictly valid JSON matching this schema:
{
  "summary": "Brief 1-2 sentence overview of the prioritization strategy",
  "prioritizedTasks": [
    {
      "taskId": "exact string ID from input",
      "recommendedPriority": "Critical | High | Medium | Low",
      "urgencyAssessment": "e.g. Overdue, Due Today, Due Soon, Upcoming, Flexible",
      "explanation": "Clear reason referencing actual task attributes",
      "recommendedAction": "Concrete next step for the user",
      "completionOrder": 1
    }
  ]
}`;

  const aiResult = await callGeminiJson(prompt, options);
  return validatePrioritizationResponse(aiResult, tasks);
}

function validatePrioritizationResponse(aiResult, sourceTasks) {
  if (!aiResult || !Array.isArray(aiResult.prioritizedTasks)) {
    throw new GeminiServiceError('Gemini prioritization response is missing prioritizedTasks array.', 502, 'GEMINI_VALIDATION_ERROR');
  }

  const taskMap = new Map(sourceTasks.map((t) => [String(t.id), t]));
  const seenIds = new Set();
  const validated = [];

  for (const item of aiResult.prioritizedTasks) {
    const taskId = String(item?.taskId || '');
    if (!taskMap.has(taskId)) {
      throw new GeminiServiceError(`Gemini returned unknown taskId "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
    }
    if (seenIds.has(taskId)) {
      throw new GeminiServiceError(`Gemini returned duplicate taskId "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
    }
    if (!VALID_PRIORITIES.includes(item.recommendedPriority)) {
      throw new GeminiServiceError(
        `Gemini returned invalid priority "${item.recommendedPriority}" for task "${taskId}".`,
        502,
        'GEMINI_VALIDATION_ERROR'
      );
    }
    if (!item.urgencyAssessment || typeof item.urgencyAssessment !== 'string') {
      throw new GeminiServiceError(`Missing urgencyAssessment for task "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
    }
    if (!item.explanation || typeof item.explanation !== 'string') {
      throw new GeminiServiceError(`Missing explanation for task "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
    }
    if (!item.recommendedAction || typeof item.recommendedAction !== 'string') {
      throw new GeminiServiceError(`Missing recommendedAction for task "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
    }

    seenIds.add(taskId);
    const source = taskMap.get(taskId);
    const orderNum = Number.isInteger(item.completionOrder) && item.completionOrder > 0
      ? item.completionOrder
      : validated.length + 1;

    validated.push({
      taskId,
      title: source.title,
      description: source.description || '',
      dueDate: source.dueDate || '',
      currentPriority: source.priority,
      status: source.status,
      category: source.category || 'Other',
      recommendedPriority: item.recommendedPriority,
      urgencyAssessment: item.urgencyAssessment.trim(),
      explanation: item.explanation.trim(),
      recommendedAction: item.recommendedAction.trim(),
      completionOrder: orderNum,
      priorityChanged: item.recommendedPriority !== source.priority,
    });
  }

  // Ensure every input task is covered; if Gemini omitted one, reject rather than silently fabricating
  if (validated.length !== sourceTasks.length) {
    throw new GeminiServiceError(
      `Gemini prioritization covered ${validated.length} of ${sourceTasks.length} tasks.`,
      502,
      'GEMINI_VALIDATION_ERROR'
    );
  }

  validated.sort((a, b) => a.completionOrder - b.completionOrder);

  return {
    summary: typeof aiResult.summary === 'string' && aiResult.summary.trim()
      ? aiResult.summary.trim()
      : 'Tasks prioritized based on deadlines, urgency, and workload.',
    prioritizedTasks: validated,
  };
}

async function generateDailyPlan(tasks, config, options = {}) {
  const today = new Date().toISOString().split('T')[0];
  const taskPayload = sanitizeTasksForPrompt(tasks);

  const prompt = `You are TaskFlow AI, an expert daily schedule planner.
Create a realistic daily schedule for ${config.planDate} (today is ${today}).
Working window: ${config.startTime} to ${config.endTime} (${config.availableHours} hours).
Optional break duration between deep work blocks: ${config.breakMinutes} minutes.
If a task does not have an estimatedDurationMinutes, use ${config.defaultTaskDurationMinutes} minutes as the default configurable estimate and note this clearly.

Rules:
1. Only schedule tasks from the provided Input Tasks JSON using their exact taskId.
2. Do NOT invent tasks or duplicate the same taskId in multiple task blocks.
3. All times MUST be 24-hour "HH:MM" format within ${config.startTime} to ${config.endTime}.
4. Do NOT generate overlapping time blocks. If tasks exceed available working hours, place remaining tasks in "unscheduledTasks" and add a clear warning in "warnings".
5. recommendedPriority MUST be one of: "Critical", "High", "Medium", "Low".

Input Tasks JSON:
${JSON.stringify(taskPayload, null, 2)}

Return strictly valid JSON matching this schema:
{
  "dailyProductivityGoal": "Clear, motivating goal for the day",
  "durationAssumptionNote": "Disclose default duration estimate if any task lacked duration",
  "warnings": ["Any capacity or deadline warnings"],
  "breakRecommendations": ["Practical break guidance"],
  "schedule": [
    {
      "type": "task",
      "taskId": "exact string ID from input",
      "taskName": "exact task title",
      "suggestedStartTime": "09:00",
      "suggestedEndTime": "09:45",
      "estimatedDurationMinutes": 45,
      "recommendedPriority": "High",
      "reason": "Why this task is scheduled in this slot"
    },
    {
      "type": "break",
      "taskId": null,
      "taskName": "Short Break",
      "suggestedStartTime": "09:45",
      "suggestedEndTime": "10:00",
      "estimatedDurationMinutes": 15,
      "recommendedPriority": "Low",
      "reason": "Recovery between focus blocks"
    }
  ],
  "unscheduledTasks": [
    {
      "taskId": "exact string ID",
      "taskName": "task title",
      "reason": "Why it could not fit in today's window"
    }
  ]
}`;

  const aiResult = await callGeminiJson(prompt, options);
  return validateDailyPlanResponse(aiResult, tasks, config);
}

function validateDailyPlanResponse(aiResult, sourceTasks, config) {
  if (!aiResult || !Array.isArray(aiResult.schedule)) {
    throw new GeminiServiceError('Gemini daily plan response is missing schedule array.', 502, 'GEMINI_VALIDATION_ERROR');
  }

  const taskMap = new Map(sourceTasks.map((t) => [String(t.id), t]));
  const seenTaskIds = new Set();
  const warnings = Array.isArray(aiResult.warnings) ? aiResult.warnings.filter((w) => typeof w === 'string') : [];
  const windowStart = parseTimeToMinutes(config.startTime);
  const windowEnd = parseTimeToMinutes(config.endTime);

  const validatedSchedule = [];
  let prevEndMin = null;

  for (const block of aiResult.schedule) {
    const type = block?.type === 'break' ? 'break' : 'task';
    const startMin = parseTimeToMinutes(block?.suggestedStartTime);
    const endMin = parseTimeToMinutes(block?.suggestedEndTime);

    if (startMin === null || endMin === null || endMin <= startMin) {
      throw new GeminiServiceError(
        `Gemini returned invalid time range (${block?.suggestedStartTime} - ${block?.suggestedEndTime}).`,
        502,
        'GEMINI_VALIDATION_ERROR'
      );
    }

    if (startMin < windowStart || endMin > windowEnd) {
      warnings.push(`Block "${block.taskName || 'Item'}" (${block.suggestedStartTime}-${block.suggestedEndTime}) extends outside your ${config.startTime}-${config.endTime} window.`);
    }

    if (prevEndMin !== null && startMin < prevEndMin) {
      warnings.push(`Schedule overlap detected around ${block.suggestedStartTime} for "${block.taskName || 'Item'}".`);
    }
    prevEndMin = endMin;

    if (type === 'task') {
      const taskId = String(block?.taskId || '');
      if (!taskMap.has(taskId)) {
        throw new GeminiServiceError(`Gemini schedule referenced unknown taskId "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
      }
      if (seenTaskIds.has(taskId)) {
        throw new GeminiServiceError(`Gemini schedule duplicated taskId "${taskId}".`, 502, 'GEMINI_VALIDATION_ERROR');
      }
      seenTaskIds.add(taskId);

      const priority = VALID_PRIORITIES.includes(block.recommendedPriority)
        ? block.recommendedPriority
        : (taskMap.get(taskId).priority || 'Medium');

      validatedSchedule.push({
        type: 'task',
        taskId,
        taskName: taskMap.get(taskId).title,
        suggestedStartTime: block.suggestedStartTime,
        suggestedEndTime: block.suggestedEndTime,
        estimatedDurationMinutes: Number(block.estimatedDurationMinutes) || (endMin - startMin),
        recommendedPriority: priority,
        reason: typeof block.reason === 'string' && block.reason.trim() ? block.reason.trim() : 'Scheduled based on priority and deadline.',
      });
    } else {
      validatedSchedule.push({
        type: 'break',
        taskId: null,
        taskName: typeof block.taskName === 'string' && block.taskName.trim() ? block.taskName.trim() : 'Rest Break',
        suggestedStartTime: block.suggestedStartTime,
        suggestedEndTime: block.suggestedEndTime,
        estimatedDurationMinutes: Number(block.estimatedDurationMinutes) || (endMin - startMin),
        recommendedPriority: 'Low',
        reason: typeof block.reason === 'string' && block.reason.trim() ? block.reason.trim() : 'Scheduled break to maintain focus.',
      });
    }
  }

  const unscheduledTasks = Array.isArray(aiResult.unscheduledTasks)
    ? aiResult.unscheduledTasks
        .filter((u) => taskMap.has(String(u?.taskId || '')) && !seenTaskIds.has(String(u.taskId)))
        .map((u) => ({
          taskId: String(u.taskId),
          taskName: taskMap.get(String(u.taskId)).title,
          reason: typeof u.reason === 'string' ? u.reason.trim() : 'Insufficient time in selected window.',
        }))
    : [];

  return {
    planDate: config.planDate,
    startTime: config.startTime,
    endTime: config.endTime,
    availableHours: config.availableHours,
    breakMinutes: config.breakMinutes,
    dailyProductivityGoal: typeof aiResult.dailyProductivityGoal === 'string' && aiResult.dailyProductivityGoal.trim()
      ? aiResult.dailyProductivityGoal.trim()
      : 'Complete your highest-priority tasks with steady focus.',
    durationAssumptionNote: typeof aiResult.durationAssumptionNote === 'string' && aiResult.durationAssumptionNote.trim()
      ? aiResult.durationAssumptionNote.trim()
      : `Tasks without a specified duration were estimated using ${config.defaultTaskDurationMinutes} minutes.`,
    breakRecommendations: Array.isArray(aiResult.breakRecommendations)
      ? aiResult.breakRecommendations.filter((b) => typeof b === 'string')
      : [`Take a ${config.breakMinutes}-minute break between major focus blocks.`],
    warnings: [...new Set(warnings)],
    schedule: validatedSchedule,
    unscheduledTasks,
  };
}

async function getProductivityInsights(allTasks, options = {}) {
  const today = new Date().toISOString().split('T')[0];
  const activeTasks = allTasks.filter((t) => !t.completed && t.status !== 'Completed');
  const completedCount = allTasks.length - activeTasks.length;
  const taskPayload = sanitizeTasksForPrompt(activeTasks);

  const prompt = `You are TaskFlow AI, a practical productivity coach.
Analyze the user's current active tasks and task counts. Today is ${today}.
Active tasks count: ${activeTasks.length}. Completed tasks currently in list: ${completedCount}.

Rules:
1. Do NOT invent historical productivity trends or past completion rates that are not in the data.
2. Only reference exact taskIds from the Input Active Tasks JSON.
3. Do NOT duplicate taskIds in topThreeTasks or immediateAttention.
4. recommendedPriority MUST be one of: "Critical", "High", "Medium", "Low".
5. workloadLevel MUST be one of: "Light", "Moderate", "Heavy", "Overloaded".

Input Active Tasks JSON:
${JSON.stringify(taskPayload, null, 2)}

Return strictly valid JSON matching this schema:
{
  "dailyGoal": "Single focused goal for today",
  "workloadLevel": "Light | Moderate | Heavy | Overloaded",
  "workloadAssessment": "Honest assessment based on current active task count and deadlines",
  "topThreeTasks": [
    {
      "taskId": "exact string ID",
      "title": "task title",
      "recommendedPriority": "Critical | High | Medium | Low",
      "reason": "Why this is a top focus item"
    }
  ],
  "immediateAttention": [
    {
      "taskId": "exact string ID",
      "title": "task title",
      "dueDate": "YYYY-MM-DD or empty",
      "urgencyReason": "Why it needs immediate attention"
    }
  ],
  "taskManagementSuggestions": ["Actionable suggestion based on current tasks"],
  "productivityTips": ["Practical tip"],
  "motivationalMessage": "Short, grounded encouraging message"
}`;

  const aiResult = await callGeminiJson(prompt, options);
  return validateInsightsResponse(aiResult, activeTasks);
}

function validateInsightsResponse(aiResult, activeTasks) {
  if (!aiResult || typeof aiResult !== 'object') {
    throw new GeminiServiceError('Gemini insights response is invalid.', 502, 'GEMINI_VALIDATION_ERROR');
  }

  const taskMap = new Map(activeTasks.map((t) => [String(t.id), t]));
  const validLevels = ['Light', 'Moderate', 'Heavy', 'Overloaded'];

  const dedupeTaskList = (arr, mapper) => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const id = String(item?.taskId || '');
      if (!taskMap.has(id) || seen.has(id)) continue;
      seen.add(id);
      out.push(mapper(item, taskMap.get(id)));
    }
    return out;
  };

  const topThreeTasks = dedupeTaskList(aiResult.topThreeTasks, (item, src) => ({
    taskId: src.id,
    title: src.title,
    recommendedPriority: VALID_PRIORITIES.includes(item.recommendedPriority) ? item.recommendedPriority : (src.priority || 'Medium'),
    reason: typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim() : 'High impact active task.',
  })).slice(0, 3);

  const immediateAttention = dedupeTaskList(aiResult.immediateAttention, (item, src) => ({
    taskId: src.id,
    title: src.title,
    dueDate: src.dueDate || '',
    urgencyReason: typeof item.urgencyReason === 'string' && item.urgencyReason.trim() ? item.urgencyReason.trim() : 'Requires prompt attention.',
  }));

  return {
    dailyGoal: typeof aiResult.dailyGoal === 'string' && aiResult.dailyGoal.trim()
      ? aiResult.dailyGoal.trim()
      : 'Focus on your top 3 active priorities today.',
    workloadLevel: validLevels.includes(aiResult.workloadLevel) ? aiResult.workloadLevel : 'Moderate',
    workloadAssessment: typeof aiResult.workloadAssessment === 'string' && aiResult.workloadAssessment.trim()
      ? aiResult.workloadAssessment.trim()
      : `You currently have ${activeTasks.length} active task(s) pending.`,
    topThreeTasks,
    immediateAttention,
    taskManagementSuggestions: Array.isArray(aiResult.taskManagementSuggestions)
      ? aiResult.taskManagementSuggestions.filter((s) => typeof s === 'string' && s.trim())
      : [],
    productivityTips: Array.isArray(aiResult.productivityTips)
      ? aiResult.productivityTips.filter((s) => typeof s === 'string' && s.trim())
      : [],
    motivationalMessage: typeof aiResult.motivationalMessage === 'string' && aiResult.motivationalMessage.trim()
      ? aiResult.motivationalMessage.trim()
      : 'Steady progress on one priority at a time builds real momentum.',
  };
}

module.exports = {
  GeminiServiceError,
  VALID_PRIORITIES,
  DATE_REGEX,
  TIME_REGEX,
  parseTimeToMinutes,
  prioritizeTasks,
  generateDailyPlan,
  getProductivityInsights,
  // Exported for unit validation testing
  validatePrioritizationResponse,
  validateDailyPlanResponse,
  validateInsightsResponse,
};
