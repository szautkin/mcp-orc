export type ServiceTier = 'core' | 'recommended';

export const SERVICE_IDS = [
  'qdrant',
  'mcp-rag-embedder',
  'mcp-rag-api',
  'mcp-server',
  'mcp-client',
] as const;

export type ServiceId = (typeof SERVICE_IDS)[number];

export type ComposeSource =
  | { type: 'compose'; project: string; service: string }
  | { type: 'standalone'; image: string };

export interface ServiceDefinition {
  id: ServiceId;
  name: string;
  description: string;
  dependencies: ServiceId[];
  port: number | null;
  healthEndpoint: string | null;
  composeSource: ComposeSource;
  tier: ServiceTier;
  envFile: string | null;
}
