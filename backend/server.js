require('dotenv').config();
const buildApp = require('./src/app');
const db = require('./src/config/db');

const PORT = parseInt(process.env.PORT || '5000', 10);

async function startServer() {
  const app = buildApp();

  try {
    // Verify PostgreSQL connection
    try {
      const testRes = await db.pool.query('SELECT NOW() as current_time, current_database() as database');
      console.log(`[Database] PostgreSQL connected successfully: ${testRes.rows[0].database} at ${testRes.rows[0].current_time}`);
    } catch (dbErr) {
      console.warn(`\n[Database Warning] PostgreSQL is not connected (${dbErr.message})`);
      console.warn(`[Database Warning] Server will continue starting so API endpoints and frontend remain functional.`);
      console.warn(`[Database Warning] To persist data to PostgreSQL, configure DATABASE_URL in .env or run: npm run db:init\n`);
    }

    await app.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`===============================================`);
    console.log(` TaskFlow Fastify Backend Started Successfully `);
    console.log(` Port: ${PORT}`);
    console.log(` Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(` Gemini AI: ${process.env.GEMINI_API_KEY ? 'Configured' : 'Not configured (set GEMINI_API_KEY)'}`);
    console.log(` Health: http://localhost:${PORT}/api/health`);
    console.log(`===============================================`);

    const shutdown = async (signal) => {
      console.log(`\n[Shutdown] Received ${signal}. Closing Fastify server and database pool...`);
      try {
        await app.close();
        await db.pool.end();
        console.log('[Shutdown] Database pool closed. Server exited cleanly.');
        process.exit(0);
      } catch (err) {
        console.error('[Shutdown] Error during shutdown:', err);
        process.exit(1);
      }
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[Server Error] Failed to start Fastify server:', error);
    process.exit(1);
  }
}

startServer();
