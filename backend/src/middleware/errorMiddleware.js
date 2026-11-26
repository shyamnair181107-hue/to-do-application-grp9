const notFoundHandler = async (request, reply) => {
  return reply.code(404).send({
    success: false,
    message: `Resource not found: ${request.method} ${request.url}`,
  });
};

const errorHandler = (err, request, reply) => {
  console.error('Unhandled Error:', err);

  // PostgreSQL unique constraint violation
  if (err.code === '23505') {
    return reply.code(409).send({
      success: false,
      message: 'A record with this information already exists.',
      detail: err.detail,
    });
  }

  // PostgreSQL foreign key violation
  if (err.code === '23503') {
    return reply.code(400).send({
      success: false,
      message: 'Referenced entity does not exist.',
      detail: err.detail,
    });
  }

  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  return reply.code(statusCode).send({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
