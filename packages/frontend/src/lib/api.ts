import type {
  ApiResponse,
  ServiceWithStatus,
  PreflightResult,
  ContainerInfo,
} from '@star-ai/shared';

const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }

  const json = (await res.json()) as ApiResponse<T>;
  if (!json.success) {
    throw new Error(json.error ?? 'Request failed');
  }

  return json.data as T;
}

export const api = {
  getPreflight: () => request<PreflightResult>('/health/preflight'),

  getServices: () => request<ServiceWithStatus[]>('/services'),

  getService: (id: string) => request<ServiceWithStatus>(`/services/${id}`),

  deploy: (id: string, dryRun = false) =>
    request<{ output: string }>(`/services/${id}/deploy`, {
      method: 'POST',
      body: JSON.stringify({ dryRun }),
    }),

  uninstall: (id: string) =>
    request<{ output: string }>(`/services/${id}/uninstall`, { method: 'POST' }),

  pause: (id: string) => request<{ output: string }>(`/services/${id}/pause`, { method: 'POST' }),

  resume: (id: string) => request<{ output: string }>(`/services/${id}/resume`, { method: 'POST' }),

  deployAll: (serviceIds: string[], dryRun = false) =>
    request<unknown>('/deploy-all', {
      method: 'POST',
      body: JSON.stringify({ serviceIds, dryRun }),
    }),

  stopAll: (serviceIds: string[]) =>
    request<unknown>('/stop-all', {
      method: 'POST',
      body: JSON.stringify({ serviceIds, dryRun: false }),
    }),

  pauseAll: (serviceIds: string[]) =>
    request<unknown>('/pause-all', {
      method: 'POST',
      body: JSON.stringify({ serviceIds, dryRun: false }),
    }),

  resumeAll: (serviceIds: string[]) =>
    request<unknown>('/resume-all', {
      method: 'POST',
      body: JSON.stringify({ serviceIds, dryRun: false }),
    }),

  getLogs: (id: string, tail = 100) =>
    request<{ logs: string }>(`/services/${id}/logs?tail=${tail}`),

  getContainers: (id: string) =>
    request<{ containers: ContainerInfo[] }>(`/services/${id}/containers`),
};

export function createSSEStream(
  path: string,
  onMessage: (data: unknown) => void,
): { cleanup: () => void; ready: Promise<void> } {
  const eventSource = new EventSource(`${BASE}${path}`);

  const ready = new Promise<void>((resolve) => {
    eventSource.addEventListener('open', () => resolve(), { once: true });
  });

  eventSource.onmessage = (event) => {
    try {
      const data: unknown = JSON.parse(event.data as string);
      onMessage(data);
    } catch {
      // ignore parse errors
    }
  };

  return { cleanup: () => eventSource.close(), ready };
}
