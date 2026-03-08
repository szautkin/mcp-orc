import { Router } from 'express';
import type { ServiceId, DeploymentPhase } from '@star-ai/shared';
import { SERVICE_CATALOG, SERVICE_IDS, getUnmetDependencies } from '@star-ai/shared';
import { getServiceStatus, getAllStatuses } from '../services/status.service.js';
import {
  dockerUp,
  dockerDown,
  dockerStop,
  dockerStart,
  dockerLogs,
  dockerPs,
} from '../services/docker.service.js';
import { waitForHealthy } from '../services/health.service.js';
import { setTrackedPhase, clearTrackedPhase } from '../services/phase-tracker.js';
import { eventBus } from '../sse/event-bus.js';
import { logger } from '../logger.js';

const router = Router();

router.get('/services', async (_req, res) => {
  try {
    const services = await getAllStatuses();
    res.json({ success: true, data: services });
  } catch (err) {
    logger.error({ err }, 'Failed to list services');
    res.status(500).json({ success: false, error: 'Failed to list services' });
  }
});

router.get('/services/:id', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  try {
    const def = SERVICE_CATALOG[serviceId];
    const status = await getServiceStatus(serviceId);
    res.json({ success: true, data: { ...def, status } });
  } catch (err) {
    logger.error({ err, serviceId }, 'Failed to get service');
    res.status(500).json({ success: false, error: 'Failed to get service' });
  }
});

router.post('/services/:id/deploy', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  try {
    const statuses = await getAllStatuses();
    const phaseMap = new Map<ServiceId, DeploymentPhase>(
      statuses.map((s) => [s.id, s.status.phase]),
    );
    const unmet = getUnmetDependencies(serviceId, phaseMap);
    if (unmet.length > 0) {
      res.status(400).json({
        success: false,
        error: `Unmet dependencies: ${unmet.map((d) => d.name).join(', ')}`,
      });
      return;
    }

    setTrackedPhase(serviceId, 'deploying');
    const result = await dockerUp(serviceId);
    if (result.success) {
      await waitForHealthy(serviceId);
    }
    clearTrackedPhase(serviceId);
    res.json({ success: result.success, data: { output: result.output } });
  } catch (err) {
    clearTrackedPhase(serviceId);
    logger.error({ err, serviceId }, 'Deploy failed');
    res.status(500).json({ success: false, error: 'Deploy failed' });
  }
});

router.post('/services/:id/uninstall', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  try {
    setTrackedPhase(serviceId, 'uninstalling');
    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: 'uninstalling',
      message: `Removing ${serviceId}`,
      timestamp: new Date().toISOString(),
    });

    const result = await dockerDown(serviceId);
    clearTrackedPhase(serviceId);

    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: result.success ? 'not_installed' : 'failed',
      message: result.success ? `${serviceId} removed` : `Remove failed: ${result.output}`,
      timestamp: new Date().toISOString(),
    });

    res.json({ success: result.success, data: { output: result.output } });
  } catch (err) {
    clearTrackedPhase(serviceId);
    logger.error({ err, serviceId }, 'Uninstall failed');
    res.status(500).json({ success: false, error: 'Uninstall failed' });
  }
});

router.post('/services/:id/pause', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  try {
    const result = await dockerStop(serviceId);

    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: result.success ? 'paused' : 'failed',
      message: result.success ? `${serviceId} paused` : `Pause failed: ${result.output}`,
      timestamp: new Date().toISOString(),
    });

    res.json({ success: result.success, data: { output: result.output } });
  } catch (err) {
    logger.error({ err, serviceId }, 'Pause failed');
    res.status(500).json({ success: false, error: 'Pause failed' });
  }
});

router.post('/services/:id/resume', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  try {
    const result = await dockerStart(serviceId);

    eventBus.broadcast({
      type: 'phase_change',
      serviceId,
      phase: result.success ? 'deployed' : 'failed',
      message: result.success ? `${serviceId} resumed` : `Resume failed: ${result.output}`,
      timestamp: new Date().toISOString(),
    });

    res.json({ success: result.success, data: { output: result.output } });
  } catch (err) {
    logger.error({ err, serviceId }, 'Resume failed');
    res.status(500).json({ success: false, error: 'Resume failed' });
  }
});

router.get('/services/:id/logs', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  const tail = Number(req.query.tail ?? 100);
  const logs = await dockerLogs(serviceId, tail);
  res.json({ success: true, data: { logs } });
});

router.get('/services/:id/containers', async (req, res) => {
  const serviceId = req.params.id as ServiceId;
  if (!SERVICE_IDS.includes(serviceId)) {
    res.status(404).json({ success: false, error: `Unknown service: ${serviceId}` });
    return;
  }

  const containers = await dockerPs(serviceId);
  res.json({ success: true, data: { containers } });
});

export default router;
