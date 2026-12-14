const mongoose = require('mongoose');

const REPORT_TYPES = [
  'project_status',
  'sprint_performance',
  'team_workload',
  'requirement_coverage',
  'risk_assessment',
  'sprint_review',
  'ai_project_analysis',
  'kanban_development_report',
];

const projectReportSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    reportType: { type: String, enum: REPORT_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    reportingPeriod: {
      preset: { type: String, trim: true, default: 'entire_project' },
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      sprintId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
      label: { type: String, trim: true, default: 'Entire Project' },
    },
    executiveSummary: { type: String, trim: true, maxlength: 3000, default: '' },
    metricsSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    completedWork: { type: [String], default: [] },
    pendingWork: { type: [String], default: [] },
    risksAndBlockers: { type: [String], default: [] },
    aiRecommendations: { type: [String], default: [] },
    tabularRows: { type: [mongoose.Schema.Types.Mixed], default: [] },
    aiGenerationLogId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIGenerationLog', default: null },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectReportSchema.index({ projectId: 1, code: 1 }, { unique: true });
projectReportSchema.index({ projectId: 1, reportType: 1, createdAt: -1 });

const ProjectReport = mongoose.model('ProjectReport', projectReportSchema);

module.exports = {
  ProjectReport,
  REPORT_TYPES,
};
