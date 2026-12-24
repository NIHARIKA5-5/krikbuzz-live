import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true },
    color: { type: String, default: '#10b981' },
    players: { type: [String], default: [] },
  },
  { _id: false }
);

const inningsSummarySchema = new mongoose.Schema(
  {
    battingTeam: { type: String, default: '' },
    bowlingTeam: { type: String, default: '' },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0 },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    shortTitle: { type: String, required: true, trim: true },
    series: { type: String, default: 'Krikbuzz Live International Series' },
    venue: { type: String, default: 'Wankhede Stadium, Mumbai' },
    format: { type: String, default: 'T20' },
    totalOvers: { type: Number, default: 20, min: 1, max: 50 },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'innings_break', 'completed'],
      default: 'live',
      index: true,
    },
    teams: {
      home: { type: teamSchema, required: true },
      away: { type: teamSchema, required: true },
    },
    toss: { type: String, default: '' },
    currentCycle: { type: Number, default: 1, min: 1 },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    lastSeq: { type: Number, default: 0, min: 0 },
    simulatorEnabled: { type: Boolean, default: true },
    innings1Summary: { type: inningsSummarySchema, default: null },
    lastInningsSummary: {
      type: {
        innings: Number,
        battingTeam: String,
        score: String,
        overs: String,
        headline: String,
        highlights: [String],
        source: String,
        generatedAt: Date,
      },
      default: null,
    },
    result: { type: String, default: '' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret.matchId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);
