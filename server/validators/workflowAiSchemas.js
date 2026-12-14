const { z } = require('zod');
const AppError = require('../utils/AppError');
const { STORY_POINT_VALUES } = require('../models/UserStory');
const {
  COMPLEXITY_LEVELS,
  MVP_CLASSIFICATIONS,
  DEPENDENCY_TYPES,
} = require('../models/BacklogItem');
const { BACKLOG_ANALYSIS_CATEGORIES } = require('../models/ProductBacklog');
const { SPRINT_ANALYSIS_CATEGORIES } = require('../models/SprintPlan');
const { TASK_CATEGORIES, TASK_PRIORITIES } = require('../models/Task');
const { TEAM_ROLE_CATEGORIES } = require('../models/TeamRecommendation');
const { TECH_CATEGORIES } = require('../models/TechnologyRecommendation');

const userPersonaSchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(120),
  goals: z.string().trim().min(3).max(1000),
  painPoints: z.string().trim().max(1000).optional().default(''),
});

const projectPlanVisionSchema = z.object({
  productVisionStatement: z.string().trim().min(10).max(3000),
  problemStatement: z.string().trim().min(10).max(3000),
  proposedSolution: z.string().trim().min(10).max(3000),
  productObjectives: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  targetUsers: z.string().trim().min(3).max(2500),
  userPersonas: z.array(userPersonaSchema).min(1).max(10),
  businessGoals: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  expectedOutcomes: z.string().trim().min(5).max(3000),
  projectScope: z.string().trim().min(5).max(3000),
  outOfScopeItems: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
  keyAssumptions: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  constraints: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
});

const teamRoleSchema = z.object({
  roleName: z.string().trim().min(2).max(120),
  category: z.enum(TEAM_ROLE_CATEGORIES).default('other'),
  count: z.number().int().min(0).max(50),
  responsibilities: z.array(z.string().trim().min(3).max(500)).min(1).max(12),
  requiredSkills: z.array(z.string().trim().min(2).max(200)).min(1).max(15),
});

const teamRecommendationSchema = z.object({
  recommendedTeamSize: z.number().int().min(1).max(100),
  teamSizeRationale: z.string().trim().min(10).max(2500),
  roles: z.array(teamRoleSchema).min(1).max(15),
});

const techItemSchema = z.object({
  category: z.enum(TECH_CATEGORIES),
  technologyName: z.string().trim().min(2).max(160),
  purpose: z.string().trim().min(5).max(800),
  suitabilityReason: z.string().trim().min(5).max(1200),
  alternatives: z.array(z.string().trim().min(2).max(200)).max(6).default([]),
});

const technologyRecommendationSchema = z.object({
  stackRationale: z.string().trim().min(10).max(2500),
  technologies: z.array(techItemSchema).min(2).max(20),
});

const architectureRecommendationSchema = z.object({
  architectureStyle: z.string().trim().min(3).max(500),
  majorModules: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(160),
        responsibility: z.string().trim().min(5).max(1000),
      })
    )
    .min(1)
    .max(20),
  systemComponents: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(160),
        description: z.string().trim().min(5).max(1000),
      })
    )
    .min(1)
    .max(20),
  dataFlowOverview: z.string().trim().min(10).max(3000),
  externalIntegrations: z.array(z.string().trim().min(2).max(400)).max(20).default([]),
  securityConsiderations: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  scalabilityConsiderations: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
});

const timelineRecommendationSchema = z.object({
  estimatedDuration: z.string().trim().min(3).max(200),
  assumptions: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  milestones: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(200),
        targetWeek: z.string().trim().min(2).max(80),
        deliverables: z.string().trim().min(5).max(1000),
      })
    )
    .min(1)
    .max(20),
  phases: z
    .array(
      z.object({
        phaseName: z.string().trim().min(2).max(160),
        duration: z.string().trim().min(2).max(80),
        focus: z.string().trim().min(5).max(1000),
      })
    )
    .min(1)
    .max(15),
  technicalRisks: z
    .array(
      z.object({
        risk: z.string().trim().min(5).max(600),
        severity: z.enum(['high', 'medium', 'low']).default('medium'),
        mitigation: z.string().trim().min(5).max(1000),
      })
    )
    .min(1)
    .max(15),
  dependencies: z.array(z.string().trim().min(2).max(500)).max(20).default([]),
});

