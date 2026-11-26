const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { authenticateToken } = require('../middleware/authMiddleware');

router.use(authenticateToken);

// AI Smart Task Prioritizer & Daily Planner Endpoints
router.post('/prioritize', aiController.prioritizeTasks);
router.post('/daily-plan', aiController.generateDailyPlan);
router.post('/apply-priorities', aiController.applyPriorities);

module.exports = router;
