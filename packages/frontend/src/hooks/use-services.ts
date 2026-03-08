import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ServiceId } from '@star-ai/shared';
import { api } from '@/lib/api';
import { useServicePhaseStore } from '@/stores/service-phase-store';

export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: api.getServices,
    refetchInterval: 10_000,
  });
}

export function useService(id: string) {
  return useQuery({
    queryKey: ['services', id],
    queryFn: () => api.getService(id),
  });
}

export function useDeploy(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dryRun?: boolean) => api.deploy(id, dryRun),
    onMutate: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'deploying');
    },
    onSuccess: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'deployed');
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearOverride(id as ServiceId);
    },
  });
}

export function useUninstall(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.uninstall(id),
    onMutate: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'uninstalling');
    },
    onSuccess: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'not_installed');
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearOverride(id as ServiceId);
    },
  });
}

export function usePause(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.pause(id),
    onMutate: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'paused');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearOverride(id as ServiceId);
    },
  });
}

export function useResume(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.resume(id),
    onMutate: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'deploying');
    },
    onSuccess: () => {
      useServicePhaseStore.getState().setOptimistic(id as ServiceId, 'deployed');
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearOverride(id as ServiceId);
    },
  });
}

export function useStopAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (serviceIds: string[]) => api.stopAll(serviceIds),
    onMutate: (serviceIds) => {
      useServicePhaseStore.getState().setBulkOptimistic(serviceIds as ServiceId[], 'uninstalling');
    },
    onSuccess: (_data, serviceIds) => {
      useServicePhaseStore.getState().setBulkOptimistic(serviceIds as ServiceId[], 'not_installed');
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearAll();
    },
  });
}

export function usePauseAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (serviceIds: string[]) => api.pauseAll(serviceIds),
    onMutate: (serviceIds) => {
      useServicePhaseStore.getState().setBulkOptimistic(serviceIds as ServiceId[], 'paused');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearAll();
    },
  });
}

export function useResumeAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (serviceIds: string[]) => api.resumeAll(serviceIds),
    onMutate: (serviceIds) => {
      useServicePhaseStore.getState().setBulkOptimistic(serviceIds as ServiceId[], 'deploying');
    },
    onSuccess: (_data, serviceIds) => {
      useServicePhaseStore.getState().setBulkOptimistic(serviceIds as ServiceId[], 'deployed');
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: () => {
      useServicePhaseStore.getState().clearAll();
    },
  });
}