const fullProjectPlanResponseSchema = z.object({
  vision: projectPlanVisionSchema,
  team: teamRecommendationSchema,
  technology: technologyRecommendationSchema,
  architecture: architectureRecommendationSchema,
  timeline: timelineRecommendationSchema,
});

const suggestedRequirementItemSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(5000),
  requirementType: z.enum(['functional', 'non_functional', 'business', 'user', 'technical']),
  priority: z.enum(['must', 'should', 'could', 'wont']).default('should'),
  businessValue: z.string().trim().min(3).max(1000),
  rationale: z.string().trim().min(3).max(1000),
  relatedObjective: z.string().trim().min(2).max(500),
  category: z.string().trim().max(80).optional().default(''),
});

const requirementSuggestionResponseSchema = z.object({
  requirements: z.array(suggestedRequirementItemSchema).min(3).max(30),
});

const epicItemSchema = z.object({
  action: z.enum(['create', 'update']).optional().default('create'),
  targetEpicCode: z.string().trim().max(40).nullable().optional().default(null),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(4000),
  businessValue: z.string().trim().min(5).max(2000),
  relatedRequirementCodes: z.array(z.string().trim().min(1)).max(50).default([]),
  suggestedPriority: z.enum(['must', 'should', 'could', 'wont']).default('should'),
  missingInfoNotes: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
});

const epicGenerationResponseSchema = z.object({
  epics: z.array(epicItemSchema).min(1).max(20),
  insufficientContextWarnings: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
});

const userStoryItemSchema = z.object({
  action: z.enum(['create', 'update']).optional().default('create'),
  targetStoryCode: z.string().trim().max(40).nullable().optional().default(null),
  epicCode: z.string().trim().min(2).max(40),
  title: z.string().trim().min(3).max(200),
  userRole: z.string().trim().min(2).max(120),
  goal: z.string().trim().min(5).max(1000),
  businessBenefit: z.string().trim().min(5).max(1000),
  relatedRequirementCodes: z.array(z.string().trim().min(1)).max(50).default([]),
  suggestedPriority: z.enum(['must', 'should', 'could', 'wont']).default('should'),
  estimatedStoryPoints: z
    .union([z.number().int(), z.null()])
    .optional()
    .transform((val) => {
      if (val === null || val === undefined || val === 0) return null;
      return STORY_POINT_VALUES.includes(val) ? val : null;
    }),
});

const userStoryGenerationResponseSchema = z.object({
  stories: z.array(userStoryItemSchema).min(1).max(40),
});

const acceptanceCriterionItemSchema = z.object({
  action: z.enum(['create', 'update']).optional().default('create'),
  targetCriteriaCode: z.string().trim().max(40).nullable().optional().default(null),
  title: z.string().trim().max(200).optional().default(''),
  given: z.string().trim().min(3).max(1000),
  when: z.string().trim().min(3).max(1000),
  then: z.string().trim().min(3).max(1000),
});

const acceptanceCriteriaByStorySchema = z.object({
  userStoryCode: z.string().trim().min(2).max(40),
  criteria: z.array(acceptanceCriterionItemSchema).min(1).max(12),
});

const acceptanceCriteriaGenerationResponseSchema = z.object({
  criteriaByStory: z.array(acceptanceCriteriaByStorySchema).min(1).max(40),
});

const backlogDependencyAiSchema = z.object({
  prerequisiteStoryCode: z.string().trim().min(2).max(40),
  dependencyType: z.enum(DEPENDENCY_TYPES).default('technical'),
  reason: z.string().trim().min(3).max(1000),
});

