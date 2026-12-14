const mongoose = require('mongoose');
const { TEAM_ROLE_CATEGORIES } = require('./TeamRecommendation');

const roleCapacitySchema = new mongoose.Schema(
  {
    roleName: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: TEAM_ROLE_CATEGORIES, default: 'other' },
    headcount: { type: Number, required: true, min: 0, max: 50 },
    allocationPercent: { type: Number, required: true, min: 0, max: 100, default: 100 },
    grossHoursPerSprint: { type: Number, required: true, min: 0, default: 0 },
    reservedBufferHours: { type: Number, required: true, min: 0, default: 0 },
    availableDevHoursPerSprint: { type: Number, required: true, min: 0, default: 0 },
    assignedMemberIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    assumptions: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const teamCapacitySchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      unique: true,
    },
    workingDaysPerSprint: {
      type: Number,
      required: true,
      min: 1,
      max: 25,
      default: 10,
    },
    workingHoursPerDay: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
      default: 6,
    },
    ceremonyAndBufferPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 60,
      default: 20,
    },
    velocityAssumptionBasis: {
      type: String,
      trim: true,
      maxlength: 1500,
      default:
        'Provisional velocity estimate for a new team without historical sprint data; refine after Sprint 1.',
    },
    isProvisionalVelocity: {
      type: Boolean,
      default: true,
    },
    assumedStoryPointsPerSprint: {
      type: Number,
      min: 1,
      max: 500,
      default: 20,
    },
    roleCapacities: {
      type: [roleCapacitySchema],
      default: [],
    },
    totalGrossHoursPerSprint: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalReservedBufferHours: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalAvailableDevHoursPerSprint: {
      type: Number,
      min: 0,
      default: 0,
    },
    assumptions: {
      type: [String],
      default: [],
    },
    uncertaintyNotes: {
      type: [String],
      default: [],
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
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

const TeamCapacity = mongoose.model('TeamCapacity', teamCapacitySchema);

module.exports = {
  TeamCapacity,
};
