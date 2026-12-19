import cors from 'cors';
import express from 'express';
import binRoutes from './routes/binRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

app.use(cors());
app.use('/hook/:slug', express.raw({ type: '*/*', limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/api/bins', binRoutes);
app.use('/api', eventRoutes);
app.use('/hook', webhookRoutes);

app.use(errorHandler);

export default app;