const backlogItemAiSchema = z.object({
  userStoryCode: z.string().trim().min(2).max(40),
  priority: z.enum(['must', 'should', 'could', 'wont']),
  priorityRationale: z.string().trim().min(5).max(2000),
  businessValueScore: z.number().int().min(1).max(100),
  estimatedStoryPoints: z
    .number()
    .int()
    .refine((val) => STORY_POINT_VALUES.includes(val), {
      message: 'Estimated story points must be one of 1, 2, 3, 5, 8, 13, 21',
    }),
  complexityLevel: z.enum(COMPLEXITY_LEVELS),
  estimationRationale: z.string().trim().min(5).max(2000),
  technicalRisks: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
  estimationAssumptions: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
  needsDecomposition: z.boolean().optional().default(false),
  decompositionReason: z.string().trim().max(1000).optional().default(''),
  implementationOrder: z.number().int().min(1).max(500),
  mvpClassification: z.enum(MVP_CLASSIFICATIONS),
  mvpRationale: z.string().trim().min(5).max(2000),
  recommendedTeamRole: z.string().trim().min(2).max(120),
  dependencies: z.array(backlogDependencyAiSchema).max(30).default([]),
});

const mvpScopeSummaryAiSchema = z.object({
  mvpObjectives: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  essentialFeatures: z.array(z.string().trim().min(2).max(500)).max(40).default([]),
  optionalFeatures: z.array(z.string().trim().min(2).max(500)).max(40).default([]),
  deferredFeatures: z.array(z.string().trim().min(2).max(500)).max(40).default([]),
  majorMvpRisks: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
});

const backlogGenerationResponseSchema = z.object({
  items: z.array(backlogItemAiSchema).min(1).max(80),
  mvpScopeSummary: mvpScopeSummaryAiSchema,
});

const backlogAnalysisRecommendationAiSchema = z.object({
  category: z.enum(BACKLOG_ANALYSIS_CATEGORIES),
  severity: z.enum(['high', 'medium', 'low']).default('medium'),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  affectedCodes: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  suggestedAction: z.string().trim().min(5).max(1500),
});

const backlogAnalysisResponseSchema = z.object({
  overallHealthScore: z.number().int().min(0).max(100),
  summary: z.string().trim().min(10).max(3000),
  recommendations: z.array(backlogAnalysisRecommendationAiSchema).max(40).default([]),
});

const roleCapacityAiSchema = z.object({
  roleName: z.string().trim().min(2).max(120),
  category: z.enum(TEAM_ROLE_CATEGORIES).default('other'),
  headcount: z.number().int().min(0).max(50),
  allocationPercent: z.number().min(0).max(100).default(100),
  assumptions: z.string().trim().max(500).optional().default(''),
});

const teamCapacityAiSchema = z.object({
  workingDaysPerSprint: z.number().int().min(1).max(25).default(10),
  workingHoursPerDay: z.number().min(1).max(12).default(6),
  ceremonyAndBufferPercent: z.number().min(0).max(60).default(20),
  velocityAssumptionBasis: z.string().trim().min(5).max(1500),
  assumedStoryPointsPerSprint: z.number().int().min(1).max(500),
  roleCapacities: z.array(roleCapacityAiSchema).min(1).max(20),
  assumptions: z.array(z.string().trim().min(3).max(500)).max(20).default([]),
  uncertaintyNotes: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
});

const sprintStoryAssignmentAiSchema = z.object({
  userStoryCode: z.string().trim().min(2).max(40),
  assignmentRationale: z.string().trim().min(5).max(1500),
});

const sprintItemAiSchema = z.object({
  sprintNumber: z.number().int().min(1).max(50),
  name: z.string().trim().min(2).max(160),
  goal: z.string().trim().min(5).max(1500),
  durationWeeks: z.number().int().min(1).max(4).default(2),
  relativeWindow: z.string().trim().max(80).optional().default(''),
  estimatedCapacityPoints: z.number().int().min(1).max(500),
  assignedStories: z.array(sprintStoryAssignmentAiSchema).max(60).default([]),
  expectedDeliverables: z.array(z.string().trim().min(2).max(500)).max(20).default([]),
  milestones: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
  dependencies: z.array(z.string().trim().min(2).max(500)).max(20).default([]),
  risks: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
  planningRationale: z.string().trim().min(5).max(2000),
});

