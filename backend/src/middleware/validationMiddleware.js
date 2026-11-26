const validateRegister = async (request, reply) => {
  const { email, password, fullName } = request.body || {};
  const errors = [];

  if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
    errors.push('Full name is required and must be at least 2 characters.');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email.trim())) {
    errors.push('A valid email address is required.');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }

  if (errors.length > 0) {
    return reply.code(400).send({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }
};

const validateLogin = async (request, reply) => {
  const { email, password } = request.body || {};
  const errors = [];

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email.trim())) {
    errors.push('A valid email address is required.');
  }

  if (!password || typeof password !== 'string') {
    errors.push('Password is required.');
  }

  if (errors.length > 0) {
    return reply.code(400).send({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }
};

const validateTask = async (request, reply) => {
  const { title, priority, status } = request.body || {};
  const errors = [];

  if (!title || typeof title !== 'string' || title.trim().length < 2) {
    errors.push('Task title is required and must be at least 2 characters.');
  }

  const validPriorities = ['Low', 'Medium', 'High'];
  if (priority && !validPriorities.includes(priority)) {
    errors.push(`Priority must be one of: ${validPriorities.join(', ')}`);
  }

  const validStatuses = ['Pending', 'In Progress', 'Completed'];
  if (status && !validStatuses.includes(status)) {
    errors.push(`Status must be one of: ${validStatuses.join(', ')}`);
  }

  if (errors.length > 0) {
    return reply.code(400).send({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }
};

const validateCategory = async (request, reply) => {
  const { name } = request.body || {};
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return reply.code(400).send({
      success: false,
      message: 'Category name is required.',
    });
  }
};

const validateProfile = async (request, reply) => {
  const { fullName, email } = request.body || {};
  const errors = [];

  if (fullName !== undefined && (typeof fullName !== 'string' || fullName.trim().length < 2)) {
    errors.push('Full name must be at least 2 characters.');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (email !== undefined && (typeof email !== 'string' || !emailRegex.test(email.trim()))) {
    errors.push('A valid email address is required.');
  }

  if (errors.length > 0) {
    return reply.code(400).send({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }
};

module.exports = {
  validateRegister,
  validateLogin,
  validateTask,
  validateCategory,
  validateProfile,
};
