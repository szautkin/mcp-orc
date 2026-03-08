import type {
  ServiceId,
  DeploymentStatus,
  ServiceWithStatus,
  DeploymentPhase,
} from '@star-ai/shared';
import { SERVICE_CATALOG, SERVICE_IDS } from '@star-ai/shared';
import { dockerPs, phaseFromContainers } from './docker.service.js';
import { getTrackedPhase } from './phase-tracker.js';
import { config } from '../config.js';
import { eventBus } from '../sse/event-bus.js';
import { logger } from '../logger.js';

const statusCache = new Map<ServiceId, DeploymentStatus>();

export async function getServiceStatus(serviceId: ServiceId): Promise<DeploymentStatus> {
  const containers = await dockerPs(serviceId);
  const containerPhase = phaseFromContainers(containers) as DeploymentPhase;
  const phase = getTrackedPhase(serviceId) ?? containerPhase;
  const runningContainers = containers.filter((c) => c.state === 'running').length;

  const status: DeploymentStatus = {
    serviceId,
    phase,
    containerCount: containers.length,
    runningContainers,
    lastStarted: null,
    error: null,
  };

  statusCache.set(serviceId, status);
  return status;
}

export async function getAllStatuses(): Promise<ServiceWithStatus[]> {
  const results: ServiceWithStatus[] = [];

  for (const id of SERVICE_IDS) {
    const def = SERVICE_CATALOG[id];
    const status = await getServiceStatus(id);
    results.push({ ...def, status });
  }

  return results;
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

export function startStatusPolling(): void {
  if (pollTimer) return;

  pollTimer = setInterval(() => {
    void getAllStatuses()
      .then((statuses) => eventBus.broadcastNamed('status', statuses))
      .catch((err: unknown) => logger.error({ err }, 'Status polling error'));
  }, config.statusPollInterval);

  logger.info('Status polling started');
}

export function stopStatusPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
    logger.info('Status polling stopped');
  }
}