const sprintPlanGenerationResponseSchema = z.object({
  configuration: z.object({
    totalSprints: z.number().int().min(1).max(50),
    sprintDurationWeeks: z.number().int().min(1).max(4).default(2),
    estimatedProjectDuration: z.string().trim().min(3).max(200),
    suggestedSprintCapacityPoints: z.number().int().min(1).max(500),
    developmentSequence: z.array(z.string().trim().min(2).max(500)).max(25).default([]),
    testingStrategy: z.string().trim().min(5).max(2500),
    releaseMilestones: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(200),
          targetSprintNumber: z.number().int().min(1),
          deliverables: z.string().trim().min(3).max(1000),
        })
      )
      .max(20)
      .default([]),
    majorRisks: z
      .array(
        z.object({
          risk: z.string().trim().min(3).max(600),
          severity: z.enum(['high', 'medium', 'low']).default('medium'),
          mitigation: z.string().trim().min(3).max(1000),
        })
      )
      .max(20)
      .default([]),
    planningAssumptions: z.array(z.string().trim().min(3).max(500)).max(20).default([]),
    configurationRationale: z.string().trim().min(5).max(2500),
  }),
  teamCapacity: teamCapacityAiSchema,
  sprints: z.array(sprintItemAiSchema).min(1).max(50),
});

const taskItemAiSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(3000),
  category: z.enum(TASK_CATEGORIES),
  requiredSkills: z.array(z.string().trim().min(2).max(120)).max(15).default([]),
  recommendedTeamRole: z.string().trim().min(2).max(120),
  estimatedHours: z.number().min(0.5).max(200),
  priority: z.enum(TASK_PRIORITIES).default('medium'),
  dependsOnTitles: z.array(z.string().trim().min(2).max(200)).max(15).default([]),
  expectedDeliverables: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
  definitionOfDone: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
});

const tasksByStoryAiSchema = z.object({
  userStoryCode: z.string().trim().min(2).max(40),
  tasks: z.array(taskItemAiSchema).min(1).max(20),
});

const taskDecompositionResponseSchema = z.object({
  tasksByStory: z.array(tasksByStoryAiSchema).min(1).max(40),
});

const taskAllocationItemAiSchema = z.object({
  taskCode: z.string().trim().min(2).max(40),
  recommendedRole: z.string().trim().min(2).max(120),
  suggestedAssigneeEmail: z.string().trim().max(200).nullable().optional().default(null),
  assignmentRationale: z.string().trim().min(5).max(1500),
  workloadImpact: z.string().trim().min(3).max(1000),
});

const taskAllocationResponseSchema = z.object({
  allocations: z.array(taskAllocationItemAiSchema).min(1).max(200),
});

const sprintPlanAnalysisIssueAiSchema = z.object({
  category: z.enum(SPRINT_ANALYSIS_CATEGORIES),
  severity: z.enum(['high', 'medium', 'low']).default('medium'),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  affectedSprintNumbers: z.array(z.number().int().min(1)).max(20).default([]),
  affectedTaskCodes: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  affectedStoryCodes: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  suggestedSolution: z.string().trim().min(5).max(1500),
});

const sprintPlanAnalysisResponseSchema = z.object({
  overallHealthScore: z.number().int().min(0).max(100),
  summary: z.string().trim().min(10).max(3000),
  issues: z.array(sprintPlanAnalysisIssueAiSchema).max(40).default([]),
});

const sprintProgressAnalysisResponseSchema = z.object({
  overallHealth: z.enum(['on_track', 'at_risk', 'critical']),
  healthScore: z.number().int().min(0).max(100),
  summary: z.string().trim().min(10).max(2500),
  bottlenecks: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(200),
        severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
        description: z.string().trim().min(5).max(1000),
        affectedTaskCodes: z.array(z.string().trim().min(1).max(40)).max(25).default([]),
      })
    )
    .max(20)
    .default([]),
  atRiskTaskCodes: z.array(z.string().trim().min(1).max(40)).max(40).default([]),
  recommendations: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(200),
        actionType: z.string().trim().min(2).max(80).default('process'),
        rationale: z.string().trim().min(5).max(1000),
        priority: z.enum(['high', 'medium', 'low']).default('medium'),
      })
    )
    .max(20)
    .default([]),
});

