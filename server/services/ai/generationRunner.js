const { AIGenerationLog } = require('../../models/AIGenerationLog');
const { getConfiguredGeminiModel } = require('../../config/gemini');
const AppError = require('../../utils/AppError');
const { generateStructuredJson } = require('./aiClient');
const { parseStructuredJson } = require('../../validators/workflowAiSchemas');

const LOCK_TTL_MS = 2 * 60 * 1000;

/**
 * Executes a stage-level Gemini AI generation call with:
 * - Concurrent duplicate-request lock per (projectId, stage, scopeKey)
 * - AIGenerationLog audit persistence
 * - Structured JSON + Zod validation prior to saving
 * - Safe failure logging without exposing secrets
 */
async function runStageGeneration({
  project,
  userId,
  stage,
  scopeKey = 'project',
  systemInstruction,
  prompt,
  responseSchema,
  zodSchema,
  contextLabel,
  inputSummary = {},
  testContext = {},
  persistFn,
}) {
  const staleCutoff = new Date(Date.now() - LOCK_TTL_MS);
  const existingLock = await AIGenerationLog.findOne({
    projectId: project._id,
    stage,
    scopeKey,
    status: 'pending',
    createdAt: { $gte: staleCutoff },
  });

  if (existingLock) {
    throw new AppError(
      `A ${contextLabel.toLowerCase()} request is already in progress for this project.`,
      409,
      'GENERATION_IN_PROGRESS'
    );
  }

  const log = await AIGenerationLog.create({
    projectId: project._id,
    stage,
    scopeKey,
    triggeredBy: userId,
    modelName: getConfiguredGeminiModel(),
    status: 'pending',
    inputSummary,
  });

  const startedAt = Date.now();

  try {
    const aiResult = await generateStructuredJson({
      stage,
      systemInstruction,
      prompt,
      responseSchema,
      temperature: 0.2,
      testContext,
    });

    const validated = parseStructuredJson(aiResult.rawText, zodSchema, contextLabel);
    const persisted = await persistFn(validated, log);
    const latencyMs = Date.now() - startedAt;

    log.status = 'completed';
    log.modelName = aiResult.modelName || log.modelName;
    log.latencyMs = latencyMs;
    log.tokenUsage = aiResult.tokenUsage;
    log.parsedOutput = validated;
    log.generatedCount = persisted.generatedIds.length;
    log.generatedArtifactIds = persisted.generatedIds;
    log.markModified('parsedOutput');
    await log.save();

    return {
      log: log.toJSON(),
      ...persisted.payload,
    };
  } catch (err) {
    log.status = 'failed';
    log.latencyMs = Date.now() - startedAt;
    log.errorCode = err.code || 'AI_GENERATION_FAILED';
    log.errorMessage = String(err.message || `${contextLabel} failed`).slice(0, 1000);
    await log.save();
    throw err;
  }
}

module.exports = {
  runStageGeneration,
};
