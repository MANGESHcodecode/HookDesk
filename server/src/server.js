import 'dotenv/config';
import app from './app.js';
import connectDatabase from './services/database.js';

const port = Number(process.env.PORT) || 3000;

async function startServer() {
  await connectDatabase();
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exitCode = 1;
});
