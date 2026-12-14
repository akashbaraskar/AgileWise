const { Type } = require('../../config/gemini');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { BacklogItem } = require('../../models/BacklogItem');
const { ChangeRequest } = require('../../models/ChangeRequest');
const AppError = require('../../utils/AppError');
const { changeImpactAnalysisResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  CHANGE_IMPACT_SYSTEM_INSTRUCTION,
  buildChangeImpactPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const CHANGE_IMPACT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'summary',
    'implementationImpact',
    'affectedEpicCodes',
    'affectedStoryCodes',
    'affectedCriteriaCodes',
    'affectedBacklogCodes',
    'conflictingRequirementCodes',
    'suggestedArtifactUpdates',
    'recommendedBacklogAction',
  ],
  properties: {
    summary: { type: Type.STRING },
    implementationImpact: { type: Type.STRING, enum: ['low', 'medium', 'high', 'critical'] },
    affectedEpicCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    affectedStoryCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    affectedCriteriaCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    affectedBacklogCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    conflictingRequirementCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggestedArtifactUpdates: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedBacklogAction: { type: Type.STRING },
  },
};

async function analyzeChangeRequestImpact(project, changeId, userId) {
  const cr = await ChangeRequest.findOne({ _id: changeId, projectId: project._id });
  if (!cr) throw new AppError('Change request not found in project.', 404, 'CHANGE_REQUEST_NOT_FOUND');

  const [requirements, epics, stories, criteria, backlogItems] = await Promise.all([
    Requirement.find({ projectId: project._id, status: { $ne: 'rejected' } }).lean(),
    Epic.find({ projectId: project._id }).populate('relatedRequirementIds', 'code').lean(),
    UserStory.find({ projectId: project._id })
      .populate('epicId', 'code')
      .populate('relatedRequirementIds', 'code')
      .lean(),
    AcceptanceCriteria.find({ projectId: project._id }).populate('userStoryId', 'code').lean(),
    BacklogItem.find({ projectId: project._id }).populate('userStoryId', 'code').lean(),
  ]);

  const targetReq = cr.targetRequirementId
    ? requirements.find((r) => String(r._id) === String(cr.targetRequirementId))
    : null;

  const epicByCode = new Map(epics.map((e) => [e.code.toUpperCase(), e]));
  const storyByCode = new Map(stories.map((s) => [s.code.toUpperCase(), s]));
  const acByCode = new Map(criteria.map((c) => [c.code.toUpperCase(), c]));
  const blByCode = new Map(backlogItems.map((b) => [b.code.toUpperCase(), b]));

  const prompt = buildChangeImpactPrompt({
    project,
    changeRequest: cr,
    targetRequirement: targetReq,
    requirements,
    epics,
    stories,
    criteria,
    backlogItems,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'change_impact_analysis',
    scopeKey: `change:${cr._id}`,
    systemInstruction: CHANGE_IMPACT_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: CHANGE_IMPACT_GEMINI_SCHEMA,
    zodSchema: changeImpactAnalysisResponseSchema,
    contextLabel: 'Change impact analysis',
    inputSummary: { changeCode: cr.code, changeType: cr.changeType },
    testContext: { projectId: String(project._id), changeCode: cr.code },
    persistFn: async (parsed, log) => {
      const matchedEpics = parsed.affectedEpicCodes
        .map((c) => epicByCode.get(String(c).trim().toUpperCase()))
        .filter(Boolean);
      const matchedStories = parsed.affectedStoryCodes
        .map((c) => storyByCode.get(String(c).trim().toUpperCase()))
        .filter(Boolean);
      const matchedCriteria = parsed.affectedCriteriaCodes
        .map((c) => acByCode.get(String(c).trim().toUpperCase()))
        .filter(Boolean);
      const matchedBacklog = parsed.affectedBacklogCodes
        .map((c) => blByCode.get(String(c).trim().toUpperCase()))
        .filter(Boolean);

      cr.impactAnalysis = {
        summary: parsed.summary,
        implementationImpact: parsed.implementationImpact,
        affectedEpicCodes: matchedEpics.map((e) => e.code),
        affectedStoryCodes: matchedStories.map((s) => s.code),
        affectedCriteriaCodes: matchedCriteria.map((c) => c.code),
        affectedBacklogCodes: matchedBacklog.map((b) => b.code),
        conflictingRequirementCodes: parsed.conflictingRequirementCodes || [],
        suggestedArtifactUpdates: parsed.suggestedArtifactUpdates || [],
        recommendedBacklogAction: parsed.recommendedBacklogAction,
        analyzedAt: new Date(),
        aiGenerationLogId: log._id,
      };
      cr.affectedEpicIds = matchedEpics.map((e) => e._id);
      cr.affectedStoryIds = matchedStories.map((s) => s._id);
      cr.affectedCriteriaIds = matchedCriteria.map((c) => c._id);
      cr.affectedBacklogIds = matchedBacklog.map((b) => b._id);
      await cr.save();

      return {
        generatedIds: [cr._id],
        payload: { changeRequest: cr.toJSON() },
      };
    },
  });
}

module.exports = {
  analyzeChangeRequestImpact,
};
