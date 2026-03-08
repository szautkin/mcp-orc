import type { ServiceId, DeploymentPhase } from '@star-ai/shared';

/**
 * In-memory phase tracker for active operations (deploy, health check, uninstall).
 * While an operation is in progress, this overrides the container-derived phase
 * so that status polling doesn't clobber SSE-driven phases like 'waiting_ready'.
 */
const tracked = new Map<ServiceId, DeploymentPhase>();

export function setTrackedPhase(id: ServiceId, phase: DeploymentPhase): void {
  tracked.set(id, phase);
}

export function clearTrackedPhase(id: ServiceId): void {
  tracked.delete(id);
}

export function getTrackedPhase(id: ServiceId): DeploymentPhase | undefined {
  return tracked.get(id);
}
