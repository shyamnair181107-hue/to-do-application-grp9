const authController = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../middleware/validationMiddleware');
const { authenticateToken } = require('../middleware/authMiddleware');

async function authRoutes(fastify) {
  // Public Auth Endpoints
  fastify.post('/register', { preHandler: validateRegister }, authController.register);
  fastify.post('/signup', { preHandler: validateRegister }, authController.register);
  fastify.post('/login', { preHandler: validateLogin }, authController.login);
  fastify.post('/admin/login', { preHandler: validateLogin }, authController.adminLogin);

  // Protected Auth Endpoint
  fastify.get('/me', { onRequest: authenticateToken }, authController.getMe);
}

module.exports = authRoutes;