const taskReallocationItemAiSchema = z.object({
  taskCode: z.string().trim().min(2).max(40),
  toAssigneeEmail: z.string().trim().email(),
  reason: z.string().trim().min(5).max(1200),
  expectedImpact: z.string().trim().min(3).max(1000).default('Balances sprint workload'),
});

const taskReallocationResponseSchema = z.object({
  summary: z.string().trim().min(5).max(2000),
  recommendations: z.array(taskReallocationItemAiSchema).max(40).default([]),
});

const sprintReviewResponseSchema = z.object({
  goalAssessment: z.enum(['achieved', 'partially_achieved', 'not_achieved']),
  summary: z.string().trim().min(10).max(3000),
  achievements: z.array(z.string().trim().min(3).max(500)).max(25).default([]),
  incompleteWorkSummary: z.array(z.string().trim().min(3).max(500)).max(25).default([]),
  carryoverRecommendations: z.array(z.string().trim().min(3).max(500)).max(25).default([]),
  retrospectiveInsights: z.object({
    wentWell: z.array(z.string().trim().min(3).max(500)).max(20).default([]),
    needsImprovement: z.array(z.string().trim().min(3).max(500)).max(20).default([]),
    actionItems: z
      .array(
        z.object({
          title: z.string().trim().min(3).max(200),
          ownerRole: z.string().trim().min(2).max(120),
          priority: z.enum(['high', 'medium', 'low']).default('medium'),
        })
      )
      .max(20)
      .default([]),
  }),
});

function parseStructuredJson(rawModelText, zodSchema, contextLabel = 'AI generation') {
  if (typeof rawModelText !== 'string' || !rawModelText.trim()) {
    throw new AppError(
      `${contextLabel} received an empty response from the AI provider.`,
      502,
      'AI_INVALID_RESPONSE'
    );
  }

  let cleaned = rawModelText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new AppError(
      `${contextLabel} received malformed JSON from the AI provider.`,
      502,
      'AI_INVALID_RESPONSE'
    );
  }

  const validation = zodSchema.safeParse(parsedJson);
  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'root',
      message: issue.message,
    }));
    throw new AppError(
      `${contextLabel} response failed structured schema validation.`,
      502,
      'AI_INVALID_RESPONSE',
      details
    );
  }

  return validation.data;
}

const { RISK_CATEGORIES, RISK_SEVERITIES, RISK_LIKELIHOODS } = require('../models/ProjectRisk');

const projectAnalysisRecommendationAiSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(1500),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  supportingMetrics: z.array(z.string().trim().min(2).max(300)).max(15).default([]),
  affectedArtifacts: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  suggestedAction: z.string().trim().min(5).max(1000),
  expectedBenefit: z.string().trim().min(3).max(1000).default(''),
  confidenceNote: z.string().trim().min(3).max(600).default('Advisory estimate from current metrics'),
});

const projectAnalysisResponseSchema = z.object({
  overallHealth: z.enum(['on_track', 'at_risk', 'critical', 'insufficient_data']),
  executiveSummary: z.string().trim().min(10).max(3000),
  healthExplanation: z.string().trim().min(5).max(2000),
  majorDeliveryRisks: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  technicalBottlenecks: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  teamWorkloadConcerns: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  scheduleConcerns: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  scopeManagementConcerns: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  qualityConcerns: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  missingRequirementCoverage: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  recommendations: z.array(projectAnalysisRecommendationAiSchema).max(20).default([]),
  suggestedUpcomingPriorities: z.array(z.string().trim().min(3).max(500)).max(20).default([]),
  forecastNarrative: z.string().trim().min(5).max(2000),
  forecastAssumptions: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
  forecastRisks: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
  forecastUncertaintyNote: z.string().trim().min(5).max(1000),
});

const riskRecommendationItemAiSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  category: z.enum(RISK_CATEGORIES),
  severity: z.enum(RISK_SEVERITIES).default('medium'),
  likelihood: z.enum(RISK_LIKELIHOODS).default('medium'),
  potentialImpact: z.string().trim().min(5).max(1200),
  affectedSprintCode: z.string().trim().max(40).nullable().optional().default(null),
  affectedTaskCode: z.string().trim().max(40).nullable().optional().default(null),
  recommendedMitigation: z.string().trim().min(5).max(1500),
});

const riskRecommendationResponseSchema = z.object({
  risks: z.array(riskRecommendationItemAiSchema).min(1).max(25),
});

const feedbackAnalysisResponseSchema = z.object({
  summary: z.string().trim().min(5).max(1500),
  suggestedPriority: z.enum(['must', 'should', 'could', 'wont', 'unset']).default('should'),
  duplicateFeedbackCodes: z.array(z.string().trim().min(2).max(40)).max(15).default([]),
  relatedRequirementCodes: z.array(z.string().trim().min(2).max(40)).max(20).default([]),
  relatedStoryCodes: z.array(z.string().trim().min(2).max(40)).max(20).default([]),
  recommendedBacklogAction: z.string().trim().min(5).max(1200),
  confidenceNote: z.string().trim().min(3).max(600),
});

const visionGenerationResponseSchema = z.object({
  productVision: z.string().trim().min(10).max(3000),
  problemStatement: z.string().trim().min(10).max(3000),
  targetUsers: z.string().trim().min(3).max(2000),
  businessGoals: z.string().trim().min(5).max(3000),
  projectScope: z.string().trim().min(5).max(3000),
  expectedOutcomes: z.string().trim().min(5).max(3000),
  constraints: z.string().trim().max(3000).optional().default(''),
  additionalContext: z.string().trim().max(4000).optional().default(''),
});

const testCaseItemAiSchema = z.object({
  userStoryCode: z.string().trim().min(2).max(40),
  acceptanceCriteriaCode: z.string().trim().max(40).nullable().optional().default(null),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2500),
  testType: z.enum(['functional', 'negative', 'edge_case', 'regression', 'integration']).default('functional'),
  preconditions: z.string().trim().max(1000).optional().default(''),
  steps: z.array(z.string().trim().min(2).max(500)).min(1).max(15),
  expectedResult: z.string().trim().min(3).max(1500),
});

const testCaseGenerationResponseSchema = z.object({
  testCases: z.array(testCaseItemAiSchema).min(1).max(60),
});

const changeImpactAnalysisResponseSchema = z.object({
  summary: z.string().trim().min(10).max(2500),
  implementationImpact: z.enum(['low', 'medium', 'high', 'critical']),
  affectedEpicCodes: z.array(z.string().trim().min(2).max(40)).max(40).default([]),
  affectedStoryCodes: z.array(z.string().trim().min(2).max(40)).max(60).default([]),
  affectedCriteriaCodes: z.array(z.string().trim().min(2).max(40)).max(80).default([]),
  affectedBacklogCodes: z.array(z.string().trim().min(2).max(40)).max(60).default([]),
  conflictingRequirementCodes: z.array(z.string().trim().min(2).max(40)).max(30).default([]),
  suggestedArtifactUpdates: z.array(z.string().trim().min(3).max(600)).max(25).default([]),
  recommendedBacklogAction: z.string().trim().min(5).max(1500),
});

const nextSprintRecommendationResponseSchema = z.object({
  previousSprintSummary: z.string().trim().min(10).max(2500),
  recommendedSprintName: z.string().trim().min(2).max(160),
  recommendedSprintGoal: z.string().trim().min(5).max(1500),
  recommendedDurationWeeks: z.number().int().min(1).max(4).default(2),
  carryoverStoryCodes: z.array(z.string().trim().min(2).max(40)).max(50).default([]),
  recommendedNewStoryCodes: z.array(z.string().trim().min(2).max(40)).max(50).default([]),
  priorityAdjustments: z
    .array(
      z.object({
        userStoryCode: z.string().trim().min(2).max(40),
        recommendedPriority: z.enum(['must', 'should', 'could', 'wont']),
        reason: z.string().trim().min(3).max(600),
      })
    )
    .max(40)
    .default([]),
  risksAndDependencies: z.array(z.string().trim().min(3).max(500)).max(20).default([]),
});

