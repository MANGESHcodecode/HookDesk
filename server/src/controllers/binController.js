import binService from '../services/binService.js';

export function createBinController(service = binService) {
  return {
    create: async (req, res) => {
      const bin = await service.create(req.validated.body);
      res.status(201).json({ bin });
    },

    list: async (req, res) => {
      const bins = await service.list();
      res.json({ bins });
    }
  };
}

export default createBinController();
