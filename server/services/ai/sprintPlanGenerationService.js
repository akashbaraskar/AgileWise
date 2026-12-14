const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { TeamRecommendation, TEAM_ROLE_CATEGORIES } = require('../../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../../models/TechnologyRecommendation');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { BacklogItem } = require('../../models/BacklogItem');
const { ProductBacklog } = require('../../models/ProductBacklog');
const { SprintPlan } = require('../../models/SprintPlan');
const { TeamCapacity } = require('../../models/TeamCapacity');
const { Sprint } = require('../../models/Sprint');
const { Task } = require('../../models/Task');
const { TaskAllocation } = require('../../models/TaskAllocation');
const AppError = require('../../utils/AppError');
const { recalculateTeamCapacityFields } = require('../../utils/capacityAndWorkload');
const { sprintPlanGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  SPRINT_PLAN_SYSTEM_INSTRUCTION,
  buildSprintPlanGenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const SPRINT_PLAN_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['configuration', 'teamCapacity', 'sprints'],
  properties: {
    configuration: {
      type: Type.OBJECT,
      required: [
        'totalSprints',
        'sprintDurationWeeks',
        'estimatedProjectDuration',
        'suggestedSprintCapacityPoints',
        'developmentSequence',
        'testingStrategy',
        'releaseMilestones',
        'majorRisks',
        'planningAssumptions',
        'configurationRationale',
      ],
      properties: {
        totalSprints: { type: Type.INTEGER },
        sprintDurationWeeks: { type: Type.INTEGER },
        estimatedProjectDuration: { type: Type.STRING },
        suggestedSprintCapacityPoints: { type: Type.INTEGER },
        developmentSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
        testingStrategy: { type: Type.STRING },
        releaseMilestones: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['name', 'targetSprintNumber', 'deliverables'],
            properties: {
              name: { type: Type.STRING },
              targetSprintNumber: { type: Type.INTEGER },
              deliverables: { type: Type.STRING },
            },
          },
        },
        majorRisks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['risk', 'severity', 'mitigation'],
            properties: {
              risk: { type: Type.STRING },
              severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              mitigation: { type: Type.STRING },
            },
          },
        },
        planningAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        configurationRationale: { type: Type.STRING },
      },
    },
    teamCapacity: {
      type: Type.OBJECT,
      required: [
        'workingDaysPerSprint',
        'workingHoursPerDay',
        'ceremonyAndBufferPercent',
        'velocityAssumptionBasis',
        'assumedStoryPointsPerSprint',
        'roleCapacities',
        'assumptions',
        'uncertaintyNotes',
      ],
      properties: {
        workingDaysPerSprint: { type: Type.INTEGER },
        workingHoursPerDay: { type: Type.NUMBER },
        ceremonyAndBufferPercent: { type: Type.NUMBER },
        velocityAssumptionBasis: { type: Type.STRING },
        assumedStoryPointsPerSprint: { type: Type.INTEGER },
        roleCapacities: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['roleName', 'category', 'headcount', 'allocationPercent', 'assumptions'],
            properties: {
              roleName: { type: Type.STRING },
              category: { type: Type.STRING, enum: TEAM_ROLE_CATEGORIES },
              headcount: { type: Type.INTEGER },
              allocationPercent: { type: Type.NUMBER },
              assumptions: { type: Type.STRING },
            },
          },
        },
        assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        uncertaintyNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
    sprints: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'sprintNumber',
          'name',
          'goal',
          'durationWeeks',
          'relativeWindow',
          'estimatedCapacityPoints',
          'assignedStories',
          'expectedDeliverables',
          'milestones',
          'dependencies',
          'risks',
          'planningRationale',
        ],
        properties: {
          sprintNumber: { type: Type.INTEGER },
          name: { type: Type.STRING },
          goal: { type: Type.STRING },
          durationWeeks: { type: Type.INTEGER },
          relativeWindow: { type: Type.STRING },
          estimatedCapacityPoints: { type: Type.INTEGER },
          assignedStories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['userStoryCode', 'assignmentRationale'],
              properties: {
                userStoryCode: { type: Type.STRING },
                assignmentRationale: { type: Type.STRING },
              },
            },
          },
          expectedDeliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
          milestones: { type: Type.ARRAY, items: { type: Type.STRING } },
          dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
          risks: { type: Type.ARRAY, items: { type: Type.STRING } },
          planningRationale: { type: Type.STRING },
        },
      },
    },
  },
};

function computeRelativeDates(projectStartDate, sprintNumber, durationDays) {
  if (!projectStartDate) {
    return { plannedStartDate: null, plannedEndDate: null };
  }
  const base = new Date(projectStartDate);
  const start = new Date(base.getTime() + (sprintNumber - 1) * durationDays * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000);
  return { plannedStartDate: start, plannedEndDate: end };
}

