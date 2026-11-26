const authorizeRoles = (...roles) => {
  return async (request, reply) => {
    if (!request.user) {
      return reply.code(401).send({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!roles.includes(request.user.role)) {
      return reply.code(403).send({
        success: false,
        message: `Forbidden. Role '${request.user.role}' is not authorized to access this resource.`,
      });
    }
  };
};

const requireAdmin = authorizeRoles('admin');

module.exports = {
  authorizeRoles,
  requireAdmin,
};
