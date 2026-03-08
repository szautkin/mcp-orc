import { z } from 'zod';

export const deployRequestSchema = z.object({
  dryRun: z.boolean().optional().default(false),
});

export const deployAllRequestSchema = z.object({
  serviceIds: z.array(z.string()).min(1),
  dryRun: z.boolean().optional().default(false),
});

export const configUpdateSchema = z.object({
  config: z.record(z.string()),
});
