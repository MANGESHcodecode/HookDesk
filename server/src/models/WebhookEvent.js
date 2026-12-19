import mongoose from 'mongoose';

const webhookEventSchema = new mongoose.Schema({
  binId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bin',
    required: true
  },
  method: {
    type: String,
    required: true
  },
  headers: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  body: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  searchText: {
    type: String,
    default: ''
  },
  receivedAt: {
    type: Date,
    default: Date.now
  },
  replayHistory: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  }
});

webhookEventSchema.index({ binId: 1, receivedAt: -1 });
webhookEventSchema.index(
  { receivedAt: 1 },
  { expireAfterSeconds: 7 * 24 * 60 * 60 }
);

export default mongoose.model('WebhookEvent', webhookEventSchema);
