import { resolve } from 'path';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  projectRoot: process.env.PROJECT_ROOT ?? resolve(import.meta.dirname, '../../../'),
  dockerComposeBinary: process.env.DOCKER_COMPOSE_BINARY ?? 'docker',
  statusPollInterval: 10_000,
  healthCheck: {
    containerReadyTimeoutMs: 120_000,
    containerPollIntervalMs: 3_000,
    httpTimeoutMs: 10_000,
    httpRetries: 15,
    httpRetryDelayMs: 5_000,
  },
} as const;
