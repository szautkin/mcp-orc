import type { ServiceDefinition, ServiceId, ServiceTier } from '../types/services.js';
import type { DeploymentPhase } from '../types/deployment.js';

export const TIER_ORDER: ServiceTier[] = ['core', 'recommended'];

export const TIER_LABELS: Record<ServiceTier, string> = {
  core: 'Core Infrastructure',
  recommended: 'Recommended Services',
};

export const SERVICE_CATALOG: Record<ServiceId, ServiceDefinition> = {
  qdrant: {
    id: 'qdrant',
    name: 'Qdrant',
    description: 'Vector database for semantic search embeddings',
    dependencies: [],
    port: 6333,
    healthEndpoint: null,
    composeSource: { type: 'compose', project: 'mcp-rag', service: 'qdrant' },
    tier: 'core',
    envFile: null,
  },
  'mcp-rag-embedder': {
    id: 'mcp-rag-embedder',
    name: 'RAG Embedder',
    description: 'Python service for document processing and embedding generation',
    dependencies: ['qdrant'],
    port: null,
    healthEndpoint: null,
    composeSource: { type: 'compose', project: 'mcp-rag', service: 'embedder' },
    tier: 'core',
    envFile: 'mcp-rag/.env',
  },
  'mcp-rag-api': {
    id: 'mcp-rag-api',
    name: 'RAG API',
    description: 'Node.js API for semantic search over embedded documents',
    dependencies: ['qdrant'],
    port: 3002,
    healthEndpoint: '/health',
    composeSource: { type: 'compose', project: 'mcp-rag', service: 'api' },
    tier: 'core',
    envFile: 'mcp-rag/.env',
  },
  'mcp-server': {
    id: 'mcp-server',
    name: 'MCP Server',
    description: 'MCP protocol server with ADQL queries and astronomical data tools',
    dependencies: ['mcp-rag-api'],
    port: 4000,
    healthEndpoint: '/health',
    composeSource: { type: 'compose', project: 'mcp-server', service: 'mcp-server' },
    tier: 'core',
    envFile: 'mcp-server/.env',
  },
  'mcp-client': {
    id: 'mcp-client',
    name: 'MCP Client',
    description: 'REST API bridge connecting AI models to MCP tools',
    dependencies: ['mcp-server'],
    port: 4040,
    healthEndpoint: '/health/live',
    composeSource: { type: 'compose', project: 'mcp-client', service: 'mcp-client' },
    tier: 'recommended',
    envFile: 'mcp-client/.env',
  },
};

export type DeploymentProfileId = 'full' | 'core' | 'minimal';

export interface DeploymentProfile {
  id: DeploymentProfileId;
  name: string;
  description: string;
  serviceIds: ServiceId[];
}

export const DEPLOYMENT_PROFILES: DeploymentProfile[] = [
  {
    id: 'full',
    name: 'Full Stack',
    description: 'All services: Qdrant + RAG + MCP Server + MCP Client',
    serviceIds: ['qdrant', 'mcp-rag-embedder', 'mcp-rag-api', 'mcp-server', 'mcp-client'],
  },
  {
    id: 'core',
    name: 'Core',
    description: 'Core infrastructure: Qdrant + RAG + MCP Server (no client)',
    serviceIds: ['qdrant', 'mcp-rag-embedder', 'mcp-rag-api', 'mcp-server'],
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'RAG stack only: Qdrant + RAG API + Embedder',
    serviceIds: ['qdrant', 'mcp-rag-embedder', 'mcp-rag-api'],
  },
];

/**
 * Groups all services from the catalog by their tier.
 */
export function getServicesByTier(): Record<ServiceTier, ServiceId[]> {
  const result: Record<ServiceTier, ServiceId[]> = {
    core: [],
    recommended: [],
  };

  for (const def of Object.values(SERVICE_CATALOG)) {
    result[def.tier].push(def.id);
  }

  return result;
}

/**
 * Returns services in valid deployment order using topological sort (Kahn's algorithm).
 * @param selectedIds - Subset of services to order. Defaults to all services.
 * @returns ServiceId array in deployment order.
 * @throws If a dependency cycle is detected.
 */
export function getDeploymentOrder(selectedIds?: ServiceId[]): ServiceId[] {
  const ids = selectedIds ?? (Object.keys(SERVICE_CATALOG) as ServiceId[]);
  const selected = new Set(ids);

  const inDegree = new Map<ServiceId, number>();
  const adjacency = new Map<ServiceId, ServiceId[]>();

  for (const id of ids) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  for (const id of ids) {
    const service = SERVICE_CATALOG[id];
    for (const dep of service.dependencies) {
      if (selected.has(dep)) {
        adjacency.get(dep)!.push(id);
        inDegree.set(id, (inDegree.get(id) ?? 0) + 1);
      }
    }
  }

  const queue: ServiceId[] = [];
  for (const [id, degree] of inDegree) {
    if (degree === 0) queue.push(id);
  }

  const order: ServiceId[] = [];
  while (queue.length > 0) {
    queue.sort();
    const current = queue.shift()!;
    order.push(current);

    for (const neighbor of adjacency.get(current) ?? []) {
      const newDegree = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) queue.push(neighbor);
    }
  }

  if (order.length !== ids.length) {
    throw new Error('Cycle detected in service dependency graph');
  }

  return order;
}

const RUNNING_PHASES: ReadonlySet<DeploymentPhase> = new Set([
  'deployed',
  'healthy',
  'waiting_ready',
]);

/**
 * Returns the list of dependencies for `serviceId` that are NOT in a running phase.
 */
export function getUnmetDependencies(
  serviceId: ServiceId,
  phaseMap: ReadonlyMap<ServiceId, DeploymentPhase>,
): { id: ServiceId; name: string }[] {
  const def = SERVICE_CATALOG[serviceId];
  if (!def) return [];

  return def.dependencies
    .filter((depId) => {
      const phase = phaseMap.get(depId);
      return !phase || !RUNNING_PHASES.has(phase);
    })
    .map((depId) => ({ id: depId, name: SERVICE_CATALOG[depId].name }));
}
