import type { ServiceId } from './services.js';

export type DeploymentPhase =
  | 'not_installed'
  | 'pending'
  | 'deploying'
  | 'deployed'
  | 'waiting_ready'
  | 'healthy'
  | 'paused'
  | 'failed'
  | 'uninstalling';

export interface DeploymentStatus {
  serviceId: ServiceId;
  phase: DeploymentPhase;
  containerCount: number;
  runningContainers: number;
  lastStarted: string | null;
  error: string | null;
}

export interface DeploymentEvent {
  type: 'phase_change' | 'log' | 'error' | 'complete' | 'health_check';
  serviceId: ServiceId;
  phase?: DeploymentPhase;
  message: string;
  timestamp: string;
  healthStep?: string;
}

export interface DeployAllRequest {
  serviceIds: ServiceId[];
  dryRun: boolean;
}

export interface DeployAllProgress {
  currentService: ServiceId | null;
  completedServices: ServiceId[];
  failedServices: ServiceId[];
  pendingServices: ServiceId[];
  events: DeploymentEvent[];
}
