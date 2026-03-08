import { describe, it, expect } from 'vitest';
import { phaseFromContainers } from '../services/docker.service.js';
import type { ContainerInfo } from '@star-ai/shared';

function container(state: string): ContainerInfo {
  return { name: 'test', status: '', state, ports: '', image: '' };
}

describe('phaseFromContainers', () => {
  it('returns not_installed when no containers', () => {
    expect(phaseFromContainers([])).toBe('not_installed');
  });

  it('returns deployed when all running', () => {
    expect(phaseFromContainers([container('running')])).toBe('deployed');
  });

  it('returns paused when all exited', () => {
    expect(phaseFromContainers([container('exited')])).toBe('paused');
  });

  it('returns failed when any dead', () => {
    expect(phaseFromContainers([container('running'), container('dead')])).toBe('failed');
  });

  it('returns failed when any restarting', () => {
    expect(phaseFromContainers([container('restarting')])).toBe('failed');
  });

  it('returns deploying for mixed states', () => {
    expect(phaseFromContainers([container('running'), container('created')])).toBe('deploying');
  });
});
