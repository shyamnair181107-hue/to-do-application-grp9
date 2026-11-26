const taskModel = require('../models/taskModel');
const userModel = require('../models/userModel');

const adminController = {
  async getDashboardStats(request, reply) {
    const stats = await taskModel.getAdminStats();
    return reply.code(200).send({
      success: true,
      stats,
    });
  },

  async getAllTasks(request, reply) {
    const filters = {
      userId: request.query.userId,
      status: request.query.status,
      priority: request.query.priority,
      search: request.query.search,
    };

    const tasks = await taskModel.getAllTasksForAdmin(filters);
    return reply.code(200).send({
      success: true,
      tasks,
    });
  },

  async updateTaskStatus(request, reply) {
    const { id } = request.params;
    const { status } = request.body || {};

    const validStatuses = ['Pending', 'In Progress', 'Completed'];
    if (!status || !validStatuses.includes(status)) {
      return reply.code(400).send({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    // Admin can update any task regardless of ownership
    const updated = await taskModel.update(id, null, { status });
    if (!updated) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found in system.',
      });
    }

    return reply.code(200).send({
      success: true,
      message: `Task status updated to "${status}"`,
      task: updated,
    });
  },

  async deleteTask(request, reply) {
    const { id } = request.params;
    const deleted = await taskModel.delete(id, null);
    if (!deleted) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found in system.',
      });
    }

    return reply.code(200).send({
      success: true,
      message: 'Task successfully deleted by administrator.',
    });
  },

  async getAllUsers(request, reply) {
    const userTaskStats = await userModel.getAllUsersWithTaskStats();
    return reply.code(200).send({
      success: true,
      users: userTaskStats,
    });
  },

  async getUserTasks(request, reply) {
    const { userId } = request.params;
    const tasks = await taskModel.findByUserId(userId);
    return reply.code(200).send({
      success: true,
      tasks,
    });
  },

  async getMonthlyActivity(request, reply) {
    const activity = await taskModel.getMonthlyActivity();
    return reply.code(200).send({
      success: true,
      activity,
    });
  },

  async getStatusDoughnut(request, reply) {
    const doughnut = await taskModel.getStatusBreakdown();
    return reply.code(200).send({
      success: true,
      doughnut,
    });
  },
};

module.exports = adminController;
