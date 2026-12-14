import apiClient from './client';
import type {
  ApiResponse,
  ApproveAllSafeResponse,
  CreateMemoryImportPayload,
  MemoryImportCandidate,
  MemoryImportJob,
  MemoryImportProvider,
  MemoryPreviewParams,
  MemoryPreviewResponse,
  ToggleAdaptiveLearningPayload,
  UpdateCandidatePayload,
  UpdatePersonaPayload,
  UserMemoryPersona,
} from '../types';

function unwrap<T>(res: ApiResponse<T> | T): T {
  if (res && typeof res === 'object' && 'data' in res && 'success' in res) {
    return (res as ApiResponse<T>).data as T;
  }
  return res as T;
}

function normalizeJob(raw: MemoryImportJob & { id?: string }): MemoryImportJob {
  return {
    ...raw,
    importJobId: raw.importJobId ?? raw.id ?? '',
    filesScanned: Number(raw.filesScanned ?? 0),
    totalCandidates: Number(raw.totalCandidates ?? 0),
    duplicateCount: Number(raw.duplicateCount ?? 0),
    conflictCount: Number(raw.conflictCount ?? 0),
    rejectedCount: Number(raw.rejectedCount ?? 0),
    importedCount: Number(raw.importedCount ?? 0),
  };
}

export const memoryApi = {
  // 1. Import from Another AI
  getImportProviders: async (): Promise<MemoryImportProvider[]> => {
    const res = await apiClient.get<
      | ApiResponse<MemoryImportProvider[] | { providers: MemoryImportProvider[] }>
      | MemoryImportProvider[]
      | { providers: MemoryImportProvider[] }
    >('/memory/imports/providers');
    const data = unwrap(res);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.providers)) return data.providers;
    return [];
  },

  createImport: async (payload: CreateMemoryImportPayload): Promise<MemoryImportJob> => {
    const res = await apiClient.post<ApiResponse<MemoryImportJob> | MemoryImportJob>(
      '/memory/imports',
      payload,
      { timeout: 60000 }
    );
    return normalizeJob(unwrap(res));
  },

  // 2. Import Progress & History
  listImports: async (): Promise<MemoryImportJob[]> => {
    const res = await apiClient.get<
      | ApiResponse<MemoryImportJob[] | { imports?: MemoryImportJob[]; jobs?: MemoryImportJob[] }>
      | MemoryImportJob[]
      | { imports?: MemoryImportJob[]; jobs?: MemoryImportJob[] }
    >('/memory/imports');
    const data = unwrap(res);
    const list = Array.isArray(data)
      ? data
      : data?.imports ?? data?.jobs ?? [];
    return list.map(normalizeJob);
  },

  getImportJob: async (importJobId: string): Promise<MemoryImportJob> => {
    const res = await apiClient.get<ApiResponse<MemoryImportJob> | MemoryImportJob>(
      `/memory/imports/${encodeURIComponent(importJobId)}`
    );
    return normalizeJob(unwrap(res));
  },

  cancelImport: async (importJobId: string): Promise<MemoryImportJob> => {
    const res = await apiClient.post<ApiResponse<MemoryImportJob> | MemoryImportJob>(
      `/memory/imports/${encodeURIComponent(importJobId)}/cancel`
    );
    return normalizeJob(unwrap(res));
  },

  deleteImport: async (importJobId: string): Promise<{ deleted: boolean }> => {
    const res = await apiClient.delete<
      ApiResponse<{ deleted: boolean }> | { deleted: boolean }
    >(`/memory/imports/${encodeURIComponent(importJobId)}`);
    return unwrap(res) ?? { deleted: true };
  },

  // 3. Review Imported Memories (Mandatory Preview & Approval)
  getImportPreview: async (
    importJobId: string,
    params?: MemoryPreviewParams
  ): Promise<MemoryPreviewResponse> => {
    const res = await apiClient.get<
      | ApiResponse<
          MemoryPreviewResponse & {
            items?: MemoryImportCandidate[];
          }
        >
      | (MemoryPreviewResponse & {
          items?: MemoryImportCandidate[];
        })
    >(`/memory/imports/${encodeURIComponent(importJobId)}/preview`, {
      params: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 10,
        category: params?.category || undefined,
        conflictDecision: params?.conflictDecision || undefined,
      },
    });
    const data = unwrap(res);
    const candidates = data?.candidates ?? data?.items ?? [];
    const total = Number(data?.total ?? candidates.length);
    const limit = Number(data?.limit ?? params?.limit ?? 10);
    const page = Number(data?.page ?? params?.page ?? 1);
    const totalPages = Number(
      data?.totalPages ?? Math.max(1, Math.ceil(total / Math.max(1, limit)))
    );
    return {
      candidates,
      total,
      page,
      limit,
      totalPages,
      categories: data?.categories,
    };
  },

  updateCandidate: async (
    importJobId: string,
    importId: string,
    payload: UpdateCandidatePayload
  ): Promise<MemoryImportCandidate> => {
    const res = await apiClient.patch<
      ApiResponse<MemoryImportCandidate> | MemoryImportCandidate
    >(
      `/memory/imports/${encodeURIComponent(importJobId)}/candidates/${encodeURIComponent(
        importId
      )}`,
      payload
    );
    return unwrap(res);
  },

  approveAllSafe: async (importJobId: string): Promise<ApproveAllSafeResponse> => {
    const res = await apiClient.post<
      ApiResponse<ApproveAllSafeResponse> | ApproveAllSafeResponse
    >(`/memory/imports/${encodeURIComponent(importJobId)}/approve`);
    return unwrap(res);
  },

  // 4. My AI Persona & Privacy Controls
  getPersona: async (): Promise<UserMemoryPersona> => {
    const res = await apiClient.get<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona'
    );
    const data = unwrap(res);
    return {
      communicationStyle: data?.communicationStyle ?? '',
      responsePreferences: data?.responsePreferences ?? '',
      workingStyle: data?.workingStyle ?? '',
      interests: Array.isArray(data?.interests) ? data.interests : [],
      professionalContext: data?.professionalContext ?? '',
      adaptiveLearningEnabled: Boolean(data?.adaptiveLearningEnabled ?? true),
      provenance: data?.provenance,
      updatedAt: data?.updatedAt,
    };
  },

  updatePersona: async (payload: UpdatePersonaPayload): Promise<UserMemoryPersona> => {
    const res = await apiClient.patch<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona',
      payload
    );
    return unwrap(res);
  },

  toggleAdaptiveLearning: async (
    payload: ToggleAdaptiveLearningPayload
  ): Promise<UserMemoryPersona> => {
    const res = await apiClient.patch<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona/learning',
      payload
    );
    return unwrap(res);
  },

  exportPersona: async (): Promise<Record<string, unknown>> => {
    const res = await apiClient.get<
      ApiResponse<Record<string, unknown>> | Record<string, unknown>
    >('/memory/persona/export');
    return unwrap(res);
  },

  resetPersona: async (): Promise<UserMemoryPersona> => {
    const res = await apiClient.post<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona/reset'
    );
    return unwrap(res);
  },
};

export default memoryApi;
