import { resolve } from 'path';
import { execa } from 'execa';
import type { ServiceId, ContainerInfo } from '@star-ai/shared';
import { SERVICE_CATALOG } from '@star-ai/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';

interface ExecResult {
  success: boolean;
  output: string;
}

function composeArgs(project: string): string[] {
  const composePath = resolve(config.projectRoot, project, 'docker-compose.yml');
  return ['compose', '-f', composePath];
}

export async function dockerUp(serviceId: ServiceId): Promise<ExecResult> {
  const def = SERVICE_CATALOG[serviceId];
  if (def.composeSource.type !== 'compose') {
    return { success: false, output: `Service ${serviceId} is not a compose service` };
  }

  const { project, service } = def.composeSource;
  const args = [...composeArgs(project), 'up', '-d', service];

  try {
    const result = await execa(config.dockerComposeBinary, args, {
      cwd: resolve(config.projectRoot, project),
    });
    logger.info({ serviceId, output: result.stdout }, 'docker compose up');
    return { success: true, output: result.stdout || result.stderr };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ serviceId, err: msg }, 'docker compose up failed');
    return { success: false, output: msg };
  }
}

export async function dockerDown(serviceId: ServiceId): Promise<ExecResult> {
  const def = SERVICE_CATALOG[serviceId];
  if (def.composeSource.type !== 'compose') {
    return { success: false, output: `Service ${serviceId} is not a compose service` };
  }

  const { project, service } = def.composeSource;
  const args = [...composeArgs(project), 'rm', '-sf', service];

  try {
    const result = await execa(config.dockerComposeBinary, args, {
      cwd: resolve(config.projectRoot, project),
    });
    logger.info({ serviceId, output: result.stdout }, 'docker compose rm');
    return { success: true, output: result.stdout || result.stderr };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ serviceId, err: msg }, 'docker compose rm failed');
    return { success: false, output: msg };
  }
}

export async function dockerStop(serviceId: ServiceId): Promise<ExecResult> {
  const def = SERVICE_CATALOG[serviceId];
  if (def.composeSource.type !== 'compose') {
    return { success: false, output: `Service ${serviceId} is not a compose service` };
  }

  const { project, service } = def.composeSource;
  const args = [...composeArgs(project), 'stop', service];

  try {
    const result = await execa(config.dockerComposeBinary, args, {
      cwd: resolve(config.projectRoot, project),
    });
    return { success: true, output: result.stdout || result.stderr };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, output: msg };
  }
}

export async function dockerStart(serviceId: ServiceId): Promise<ExecResult> {
  const def = SERVICE_CATALOG[serviceId];
  if (def.composeSource.type !== 'compose') {
    return { success: false, output: `Service ${serviceId} is not a compose service` };
  }

  const { project, service } = def.composeSource;
  const args = [...composeArgs(project), 'start', service];

  try {
    const result = await execa(config.dockerComposeBinary, args, {
      cwd: resolve(config.projectRoot, project),
    });
    return { success: true, output: result.stdout || result.stderr };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, output: msg };
  }
}

export async function dockerLogs(serviceId: ServiceId, tail = 100): Promise<string> {
  const def = SERVICE_CATALOG[serviceId];
  if (def.composeSource.type !== 'compose') return '';

  const { project, service } = def.composeSource;
  const args = [...composeArgs(project), 'logs', '--tail', String(tail), '--no-color', service];

  try {
    const result = await execa(config.dockerComposeBinary, args, {
      cwd: resolve(config.projectRoot, project),
    });
    return result.stdout;
  } catch {
    return '';
  }
}

export async function dockerPs(serviceId: ServiceId): Promise<ContainerInfo[]> {
  const def = SERVICE_CATALOG[serviceId];
  if (def.composeSource.type !== 'compose') return [];

  const { project, service } = def.composeSource;
  const args = [...composeArgs(project), 'ps', '--format', 'json', service];

  try {
    const result = await execa(config.dockerComposeBinary, args, {
      cwd: resolve(config.projectRoot, project),
    });

    if (!result.stdout.trim()) return [];

    // docker compose ps --format json:
    // v2.30+: outputs a JSON array  [{...}, {...}]
    // older:  outputs one JSON object per line
    const raw = result.stdout.trim();
    let objects: Record<string, string>[];

    if (raw.startsWith('[')) {
      objects = JSON.parse(raw) as Record<string, string>[];
    } else {
      objects = raw
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line) as Record<string, string>);
    }

    const containers: ContainerInfo[] = objects.map((obj) => ({
      name: obj.Name ?? obj.Names ?? '',
      status: obj.Status ?? '',
      state: (obj.State ?? '').toLowerCase(),
      ports: obj.Ports ?? '',
      image: obj.Image ?? '',
    }));

    return containers;
  } catch {
    return [];
  }
}

export function phaseFromContainers(containers: ContainerInfo[]): string {
  if (containers.length === 0) return 'not_installed';

  const allRunning = containers.every((c) => c.state === 'running');
  const allExited = containers.every((c) => c.state === 'exited');
  const anyFailed = containers.some((c) => c.state === 'dead' || c.state === 'restarting');

  if (anyFailed) return 'failed';
  if (allExited) return 'paused';
  if (allRunning) return 'deployed';
  return 'deploying';
}

export async function getServicePhase(serviceId: ServiceId): Promise<string> {
  const containers = await dockerPs(serviceId);
  return phaseFromContainers(containers);
}
