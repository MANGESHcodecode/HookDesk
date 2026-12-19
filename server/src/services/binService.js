import Bin from '../models/Bin.js';
import HttpError from '../utils/httpError.js';

function slugify(name) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120) || 'bin';
}

export function createBinService(BinModel = Bin) {
  return {
    async create(input) {
      try {
        return await BinModel.create({
          name: input.name,
          slug: input.slug || slugify(input.name)
        });
      } catch (error) {
        if (error?.code === 11000) {
          throw new HttpError(409, 'A bin with this slug already exists');
        }
        throw error;
      }
    },

    list() {
      return BinModel.find().sort({ createdAt: -1 });
    }
  };
}

export default createBinService();
