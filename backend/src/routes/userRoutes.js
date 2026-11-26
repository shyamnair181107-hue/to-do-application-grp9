const userController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { validateProfile } = require('../middleware/validationMiddleware');

async function userRoutes(fastify) {
  fastify.addHook('onRequest', authenticateToken);

  fastify.get('/profile', userController.getProfile);
  fastify.put('/profile', { preHandler: validateProfile }, userController.updateProfile);
}

module.exports = userRoutes;
