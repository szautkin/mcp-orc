import { describe, it, expect } from 'vitest';
import {
  SERVICE_CATALOG,
  SERVICE_IDS,
  getDeploymentOrder,
  getUnmetDependencies,
  getServicesByTier,
  DEPLOYMENT_PROFILES,
} from '../index.js';

describe('SERVICE_CATALOG', () => {
  it('has entries for every SERVICE_ID', () => {
    for (const id of SERVICE_IDS) {
      expect(SERVICE_CATALOG[id]).toBeDefined();
      expect(SERVICE_CATALOG[id].id).toBe(id);
    }
  });

  it('all dependencies reference valid service IDs', () => {
    for (const id of SERVICE_IDS) {
      for (const dep of SERVICE_CATALOG[id].dependencies) {
        expect(SERVICE_IDS).toContain(dep);
      }
    }
  });
});

describe('getDeploymentOrder', () => {
  it('returns all services when called without args', () => {
    const order = getDeploymentOrder();
    expect(order).toHaveLength(SERVICE_IDS.length);
    expect(new Set(order)).toEqual(new Set(SERVICE_IDS));
  });

  it('puts dependencies before dependents', () => {
    const order = getDeploymentOrder();
    for (const id of order) {
      const idx = order.indexOf(id);
      for (const dep of SERVICE_CATALOG[id].dependencies) {
        expect(order.indexOf(dep)).toBeLessThan(idx);
      }
    }
  });

  it('handles a subset of services', () => {
    const order = getDeploymentOrder(['qdrant', 'mcp-rag-api']);
    expect(order[0]).toBe('qdrant');
    expect(order[1]).toBe('mcp-rag-api');
  });

  it('returns empty array for empty input', () => {
    expect(getDeploymentOrder([])).toEqual([]);
  });
});

describe('getUnmetDependencies', () => {
  it('returns empty when all deps are running', () => {
    const phaseMap = new Map(SERVICE_IDS.map((id) => [id, 'deployed' as const]));
    const unmet = getUnmetDependencies('mcp-server', phaseMap);
    expect(unmet).toEqual([]);
  });

  it('returns unmet deps when dependencies are not installed', () => {
    const phaseMap = new Map(SERVICE_IDS.map((id) => [id, 'not_installed' as const]));
    const unmet = getUnmetDependencies('mcp-server', phaseMap);
    expect(unmet.length).toBeGreaterThan(0);
    expect(unmet.some((d) => d.id === 'mcp-rag-api')).toBe(true);
  });
});

describe('getServicesByTier', () => {
  it('groups services into core and recommended', () => {
    const tiers = getServicesByTier();
    expect(tiers.core.length).toBeGreaterThan(0);
    const allIds = [...tiers.core, ...tiers.recommended];
    expect(new Set(allIds)).toEqual(new Set(SERVICE_IDS));
  });
});

describe('DEPLOYMENT_PROFILES', () => {
  it('has at least one profile', () => {
    expect(DEPLOYMENT_PROFILES.length).toBeGreaterThan(0);
  });

  it('all profile service IDs are valid', () => {
    for (const profile of DEPLOYMENT_PROFILES) {
      for (const id of profile.serviceIds) {
        expect(SERVICE_IDS).toContain(id);
      }
    }
  });
});
