const express = require('express');
const { z } = require('zod');
const iterationController = require('../controllers/iterationController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const startNextSprintSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      sprintName: z.string().trim().max(160).optional().default(''),
      sprintGoal: z.string().trim().max(1500).optional().default(''),
      durationWeeks: z.number().int().min(1).max(4).optional().default(2),
      estimatedCapacityPoints: z.number().int().min(1).max(500).optional().default(20),
      carryForwardStoryIds: z.array(objectIdString).max(80).optional().default([]),
      additionalStoryIds: z.array(objectIdString).max(80).optional().default([]),
      targetPlannedSprintId: objectIdString.nullable().optional().default(null),
      backlogUpdates: z
        .array(
          z.object({
            backlogItemId: objectIdString,
            priority: z.enum(['must', 'should', 'could', 'wont']).optional(),
            estimatedStoryPoints: z.number().int().optional(),
            mvpClassification: z.enum(['mvp', 'post_mvp', 'future_scope']).optional(),
          })
        )
        .max(80)
        .optional()
        .default([]),
    })
    .optional()
    .default({}),
};

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/next-sprint-summary',
  authorize('sprint:read'),
  validateRequest(projectParamsSchema),
  iterationController.getNextSprintSummary
);
router.post(
  '/recommend',
  aiRateLimiter,
  authorize('sprint:generate'),
  validateRequest(projectParamsSchema),
  iterationController.recommendNextSprint
);
router.post(
  '/start-next-sprint',
  authorize('iteration:manage'),
  validateRequest(startNextSprintSchema),
  iterationController.startNextSprint
);

module.exports = router;