const taskDevelopmentGuideResponseSchema = z.object({
  taskObjective: z.string().trim().min(10).max(2000),
  prerequisites: z.array(z.string().trim().min(2).max(500)).max(20).default([]),
  requiredTechnologies: z.array(z.string().trim().min(2).max(200)).min(1).max(20),
  stepByStepInstructions: z
    .array(
      z.object({
        stepNumber: z.number().int().min(1),
        title: z.string().trim().min(3).max(200),
        details: z.string().trim().min(5).max(3000),
      })
    )
    .min(2)
    .max(20),
  recommendedFolderStructure: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(260),
        purpose: z.string().trim().min(3).max(500),
      })
    )
    .max(25)
    .default([]),
  requiredFiles: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(260),
        role: z.string().trim().min(2).max(200),
        summary: z.string().trim().min(5).max(1000),
      })
    )
    .min(1)
    .max(25),
  databaseSchemaSuggestions: z.array(z.string().trim().min(3).max(1200)).max(15).default([]),
  apiEndpointSuggestions: z
    .array(
      z.object({
        method: z.string().trim().min(2).max(16),
        path: z.string().trim().min(1).max(260),
        purpose: z.string().trim().min(3).max(800),
        requestShape: z.string().trim().max(1000).optional().default(''),
        responseShape: z.string().trim().max(1000).optional().default(''),
      })
    )
    .max(20)
    .default([]),
  frontendComponentSuggestions: z
    .array(
      z.object({
        componentName: z.string().trim().min(2).max(160),
        path: z.string().trim().min(1).max(260),
        responsibilities: z.string().trim().min(5).max(1000),
      })
    )
    .max(20)
    .default([]),
  exampleCodeSnippets: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(200),
        filePath: z.string().trim().max(260).optional().default(''),
        language: z.string().trim().max(40).optional().default('javascript'),
        code: z.string().min(5).max(12000),
      })
    )
    .max(10)
    .default([]),
  validationRequirements: z.array(z.string().trim().min(3).max(600)).max(20).default([]),
  securityConsiderations: z.array(z.string().trim().min(3).max(600)).min(1).max(20),
  testingInstructions: z.array(z.string().trim().min(3).max(600)).min(1).max(20),
  definitionOfDone: z.array(z.string().trim().min(3).max(500)).min(1).max(20),
});

const taskImplementationPromptResponseSchema = z.object({
  summary: z.string().trim().min(10).max(1500),
  targetRepositoryNotice: z.string().trim().min(10).max(1000),
  filesExpectedToModify: z.array(z.string().trim().min(1).max(260)).max(30).default([]),
  verificationChecklist: z.array(z.string().trim().min(3).max(500)).min(1).max(20),
  promptText: z.string().trim().min(50).max(20000),
});

module.exports = {
  projectPlanVisionSchema,
  teamRecommendationSchema,
  technologyRecommendationSchema,
  architectureRecommendationSchema,
  timelineRecommendationSchema,
  fullProjectPlanResponseSchema,
  requirementSuggestionResponseSchema,
  epicGenerationResponseSchema,
  userStoryGenerationResponseSchema,
  acceptanceCriteriaGenerationResponseSchema,
  backlogGenerationResponseSchema,
  backlogAnalysisResponseSchema,
  sprintPlanGenerationResponseSchema,
  taskDecompositionResponseSchema,
  taskAllocationResponseSchema,
  sprintPlanAnalysisResponseSchema,
  sprintProgressAnalysisResponseSchema,
  taskReallocationResponseSchema,
  sprintReviewResponseSchema,
  projectAnalysisResponseSchema,
  riskRecommendationResponseSchema,
  feedbackAnalysisResponseSchema,
  visionGenerationResponseSchema,
  testCaseGenerationResponseSchema,
  changeImpactAnalysisResponseSchema,
  nextSprintRecommendationResponseSchema,
  taskDevelopmentGuideResponseSchema,
  taskImplementationPromptResponseSchema,
  parseStructuredJson,
};
