import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, RotateCcw, Square, Server, Lock } from 'lucide-react';
import type { ServiceWithStatus, ServiceId, DeploymentPhase } from '@star-ai/shared';
import { getUnmetDependencies } from '@star-ai/shared';
import { StatusBadge } from './StatusBadge';
import { useDeploy, usePause, useResume, useUninstall } from '@/hooks/use-services';
import { toast } from 'sonner';

interface ServiceCardProps {
  service: ServiceWithStatus;
  allServices: ServiceWithStatus[];
}

export function ServiceCard({ service, allServices }: ServiceCardProps) {
  const navigate = useNavigate();
  const deploy = useDeploy(service.id);
  const pause = usePause(service.id);
  const resume = useResume(service.id);
  const uninstall = useUninstall(service.id);

  const phase = service.status.phase;
  const isRunning = phase === 'deployed' || phase === 'healthy' || phase === 'waiting_ready';
  const isPaused = phase === 'paused';

  const phaseMap = useMemo(
    () => new Map<ServiceId, DeploymentPhase>(allServices.map((s) => [s.id, s.status.phase])),
    [allServices],
  );

  const unmetDeps = useMemo(
    () => getUnmetDependencies(service.id, phaseMap),
    [service.id, phaseMap],
  );

  const isBlocked = unmetDeps.length > 0;

  return (
    <div
      className="bg-white border border-gray-200 rounded-lg p-4 hover:border-brand-indigo hover:shadow-sm transition-all cursor-pointer"
      onClick={() => void navigate(`/services/${service.id}`)}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-brand-indigo" />
          <h3 className="font-medium text-sm">{service.name}</h3>
        </div>
        <StatusBadge phase={phase} />
      </div>

      <p className="text-xs text-brand-slate mb-3 line-clamp-2">{service.description}</p>

      <div className="flex items-center justify-between text-xs text-brand-slate">
        <span>
          {service.status.containerCount > 0
            ? `${service.status.runningContainers}/${service.status.containerCount} containers`
            : 'No containers'}
        </span>
        {service.port && <span>:{service.port}</span>}
      </div>

      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-3">
        {!isRunning && !isPaused && (
          <button
            className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
              isBlocked
                ? 'text-gray-400 cursor-not-allowed'
                : 'text-brand-indigo hover:text-brand-indigo-dark'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              if (isBlocked) return;
              deploy.mutate(false, {
                onSuccess: () => toast.success(`${service.name} deployed`),
                onError: (err) => toast.error(`Deploy failed: ${err.message}`),
              });
            }}
            disabled={deploy.isPending || isBlocked}
          >
            {isBlocked ? <Lock className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {deploy.isPending ? 'Deploying...' : 'Deploy'}
          </button>
        )}

        {isRunning && (
          <button
            className="flex items-center gap-1.5 text-xs font-medium text-brand-amber hover:text-amber-600 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              pause.mutate(undefined, {
                onSuccess: () => toast.success(`${service.name} paused`),
                onError: (err) => toast.error(`Pause failed: ${err.message}`),
              });
            }}
            disabled={pause.isPending}
          >
            <Pause className="w-3 h-3" />
            Pause
          </button>
        )}

        {isPaused && (
          <button
            className="flex items-center gap-1.5 text-xs font-medium text-brand-emerald hover:text-emerald-700 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              resume.mutate(undefined, {
                onSuccess: () => toast.success(`${service.name} resumed`),
                onError: (err) => toast.error(`Resume failed: ${err.message}`),
              });
            }}
            disabled={resume.isPending}
          >
            <RotateCcw className="w-3 h-3" />
            Resume
          </button>
        )}

        {(isRunning || isPaused) && (
          <button
            className="flex items-center gap-1.5 text-xs font-medium text-brand-red hover:text-red-700 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              uninstall.mutate(undefined, {
                onSuccess: () => toast.success(`${service.name} stopped`),
                onError: (err) => toast.error(`Stop failed: ${err.message}`),
              });
            }}
            disabled={uninstall.isPending}
          >
            <Square className="w-3 h-3" />
            Stop
          </button>
        )}
      </div>
    </div>
  );
}
