import type { DeploymentStatus } from './deployment.js';
import type { ServiceDefinition } from './services.js';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ServiceWithStatus extends ServiceDefinition {
  status: DeploymentStatus;
}

export interface DeployRequest {
  dryRun?: boolean;
}

export interface ConfigUpdateRequest {
  config: Record<string, string>;
}

export interface PreflightCheck {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'fail';
  message: string;
}

export interface PreflightResult {
  ready: boolean;
  checks: PreflightCheck[];
}

export interface ContainerInfo {
  name: string;
  status: string;
  state: string;
  ports: string;
  image: string;
}
