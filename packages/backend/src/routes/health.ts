import { Router } from 'express';
import { execa } from 'execa';
import type { PreflightResult, PreflightCheck } from '@star-ai/shared';
import { config } from '../config.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
});

router.get('/health/preflight', async (_req, res) => {
  const checks: PreflightCheck[] = [];

  // Check Docker
  try {
    await execa(config.dockerComposeBinary, ['info', '--format', '{{.ServerVersion}}']);
    checks.push({ id: 'docker', label: 'Docker', status: 'ok', message: 'Docker is running' });
  } catch {
    checks.push({
      id: 'docker',
      label: 'Docker',
      status: 'fail',
      message: 'Docker is not running or not installed',
    });
  }

  // Check Docker Compose
  try {
    await execa(config.dockerComposeBinary, ['compose', 'version']);
    checks.push({
      id: 'compose',
      label: 'Docker Compose',
      status: 'ok',
      message: 'Docker Compose is available',
    });
  } catch {
    checks.push({
      id: 'compose',
      label: 'Docker Compose',
      status: 'fail',
      message: 'Docker Compose is not available',
    });
  }

  // Check project directories exist
  const projects = ['mcp-rag', 'mcp-server', 'mcp-client'];
  for (const project of projects) {
    try {
      const { existsSync } = await import('fs');
      const { resolve } = await import('path');
      const composePath = resolve(config.projectRoot, project, 'docker-compose.yml');
      if (existsSync(composePath)) {
        checks.push({
          id: project,
          label: `${project} compose`,
          status: 'ok',
          message: `${composePath} found`,
        });
      } else {
        checks.push({
          id: project,
          label: `${project} compose`,
          status: 'warn',
          message: `${composePath} not found`,
        });
      }
    } catch {
      checks.push({
        id: project,
        label: `${project} compose`,
        status: 'warn',
        message: 'Unable to check',
      });
    }
  }

  const result: PreflightResult = {
    ready: checks.every((c) => c.status !== 'fail'),
    checks,
  };

  res.json({ success: true, data: result });
});

export default router;
