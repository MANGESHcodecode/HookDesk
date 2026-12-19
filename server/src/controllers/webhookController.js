import webhookService from '../services/webhookService.js';

export function createWebhookController(service = webhookService) {
  return {
    capture: async (req, res) => {
      const event = await service.capture(req.validated.params.slug, req);
      res.status(202).json({ received: true, eventId: event._id });
    }
  };
}

export default createWebhookController();
