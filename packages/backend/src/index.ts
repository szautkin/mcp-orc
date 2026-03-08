import { config } from './config.js';
import { logger } from './logger.js';
import { startStatusPolling } from './services/status.service.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(config.port, () => {
  logger.info({ port: config.port }, 'Star-AI Orchestrator backend started');
  startStatusPolling();
});
