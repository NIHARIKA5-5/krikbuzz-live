import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    cycle: { type: Number, required: true, default: 1 },
    innings: { type: Number, required: true, enum: [1, 2], default: 1 },
    over: { type: Number, required: true, min: 1 },
    ballInOver: { type: Number, required: true, min: 1, max: 6 },
    overLabel: { type: String, required: true },
    legalBall: { type: Boolean, required: true, default: true },
    batterRuns: { type: Number, required: true, default: 0, min: 0 },
    extras: {
      type: {
        type: String,
        enum: ['none', 'wide', 'no_ball', 'bye', 'leg_bye'],
        default: 'none',
      },
      runs: { type: Number, default: 0, min: 0 },
    },
    totalRuns: { type: Number, required: true, default: 0, min: 0 },
    isBoundary: { type: Boolean, default: false },
    isFour: { type: Boolean, default: false },
    isSix: { type: Boolean, default: false },
    wicket: {
      fell: { type: Boolean, default: false },
      type: {
        type: String,
        enum: ['none', 'bowled', 'caught', 'lbw', 'run_out', 'stumped'],
        default: 'none',
      },
      playerOut: { type: String, default: '' },
      bowlerCredited: { type: Boolean, default: false },
    },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    outcome: { type: String, required: true },
    commentary: { type: String, default: '' },
    commentarySource: {
      type: String,
      enum: ['pending', 'gemini', 'fallback'],
      default: 'pending',
    },
    timestamp: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
  }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 });

export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);
