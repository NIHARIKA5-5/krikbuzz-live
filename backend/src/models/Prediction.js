import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    cycle: { type: Number, required: true, default: 1 },
    innings: { type: Number, required: true, enum: [1, 2] },
    over: { type: Number, required: true, min: 1 },
    bucket: {
      type: String,
      required: true,
      enum: ['0-5', '6-10', '11+'],
    },
    actualRuns: { type: Number, default: null },
    actualBucket: {
      type: String,
      enum: ['0-5', '6-10', '11+', null],
      default: null,
    },
    points: { type: Number, default: 0 },
    settled: { type: Boolean, default: false },
    settledAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        delete ret.__v;
        return ret;
      },
    },
  }
);

// One prediction per user per innings per over (within a match cycle)
predictionSchema.index(
  { matchId: 1, userId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, settled: 1 });
predictionSchema.index({ matchId: 1, settled: 1, points: -1 });

export const Prediction = mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);
