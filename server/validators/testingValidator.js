const { z } = require('zod');
const { TEST_EXECUTION_STATUSES, TEST_TYPES } = require('../models/TestCase');
const { BUG_SEVERITIES, BUG_PRIORITIES, BUG_STATUSES } = require('../models/Bug');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const testCaseParamsSchema = {
  params: z.object({ projectId: objectIdString, testCaseId: objectIdString }),
};

const bugParamsSchema = {
  params: z.object({ projectId: objectIdString, bugId: objectIdString }),
};

const generateTestCasesSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      sprintId: objectIdString.nullable().optional(),
      storyIds: z.array(objectIdString).max(50).optional().default([]),
    })
    .optional()
    .default({}),
};

const createTestCaseSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    userStoryId: objectIdString,
    acceptanceCriteriaId: objectIdString.nullable().optional().default(null),
    taskId: objectIdString.nullable().optional().default(null),
    sprintId: objectIdString.nullable().optional().default(null),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(2500),
    testType: z.enum(TEST_TYPES).optional().default('functional'),
    preconditions: z.string().trim().max(1000).optional().default(''),
    steps: z.array(z.string().trim().min(2).max(500)).min(1).max(15),
    expectedResult: z.string().trim().min(3).max(1500),
  }),
};

const updateTestCaseSchema = {
  params: testCaseParamsSchema.params,
  body: z.object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(5).max(2500).optional(),
    testType: z.enum(TEST_TYPES).optional(),
    preconditions: z.string().trim().max(1000).optional(),
    steps: z.array(z.string().trim().min(2).max(500)).min(1).max(15).optional(),
    expectedResult: z.string().trim().min(3).max(1500).optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
  }),
};

const executeTestCaseSchema = {
  params: testCaseParamsSchema.params,
  body: z.object({
    executionStatus: z.enum(TEST_EXECUTION_STATUSES),
    actualResult: z.string().trim().max(1500).optional().default(''),
  }),
};

const createBugSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    sprintId: objectIdString.nullable().optional().default(null),
    userStoryId: objectIdString.nullable().optional().default(null),
    testCaseId: objectIdString.nullable().optional().default(null),
    taskId: objectIdString.nullable().optional().default(null),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(3000),
    severity: z.enum(BUG_SEVERITIES).optional().default('medium'),
    priority: z.enum(BUG_PRIORITIES).optional().default('p2'),
    assigneeId: objectIdString.nullable().optional().default(null),
  }),
};

const updateBugSchema = {
  params: bugParamsSchema.params,
  body: z.object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(5).max(3000).optional(),
    severity: z.enum(BUG_SEVERITIES).optional(),
    priority: z.enum(BUG_PRIORITIES).optional(),
    status: z.enum(BUG_STATUSES).optional(),
    assigneeId: objectIdString.nullable().optional(),
    resolutionNotes: z.string().trim().max(1500).optional(),
  }),
};

const returnTaskToDevSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    taskId: objectIdString,
    testCaseId: objectIdString.nullable().optional().default(null),
    bugId: objectIdString.nullable().optional().default(null),
    reason: z.string().trim().min(3).max(1000),
  }),
};

const runAutomatedSuiteSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      suite: z
        .enum(['workspace_checks', 'client_tests', 'client_lint', 'client_build'])
        .optional()
        .default('workspace_checks'),
    })
    .optional()
    .default({}),
};

module.exports = {
  projectParamsSchema,
  testCaseParamsSchema,
  bugParamsSchema,
  generateTestCasesSchema,
  createTestCaseSchema,
  updateTestCaseSchema,
  executeTestCaseSchema,
  createBugSchema,
  updateBugSchema,
  returnTaskToDevSchema,
  runAutomatedSuiteSchema,
};
