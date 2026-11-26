const adminController = require('../controllers/adminController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/roleMiddleware');

async function adminRoutes(fastify) {
  // Enforce both authentication and administrator role on all admin routes
  fastify.addHook('onRequest', authenticateToken);
  fastify.addHook('onRequest', requireAdmin);

  // Admin Dashboard & Overview
  fastify.get('/stats', adminController.getDashboardStats);
  fastify.get('/analytics/monthly', adminController.getMonthlyActivity);
  fastify.get('/analytics/status', adminController.getStatusDoughnut);

  // Admin Task Auditing & Moderation
  fastify.get('/tasks', adminController.getAllTasks);
  fastify.patch('/tasks/:id/status', adminController.updateTaskStatus);
  fastify.delete('/tasks/:id', adminController.deleteTask);

  // Admin User Management
  fastify.get('/users', adminController.getAllUsers);
  fastify.get('/users/:userId/tasks', adminController.getUserTasks);
}

module.exports = adminRoutes;
