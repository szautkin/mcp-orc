import { useState, useMemo } from 'react';
import { Play, Loader2, Lock } from 'lucide-react';
import type { ServiceId, DeploymentProfileId, DeploymentPhase } from '@star-ai/shared';
import {
  SERVICE_CATALOG,
  DEPLOYMENT_PROFILES,
  TIER_ORDER,
  TIER_LABELS,
  getDeploymentOrder,
  getServicesByTier,
} from '@star-ai/shared';
import { useDeployAll } from '@/hooks/use-deploy';
import { useServicesLive } from '@/hooks/use-services-live';
import { DeployProgress } from './DeployProgress';
import { LogStream } from './LogStream';

const RUNNING_PHASES: ReadonlySet<DeploymentPhase> = new Set([
  'deployed',
  'healthy',
  'waiting_ready',
]);

function setsEqual(a: Set<ServiceId>, b: Set<ServiceId>): boolean {
  if (a.size !== b.size) return false;
  for (const v of a) {
    if (!b.has(v)) return false;
  }
  return true;
}

export function DeployWizard() {
  const fullProfile = DEPLOYMENT_PROFILES.find((p) => p.id === 'full')!;
  const [selected, setSelected] = useState<Set<ServiceId>>(new Set(fullProfile.serviceIds));
  const [dryRun, setDryRun] = useState(false);
  const deployAll = useDeployAll();
  const { data: allServices } = useServicesLive();

  const servicesByTier = useMemo(() => getServicesByTier(), []);

  const activeProfile = useMemo((): DeploymentProfileId | 'custom' => {
    for (const profile of DEPLOYMENT_PROFILES) {
      if (setsEqual(selected, new Set(profile.serviceIds))) {
        return profile.id;
      }
    }
    return 'custom';
  }, [selected]);

  const order = getDeploymentOrder([...selected]);

  const externalUnmetDeps = useMemo(() => {
    const phaseMap = new Map<ServiceId, DeploymentPhase>(
      (allServices ?? []).map((s) => [s.id, s.status.phase]),
    );
    const result: { serviceId: ServiceId; depName: string }[] = [];
    for (const id of selected) {
      const deps = SERVICE_CATALOG[id]?.dependencies ?? [];
      for (const depId of deps) {
        if (selected.has(depId)) continue;
        const phase = phaseMap.get(depId);
        if (!phase || !RUNNING_PHASES.has(phase)) {
          result.push({ serviceId: id, depName: SERVICE_CATALOG[depId].name });
        }
      }
    }
    return result;
  }, [selected, allServices]);

  const hasUnmetDeps = externalUnmetDeps.length > 0;
  const missingDepNames = [...new Set(externalUnmetDeps.map((d) => d.depName))];

  const toggle = (id: ServiceId) => {
    const next = new Set(selected);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelected(next);
  };

  const selectProfile = (profileId: DeploymentProfileId) => {
    const profile = DEPLOYMENT_PROFILES.find((p) => p.id === profileId);
    if (profile) setSelected(new Set(profile.serviceIds));
  };

  const handleStart = () => {
    deployAll.mutate({ serviceIds: [...selected], dryRun });
  };

  const isRunning = deployAll.isPending || deployAll.isStreaming;

  return (
    <div className="grid grid-cols-3 gap-6 h-full">
      <div className="space-y-6">
        {/* Profile selector */}
        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Deployment Profile</h3>
          <div className="flex gap-2 flex-wrap">
            {DEPLOYMENT_PROFILES.map((profile) => (
              <button
                key={profile.id}
                disabled={isRunning}
                onClick={() => selectProfile(profile.id)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeProfile === profile.id
                    ? 'bg-brand-indigo text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                } disabled:opacity-50`}
                title={profile.description}
              >
                {profile.name}
              </button>
            ))}
            <span
              className={`px-3 py-1.5 rounded-md text-sm font-medium ${
                activeProfile === 'custom'
                  ? 'bg-brand-amber text-white'
                  : 'bg-gray-50 text-gray-400'
              }`}
            >
              Custom
            </span>
          </div>
        </div>

        {/* Service selection */}
        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Select Services</h3>
          <div className="space-y-4">
            {TIER_ORDER.map((tier) => {
              const ids = servicesByTier[tier];
              if (ids.length === 0) return null;
              return (
                <div key={tier}>
                  <p className="text-xs font-semibold text-brand-slate uppercase tracking-wider mb-2">
                    {TIER_LABELS[tier]}
                  </p>
                  <div className="space-y-1.5 pl-1">
                    {ids.map((id) => {
                      const def = SERVICE_CATALOG[id];
                      return (
                        <label key={id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={selected.has(id)}
                            onChange={() => toggle(id)}
                            disabled={isRunning}
                            className="rounded border-gray-300 text-brand-indigo focus:ring-brand-indigo"
                          />
                          <span>{def.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Options */}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
            disabled={isRunning}
            className="rounded border-gray-300 text-brand-indigo focus:ring-brand-indigo"
          />
          Dry run (simulate only)
        </label>

        {/* Unmet deps warning */}
        {hasUnmetDeps && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-300 rounded-md p-3 text-sm text-amber-800">
            <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>
              Missing dependencies:{' '}
              <span className="font-medium">{missingDepNames.join(', ')}</span>
            </span>
          </div>
        )}

        {/* Start button */}
        <button
          className="w-full flex items-center justify-center gap-2 bg-brand-indigo text-white px-4 py-2.5 rounded-md text-sm font-medium hover:bg-brand-indigo-dark transition-colors disabled:opacity-50"
          onClick={handleStart}
          disabled={isRunning || selected.size === 0 || hasUnmetDeps}
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Deploying...
            </>
          ) : hasUnmetDeps ? (
            <>
              <Lock className="w-4 h-4" />
              Missing Dependencies
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Start Deploy
            </>
          )}
        </button>

        {/* Progress stepper */}
        {(isRunning || deployAll.events.length > 0) && (
          <div className="border-t border-gray-200 pt-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Progress</h3>
            <DeployProgress order={order} events={deployAll.events} />
          </div>
        )}
      </div>

      {/* Log stream */}
      <div className="col-span-2">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Deploy Log</h3>
        <LogStream events={deployAll.events} />
      </div>
    </div>
  );
}
