import http from 'http';
import type { ServiceId } from '@star-ai/shared';
import { SERVICE_CATALOG } from '@star-ai/shared';
import { config } from '../config.js';
import { eventBus } from '../sse/event-bus.js';
import { dockerPs } from './docker.service.js';
import { setTrackedPhase } from './phase-tracker.js';
import { logger } from '../logger.js';

function timestamp(): string {
  return new Date().toISOString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitForHealthy(serviceId: ServiceId): Promise<void> {
  const def = SERVICE_CATALOG[serviceId];
  const { containerReadyTimeoutMs, containerPollIntervalMs, httpTimeoutMs } = config.healthCheck;

  setTrackedPhase(serviceId, 'waiting_ready');
  eventBus.broadcast({
    type: 'phase_change',
    serviceId,
    phase: 'waiting_ready',
    message: 'Waiting for container to become ready',
    timestamp: timestamp(),
  });

  eventBus.broadcast({
    type: 'health_check',
    serviceId,
    message: 'Waiting for container readiness...',
    timestamp: timestamp(),
    healthStep: 'container_waiting',
  });

  const deadline = Date.now() + containerReadyTimeoutMs;
  let containersReady = false;

  while (Date.now() < deadline) {
    const containers = await dockerPs(serviceId);
    if (containers.length > 0) {
      const allRunning = containers.every((c) => c.state === 'running');
      if (allRunning) {
        containersReady = true;
        break;
      }
    }
    await sleep(containerPollIntervalMs);
  }

  if (!containersReady) {
    eventBus.broadcast({
      type: 'health_check',
      serviceId,
      message: 'Container readiness timeout',
      timestamp: timestamp(),
      healthStep: 'timeout',
    });
    logger.warn({ serviceId }, 'Health check: container readiness timeout');
    return;
  }

  eventBus.broadcast({
    type: 'health_check',
    serviceId,
    message: 'Container running',
    timestamp: timestamp(),
    healthStep: 'container_ready',
  });

  if (!def.healthEndpoint || !def.port) {
    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: 'deployed',
      message: 'Container running (no health endpoint)',
      timestamp: timestamp(),
    });
    return;
  }

  const url = `http://localhost:${def.port}${def.healthEndpoint}`;
  const { httpRetries, httpRetryDelayMs } = config.healthCheck;

  eventBus.broadcast({
    type: 'health_check',
    serviceId,
    message: `HTTP health check: ${url} (up to ${httpRetries} attempts)`,
    timestamp: timestamp(),
    healthStep: 'http_checking',
  });

  function httpPing(): Promise<number> {
    return new Promise<number>((resolve, reject) => {
      const req = http.get(url, { timeout: httpTimeoutMs }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('timeout'));
      });
    });
  }

  for (let attempt = 1; attempt <= httpRetries; attempt++) {
    try {
      const statusCode = await httpPing();

      if (statusCode > 0) {
        eventBus.broadcast({
          type: 'health_check',
          serviceId,
          message: `HTTP OK (${statusCode}) on attempt ${attempt}`,
          timestamp: timestamp(),
          healthStep: 'http_ok',
        });

        eventBus.broadcast({
          type: 'phase_change',
          serviceId,
          phase: 'healthy',
          message: `Service healthy - HTTP ${statusCode}`,
          timestamp: timestamp(),
        });
        return;
      }

      logger.warn({ serviceId, statusCode, attempt }, 'HTTP health check returned non-ok status');

      eventBus.broadcast({
        type: 'health_check',
        serviceId,
        message: `HTTP attempt ${attempt}/${httpRetries}: status ${statusCode}`,
        timestamp: timestamp(),
        healthStep: 'http_retrying',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.warn({ serviceId, err: msg, attempt, url }, 'HTTP health check attempt failed');

      eventBus.broadcast({
        type: 'health_check',
        serviceId,
        message: `HTTP attempt ${attempt}/${httpRetries} failed: ${msg}`,
        timestamp: timestamp(),
        healthStep: 'http_retrying',
      });
    }

    if (attempt < httpRetries) {
      await sleep(httpRetryDelayMs);
    }
  }

  // All retries exhausted
  eventBus.broadcast({
    type: 'phase_change',
    serviceId,
    phase: 'deployed',
    message: `Container running but HTTP check failed after ${httpRetries} attempts`,
    timestamp: timestamp(),
  });
}
