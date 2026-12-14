const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { Sprint } = require('../../models/Sprint');
const { TestCase, TEST_TYPES } = require('../../models/TestCase');
const AppError = require('../../utils/AppError');
const { testCaseGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  TEST_CASE_GENERATION_SYSTEM_INSTRUCTION,
  buildTestCaseGenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const TEST_CASE_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['testCases'],
  properties: {
    testCases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'userStoryCode',
          'title',
          'description',
          'testType',
          'preconditions',
          'steps',
          'expectedResult',
        ],
        properties: {
          userStoryCode: { type: Type.STRING },
          acceptanceCriteriaCode: { type: Type.STRING, nullable: true },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          testType: { type: Type.STRING, enum: TEST_TYPES },
          preconditions: { type: Type.STRING },
          steps: { type: Type.ARRAY, items: { type: Type.STRING } },
          expectedResult: { type: Type.STRING },
        },
      },
    },
  },
};

async function generateTestCasesWithAi(project, userId, { sprintId = null, storyIds = [] } = {}) {
  let targetStoryIds = Array.isArray(storyIds) ? storyIds : [];
  if (targetStoryIds.length === 0 && sprintId) {
    const sprint = await Sprint.findOne({ _id: sprintId, projectId: project._id }).lean();
    if (!sprint) throw new AppError('Sprint not found in project.', 404, 'SPRINT_NOT_FOUND');
    targetStoryIds = (sprint.assignedStories || []).map((a) => a.userStoryId);
  }

  const storyFilter = { projectId: project._id, approvalStatus: 'approved' };
  if (targetStoryIds.length > 0) storyFilter._id = { $in: targetStoryIds };

  const stories = await UserStory.find(storyFilter).sort({ createdAt: 1 }).lean();
  if (stories.length === 0) {
    throw new AppError('At least one approved user story is required to generate test cases.', 400, 'APPROVED_STORIES_REQUIRED');
  }

  const resolvedStoryIds = stories.map((s) => s._id);
  const [criteria, existingTestCases] = await Promise.all([
    AcceptanceCriteria.find({
      projectId: project._id,
      userStoryId: { $in: resolvedStoryIds },
      approvalStatus: 'approved',
    })
      .populate('userStoryId', 'code')
      .lean(),
    TestCase.find({ projectId: project._id, userStoryId: { $in: resolvedStoryIds } })
      .populate('userStoryId', 'code')
      .lean(),
  ]);

  if (criteria.length === 0) {
    throw new AppError(
      'Approve acceptance criteria for target user stories before generating test cases.',
      400,
      'APPROVED_CRITERIA_REQUIRED'
    );
  }

  const storyByCode = new Map(stories.map((s) => [s.code.toUpperCase(), s]));
  const acByCode = new Map(criteria.map((c) => [c.code.toUpperCase(), c]));
  const prompt = buildTestCaseGenerationPrompt({ project, stories, criteria, existingTestCases });

  return runStageGeneration({
    project,
    userId,
    stage: 'test_case_generation',
    scopeKey: sprintId ? `sprint:${sprintId}` : 'project',
    systemInstruction: TEST_CASE_GENERATION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: TEST_CASE_GEMINI_SCHEMA,
    zodSchema: testCaseGenerationResponseSchema,
    contextLabel: 'Test case generation',
    inputSummary: { storyCount: stories.length, criteriaCount: criteria.length },
    testContext: { projectId: String(project._id), stories, criteria },
    persistFn: async (validated, log) => {
      const existingTitles = new Set(
        existingTestCases.map((tc) => `${String(tc.userStoryId?._id || tc.userStoryId)}::${tc.title.trim().toLowerCase()}`)
      );

      const created = [];
      for (const item of validated.testCases) {
        const story = storyByCode.get(String(item.userStoryCode || '').trim().toUpperCase());
        if (!story) continue;
        const dedupeKey = `${String(story._id)}::${item.title.trim().toLowerCase()}`;
        if (existingTitles.has(dedupeKey)) continue;
        existingTitles.add(dedupeKey);

        const linkedAc = item.acceptanceCriteriaCode
          ? acByCode.get(String(item.acceptanceCriteriaCode).trim().toUpperCase())
          : null;

        const updatedProject = await Project.findByIdAndUpdate(
          project._id,
          {
            $inc: { 'counters.testCase': 1 },
            $set: { 'workflowMeta.testingUpdatedAt': new Date() },
          },
          { returnDocument: 'after' }
        );

        const code = `${updatedProject.key}-TC-${updatedProject.counters.testCase}`;
        const doc = await TestCase.create({
          projectId: project._id,
          sprintId: sprintId || null,
          userStoryId: story._id,
          acceptanceCriteriaId: linkedAc ? linkedAc._id : null,
          code,
          title: item.title,
          description: item.description,
          testType: item.testType || 'functional',
          preconditions: item.preconditions || '',
          steps: item.steps || [],
          expectedResult: item.expectedResult,
          executionStatus: 'pending',
          generationStatus: 'generated',
          approvalStatus: 'pending_review',
          aiGenerationLogId: log._id,
          createdBy: userId,
          updatedBy: userId,
        });

        const populated = await TestCase.findById(doc._id)
          .populate('userStoryId', 'code title executionStatus')
          .populate('acceptanceCriteriaId', 'code title verificationStatus')
          .lean();
        created.push(populated);
      }

      return {
        generatedIds: created.map((c) => c._id),
        payload: { testCases: created },
      };
    },
  });
}

module.exports = {
  generateTestCasesWithAi,
};
