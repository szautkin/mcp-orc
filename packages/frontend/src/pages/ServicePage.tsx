import { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  Trash2,
  Loader2,
  Activity,
  Terminal,
  Lock,
  ExternalLink,
} from 'lucide-react';
import type { ServiceId, DeploymentPhase } from '@star-ai/shared';
import { SERVICE_CATALOG, SERVICE_IDS, getUnmetDependencies } from '@star-ai/shared';
import { useDeploy, useUninstall, usePause, useResume } from '@/hooks/use-services';
import { useServiceLive, useServicesLive } from '@/hooks/use-services-live';
import { StatusBadge } from '@/components/service/StatusBadge';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type TabId = 'status' | 'logs';

export function ServicePage() {
  const { id } = useParams<{ id: string }>();
  const serviceId = id as ServiceId;

  const [activeTab, setActiveTab] = useState<TabId>('status');
  const [logs, setLogs] = useState('');
  const [logsLoading, setLogsLoading] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);

  const { data: service, isLoading } = useServiceLive(serviceId);
  const { data: allServices } = useServicesLive();
  const deploy = useDeploy(serviceId);
  const uninstall = useUninstall(serviceId);
  const pause = usePause(serviceId);
  const resume = useResume(serviceId);

  const unmetDeps = useMemo(() => {
    if (!allServices) return [];
    const phaseMap = new Map<ServiceId, DeploymentPhase>(
      allServices.map((s) => [s.id, s.status.phase]),
    );
    return getUnmetDependencies(serviceId, phaseMap);
  }, [serviceId, allServices]);

  useEffect(() => {
    if (activeTab === 'logs') {
      setLogsLoading(true);
      api
        .getLogs(serviceId, 200)
        .then(({ logs: l }) => {
          setLogs(l);
          setLogsLoading(false);
          if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
        })
        .catch(() => setLogsLoading(false));
    }
  }, [activeTab, serviceId]);

  if (!SERVICE_IDS.includes(serviceId)) {
    return <div className="text-brand-red">Unknown service: {id}</div>;
  }

  const def = SERVICE_CATALOG[serviceId];
  const anyBusy = deploy.isPending || uninstall.isPending || pause.isPending || resume.isPending;
  const isBlocked = unmetDeps.length > 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-brand-indigo" />
      </div>
    );
  }

  const tabs: { id: TabId; label: string; icon: typeof Activity }[] = [
    { id: 'status', label: 'Status', icon: Activity },
    { id: 'logs', label: 'Logs', icon: Terminal },
  ];

  return (
    <div className="space-y-6">
      {/* Dependency warning */}
      {isBlocked && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-300 rounded-md p-3 text-sm text-amber-800">
          <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>
            Cannot deploy — requires:{' '}
            {unmetDeps.map((dep, i) => (
              <span key={dep.id}>
                {i > 0 && ', '}
                <Link
                  to={`/services/${dep.id}`}
                  className="font-medium underline hover:text-amber-900"
                >
                  {dep.name}
                </Link>
              </span>
            ))}{' '}
            (not yet deployed)
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-gray-900">{def.name}</h2>
            {service && <StatusBadge phase={service.status.phase} />}
          </div>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-sm text-brand-slate">{def.description}</p>
            {def.port &&
              service &&
              (service.status.phase === 'deployed' || service.status.phase === 'healthy') && (
                <a
                  href={`http://localhost:${def.port}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-medium text-brand-indigo hover:text-brand-indigo-dark transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open :{def.port}
                </a>
              )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors disabled:opacity-50',
              isBlocked
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-brand-indigo text-white hover:bg-brand-indigo-dark',
            )}
            onClick={() =>
              deploy.mutate(false, {
                onSuccess: () => toast.success(`${def.name} deployed`),
                onError: (err) => toast.error(`Deploy failed: ${err.message}`),
              })
            }
            disabled={anyBusy || isBlocked}
          >
            {deploy.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isBlocked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            Deploy
          </button>

          <button
            className="flex items-center gap-1.5 border border-brand-amber text-brand-amber px-3 py-1.5 rounded-md text-sm font-medium hover:bg-amber-50 transition-colors disabled:opacity-50"
            onClick={() =>
              pause.mutate(undefined, {
                onSuccess: () => toast.success(`${def.name} paused`),
                onError: (err) => toast.error(`Pause failed: ${err.message}`),
              })
            }
            disabled={anyBusy}
          >
            {pause.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Pause className="w-3.5 h-3.5" />
            )}
            Pause
          </button>

          <button
            className="flex items-center gap-1.5 border border-brand-emerald text-brand-emerald px-3 py-1.5 rounded-md text-sm font-medium hover:bg-emerald-50 transition-colors disabled:opacity-50"
            onClick={() =>
              resume.mutate(undefined, {
                onSuccess: () => toast.success(`${def.name} resumed`),
                onError: (err) => toast.error(`Resume failed: ${err.message}`),
              })
            }
            disabled={anyBusy}
          >
            {resume.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            Resume
          </button>

          <button
            className="flex items-center gap-1.5 border border-brand-red text-brand-red px-3 py-1.5 rounded-md text-sm font-medium hover:bg-red-50 transition-colors disabled:opacity-50"
            onClick={() =>
              uninstall.mutate(undefined, {
                onSuccess: () => toast.success(`${def.name} uninstalled`),
                onError: (err) => toast.error(`Uninstall failed: ${err.message}`),
              })
            }
            disabled={anyBusy}
          >
            {uninstall.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            Uninstall
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 pb-2 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab.id
                  ? 'border-brand-indigo text-brand-indigo'
                  : 'border-transparent text-brand-slate hover:text-gray-900',
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        {activeTab === 'status' && service && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-md p-3">
                <p className="text-xs text-brand-slate">Phase</p>
                <p className="text-sm font-medium mt-1">{service.status.phase}</p>
              </div>
              <div className="bg-gray-50 rounded-md p-3">
                <p className="text-xs text-brand-slate">Containers</p>
                <p className="text-sm font-medium mt-1">
                  {service.status.runningContainers}/{service.status.containerCount} running
                </p>
              </div>
              <div className="bg-gray-50 rounded-md p-3">
                <p className="text-xs text-brand-slate">Port</p>
                <p className="text-sm font-medium mt-1">{service.port ?? 'None'}</p>
              </div>
            </div>
            {service.status.error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <p className="text-sm text-brand-red">{service.status.error}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div>
            {logsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-brand-indigo" />
              </div>
            ) : (
              <pre
                ref={logRef}
                className="bg-gray-900 text-gray-100 font-mono text-xs p-4 rounded-md max-h-[500px] overflow-auto whitespace-pre-wrap"
              >
                {logs || 'No logs available'}
              </pre>
            )}
            <button
              className="mt-3 text-xs text-brand-indigo hover:text-brand-indigo-dark font-medium"
              onClick={() => {
                setLogsLoading(true);
                api
                  .getLogs(serviceId, 200)
                  .then(({ logs: l }) => {
                    setLogs(l);
                    setLogsLoading(false);
                  })
                  .catch(() => setLogsLoading(false));
              }}
            >
              Refresh logs
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
