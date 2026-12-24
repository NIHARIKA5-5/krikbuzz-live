import mongoose from 'mongoose';

const simulatorLeaseSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    ownerId: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const SimulatorLease =
  mongoose.models.SimulatorLease ||
  mongoose.model('SimulatorLease', simulatorLeaseSchema);
