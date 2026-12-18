import apiClient from './client';
import type {
  ApiResponse,
  CreateMemoryImportPayload,
  MemoryImportCandidate,
  MemoryImportJob,
  MemoryImportProvider,
  MemoryPreviewParams,
  MemoryPreviewResponse,
  PersonaCommunicationStyle,
  PersonaInteractionPatterns,
  PersonaProfessionalContext,
  PersonaProvenanceEntry,
  PersonaResponsePreferences,
  PersonaWorkingStyle,
  ToggleAdaptiveLearningPayload,
  UpdatePersonaPayload,
  UserMemoryPersona,
} from '../types';

function unwrap<T>(res: ApiResponse<T> | T): T {
  if (res && typeof res === 'object' && 'data' in res && 'success' in res) {
    return (res as ApiResponse<T>).data as T;
  }
  return res as T;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeProvider(raw: MemoryImportProvider): MemoryImportProvider {
  const providerKey = raw.provider ?? raw.id ?? '';
  const displayName = raw.displayName ?? raw.name ?? providerKey;
  return {
    ...raw,
    provider: providerKey,
    displayName,
    supportedFormats: toStringArray(raw.supportedFormats),
    exportInstructions: toStringArray(raw.exportInstructions),
  };
}

function toPersonaText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map(toPersonaText).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const preferredKeys = [
      'value',
      'text',
      'content',
      'summary',
      'description',
      'label',
      'name',
      'style',
      'preferences',
    ];
    for (const key of preferredKeys) {
      if (typeof obj[key] === 'string' && obj[key].trim()) {
        return obj[key] as string;
      }
    }
    const entries = Object.entries(obj)
      .map(([k, v]) => {
        const formatted = toPersonaText(v);
        return formatted ? `${k}: ${formatted}` : '';
      })
      .filter(Boolean);
    return entries.join('\n');
  }
  return '';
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeCommunicationStyle(value: unknown): PersonaCommunicationStyle | string {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return {};
  return {
    ...value,
    preferredTerminology: toStringArray(value.preferredTerminology),
    explanationStyle: typeof value.explanationStyle === 'string' ? value.explanationStyle : undefined,
  };
}

function normalizeResponsePreferences(value: unknown): PersonaResponsePreferences | string {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return {};
  return {
    ...value,
    preferredFormat: toStringArray(value.preferredFormat),
    prefersCodeExamples:
      typeof value.prefersCodeExamples === 'boolean' ? value.prefersCodeExamples : undefined,
  };
}

function normalizeWorkingStyle(value: unknown): PersonaWorkingStyle | string {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return {};
  return {
    ...value,
    problemSolvingApproach:
      typeof value.problemSolvingApproach === 'string' ? value.problemSolvingApproach : undefined,
    decisionMakingStyle:
      typeof value.decisionMakingStyle === 'string' ? value.decisionMakingStyle : undefined,
  };
}

function normalizeProfessionalContext(value: unknown): PersonaProfessionalContext | string {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return {};
  return {
    ...value,
    role: typeof value.role === 'string' ? value.role : undefined,
    expertiseAreas: toStringArray(value.expertiseAreas),
    technologies: toStringArray(value.technologies),
    currentFocusAreas: toStringArray(value.currentFocusAreas),
  };
}

function normalizeInteractionPatterns(value: unknown): PersonaInteractionPatterns | undefined {
  if (!isRecord(value)) return undefined;
  return {
    ...value,
    commonRequestTypes: toStringArray(value.commonRequestTypes),
    frequentlyRequestedFormats: toStringArray(value.frequentlyRequestedFormats),
  };
}

function deriveLatestUpdatedAt(
  explicitUpdatedAt: unknown,
  attributeProvenance: unknown
): string | undefined {
  if (typeof explicitUpdatedAt === 'string' && explicitUpdatedAt.trim()) {
    return explicitUpdatedAt;
  }
  if (!isRecord(attributeProvenance)) return undefined;
  let latestMs = 0;
  let latestIso: string | undefined;
  for (const entry of Object.values(attributeProvenance)) {
    if (!isRecord(entry) || typeof entry.updatedAt !== 'string') continue;
    const ms = Date.parse(entry.updatedAt);
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = entry.updatedAt;
    }
  }
  return latestIso;
}

function normalizePersona(raw: unknown): UserMemoryPersona {
  const data = isRecord(raw) ? raw : {};
  const attributeProvenance = isRecord(data.attributeProvenance)
    ? (data.attributeProvenance as Record<string, PersonaProvenanceEntry>)
    : undefined;
  const provenance =
    (data.provenance as PersonaProvenanceEntry[] | Record<string, unknown> | undefined) ??
    attributeProvenance;

  return {
    userId: typeof data.userId === 'string' ? data.userId : undefined,
    workspaceId: typeof data.workspaceId === 'string' ? data.workspaceId : undefined,
    communicationStyle: normalizeCommunicationStyle(data.communicationStyle),
    responsePreferences: normalizeResponsePreferences(data.responsePreferences),
    workingStyle: normalizeWorkingStyle(data.workingStyle),
    interests: Array.isArray(data.interests)
      ? data.interests.map(toPersonaText).filter(Boolean)
      : [],
    professionalContext: normalizeProfessionalContext(data.professionalContext),
    interactionPatterns: normalizeInteractionPatterns(data.interactionPatterns),
    adaptiveLearningEnabled: Boolean(data.adaptiveLearningEnabled ?? true),
    provenance,
    attributeProvenance,
    version: typeof data.version === 'number' ? data.version : undefined,
    updatedAt: deriveLatestUpdatedAt(data.updatedAt, attributeProvenance),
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
    if (Array.isArray(data)) return data.map(normalizeProvider);
    if (data && Array.isArray(data.providers)) return data.providers.map(normalizeProvider);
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

  // 4. My AI Persona & Privacy Controls
  getPersona: async (): Promise<UserMemoryPersona> => {
    const res = await apiClient.get<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona'
    );
    return normalizePersona(unwrap(res));
  },

  updatePersona: async (payload: UpdatePersonaPayload): Promise<UserMemoryPersona> => {
    const res = await apiClient.patch<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona',
      payload
    );
    return normalizePersona(unwrap(res));
  },

  toggleAdaptiveLearning: async (
    payload: ToggleAdaptiveLearningPayload
  ): Promise<UserMemoryPersona> => {
    const res = await apiClient.patch<ApiResponse<UserMemoryPersona> | UserMemoryPersona>(
      '/memory/persona/learning',
      payload
    );
    return normalizePersona(unwrap(res));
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
    return normalizePersona(unwrap(res));
  },
};

export default memoryApi;
