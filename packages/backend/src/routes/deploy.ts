import { Router } from 'express';
import type { ServiceId, DeploymentPhase } from '@star-ai/shared';
import { deployAllRequestSchema, SERVICE_CATALOG } from '@star-ai/shared';
import { getAllStatuses } from '../services/status.service.js';
import { deployAll, stopAll, pauseAll, resumeAll } from '../services/deploy.service.js';
import { eventBus } from '../sse/event-bus.js';
import { logger } from '../logger.js';

const router = Router();

router.post('/deploy-all', async (req, res) => {
  const parsed = deployAllRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: parsed.error.message });
    return;
  }

  const { serviceIds, dryRun } = parsed.data;
  const selectedSet = new Set(serviceIds as ServiceId[]);

  try {
    const statuses = await getAllStatuses();
    const phaseMap = new Map<ServiceId, DeploymentPhase>(
      statuses.map((s) => [s.id, s.status.phase]),
    );

    const externalUnmet: { serviceId: ServiceId; deps: { id: ServiceId; name: string }[] }[] = [];
    for (const id of selectedSet) {
      const deps = SERVICE_CATALOG[id]?.dependencies ?? [];
      const missing = deps
        .filter((depId) => {
          if (selectedSet.has(depId)) return false;
          const phase = phaseMap.get(depId);
          return (
            !phase ||
            !(['deployed', 'healthy', 'waiting_ready'] as DeploymentPhase[]).includes(phase)
          );
        })
        .map((depId) => ({ id: depId, name: SERVICE_CATALOG[depId].name }));
      if (missing.length > 0) {
        externalUnmet.push({ serviceId: id, deps: missing });
      }
    }

    if (externalUnmet.length > 0) {
      res.status(400).json({
        success: false,
        error: 'Cannot deploy: some dependencies are not selected or deployed',
        data: { externalUnmet },
      });
      return;
    }

    const progress = await deployAll(serviceIds as ServiceId[], { dryRun });
    res.json({ success: true, data: progress });
  } catch (err) {
    logger.error({ err }, 'Deploy-all failed');
    res.status(500).json({ success: false, error: 'Deploy-all failed' });
  }
});

router.post('/stop-all', async (req, res) => {
  const parsed = deployAllRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: parsed.error.message });
    return;
  }

  try {
    const progress = await stopAll(parsed.data.serviceIds as ServiceId[]);
    res.json({ success: true, data: progress });
  } catch (err) {
    logger.error({ err }, 'Stop-all failed');
    res.status(500).json({ success: false, error: 'Stop-all failed' });
  }
});

router.post('/pause-all', async (req, res) => {
  const parsed = deployAllRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: parsed.error.message });
    return;
  }

  try {
    const progress = await pauseAll(parsed.data.serviceIds as ServiceId[]);
    res.json({ success: true, data: progress });
  } catch (err) {
    logger.error({ err }, 'Pause-all failed');
    res.status(500).json({ success: false, error: 'Pause-all failed' });
  }
});

router.post('/resume-all', async (req, res) => {
  const parsed = deployAllRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: parsed.error.message });
    return;
  }

  try {
    const progress = await resumeAll(parsed.data.serviceIds as ServiceId[]);
    res.json({ success: true, data: progress });
  } catch (err) {
    logger.error({ err }, 'Resume-all failed');
    res.status(500).json({ success: false, error: 'Resume-all failed' });
  }
});

router.get('/deploy-all/stream', (_req, res) => {
  eventBus.addClient(res);
});

export default router;
