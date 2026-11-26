const categoryModel = require('../models/categoryModel');

const categoryController = {
  async getCategories(request, reply) {
    const categories = await categoryModel.findByUserId(request.user.id);
    return reply.code(200).send({
      success: true,
      categories,
    });
  },

  async createCategory(request, reply) {
    const { name } = request.body;
    const category = await categoryModel.findOrCreate(request.user.id, name);
    return reply.code(201).send({
      success: true,
      message: `Category "${category.name}" created.`,
      category,
    });
  },

  async updateCategory(request, reply) {
    const { id } = request.params;
    const { name } = request.body;
    const updated = await categoryModel.update(id, request.user.id, name);
    if (!updated) {
      return reply.code(404).send({
        success: false,
        message: 'Category not found or you do not have permission to edit it.',
      });
    }
    return reply.code(200).send({
      success: true,
      message: 'Category updated successfully.',
      category: updated,
    });
  },

  async deleteCategory(request, reply) {
    const { id } = request.params;
    const deleted = await categoryModel.delete(id, request.user.id);
    if (!deleted) {
      return reply.code(404).send({
        success: false,
        message: 'Category not found or already deleted.',
      });
    }
    return reply.code(200).send({
      success: true,
      message: `Category "${deleted.name}" deleted successfully.`,
    });
  },
};

module.exports = categoryController;
