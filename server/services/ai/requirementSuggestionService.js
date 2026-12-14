const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { TeamRecommendation } = require('../../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../../models/TechnologyRecommendation');
const { Requirement } = require('../../models/Requirement');
const AppError = require('../../utils/AppError');
const { requirementSuggestionResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  REQUIREMENT_SUGGESTION_SYSTEM_INSTRUCTION,
  buildRequirementSuggestionPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const REQUIREMENT_SUGGESTION_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['requirements'],
  properties: {
    requirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'title',
          'description',
          'requirementType',
          'priority',
          'businessValue',
          'rationale',
          'relatedObjective',
          'category',
        ],
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          requirementType: {
            type: Type.STRING,
            enum: ['functional', 'non_functional', 'business', 'user', 'technical'],
          },
          priority: {
            type: Type.STRING,
            enum: ['must', 'should', 'could', 'wont'],
          },
          businessValue: { type: Type.STRING },
          rationale: { type: Type.STRING },
          relatedObjective: { type: Type.STRING },
          category: { type: Type.STRING },
        },
      },
    },
  },
};

/**
 * Generates AI-suggested initial requirements from the approved Project Plan.
 * Newly generated requirements always start in `approvalStatus: 'pending_review'`.
 */
async function generateRequirementSuggestions(
  project,
  userId,
  { mode = 'append', confirmReplace = false } = {}
) {
  const [plan, team, tech] = await Promise.all([
    ProjectPlan.findOne({ projectId: project._id }).lean(),
    TeamRecommendation.findOne({ projectId: project._id }).lean(),
    TechnologyRecommendation.findOne({ projectId: project._id }).lean(),
  ]);

  if (!plan || plan.approvalStatus !== 'approved') {
    throw new AppError(
      'Approve the AI Project Plan before generating requirement suggestions.',
      400,
      'PLAN_APPROVAL_REQUIRED'
    );
  }

  if (mode === 'replace_all' && !confirmReplace) {
    throw new AppError(
      'Explicit confirmation is required before replacing existing requirements.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const prompt = buildRequirementSuggestionPrompt({ project, plan, team, tech });

  return runStageGeneration({
    project,
    userId,
    stage: 'requirement_suggestion',
    scopeKey: 'project',
    systemInstruction: REQUIREMENT_SUGGESTION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: REQUIREMENT_SUGGESTION_GEMINI_SCHEMA,
    zodSchema: requirementSuggestionResponseSchema,
    contextLabel: 'Requirement suggestion',
    inputSummary: { mode, planId: String(plan._id) },
    testContext: { projectId: String(project._id), plan },
    persistFn: async (validated, log) => {
      if (mode === 'replace_unapproved') {
        await Requirement.deleteMany({
          projectId: project._id,
          generationStatus: 'generated',
          approvalStatus: { $ne: 'approved' },
        });
      } else if (mode === 'replace_all' && confirmReplace) {
        await Requirement.deleteMany({
          projectId: project._id,
          generationStatus: { $in: ['generated', 'edited'] },
          approvalStatus: { $ne: 'approved' },
        });
      }

      const existing = await Requirement.find({ projectId: project._id }).select('title').lean();
      const existingTitles = new Set(existing.map((r) => r.title.trim().toLowerCase()));

      const createdReqs = [];
      for (const item of validated.requirements) {
        const normalizedTitle = item.title.trim().toLowerCase();
        if (existingTitles.has(normalizedTitle)) {
          continue;
        }
        existingTitles.add(normalizedTitle);

        const updatedProject = await Project.findByIdAndUpdate(
          project._id,
          {
            $inc: { 'counters.requirement': 1 },
            $set: { 'workflowMeta.requirementsUpdatedAt': new Date() },
          },
          { returnDocument: 'after' }
        );

        const code = `${updatedProject.key}-REQ-${updatedProject.counters.requirement}`;
        const reqDoc = await Requirement.create({
          projectId: project._id,
          code,
          title: item.title,
          rawText: item.description,
          sourceType: 'document',
          category: item.category || item.requirementType,
          requirementType: item.requirementType,
          suggestedPriority: item.priority || 'should',
          businessValue: item.businessValue,
          rationale: item.rationale,
          relatedObjective: item.relatedObjective,
          generationStatus: 'generated',
          approvalStatus: 'pending_review',
          status: 'analyzed',
          aiGenerationLogId: log._id,
          submittedBy: userId,
          updatedBy: userId,
        });

        const populated = await Requirement.findById(reqDoc._id)
          .populate('submittedBy', 'name email')
          .lean();
        createdReqs.push(populated);
      }

      return {
        generatedIds: createdReqs.map((r) => r._id),
        payload: {
          requirements: createdReqs,
        },
      };
    },
  });
}

module.exports = {
  generateRequirementSuggestions,
};
