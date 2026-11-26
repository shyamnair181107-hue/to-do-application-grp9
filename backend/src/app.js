const Fastify = require('fastify');
const cors = require('@fastify/cors');
const db = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const taskRoutes = require('./routes/taskRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');

function buildApp(options = {}) {
  const app = Fastify({
    logger: options.logger ?? false,
  });

  // Allow empty JSON bodies (e.g. DELETE or empty POST with Content-Type: application/json)
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    if (!body || !body.trim()) {
      return done(null, {});
    }
    try {
      done(null, JSON.parse(body));
    } catch (err) {
      err.statusCode = 400;
      done(err, undefined);
    }
  });

  // CORS Configuration
  const allowedOrigins = [
    'http://localhost:4200',
    'http://127.0.0.1:4200',
    process.env.CLIENT_URL,
  ].filter(Boolean);

  app.register(cors, {
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(null, true); // Permissive in local development
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // Health Check Endpoint
  app.get('/api/health', async (request, reply) => {
    let dbStatus = typeof db.getDatabaseStatus === 'function' ? db.getDatabaseStatus() : { engine: 'PostgreSQL' };
    try {
      const dbTest = await db.pool.query('SELECT NOW() as current_time, current_database() as database');
      dbStatus = {
        engine: 'PostgreSQL',
        isCloud: Boolean(process.env.DATABASE_URL),
        isConnected: true,
        database: dbTest.rows[0].database,
        mode: 'PostgreSQL Persistent',
      };
    } catch (err) {
      dbStatus = {
        engine: 'PostgreSQL',
        isCloud: Boolean(process.env.DATABASE_URL),
        isConnected: false,
        error: err.message,
        mode: process.env.DATABASE_URL ? 'Connection Error' : 'In-Memory Fallback (Offline)',
      };
    }

    return reply.code(200).send({
      status: 'OK',
      service: 'TaskFlow Fastify REST API Backend',
      framework: 'Fastify',
      database: dbStatus,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  app.get('/', async (request, reply) => {
    return reply.code(200).send({
      message: 'TaskFlow Fastify API Server is running',
      version: '2.0.0',
      documentation: '/api/health',
    });
  });

  // API Route Plugins
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(userRoutes, { prefix: '/api/users' });
  app.register(taskRoutes, { prefix: '/api/tasks' });
  app.register(categoryRoutes, { prefix: '/api/categories' });
  app.register(adminRoutes, { prefix: '/api/admin' });
  app.register(aiRoutes, { prefix: '/api/ai' });

  // Error Handling
  app.setNotFoundHandler(notFoundHandler);
  app.setErrorHandler(errorHandler);

  return app;
}

module.exports = buildApp;
