const { z } = require('zod');
const AppError = require('../utils/AppError');
const { SOURCE_TYPES } = require('../models/Requirement');
const { AI_ANALYSIS_STATUSES } = require('../models/AiAnalysis');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const analyzeTextSchema = {
  params: z.object({
    projectId: objectIdString,
  }),
  body: z
    .object({
      requirementId: objectIdString.optional(),
      title: z.string().trim().max(200, 'Title cannot exceed 200 characters').optional().default(''),
      rawText: z
        .string()
        .trim()
        .min(10, 'Requirement description must be at least 10 characters')
        .max(10000, 'Requirement description cannot exceed 10000 characters')
        .optional(),
      sourceType: z.enum(SOURCE_TYPES).optional().default('stakeholder_form'),
    })
    .refine((data) => Boolean(data.requirementId) || Boolean(data.rawText), {
      message: 'Either requirementId or unstructured rawText is required for analysis',
      path: ['rawText'],
    }),
};

const analyzeRequirementParamSchema = {
  params: z.object({
    projectId: objectIdString,
    reqId: objectIdString,
  }),
};

const listRunsSchema = {
  params: z.object({
    projectId: objectIdString,
  }),
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(10),
    requirementId: objectIdString.optional(),
    status: z.enum(AI_ANALYSIS_STATUSES).optional(),
  }),
};

const runParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    runId: objectIdString,
  }),
};

const reviewExtractedSchema = {
  params: z.object({
    projectId: objectIdString,
    runId: objectIdString,
  }),
  body: z.object({
    items: z
      .array(
        z.object({
          index: z.number().int().min(0),
          action: z.enum(['approve', 'reject']),
          title: z.string().trim().min(3).max(200).optional(),
          description: z.string().trim().min(10).max(10000).optional(),
          type: z.enum(['functional', 'non_functional']).optional(),
          priority: z.enum(['must', 'should', 'could', 'wont']).optional(),
        })
      )
      .min(1, 'At least one extracted item review action is required'),
  }),
};

const resolveAmbiguitySchema = {
  params: z.object({
    projectId: objectIdString,
    reqId: objectIdString,
    flagId: objectIdString,
  }),
  body: z.object({
    resolutionNote: z
      .string()
      .trim()
      .min(2, 'Resolution note must be at least 2 characters')
      .max(1000, 'Resolution note cannot exceed 1000 characters'),
  }),
};

/**
 * Strict Zod schema validating structured JSON output returned by Google Gemini API.
 */
const geminiExtractedRequirementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(4000),
  type: z.enum(['functional', 'non_functional']),
  nfrCategory: z
    .string()
    .nullable()
    .optional()
    .transform((val) => {
      const cleaned = (val || '').trim();
      return /^none$/i.test(cleaned) ? '' : cleaned;
    }),
  priority: z.enum(['must', 'should', 'could', 'wont']),
  sourceText: z.string().trim().min(3).max(1000),
  confidence: z.number().min(0).max(1),
});

const geminiAmbiguitySchema = z.object({
  statement: z.string().trim().min(2).max(500),
  reason: z.string().trim().min(3).max(500),
  severity: z.enum(['high', 'medium', 'low']),
  clarificationQuestion: z.string().trim().min(5).max(500),
});

const geminiMissingInfoSchema = z.object({
  area: z.string().trim().min(2).max(120),
  details: z.string().trim().min(3).max(500),
});

const geminiAnalysisResponseSchema = z.object({
  summary: z.string().trim().min(10).max(1500),
  classification: z.object({
    primaryType: z.enum(['functional', 'non_functional', 'mixed']),
    nfrCategories: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  }),
  suggestedPriority: z.object({
    moscow: z.enum(['must', 'should', 'could', 'wont']),
    rationale: z.string().trim().min(3).max(600),
  }),
  requirements: z.array(geminiExtractedRequirementSchema).min(1).max(25),
  ambiguities: z.array(geminiAmbiguitySchema).max(20).default([]),
  missingInformation: z.array(geminiMissingInfoSchema).max(20).default([]),
  clarificationQuestions: z.array(z.string().trim().min(5).max(500)).max(20).default([]),
  completeness: z.object({
    score: z.number().min(0).max(100),
    explanation: z.string().trim().min(5).max(1000),
  }),
});

/**
 * Parses and validates raw text returned by Gemini against geminiAnalysisResponseSchema.
 * Strips optional markdown code fences before JSON.parse.
 * @param {string} rawModelText
 * @returns {object}
 */
function parseAndValidateGeminiJson(rawModelText) {
  if (typeof rawModelText !== 'string' || !rawModelText.trim()) {
    throw new AppError(
      'AI provider returned an empty response',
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
      'AI provider returned malformed JSON output',
      502,
      'AI_INVALID_RESPONSE'
    );
  }

  const validation = geminiAnalysisResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'root',
      message: issue.message,
    }));
    throw new AppError(
      'AI response failed structured schema validation',
      502,
      'AI_INVALID_RESPONSE',
      details
    );
  }

  return validation.data;
}

module.exports = {
  analyzeTextSchema,
  analyzeRequirementParamSchema,
  listRunsSchema,
  runParamsSchema,
  reviewExtractedSchema,
  resolveAmbiguitySchema,
  geminiAnalysisResponseSchema,
  parseAndValidateGeminiJson,
};
