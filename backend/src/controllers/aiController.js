const taskModel = require('../models/taskModel');
const aiService = require('../services/aiService');

const aiController = {
  async prioritizeTasks(req, res, next) {
    try {
      const { focusMode = 'balanced', categoryFilter = 'all' } = req.body || {};
      const tasks = await taskModel.findByUserId(req.user.id);
      const result = await aiService.prioritizeTasks(tasks, { focusMode, categoryFilter });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  async generateDailyPlan(req, res, next) {
    try {
      const {
        startHour = 9,
        endHour = 18,
        breakMinutes = 15,
        energyPeak = 'morning',
        focusMode = 'balanced',
      } = req.body || {};

      const tasks = await taskModel.findByUserId(req.user.id);
      const plan = await aiService.generateDailyPlan(tasks, {
        startHour,
        endHour,
        breakMinutes,
        energyPeak,
        focusMode,
      });

      res.status(200).json({
        success: true,
        ...plan,
      });
    } catch (error) {
      next(error);
    }
  },

  async applyPriorities(req, res, next) {
    try {
      const { updates } = req.body || {};
      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please provide an array of priority updates.',
        });
      }

      const validPriorities = ['Low', 'Medium', 'High'];
      const updatedTasks = [];

      for (const item of updates) {
        if (!item?.id || !validPriorities.includes(item.priority)) continue;
        const updated = await taskModel.update(item.id, req.user.id, { priority: item.priority });
        if (updated) {
          updatedTasks.push(updated);
        }
      }

      res.status(200).json({
        success: true,
        message: `Updated priority for ${updatedTasks.length} task(s).`,
        updatedTasks,
      });
    } catch (error) {
      next(error);
    }
  },
};

module.exports = aiController;
