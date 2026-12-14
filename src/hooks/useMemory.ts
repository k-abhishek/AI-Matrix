import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { memoryApi } from '../api/memory';
import { useUserStore } from '../store/userStore';
import type {
  CreateMemoryImportPayload,
  MemoryImportJobStatus,
  MemoryPreviewParams,
  ToggleAdaptiveLearningPayload,
  UpdateCandidatePayload,
  UpdatePersonaPayload,
} from '../types';

export const ACTIVE_IMPORT_STATUSES = new Set<MemoryImportJobStatus>([
  'PENDING',
  'PROCESSING',
  'SCANNING',
  'PARSING',
  'QUEUED',
  'RUNNING',
]);

export function isImportJobActive(status?: MemoryImportJobStatus | null): boolean {
  if (!status) return false;
  return ACTIVE_IMPORT_STATUSES.has(String(status).toUpperCase());
}

export const memoryKeys = {
  all: ['memory'] as const,
  providers: ['memory', 'imports', 'providers'] as const,
  imports: ['memory', 'imports', 'list'] as const,
  importJob: (importJobId: string) => ['memory', 'imports', 'job', importJobId] as const,
  importPreview: (importJobId: string, params?: MemoryPreviewParams) =>
    ['memory', 'imports', 'preview', importJobId, params ?? {}] as const,
  persona: ['memory', 'persona'] as const,
};

export function useMemoryImportProviders() {
  return useQuery({
    queryKey: memoryKeys.providers,
    queryFn: () => memoryApi.getImportProviders(),
    staleTime: 5 * 60_000,
  });
}

export function useMemoryImports(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: memoryKeys.imports,
    queryFn: () => memoryApi.listImports(),
    enabled: options?.enabled ?? true,
    refetchInterval: (query) => {
      const jobs = query.state.data;
      if (Array.isArray(jobs) && jobs.some((job) => isImportJobActive(job.status))) {
        return 3_000;
      }
      return false;
    },
    staleTime: 10_000,
  });
}

export function useMemoryImportJob(importJobId: string | null) {
  return useQuery({
    queryKey: memoryKeys.importJob(importJobId ?? ''),
    queryFn: () => memoryApi.getImportJob(importJobId!),
    enabled: Boolean(importJobId),
    refetchInterval: (query) => {
      const job = query.state.data;
      return isImportJobActive(job?.status) ? 2_500 : false;
    },
    staleTime: 5_000,
  });
}

export function useMemoryImportPreview(
  importJobId: string | null,
  params?: MemoryPreviewParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: memoryKeys.importPreview(importJobId ?? '', params),
    queryFn: () => memoryApi.getImportPreview(importJobId!, params),
    enabled: Boolean(importJobId) && (options?.enabled ?? true),
    staleTime: 10_000,
  });
}

export function useCreateMemoryImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMemoryImportPayload) => memoryApi.createImport(payload),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: memoryKeys.imports });
      if (job?.importJobId) {
        queryClient.setQueryData(memoryKeys.importJob(job.importJobId), job);
      }
    },
  });
}

export function useCancelMemoryImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (importJobId: string) => memoryApi.cancelImport(importJobId),
    onSuccess: (job, importJobId) => {
      queryClient.invalidateQueries({ queryKey: memoryKeys.imports });
      queryClient.setQueryData(memoryKeys.importJob(importJobId), job);
    },
  });
}

export function useDeleteMemoryImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (importJobId: string) => memoryApi.deleteImport(importJobId),
    onSuccess: (_res, importJobId) => {
      queryClient.invalidateQueries({ queryKey: memoryKeys.imports });
      queryClient.removeQueries({ queryKey: memoryKeys.importJob(importJobId) });
      queryClient.removeQueries({ queryKey: ['memory', 'imports', 'preview', importJobId] });
    },
  });
}

export function useUpdateImportCandidate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      importJobId,
      importId,
      payload,
    }: {
      importJobId: string;
      importId: string;
      payload: UpdateCandidatePayload;
    }) => memoryApi.updateCandidate(importJobId, importId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['memory', 'imports', 'preview', variables.importJobId],
      });
      queryClient.invalidateQueries({
        queryKey: memoryKeys.importJob(variables.importJobId),
      });
      queryClient.invalidateQueries({ queryKey: memoryKeys.imports });
    },
  });
}

export function useApproveAllSafeCandidates() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (importJobId: string) => memoryApi.approveAllSafe(importJobId),
    onSuccess: (_data, importJobId) => {
      queryClient.invalidateQueries({
        queryKey: ['memory', 'imports', 'preview', importJobId],
      });
      queryClient.invalidateQueries({
        queryKey: memoryKeys.importJob(importJobId),
      });
      queryClient.invalidateQueries({ queryKey: memoryKeys.imports });
      queryClient.invalidateQueries({ queryKey: memoryKeys.persona });
    },
  });
}

export function useMemoryPersona() {
  return useQuery({
    queryKey: memoryKeys.persona,
    queryFn: async () => {
      const persona = await memoryApi.getPersona();
      useUserStore.getState().setPersona(persona);
      return persona;
    },
    staleTime: 30_000,
  });
}

export function useUpdateMemoryPersona() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdatePersonaPayload) => memoryApi.updatePersona(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(memoryKeys.persona, updated);
      useUserStore.getState().setPersona(updated);
    },
  });
}

export function useToggleAdaptiveLearning() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ToggleAdaptiveLearningPayload) =>
      memoryApi.toggleAdaptiveLearning(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(memoryKeys.persona, updated);
      useUserStore.getState().setPersona(updated);
    },
  });
}

export function useResetMemoryPersona() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => memoryApi.resetPersona(),
    onSuccess: (resetData) => {
      queryClient.setQueryData(memoryKeys.persona, resetData);
      useUserStore.getState().setPersona(resetData);
    },
  });
}
