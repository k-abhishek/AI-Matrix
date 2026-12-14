export type MemoryImportProviderId =
  | 'chatgpt'
  | 'openai'
  | 'claude'
  | 'anthropic'
  | 'gemini'
  | 'google'
  | 'generic'
  | (string & {});

export interface MemoryImportProvider {
  id: MemoryImportProviderId;
  name: string;
  description?: string;
  supportedFormats: string[];
  exportInstructions: string[];
  privacyNote?: string;
}

export interface CreateMemoryImportPayload {
  filename: string;
  contentBase64?: string;
  contentText?: string;
  provider?: string;
  targetAgentId?: string;
}

export type MemoryImportJobStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SCANNING'
  | 'PARSING'
  | 'AWAITING_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | (string & {});

export interface MemoryImportJob {
  importJobId: string;
  filename: string;
  provider?: string;
  targetAgentId?: string | null;
  status: MemoryImportJobStatus;
  filesScanned: number;
  totalCandidates: number;
  duplicateCount: number;
  conflictCount: number;
  rejectedCount: number;
  importedCount: number;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string | null;
}

export type ConflictDecision =
  | 'NEW_MEMORY'
  | 'DUPLICATE'
  | 'POTENTIAL_CONFLICT';

export type CandidateReviewStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | (string & {});

export interface MemoryImportCandidate {
  importId: string;
  importJobId?: string;
  content: string;
  category: string;
  conflictDecision: ConflictDecision;
  status: CandidateReviewStatus;
  confidence?: number;
  existingMemory?: string | null;
  sourceTitle?: string | null;
  sourceDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MemoryPreviewParams {
  page?: number;
  limit?: number;
  category?: string;
  conflictDecision?: ConflictDecision;
}

export interface MemoryPreviewResponse {
  candidates: MemoryImportCandidate[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  categories?: string[];
}

export interface UpdateCandidatePayload {
  action?: 'approve' | 'reject' | 'edit';
  status?: CandidateReviewStatus;
  content?: string;
  category?: string;
}

export interface ApproveAllSafeResponse {
  importJobId: string;
  approvedCount: number;
  importedCount?: number;
  status?: MemoryImportJobStatus;
}

export interface PersonaProvenanceEntry {
  source: string;
  field?: string;
  summary?: string;
  updatedAt?: string;
  confidence?: number;
}

export interface UserMemoryPersona {
  communicationStyle: string;
  responsePreferences: string;
  workingStyle: string;
  interests: string[];
  professionalContext: string;
  adaptiveLearningEnabled: boolean;
  provenance?: PersonaProvenanceEntry[] | Record<string, unknown>;
  updatedAt?: string;
}

export interface UpdatePersonaPayload {
  communicationStyle?: string;
  responsePreferences?: string;
  workingStyle?: string;
  interests?: string[];
  professionalContext?: string;
}

export interface ToggleAdaptiveLearningPayload {
  enabled: boolean;
}
