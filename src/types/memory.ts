export type MemoryImportProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'generic_json'
  | 'markdown'
  | 'plain_text'
  | (string & {});

export interface MemoryImportProvider {
  provider: MemoryImportProviderId;
  displayName: string;
  exportInstructions: string | string[];
  description?: string;
  supportedFormats?: string[];
  privacyNote?: string;
  id?: MemoryImportProviderId;
  name?: string;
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
  | 'COMPLETED'
  | 'PARTIALLY_COMPLETED'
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

export interface PersonaProvenanceEntry {
  source: string;
  field?: string;
  summary?: string;
  updatedAt?: string;
  confidence?: number;
  observationCount?: number;
  userConfirmed?: boolean;
  sourceProvider?: string;
}

export interface PersonaCommunicationStyle {
  preferredTerminology?: string[];
  explanationStyle?: string;
  [key: string]: unknown;
}

export interface PersonaResponsePreferences {
  preferredFormat?: string[];
  prefersCodeExamples?: boolean;
  [key: string]: unknown;
}

export interface PersonaWorkingStyle {
  problemSolvingApproach?: string;
  decisionMakingStyle?: string;
  [key: string]: unknown;
}

export interface PersonaProfessionalContext {
  role?: string;
  expertiseAreas?: string[];
  technologies?: string[];
  currentFocusAreas?: string[];
  [key: string]: unknown;
}

export interface PersonaInteractionPatterns {
  commonRequestTypes?: string[];
  frequentlyRequestedFormats?: string[];
  [key: string]: unknown;
}

export interface UserMemoryPersona {
  userId?: string;
  workspaceId?: string;
  communicationStyle: PersonaCommunicationStyle | string;
  responsePreferences: PersonaResponsePreferences | string;
  workingStyle: PersonaWorkingStyle | string;
  interests: string[];
  professionalContext: PersonaProfessionalContext | string;
  interactionPatterns?: PersonaInteractionPatterns;
  adaptiveLearningEnabled: boolean;
  provenance?: PersonaProvenanceEntry[] | Record<string, unknown>;
  attributeProvenance?: Record<string, PersonaProvenanceEntry>;
  version?: number;
  updatedAt?: string;
}

export interface UpdatePersonaPayload {
  communicationStyle?: PersonaCommunicationStyle | string;
  responsePreferences?: PersonaResponsePreferences | string;
  workingStyle?: PersonaWorkingStyle | string;
  interests?: string[];
  professionalContext?: PersonaProfessionalContext | string;
}

export interface ToggleAdaptiveLearningPayload {
  enabled: boolean;
}
