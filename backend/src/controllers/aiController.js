const taskModel = require('../models/taskModel');
const aiService = require('../services/aiService');
const geminiService = require('../services/geminiService');

const ALLOWED_FOCUS_MODES = ['balanced', 'deadline_first', 'quick_wins'];

function mapAiPriorityToTaskPriority(priority) {
  if (priority === 'Critical') return 'High';
  if (['High', 'Medium', 'Low'].includes(priority)) return priority;
  return null;
}

const aiController = {
  async prioritizeTasks(request, reply) {
    const { focusMode = 'balanced', categoryFilter = 'all' } = request.body || {};

    if (!ALLOWED_FOCUS_MODES.includes(focusMode)) {
      return reply.code(400).send({
        success: false,
        message: `Invalid focusMode. Must be one of: ${ALLOWED_FOCUS_MODES.join(', ')}`,
      });
    }

    const userTasks = await taskModel.findByUserId(request.user.id);
    const result = await aiService.prioritizeTasks(userTasks, { focusMode, categoryFilter });

    return reply.code(200).send({
      success: true,
      ...result,
    });
  },

  async generateDailyPlan(request, reply) {
    const {
      planDate,
      startTime = '09:00',
      endTime = '17:00',
      breakMinutes = 15,
      defaultTaskDurationMinutes = 45,
    } = request.body || {};

    if (planDate !== undefined && !geminiService.DATE_REGEX.test(String(planDate))) {
      return reply.code(400).send({
        success: false,
        message: 'planDate must be in YYYY-MM-DD format.',
      });
    }

    if (!geminiService.TIME_REGEX.test(String(startTime)) || !geminiService.TIME_REGEX.test(String(endTime))) {
      return reply.code(400).send({
        success: false,
        message: 'startTime and endTime must be in 24-hour HH:MM format.',
      });
    }

    const startMin = geminiService.parseTimeToMinutes(String(startTime));
    const endMin = geminiService.parseTimeToMinutes(String(endTime));
    if (endMin <= startMin) {
      return reply.code(400).send({
        success: false,
        message: 'endTime must be later than startTime.',
      });
    }

    const userTasks = await taskModel.findByUserId(request.user.id);
    const plan = await aiService.generateDailyPlan(userTasks, {
      planDate,
      startTime,
      endTime,
      breakMinutes,
      defaultTaskDurationMinutes,
    });

    return reply.code(200).send({
      success: true,
      ...plan,
    });
  },

  async productivityInsights(request, reply) {
    const userTasks = await taskModel.findByUserId(request.user.id);
    const insights = await aiService.getProductivityInsights(userTasks);

    return reply.code(200).send({
      success: true,
      ...insights,
    });
  },

  async applyPriorities(request, reply) {
    const { updates } = request.body || {};
    if (!Array.isArray(updates) || updates.length === 0) {
      return reply.code(400).send({
        success: false,
        message: 'Provide an array of { id, priority } updates.',
      });
    }

    const updatedTasks = [];
    for (const item of updates) {
      const mappedPriority = mapAiPriorityToTaskPriority(item?.priority);
      if (!item?.id || !mappedPriority) continue;

      const updated = await taskModel.update(item.id, request.user.id, {
        priority: mappedPriority,
      });
      if (updated) {
        updatedTasks.push(updated);
      }
    }

    return reply.code(200).send({
      success: true,
      message: `Applied AI priority updates to ${updatedTasks.length} task(s).`,
      updatedTasks,
    });
  },
};

module.exports = aiController;
