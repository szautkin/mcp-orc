import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, Square, RotateCcw, Loader2 } from 'lucide-react';
import { TIER_ORDER, TIER_LABELS, getServicesByTier } from '@star-ai/shared';
import type { DeploymentPhase } from '@star-ai/shared';
import { useStopAll, usePauseAll, useResumeAll } from '@/hooks/use-services';
import { useServicesLive } from '@/hooks/use-services-live';
import { DependencyGraph } from '@/components/graph/DependencyGraph';
import { ServiceCard } from '@/components/service/ServiceCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { toast } from 'sonner';

const servicesByTier = getServicesByTier();

export function DashboardPage() {
  const navigate = useNavigate();
  const { data: services, isLoading, error } = useServicesLive();
  const stopAll = useStopAll();
  const pauseAll = usePauseAll();
  const resumeAll = useResumeAll();
  const [confirmAction, setConfirmAction] = useState<'pause' | 'stop' | null>(null);

  const anyBusy = stopAll.isPending || pauseAll.isPending || resumeAll.isPending;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-brand-indigo" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-brand-red font-medium">Failed to load services</p>
          <p className="text-sm text-brand-slate mt-1">{error.message}</p>
        </div>
      </div>
    );
  }

  const svcList = services ?? [];
  const svcMap = new Map(svcList.map((s) => [s.id, s]));

  const RUNNING: ReadonlySet<DeploymentPhase> = new Set(['deployed', 'healthy', 'waiting_ready']);
  const deployedIds = svcList.filter((s) => s.status.phase !== 'not_installed').map((s) => s.id);
  const runnableIds = svcList.filter((s) => RUNNING.has(s.status.phase)).map((s) => s.id);
  const pausedIds = svcList.filter((s) => s.status.phase === 'paused').map((s) => s.id);

  return (
    <div className="h-full flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Platform Overview</h2>

        <div className="flex items-center gap-2">
          <button
            className="flex items-center gap-1.5 bg-brand-indigo text-white px-3 py-1.5 rounded-md text-sm font-medium hover:bg-brand-indigo-dark transition-colors disabled:opacity-50"
            onClick={() => void navigate('/deploy')}
          >
            <Play className="w-4 h-4" />
            Deploy All
          </button>

          <button
            className="flex items-center gap-1.5 border border-brand-amber text-brand-amber px-3 py-1.5 rounded-md text-sm font-medium hover:bg-amber-50 transition-colors disabled:opacity-50"
            disabled={anyBusy || runnableIds.length === 0}
            onClick={() => setConfirmAction('pause')}
          >
            {pauseAll.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Pause className="w-4 h-4" />
            )}
            Pause All
          </button>

          <button
            className="flex items-center gap-1.5 border border-brand-emerald text-brand-emerald px-3 py-1.5 rounded-md text-sm font-medium hover:bg-emerald-50 transition-colors disabled:opacity-50"
            disabled={anyBusy || pausedIds.length === 0}
            onClick={() =>
              resumeAll.mutate(pausedIds, {
                onSuccess: () => toast.success('All services resumed'),
                onError: (err) => toast.error(`Resume failed: ${err.message}`),
              })
            }
          >
            {resumeAll.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            Resume All
          </button>

          <button
            className="flex items-center gap-1.5 border border-brand-red text-brand-red px-3 py-1.5 rounded-md text-sm font-medium hover:bg-red-50 transition-colors disabled:opacity-50"
            disabled={anyBusy || deployedIds.length === 0}
            onClick={() => setConfirmAction('stop')}
          >
            {stopAll.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Square className="w-4 h-4" />
            )}
            Stop All
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-5 gap-6 min-h-0">
        <div className="col-span-3 min-h-[400px]">
          <DependencyGraph services={svcList} />
        </div>

        <div className="col-span-2 overflow-auto space-y-4">
          {TIER_ORDER.map((tier) => {
            const ids = servicesByTier[tier];
            if (ids.length === 0) return null;
            return (
              <div key={tier}>
                <p className="text-xs font-semibold text-brand-slate uppercase tracking-wider mb-2">
                  {TIER_LABELS[tier]}
                </p>
                <div className="grid grid-cols-1 gap-3">
                  {ids.map((id) => {
                    const svc = svcMap.get(id);
                    if (!svc) return null;
                    return <ServiceCard key={id} service={svc} allServices={svcList} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmDialog
        open={confirmAction === 'pause'}
        variant="warning"
        title="Pause all services"
        description="This will stop all containers. You can resume them later."
        confirmLabel="Pause All"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          pauseAll.mutate(runnableIds, {
            onSuccess: () => toast.success('All services paused'),
            onError: (err) => toast.error(`Pause failed: ${err.message}`),
          });
        }}
      />

      <ConfirmDialog
        open={confirmAction === 'stop'}
        variant="danger"
        title="Stop all services"
        description="This will remove all containers. Data volumes will be preserved."
        confirmLabel="Stop All"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          stopAll.mutate(deployedIds, {
            onSuccess: () => toast.success('All services stopped'),
            onError: (err) => toast.error(`Stop failed: ${err.message}`),
          });
        }}
      />
    </div>
  );
}
