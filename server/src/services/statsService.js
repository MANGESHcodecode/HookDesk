import Bin from '../models/Bin.js';
import WebhookEvent from '../models/WebhookEvent.js';
import HttpError from '../utils/httpError.js';

export function createStatsService({ BinModel = Bin, EventModel = WebhookEvent } = {}) {
  return {
    async getForBin(slug) {
      const bin = await BinModel.findOne({ slug });
      if (!bin) {
        throw new HttpError(404, 'Bin not found');
      }

      const [stats] = await EventModel.aggregate([
        { $match: { binId: bin._id } },
        {
          $facet: {
            total: [{ $count: 'count' }],
            methods: [
              { $group: { _id: '$method', count: { $sum: 1 } } },
              { $sort: { _id: 1 } }
            ],
            replayLatency: [
              { $unwind: '$replayHistory' },
              { $match: { 'replayHistory.durationMs': { $type: 'number' } } },
              {
                $group: {
                  _id: null,
                  average: { $avg: '$replayHistory.durationMs' }
                }
              }
            ]
          }
        }
      ]);

      return {
        totalEvents: stats?.total[0]?.count || 0,
        methodBreakdown: (stats?.methods || []).map(({ _id: method, count }) => ({ method, count })),
        averageReplayLatencyMs: stats?.replayLatency[0]?.average ?? null
      };
    }
  };
}

export default createStatsService();