/**
 * Generates or regenerates the AI-Powered Sprint Plan, Team Capacity analysis, and Story Distribution
 * strictly from approved Product Backlog items (excluding Won't Have / Future Scope / unapproved items).
 */
async function generateSprintPlan(
  project,
  userId,
  { sprintIds = [], mode = 'preserve_approved_and_edited', confirmOverwrite = false } = {}
) {
  const [
    plan,
    team,
    technology,
    approvedRequirements,
    approvedEpics,
    allBacklogItems,
    productBacklog,
    existingSprintPlan,
    existingSprints,
  ] = await Promise.all([
    ProjectPlan.findOne({ projectId: project._id }).lean(),
    TeamRecommendation.findOne({ projectId: project._id }).lean(),
    TechnologyRecommendation.findOne({ projectId: project._id }).lean(),
    Requirement.find({
      projectId: project._id,
      $or: [{ approvalStatus: 'approved' }, { status: 'approved' }],
    })
      .sort({ createdAt: 1 })
      .lean(),
    Epic.find({ projectId: project._id, approvalStatus: 'approved' })
      .sort({ createdAt: 1 })
      .lean(),
    BacklogItem.find({ projectId: project._id })
      .populate('userStoryId', 'code title description approvalStatus')
      .populate('epicId', 'code title')
      .populate('dependencies.prerequisiteStoryId', 'code title')
      .sort({ implementationOrder: 1, createdAt: 1 })
      .lean(),
    ProductBacklog.findOne({ projectId: project._id }).lean(),
    SprintPlan.findOne({ projectId: project._id }).lean(),
    Sprint.find({ projectId: project._id }).sort({ sprintNumber: 1 }).lean(),
  ]);

  const approvedBacklog = allBacklogItems.filter(
    (b) => b.approvalStatus === 'approved' && b.userStoryId?.approvalStatus === 'approved'
  );
  if (approvedBacklog.length === 0) {
    throw new AppError(
      'At least one approved product backlog item is required before generating a sprint plan.',
      400,
      'APPROVED_BACKLOG_REQUIRED'
    );
  }

  // Strictly exclude Won't Have and Future Scope items from automatic sprint assignment
  const eligibleBacklogItems = approvedBacklog.filter(
    (b) => b.priority !== 'wont' && b.mvpClassification !== 'future_scope'
  );
  const excludedBacklogItems = approvedBacklog.filter(
    (b) => b.priority === 'wont' || b.mvpClassification === 'future_scope'
  );

  if (eligibleBacklogItems.length === 0) {
    throw new AppError(
      'No eligible approved MVP/Post-MVP backlog items are available for sprint planning (all items are Won\'t Have or Future Scope).',
      400,
      'ELIGIBLE_BACKLOG_REQUIRED'
    );
  }

  if (
    existingSprintPlan &&
    (existingSprintPlan.approvalStatus === 'approved' || existingSprintPlan.generationStatus === 'edited') &&
    !confirmOverwrite &&
    sprintIds.length === 0 &&
    mode === 'replace_unapproved'
  ) {
    throw new AppError(
      'Existing sprint plan has manual edits or approval. Confirm overwrite before regenerating.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  // Track already-locked stories on preserved sprints (approved/active/completed or edited when preserving)
  const targetSprintIdsSet = new Set((sprintIds || []).map(String));
  const preservedSprints = existingSprints.filter((sp) => {
    if (sp.executionStatus === 'active' || sp.executionStatus === 'completed') return true;
    if (sp.approvalStatus === 'approved') return true;
    if (
      mode === 'preserve_approved_and_edited' &&
      sp.generationStatus === 'edited' &&
      !targetSprintIdsSet.has(String(sp._id))
    ) {
      return true;
    }
    if (targetSprintIdsSet.size > 0 && !targetSprintIdsSet.has(String(sp._id))) {
      return true;
    }
    return false;
  });

  const lockedStoryIds = new Set();
  for (const sp of preservedSprints) {
    for (const st of sp.assignedStories || []) {
      lockedStoryIds.add(String(st.userStoryId));
    }
  }

  const eligibleToDistribute = eligibleBacklogItems.filter(
    (b) => !lockedStoryIds.has(String(b.userStoryId._id))
  );

  if (eligibleToDistribute.length === 0 && preservedSprints.length > 0) {
    throw new AppError(
      'All eligible backlog stories are already assigned to approved or preserved sprints.',
      400,
      'NO_REMAINING_STORIES_TO_PLAN'
    );
  }

  const eligibleByStoryCode = new Map(
    eligibleToDistribute.map((b) => [b.userStoryId.code.toUpperCase(), b])
  );

  const prompt = buildSprintPlanGenerationPrompt({
    project,
    plan,
    team,
    technology,
    approvedRequirements,
    approvedEpics,
    eligibleBacklogItems: eligibleToDistribute,
    excludedBacklogItems,
  });

  const scopeKey =
    sprintIds.length > 0 ? `sprints:${[...sprintIds].map(String).sort().join(',')}` : 'project';

  return runStageGeneration({
    project,
    userId,
    stage: 'sprint_plan_generation',
    scopeKey,
    systemInstruction: SPRINT_PLAN_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: SPRINT_PLAN_GEMINI_SCHEMA,
    zodSchema: sprintPlanGenerationResponseSchema,
    contextLabel: 'Sprint plan generation',
    inputSummary: {
      eligibleStoryCount: eligibleToDistribute.length,
      excludedCount: excludedBacklogItems.length,
      mode,
    },
    testContext: {
      projectId: String(project._id),
      eligibleBacklogItems: eligibleToDistribute,
      productBacklog,
    },
    persistFn: async (validated, log) => {
      const capComputed = recalculateTeamCapacityFields({
        ...validated.teamCapacity,
        isProvisionalVelocity: true,
        isEdited: false,
        aiGenerationLogId: log._id,
        updatedBy: userId,
      });

      const teamCapacity = await TeamCapacity.findOneAndUpdate(
        { projectId: project._id },
        { $set: capComputed, $setOnInsert: { projectId: project._id } },
        { upsert: true, returnDocument: 'after' }
      ).lean();

      // Remove unpreserved sprints & their tasks/allocations
      const preservedIdsSet = new Set(preservedSprints.map((sp) => String(sp._id)));
      const sprintsToDelete = existingSprints.filter((sp) => !preservedIdsSet.has(String(sp._id)));
      const deleteIds = sprintsToDelete.map((s) => s._id);
      if (deleteIds.length > 0) {
        await Promise.all([
          TaskAllocation.deleteMany({ projectId: project._id, sprintId: { $in: deleteIds } }),
          Task.deleteMany({ projectId: project._id, sprintId: { $in: deleteIds } }),
          Sprint.deleteMany({ _id: { $in: deleteIds } }),
        ]);
      }

      // Deduplicate stories across AI sprints and reject invalid/unapproved/excluded codes
      const assignedStoryIdsGlobal = new Set(lockedStoryIds);
      const usedSprintNumbers = new Set(preservedSprints.map((s) => s.sprintNumber));
      let sprintNumCursor = preservedSprints.length
        ? Math.max(...preservedSprints.map((s) => s.sprintNumber))
        : 0;

      const createdSprints = [];
      const cfg = validated.configuration;
      const projectStartDate = existingSprintPlan?.projectStartDate || null;

      for (const spInput of validated.sprints) {
        const cleanAssignments = [];
        let totalPts = 0;

        for (const stRef of spInput.assignedStories || []) {
          const codeKey = String(stRef.userStoryCode || '').trim().toUpperCase();
          const backlogItem = eligibleByStoryCode.get(codeKey);
          if (!backlogItem) continue;
          const sIdStr = String(backlogItem.userStoryId._id);
          if (assignedStoryIdsGlobal.has(sIdStr)) continue; // Prevent duplicate story assignment
          assignedStoryIdsGlobal.add(sIdStr);

          const pts = Number(backlogItem.estimatedStoryPoints) || 0;
          totalPts += pts;
          cleanAssignments.push({
            userStoryId: backlogItem.userStoryId._id,
            backlogItemId: backlogItem._id,
            storyPoints: pts,
            assignmentRationale: stRef.assignmentRationale,
          });
        }

        if (cleanAssignments.length === 0 && validated.sprints.length > 1) {
          continue;
        }

        let targetSprintNum = spInput.sprintNumber;
        if (usedSprintNumbers.has(targetSprintNum)) {
          sprintNumCursor += 1;
          targetSprintNum = sprintNumCursor;
        } else {
          sprintNumCursor = Math.max(sprintNumCursor, targetSprintNum);
        }
        usedSprintNumbers.add(targetSprintNum);

        const durationWeeks = spInput.durationWeeks || cfg.sprintDurationWeeks || 2;
        const durationDays = durationWeeks * 7;
        const relStartWeek = (targetSprintNum - 1) * durationWeeks + 1;
        const relEndWeek = targetSprintNum * durationWeeks;
        const relativeWindow =
          spInput.relativeWindow || `Weeks ${relStartWeek}–${relEndWeek}`;
        const { plannedStartDate, plannedEndDate } = computeRelativeDates(
          projectStartDate,
          targetSprintNum,
          durationDays
        );

        const updatedProject = await Project.findByIdAndUpdate(
          project._id,
          {
            $inc: { 'counters.sprint': 1 },
            $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
          },
          { returnDocument: 'after' }
        );
        const code = `${updatedProject.key}-SPR-${updatedProject.counters.sprint}`;

        const created = await Sprint.create({
          projectId: project._id,
          sprintNumber: targetSprintNum,
          code,
          name: spInput.name,
          goal: spInput.goal,
          durationWeeks,
          durationDays,
          relativeWindow,
          plannedStartDate,
          plannedEndDate,
          assignedStories: cleanAssignments,
          totalStoryPoints: totalPts,
          estimatedCapacityPoints:
            spInput.estimatedCapacityPoints || cfg.suggestedSprintCapacityPoints || 20,
          estimatedCapacityHours: teamCapacity.totalAvailableDevHoursPerSprint,
          plannedWorkloadHours: 0,
          expectedDeliverables: spInput.expectedDeliverables || [],
          milestones: spInput.milestones || [],
          dependencies: spInput.dependencies || [],
          risks: spInput.risks || [],
          planningRationale: spInput.planningRationale,
          generationStatus: 'generated',
          approvalStatus: 'pending_review',
          executionStatus: 'planned',
          aiGenerationLogId: log._id,
          createdBy: userId,
          updatedBy: userId,
        });

        createdSprints.push(created);
      }

      if (createdSprints.length === 0 && preservedSprints.length === 0) {
        throw new AppError(
          'Generated sprint plan did not reference any eligible approved user stories.',
          502,
          'AI_INVALID_RESPONSE'
        );
      }

      // Compute unplanned & oversized flagged stories
      const oversizedStoriesFlagged = approvedBacklog
        .filter((b) => b.needsDecomposition || (Number(b.estimatedStoryPoints) || 0) >= 13)
        .map((b) => ({
          userStoryId: b.userStoryId._id,
          code: b.userStoryId.code,
          title: b.title,
          storyPoints: b.estimatedStoryPoints,
          recommendation:
            b.decompositionReason ||
            `Story is ${b.estimatedStoryPoints} points; decompose before sprint commitment.`,
        }));

      const unplannedBacklogSummary = approvedBacklog
        .filter((b) => !assignedStoryIdsGlobal.has(String(b.userStoryId._id)))
        .map((b) => ({
          backlogItemId: b._id,
          userStoryId: b.userStoryId._id,
          code: b.userStoryId.code,
          reason:
            b.priority === 'wont'
              ? "Won't Have for current scope"
              : b.mvpClassification === 'future_scope'
                ? 'Deferred to Future Scope'
                : 'Remaining unscheduled approved backlog item',
        }));

      const allSprintsCount = await Sprint.countDocuments({
        projectId: project._id,
        executionStatus: { $ne: 'cancelled' },
      });

      const sprintPlan = await SprintPlan.findOneAndUpdate(
        { projectId: project._id },
        {
          $set: {
            totalSprints: Math.max(allSprintsCount, cfg.totalSprints),
            sprintDurationWeeks: cfg.sprintDurationWeeks || 2,
            sprintDurationDays: (cfg.sprintDurationWeeks || 2) * 7,
            estimatedProjectDuration: cfg.estimatedProjectDuration,
            suggestedSprintCapacityPoints: cfg.suggestedSprintCapacityPoints,
            developmentSequence: cfg.developmentSequence || [],
            testingStrategy: cfg.testingStrategy,
            releaseMilestones: cfg.releaseMilestones || [],
            majorRisks: cfg.majorRisks || [],
            planningAssumptions: cfg.planningAssumptions || [],
            configurationRationale: cfg.configurationRationale,
            oversizedStoriesFlagged,
            unplannedBacklogSummary,
            generationStatus: 'generated',
            approvalStatus: 'pending_review',
            aiGenerationLogId: log._id,
            approvedBy: null,
            approvedAt: null,
            updatedBy: userId,
          },
          $setOnInsert: { projectId: project._id },
        },
        { upsert: true, returnDocument: 'after' }
      ).lean();

      const sprints = await Sprint.find({ projectId: project._id })
        .populate('assignedStories.userStoryId', 'code title description approvalStatus')
        .populate('assignedStories.backlogItemId', 'code priority mvpClassification estimatedStoryPoints')
        .sort({ sprintNumber: 1 })
        .lean();

      return {
        generatedIds: createdSprints.map((s) => s._id),
        payload: {
          sprintPlan,
          teamCapacity,
          sprints,
        },
      };
    },
  });
}

module.exports = {
  generateSprintPlan,
};
