import type { ServiceId, DeployAllProgress } from '@star-ai/shared';
import { getDeploymentOrder } from '@star-ai/shared';
import { dockerUp, dockerDown, dockerStop, dockerStart } from './docker.service.js';
import { waitForHealthy } from './health.service.js';
import { setTrackedPhase, clearTrackedPhase } from './phase-tracker.js';
import { eventBus } from '../sse/event-bus.js';
import { logger } from '../logger.js';

export async function deployAll(
  serviceIds: ServiceId[],
  options: { dryRun?: boolean } = {},
): Promise<DeployAllProgress> {
  const order = getDeploymentOrder(serviceIds);
  logger.info({ order, dryRun: options.dryRun }, 'Starting deploy-all');

  const progress: DeployAllProgress = {
    currentService: null,
    completedServices: [],
    failedServices: [],
    pendingServices: [...order],
    events: [],
  };

  for (const serviceId of order) {
    progress.currentService = serviceId;
    progress.pendingServices = progress.pendingServices.filter((id) => id !== serviceId);

    const ts = new Date().toISOString();
    setTrackedPhase(serviceId, 'deploying');
    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: 'deploying',
      message: `Starting deployment of ${serviceId}`,
      timestamp: ts,
    });

    if (options.dryRun) {
      progress.completedServices.push(serviceId);
      clearTrackedPhase(serviceId);
      eventBus.broadcast({
        type: 'phase_change',
        serviceId,
        phase: 'deployed',
        message: `[DRY RUN] ${serviceId} would be deployed`,
        timestamp: new Date().toISOString(),
      });
      continue;
    }

    const result = await dockerUp(serviceId);
    logger.info(
      { serviceId, success: result.success, output: result.output },
      'Deploy-all: service result',
    );

    if (result.success) {
      await waitForHealthy(serviceId);
      clearTrackedPhase(serviceId);
      progress.completedServices.push(serviceId);
    } else {
      progress.failedServices.push(serviceId);
      setTrackedPhase(serviceId, 'failed');
      logger.error({ serviceId, output: result.output }, 'Service deployment failed');

      eventBus.broadcast({
        type: 'error',
        serviceId,
        phase: 'failed',
        message: `Stopping deploy-all: ${serviceId} failed - ${result.output}`,
        timestamp: new Date().toISOString(),
      });
      break;
    }
  }

  progress.currentService = null;

  eventBus.broadcast({
    type: 'complete',
    serviceId: progress.completedServices[progress.completedServices.length - 1] ?? order[0]!,
    message:
      progress.failedServices.length > 0
        ? `Deploy-all stopped with failures: ${progress.failedServices.join(', ')}`
        : `Deploy-all completed: ${progress.completedServices.length} services deployed`,
    timestamp: new Date().toISOString(),
  });

  return progress;
}

