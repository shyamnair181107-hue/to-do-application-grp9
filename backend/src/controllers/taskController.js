const taskModel = require('../models/taskModel');
const categoryModel = require('../models/categoryModel');

const sampleTasks = [
  {
    title: 'Finish project report',
    description: 'Compile quarterly performance metrics, frontend benchmarks, and deliverables summary.',
    dueDate: '2026-11-18',
    priority: 'High',
    category: 'Work',
    status: 'In Progress',
  },
  {
    title: 'Study Angular 20 & signals architecture',
    description: 'Review standalone component tree, signal stores, reactive forms, and routing guards.',
    dueDate: '2026-11-18',
    priority: 'Medium',
    category: 'Study',
    status: 'Completed',
  },
  {
    title: 'Go for a 30-minute evening walk',
    description: 'Refresh and take a break around the community park after the afternoon sprint.',
    dueDate: '2026-11-19',
    priority: 'Low',
    category: 'Personal',
    status: 'Pending',
  },
  {
    title: 'Read Chapter 4 of Atomic Habits',
    description: 'Focus on habit stacking and environmental cues for high productivity.',
    dueDate: '2026-11-14',
    priority: 'Low',
    category: 'Personal',
    status: 'Pending',
  },
  {
    title: 'Plan sprint deliverables',
    description: 'Map out roadmap milestones, team priorities, and ticket estimates.',
    dueDate: '2026-11-20',
    priority: 'Medium',
    category: 'Work',
    status: 'Pending',
  },
  {
    title: 'Review team pull requests',
    description: 'Inspect UI component refactoring, accessibility labels, and responsive layout styling.',
    dueDate: '2026-11-18',
    priority: 'High',
    category: 'Work',
    status: 'Completed',
  },
  {
    title: 'Data Structures practice set',
    description: 'Solve 3 graph traversal and dynamic programming algorithmic challenges.',
    dueDate: '2026-11-21',
    priority: 'Medium',
    category: 'Study',
    status: 'In Progress',
  },
  {
    title: 'Doctor annual health checkup',
    description: 'Routine general wellness exam and prescription renewal at Central Clinic.',
    dueDate: '2026-11-12',
    priority: 'High',
    category: 'Other',
    status: 'Pending',
  },
  {
    title: 'Clean workspace desk setup',
    description: 'Organize monitor cables, wipe keyboard, and declutter physical notebooks.',
    dueDate: '2026-11-19',
    priority: 'Low',
    category: 'Other',
    status: 'Completed',
  },
  {
    title: 'Prepare demo architecture presentation',
    description: 'Synthesize architecture diagrams, feature flowcharts, and component hierarchy.',
    dueDate: '2026-11-22',
    priority: 'High',
    category: 'Work',
    status: 'In Progress',
  },
];

const taskController = {
  async getTasks(request, reply) {
    const filters = {
      status: request.query.status,
      priority: request.query.priority,
      category: request.query.category,
      search: request.query.search,
      sortBy: request.query.sortBy,
    };

    const tasks = await taskModel.findByUserId(request.user.id, filters);
    return reply.code(200).send({
      success: true,
      tasks,
    });
  },

  async getTaskStats(request, reply) {
    const stats = await taskModel.getStatsByUserId(request.user.id);
    return reply.code(200).send({
      success: true,
      stats,
    });
  },

  async getTaskById(request, reply) {
    const task = await taskModel.findById(request.params.id, request.user.id);
    if (!task) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found or access denied.',
      });
    }
    return reply.code(200).send({
      success: true,
      task,
    });
  },

  async createTask(request, reply) {
    const { title, description, dueDate, priority, category, status } = request.body;

    let categoryId = null;
    if (category) {
      const cat = await categoryModel.findOrCreate(request.user.id, category);
      categoryId = cat.id;
    }

    const newTask = await taskModel.create({
      userId: request.user.id,
      categoryId,
      title,
      description,
      status: status || 'Pending',
      priority: priority || 'Medium',
      dueDate: dueDate || null,
    });

    return reply.code(201).send({
      success: true,
      message: `Task "${newTask.title}" created successfully!`,
      task: newTask,
    });
  },

  async updateTask(request, reply) {
    const { id } = request.params;
    const { title, description, dueDate, priority, category, status, completed } = request.body;

    const updates = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (dueDate !== undefined) updates.dueDate = dueDate;
    if (priority !== undefined) updates.priority = priority;

    if (status !== undefined) {
      updates.status = status;
    } else if (completed !== undefined) {
      updates.status = completed ? 'Completed' : 'Pending';
    }

    if (category !== undefined) {
      const cat = await categoryModel.findOrCreate(request.user.id, category);
      updates.categoryId = cat.id;
    }

    const updated = await taskModel.update(id, request.user.id, updates);
    if (!updated) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found or access denied.',
      });
    }

    return reply.code(200).send({
      success: true,
      message: 'Task updated successfully!',
      task: updated,
    });
  },

  async updateStatus(request, reply) {
    const { id } = request.params;
    const { status } = request.body || {};

    const validStatuses = ['Pending', 'In Progress', 'Completed'];
    if (!status || !validStatuses.includes(status)) {
      return reply.code(400).send({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const updated = await taskModel.update(id, request.user.id, { status });
    if (!updated) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found or access denied.',
      });
    }

    return reply.code(200).send({
      success: true,
      message: `Status updated to ${status}`,
      task: updated,
    });
  },

  async toggleComplete(request, reply) {
    const { id } = request.params;
    const task = await taskModel.findById(id, request.user.id);
    if (!task) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found or access denied.',
      });
    }

    const nextStatus = task.completed ? 'Pending' : 'Completed';
    const updated = await taskModel.update(id, request.user.id, { status: nextStatus });

    return reply.code(200).send({
      success: true,
      message: `Task marked as ${nextStatus}`,
      task: updated,
    });
  },

  async deleteTask(request, reply) {
    const { id } = request.params;
    const deleted = await taskModel.delete(id, request.user.id);
    if (!deleted) {
      return reply.code(404).send({
        success: false,
        message: 'Task not found or access denied.',
      });
    }

    return reply.code(200).send({
      success: true,
      message: `Deleted "${deleted.title}"`,
    });
  },

  async clearCompleted(request, reply) {
    const count = await taskModel.clearCompleted(request.user.id);
    return reply.code(200).send({
      success: true,
      message: count > 0 ? `Cleared ${count} completed task(s)` : 'No completed tasks to clear',
      clearedCount: count,
    });
  },

  async resetTasks(request, reply) {
    const db = require('../config/db');
    await db.query('DELETE FROM tasks WHERE user_id = $1', [request.user.id]);

    await categoryModel.seedDefaultCategories(request.user.id);

    for (const t of sampleTasks) {
      const cat = await categoryModel.findOrCreate(request.user.id, t.category);
      await taskModel.create({
        userId: request.user.id,
        categoryId: cat.id,
        title: t.title,
        description: t.description,
        dueDate: t.dueDate,
        priority: t.priority,
        status: t.status,
      });
    }

    const tasks = await taskModel.findByUserId(request.user.id);
    return reply.code(200).send({
      success: true,
      message: 'Tasks reset to default sample dataset',
      tasks,
    });
  },
};

module.exports = taskController;
