const { z } = require('zod');
const { CHANGE_TYPES, CHANGE_PRIORITIES } = require('../models/ChangeRequest');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const changeParamsSchema = {
  params: z.object({ projectId: objectIdString, changeId: objectIdString }),
};

const createChangeRequestSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    changeType: z.enum(CHANGE_TYPES).optional().default('modify_requirement'),
    targetRequirementId: objectIdString.nullable().optional().default(null),
    feedbackId: objectIdString.nullable().optional().default(null),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),
    reason: z.string().trim().min(5).max(2000),
    priority: z.enum(CHANGE_PRIORITIES).optional().default('should'),
    proposedRequirementType: z.string().trim().max(40).optional().default('functional'),
    proposedTitle: z.string().trim().max(200).optional().default(''),
    proposedRawText: z.string().trim().max(10000).optional().default(''),
  }),
};

const decideChangeRequestSchema = {
  params: changeParamsSchema.params,
  body: z.object({
    action: z.enum(['approve', 'reject']),
    decisionNote: z.string().trim().max(1500).optional().default(''),
  }),
};

module.exports = {
  projectParamsSchema,
  changeParamsSchema,
  createChangeRequestSchema,
  decideChangeRequestSchema,
};
