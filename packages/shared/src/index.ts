// Types
export type { ServiceId, ServiceDefinition, ServiceTier, ComposeSource } from './types/services.js';
export { SERVICE_IDS } from './types/services.js';

export type {
  DeploymentPhase,
  DeploymentStatus,
  DeploymentEvent,
  DeployAllRequest,
  DeployAllProgress,
} from './types/deployment.js';

export type {
  ApiResponse,
  ServiceWithStatus,
  DeployRequest,
  ConfigUpdateRequest,
  PreflightCheck,
  PreflightResult,
  ContainerInfo,
} from './types/api.js';

// Constants
export {
  SERVICE_CATALOG,
  TIER_ORDER,
  TIER_LABELS,
  DEPLOYMENT_PROFILES,
  getServicesByTier,
  getDeploymentOrder,
  getUnmetDependencies,
} from './constants/catalog.js';
export type { DeploymentProfileId, DeploymentProfile } from './constants/catalog.js';

export { BRAND_COLORS, PHASE_COLORS, PHASE_LABELS, TIER_COLORS } from './constants/colors.js';

// Validation
export {
  deployRequestSchema,
  deployAllRequestSchema,
  configUpdateSchema,
} from './validation/schemas.js';
