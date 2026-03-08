import type { DeploymentPhase } from '../types/deployment.js';
import type { ServiceTier } from '../types/services.js';

export const BRAND_COLORS = {
  indigo: '#4f46e5',
  indigoDark: '#3730a3',
  violet: '#7c3aed',
  emerald: '#059669',
  amber: '#d97706',
  red: '#dc2626',
  slate: '#64748b',
  sky: '#e0f2fe',
} as const;

export const PHASE_COLORS: Record<DeploymentPhase, string> = {
  not_installed: BRAND_COLORS.slate,
  pending: BRAND_COLORS.slate,
  deploying: BRAND_COLORS.amber,
  deployed: BRAND_COLORS.emerald,
  waiting_ready: BRAND_COLORS.amber,
  healthy: BRAND_COLORS.emerald,
  paused: BRAND_COLORS.indigo,
  failed: BRAND_COLORS.red,
  uninstalling: BRAND_COLORS.amber,
};

export const PHASE_LABELS: Record<DeploymentPhase, string> = {
  not_installed: 'Not Installed',
  pending: 'Pending',
  deploying: 'Deploying',
  deployed: 'Deployed',
  waiting_ready: 'Waiting Ready',
  healthy: 'Healthy',
  paused: 'Paused',
  failed: 'Failed',
  uninstalling: 'Uninstalling',
};

export const TIER_COLORS: Record<ServiceTier, string> = {
  core: BRAND_COLORS.indigo,
  recommended: BRAND_COLORS.emerald,
};