export async function stopAll(serviceIds: ServiceId[]): Promise<DeployAllProgress> {
  const order = getDeploymentOrder(serviceIds).reverse();
  logger.info({ order }, 'Starting stop-all');

  const progress: DeployAllProgress = {
    currentService: null,
    completedServices: [],
    failedServices: [],
    pendingServices: [...order],
    events: [],
  };

  for (const serviceId of order) {
    progress.currentService = serviceId;
    progress.pendingServices = progress.pendingServices.filter((id) => id !== serviceId);

    setTrackedPhase(serviceId, 'uninstalling');
    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: 'uninstalling',
      message: `Removing ${serviceId}`,
      timestamp: new Date().toISOString(),
    });

    const result = await dockerDown(serviceId);

    if (result.success) {
      progress.completedServices.push(serviceId);
      clearTrackedPhase(serviceId);
      eventBus.broadcast({
        type: 'phase_change',
        serviceId,
        phase: 'not_installed',
        message: `${serviceId} removed`,
        timestamp: new Date().toISOString(),
      });
    } else {
      progress.failedServices.push(serviceId);
      setTrackedPhase(serviceId, 'failed');
      eventBus.broadcast({
        type: 'error',
        serviceId,
        phase: 'failed',
        message: `Remove failed: ${result.output}`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  progress.currentService = null;

  eventBus.broadcast({
    type: 'complete',
    serviceId: order[0]!,
    message:
      progress.failedServices.length > 0
        ? `Stop-all finished with failures: ${progress.failedServices.join(', ')}`
        : `Stop-all completed: ${progress.completedServices.length} services removed`,
    timestamp: new Date().toISOString(),
  });

  return progress;
}

export async function pauseAll(serviceIds: ServiceId[]): Promise<DeployAllProgress> {
  const order = getDeploymentOrder(serviceIds).reverse();
  logger.info({ order }, 'Starting pause-all');

  const progress: DeployAllProgress = {
    currentService: null,
    completedServices: [],
    failedServices: [],
    pendingServices: [...order],
    events: [],
  };

  for (const serviceId of order) {
    progress.currentService = serviceId;
    progress.pendingServices = progress.pendingServices.filter((id) => id !== serviceId);

    setTrackedPhase(serviceId, 'uninstalling');
    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: 'uninstalling',
      message: `Pausing ${serviceId}`,
      timestamp: new Date().toISOString(),
    });

    const result = await dockerStop(serviceId);

    if (result.success) {
      progress.completedServices.push(serviceId);
      clearTrackedPhase(serviceId);
      eventBus.broadcast({
        type: 'phase_change',
        serviceId,
        phase: 'paused',
        message: `${serviceId} paused`,
        timestamp: new Date().toISOString(),
      });
    } else {
      progress.failedServices.push(serviceId);
      setTrackedPhase(serviceId, 'failed');
      eventBus.broadcast({
        type: 'error',
        serviceId,
        phase: 'failed',
        message: `Pause failed: ${result.output}`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  progress.currentService = null;

  eventBus.broadcast({
    type: 'complete',
    serviceId: order[0]!,
    message:
      progress.failedServices.length > 0
        ? `Pause-all finished with failures: ${progress.failedServices.join(', ')}`
        : `Pause-all completed: ${progress.completedServices.length} services paused`,
    timestamp: new Date().toISOString(),
  });

  return progress;
}

export async function resumeAll(serviceIds: ServiceId[]): Promise<DeployAllProgress> {
  const order = getDeploymentOrder(serviceIds);
  logger.info({ order }, 'Starting resume-all');

  const progress: DeployAllProgress = {
    currentService: null,
    completedServices: [],
    failedServices: [],
    pendingServices: [...order],
    events: [],
  };

  for (const serviceId of order) {
    progress.currentService = serviceId;
    progress.pendingServices = progress.pendingServices.filter((id) => id !== serviceId);

    setTrackedPhase(serviceId, 'deploying');
    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: 'deploying',
      message: `Resuming ${serviceId}`,
      timestamp: new Date().toISOString(),
    });

    const result = await dockerStart(serviceId);

    if (result.success) {
      progress.completedServices.push(serviceId);
      clearTrackedPhase(serviceId);
      eventBus.broadcast({
        type: 'phase_change',
        serviceId,
        phase: 'deployed',
        message: `${serviceId} resumed`,
        timestamp: new Date().toISOString(),
      });
    } else {
      progress.failedServices.push(serviceId);
      setTrackedPhase(serviceId, 'failed');
      eventBus.broadcast({
        type: 'error',
        serviceId,
        phase: 'failed',
        message: `Resume failed: ${result.output}`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  progress.currentService = null;

  eventBus.broadcast({
    type: 'complete',
    serviceId: order[0]!,
    message:
      progress.failedServices.length > 0
        ? `Resume-all finished with failures: ${progress.failedServices.join(', ')}`
        : `Resume-all completed: ${progress.completedServices.length} services resumed`,
    timestamp: new Date().toISOString(),
  });

  return progress;
}
