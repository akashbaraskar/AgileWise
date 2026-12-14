const { Type } = require('../../config/gemini');
const { Sprint } = require('../../models/Sprint');
const { UserStory } = require('../../models/UserStory');
const { BacklogItem } = require('../../models/BacklogItem');
const { StakeholderFeedback } = require('../../models/StakeholderFeedback');
const { ChangeRequest } = require('../../models/ChangeRequest');
const { nextSprintRecommendationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  NEXT_SPRINT_SYSTEM_INSTRUCTION,
  buildNextSprintRecommendationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const NEXT_SPRINT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'previousSprintSummary',
    'recommendedSprintName',
    'recommendedSprintGoal',
    'recommendedDurationWeeks',
    'carryoverStoryCodes',
    'recommendedNewStoryCodes',
    'priorityAdjustments',
    'risksAndDependencies',
  ],
  properties: {
    previousSprintSummary: { type: Type.STRING },
    recommendedSprintName: { type: Type.STRING },
    recommendedSprintGoal: { type: Type.STRING },
    recommendedDurationWeeks: { type: Type.INTEGER },
    carryoverStoryCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedNewStoryCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    priorityAdjustments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['userStoryCode', 'recommendedPriority', 'reason'],
        properties: {
          userStoryCode: { type: Type.STRING },
          recommendedPriority: { type: Type.STRING, enum: ['must', 'should', 'could', 'wont'] },
          reason: { type: Type.STRING },
        },
      },
    },
    risksAndDependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

async function generateNextSprintRecommendations(project, userId) {
  const projectId = project._id;
  const [sprints, backlogItems, acceptedFeedback, approvedChanges] = await Promise.all([
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .populate('assignedStories.userStoryId', 'code title executionStatus estimatedStoryPoints')
      .sort({ sprintNumber: -1 })
      .lean(),
    BacklogItem.find({ projectId, approvalStatus: 'approved' })
      .populate('userStoryId', 'code title executionStatus estimatedStoryPoints')
      .sort({ implementationOrder: 1 })
      .lean(),
    StakeholderFeedback.find({ projectId, status: { $in: ['accepted', 'under_review'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    ChangeRequest.find({ projectId, status: 'approved' }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  const completedOrActive = sprints.filter((s) => ['completed', 'active'].includes(s.executionStatus));
  const lastSprint = completedOrActive[0] || sprints[0] || null;
  const nextSprintNumber = sprints.length > 0 ? Math.max(...sprints.map((s) => s.sprintNumber || 0)) + 1 : 1;

  const incompleteStories = lastSprint
    ? (lastSprint.assignedStories || [])
        .map((a) => a.userStoryId)
        .filter((s) => s && s.executionStatus !== 'completed')
    : [];

  const assignedStoryIds = new Set(
    sprints
      .filter((s) => s.executionStatus !== 'cancelled')
      .flatMap((s) => (s.assignedStories || []).map((a) => String(a.userStoryId?._id || a.userStoryId)))
  );

  const eligibleBacklog = backlogItems.filter(
    (b) =>
      b.priority !== 'wont' &&
      b.mvpClassification !== 'future_scope' &&
      b.userStoryId?.executionStatus !== 'completed' &&
      !assignedStoryIds.has(String(b.userStoryId?._id || b.userStoryId))
  );

  const prompt = buildNextSprintRecommendationPrompt({
    project,
    lastSprint,
    incompleteStories,
    eligibleBacklog,
    acceptedFeedback,
    approvedChanges,
    nextSprintNumber,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'next_sprint_recommendation',
    scopeKey: `iteration:${nextSprintNumber}`,
    systemInstruction: NEXT_SPRINT_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: NEXT_SPRINT_GEMINI_SCHEMA,
    zodSchema: nextSprintRecommendationResponseSchema,
    contextLabel: 'Next sprint recommendation',
    inputSummary: {
      nextSprintNumber,
      incompleteCount: incompleteStories.length,
      eligibleBacklogCount: eligibleBacklog.length,
    },
    testContext: { projectId: String(projectId), nextSprintNumber },
    persistFn: async (parsed) => ({
      generatedIds: [],
      payload: { recommendation: parsed, nextSprintNumber },
    }),
  });
}

module.exports = {
  generateNextSprintRecommendations,
};
