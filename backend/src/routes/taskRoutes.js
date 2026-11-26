const taskController = require('../controllers/taskController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { validateTask } = require('../middleware/validationMiddleware');

async function taskRoutes(fastify) {
  fastify.addHook('onRequest', authenticateToken);

  fastify.get('/', taskController.getTasks);
  fastify.get('/stats', taskController.getTaskStats);
  fastify.post('/', { preHandler: validateTask }, taskController.createTask);
  fastify.delete('/completed', taskController.clearCompleted);
  fastify.post('/reset', taskController.resetTasks);

  fastify.get('/:id', taskController.getTaskById);
  fastify.put('/:id', { preHandler: validateTask }, taskController.updateTask);
  fastify.patch('/:id/status', taskController.updateStatus);
  fastify.patch('/:id/toggle', taskController.toggleComplete);
  fastify.delete('/:id', taskController.deleteTask);
}

module.exports = taskRoutes;
