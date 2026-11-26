const categoryController = require('../controllers/categoryController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { validateCategory } = require('../middleware/validationMiddleware');

async function categoryRoutes(fastify) {
  fastify.addHook('onRequest', authenticateToken);

  fastify.get('/', categoryController.getCategories);
  fastify.post('/', { preHandler: validateCategory }, categoryController.createCategory);
  fastify.put('/:id', { preHandler: validateCategory }, categoryController.updateCategory);
  fastify.delete('/:id', categoryController.deleteCategory);
}

module.exports = categoryRoutes;
