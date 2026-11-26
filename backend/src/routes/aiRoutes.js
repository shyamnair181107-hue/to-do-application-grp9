const aiController = require('../controllers/aiController');
const { authenticateToken } = require('../middleware/authMiddleware');

async function aiRoutes(fastify) {
  fastify.addHook('onRequest', authenticateToken);

  // AI Smart Task Prioritizer & Daily Planner Endpoints
  fastify.post('/prioritize-tasks', aiController.prioritizeTasks);
  fastify.post('/daily-plan', aiController.generateDailyPlan);
  fastify.post('/productivity-insights', aiController.productivityInsights);
  fastify.post('/apply-priorities', aiController.applyPriorities);
}

module.exports = aiRoutes;
