import eventService from '../services/eventService.js';
import replayService from '../services/replayService.js';
import statsService from '../services/statsService.js';

export function createEventController({
  events = eventService,
  replay = replayService,
  stats = statsService
} = {}) {
  return {
    listForBin: async (req, res) => {
      const eventsForBin = await events.listForBin(req.validated.params.slug, req.validated.query);
      res.json({ events: eventsForBin });
    },

    replay: async (req, res) => {
      const result = await replay.replay(req.validated.params.id, req.validated.body.targetUrl);
      res.status(result.success ? 200 : result.failureStatus || 502).json({ replay: result });
    },

    stats: async (req, res) => {
      const binStats = await stats.getForBin(req.validated.params.slug);
      res.json({ stats: binStats });
    }
  };
}

export default createEventController();
