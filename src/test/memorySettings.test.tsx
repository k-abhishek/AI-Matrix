import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '../components/ui/tooltip';
import UserSettingsPage from '../pages/UserSettingsPage';
import { useUserStore } from '../store/userStore';

vi.mock('../components/ui/PageHeader', () => ({
  default: ({
    title,
    description,
    actions,
  }: {
    title: string;
    description?: string;
    actions?: React.ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {actions}
    </header>
  ),
}));

const { mockMemoryApi, mockAgentApi, mockAuthState } = vi.hoisted(() => ({
  mockAuthState: {
    isLoaded: true,
    isSignedIn: true,
    hasPendingSession: false,
    sessionStatus: 'active',
    userId: 'user-1',
    orgId: 'org-1',
    orgRole: 'org:member',
    orgPermissions: [],
    isOrganization: false,
    user: null,
    token: 'test-token',
    getToken: vi.fn(async () => 'test-token'),
    signOut: vi.fn(async () => {}),
    openUserProfile: vi.fn(),
  },
  mockAgentApi: {
    list: vi.fn(),
  },
  mockMemoryApi: {
    getImportProviders: vi.fn(),
    createImport: vi.fn(),
    listImports: vi.fn(),
    getImportJob: vi.fn(),
    cancelImport: vi.fn(),
    deleteImport: vi.fn(),
    getImportPreview: vi.fn(),
    getPersona: vi.fn(),
    updatePersona: vi.fn(),
    toggleAdaptiveLearning: vi.fn(),
    exportPersona: vi.fn(),
    resetPersona: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => mockAuthState,
}));

vi.mock('../api/agent', () => ({
  agentApi: mockAgentApi,
}));

vi.mock('../api/memory', () => ({
  memoryApi: mockMemoryApi,
  default: mockMemoryApi,
}));

function renderSettingsPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <MemoryRouter>
          <UserSettingsPage />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

describe('My AI Memory Settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUserStore.getState().setMemoryTab('imports');

    mockAgentApi.list.mockResolvedValue([
      { id: 'agent-1', name: 'Research Assistant' },
    ]);

    mockMemoryApi.getImportProviders.mockResolvedValue([
      {
        id: 'chatgpt',
        name: 'ChatGPT / OpenAI',
        description: 'OpenAI export archive',
        supportedFormats: ['.zip', '.json'],
        exportInstructions: ['Go to ChatGPT Settings > Data controls > Export data.'],
      },
      {
        id: 'claude',
        name: 'Claude / Anthropic',
        description: 'Anthropic data export',
        supportedFormats: ['.zip', '.json'],
        exportInstructions: ['Go to Claude Settings > Privacy > Export Data.'],
      },
      {
        id: 'gemini',
        name: 'Gemini / Google',
        description: 'Google Takeout Gemini export',
        supportedFormats: ['.zip', '.json', '.txt'],
        exportInstructions: ['Open Google Takeout and select Gemini Apps.'],
      },
      {
        id: 'generic',
        name: 'Generic JSON / MD / TXT',
        description: 'Plain text or JSON notes',
        supportedFormats: ['.json', '.jsonl', '.md', '.txt'],
        exportInstructions: ['Upload your .json, .jsonl, .md, or .txt file directly.'],
      },
    ]);

    mockMemoryApi.listImports.mockResolvedValue([
      {
        importJobId: 'job-1',
        filename: 'chatgpt-export.json',
        provider: 'chatgpt',
        status: 'COMPLETED',
        filesScanned: 3,
        totalCandidates: 12,
        duplicateCount: 2,
        conflictCount: 1,
        rejectedCount: 0,
        importedCount: 4,
        createdAt: '2026-12-14T10:00:00Z',
      },
    ]);

    mockMemoryApi.getImportJob.mockResolvedValue({
      importJobId: 'job-1',
      filename: 'chatgpt-export.json',
      provider: 'chatgpt',
      status: 'COMPLETED',
      filesScanned: 3,
      totalCandidates: 12,
      duplicateCount: 2,
      conflictCount: 1,
      rejectedCount: 0,
      importedCount: 4,
      createdAt: '2026-12-14T10:00:00Z',
    });

    mockMemoryApi.getImportPreview.mockResolvedValue({
      candidates: [
        {
          importId: 'cand-1',
          content: 'Prefers concise TypeScript examples with Vitest unit tests.',
          category: 'response_preferences',
          conflictDecision: 'NEW_MEMORY',
          status: 'PENDING',
          confidence: 0.94,
        },
        {
          importId: 'cand-2',
          content: 'Uses dark mode by default in IDEs.',
          category: 'working_style',
          conflictDecision: 'POTENTIAL_CONFLICT',
          status: 'PENDING',
          existingMemory: 'Prefers light mode during daytime.',
        },
      ],
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
      categories: ['response_preferences', 'working_style'],
    });

    mockMemoryApi.getPersona.mockResolvedValue({
      communicationStyle: 'Direct and technical',
      responsePreferences: 'Concise bullet points',
      workingStyle: 'Test-driven',
      interests: ['React', 'AI Systems'],
      professionalContext: 'Senior Frontend Engineer',
      adaptiveLearningEnabled: true,
      provenance: [
        {
          source: 'chatgpt-import',
          field: 'communicationStyle',
          summary: 'Extracted from 5 conversations',
          confidence: 0.91,
        },
      ],
      updatedAt: '2026-12-14T12:00:00Z',
    });
  });

  it('displays provider instructions without credential inputs, uploads a text file, and refreshes persona', async () => {
    const user = userEvent.setup();
    mockMemoryApi.createImport.mockResolvedValue({
      importJobId: 'job-new',
      filename: 'notes.md',
      provider: 'claude',
      status: 'COMPLETED',
      filesScanned: 1,
      totalCandidates: 2,
      duplicateCount: 0,
      conflictCount: 0,
      rejectedCount: 0,
      importedCount: 2,
      createdAt: '2026-12-14T12:30:00Z',
    });

    const { container } = renderSettingsPage();

    expect(await screen.findByText('My AI Memory')).toBeInTheDocument();
    expect(
      await screen.findByText('Go to ChatGPT Settings > Data controls > Export data.')
    ).toBeInTheDocument();

    // Ensure no password input is ever rendered
    expect(container.querySelector('input[type="password"]')).toBeNull();

    // Switch provider to Claude
    await user.click(screen.getByRole('button', { name: /Claude \/ Anthropic/i }));
    expect(
      screen.getByText('Go to Claude Settings > Privacy > Export Data.')
    ).toBeInTheDocument();

    // Upload a markdown file
    const fileInput = screen.getByLabelText('Upload memory export file') as HTMLInputElement;
    const mdFile = new File(['# Memory\nLikes clean code.'], 'notes.md', {
      type: 'text/markdown',
    });
    await user.upload(fileInput, mdFile);

    await user.click(screen.getByRole('button', { name: /Start Memory Import/i }));

    await waitFor(() => {
      expect(mockMemoryApi.createImport).toHaveBeenCalledWith({
        filename: 'notes.md',
        provider: 'claude',
        targetAgentId: undefined,
        contentText: '# Memory\nLikes clean code.',
      });
      // Immediately invalidates/refetches imports
      expect(mockMemoryApi.listImports.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    // Switching to Persona tab loads the updated persona
    await user.click(screen.getByRole('tab', { name: /My AI Persona & Privacy/i }));
    await waitFor(() => {
      expect(mockMemoryApi.getPersona).toHaveBeenCalled();
    });
  });

  it('displays import job counts, supports cancel for active jobs and delete', async () => {
    const user = userEvent.setup();
    mockMemoryApi.listImports.mockResolvedValueOnce([
      {
        importJobId: 'job-1',
        filename: 'chatgpt-export.json',
        provider: 'chatgpt',
        status: 'PROCESSING',
        filesScanned: 3,
        totalCandidates: 12,
        duplicateCount: 2,
        conflictCount: 1,
        rejectedCount: 0,
        importedCount: 4,
        createdAt: '2026-12-14T10:00:00Z',
      },
    ]);
    mockMemoryApi.getImportJob.mockResolvedValueOnce({
      importJobId: 'job-1',
      filename: 'chatgpt-export.json',
      provider: 'chatgpt',
      status: 'PROCESSING',
      filesScanned: 3,
      totalCandidates: 12,
      duplicateCount: 2,
      conflictCount: 1,
      rejectedCount: 0,
      importedCount: 4,
      createdAt: '2026-12-14T10:00:00Z',
    });
    mockMemoryApi.cancelImport.mockResolvedValue({
      importJobId: 'job-1',
      filename: 'chatgpt-export.json',
      status: 'CANCELLED',
      filesScanned: 3,
      totalCandidates: 12,
      duplicateCount: 2,
      conflictCount: 1,
      rejectedCount: 0,
      importedCount: 4,
      createdAt: '2026-12-14T10:00:00Z',
    });
    mockMemoryApi.deleteImport.mockResolvedValue({ deleted: true });

    renderSettingsPage();

    expect(await screen.findByText('chatgpt-export.json')).toBeInTheDocument();
    expect(screen.getByText('PROCESSING')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument(); // totalCandidates
    expect(screen.getByText('3')).toBeInTheDocument(); // filesScanned

    await user.click(screen.getByRole('button', { name: /^Cancel$/i }));
    await waitFor(() => {
      expect(mockMemoryApi.cancelImport).toHaveBeenCalledWith('job-1');
    });

    await user.click(screen.getByRole('button', { name: /Delete import chatgpt-export\.json/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    await waitFor(() => {
      expect(mockMemoryApi.deleteImport).toHaveBeenCalledWith('job-1');
    });
  });

  it('displays read-only Imported Items summary without approval or edit buttons', async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    await user.click(await screen.findByRole('button', { name: /View Imported Items/i }));

    expect(
      await screen.findByText('Prefers concise TypeScript examples with Vitest unit tests.')
    ).toBeInTheDocument();
    expect(screen.getByText('Existing memory:')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Approve All Safe/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Approve candidate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reject candidate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit candidate/i })).not.toBeInTheDocument();
  });

  it('edits persona, displays provenance, toggles adaptive learning, exports, and resets', async () => {
    const user = userEvent.setup();
    mockMemoryApi.updatePersona.mockResolvedValue({
      communicationStyle: 'Very concise',
      responsePreferences: 'Concise bullet points',
      workingStyle: 'Test-driven',
      interests: ['React', 'AI Systems', 'Rust'],
      professionalContext: 'Senior Frontend Engineer',
      adaptiveLearningEnabled: true,
    });
    mockMemoryApi.toggleAdaptiveLearning.mockResolvedValue({
      communicationStyle: 'Direct and technical',
      responsePreferences: 'Concise bullet points',
      workingStyle: 'Test-driven',
      interests: ['React', 'AI Systems'],
      professionalContext: 'Senior Frontend Engineer',
      adaptiveLearningEnabled: false,
    });
    mockMemoryApi.exportPersona.mockResolvedValue({
      communicationStyle: 'Direct and technical',
    });
    mockMemoryApi.resetPersona.mockResolvedValue({
      communicationStyle: '',
      responsePreferences: '',
      workingStyle: '',
      interests: [],
      professionalContext: '',
      adaptiveLearningEnabled: false,
    });

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:persona-export');
    URL.revokeObjectURL = vi.fn();

    renderSettingsPage();

    await user.click(screen.getByRole('tab', { name: /My AI Persona & Privacy/i }));

    expect(await screen.findByDisplayValue('Direct and technical')).toBeInTheDocument();
    expect(screen.getByText('chatgpt-import')).toBeInTheDocument();

    // Edit explanation style & add interest
    const commInput = screen.getByLabelText('Explanation Style');
    await user.clear(commInput);
    await user.type(commInput, 'Very concise');

    const interestInput = screen.getByLabelText('Interests & Focus Areas');
    await user.type(interestInput, 'Rust');
    await user.click(screen.getByRole('button', { name: /Add Interests & Focus Areas/i }));

    await user.click(screen.getByRole('button', { name: /Save Persona/i }));
    await waitFor(() => {
      expect(mockMemoryApi.updatePersona).toHaveBeenCalledWith({
        communicationStyle: {
          preferredTerminology: [],
          explanationStyle: 'Very concise',
        },
        responsePreferences: {
          preferredFormat: ['Concise bullet points'],
          prefersCodeExamples: false,
        },
        workingStyle: {
          problemSolvingApproach: 'Test-driven',
        },
        interests: ['React', 'AI Systems', 'Rust'],
        professionalContext: {
          role: 'Senior Frontend Engineer',
          expertiseAreas: [],
          technologies: [],
          currentFocusAreas: [],
        },
      });
    });

    // Toggle adaptive learning
    const learningSwitch = screen.getByRole('switch', {
      name: /Toggle adaptive learning/i,
    });
    fireEvent.click(learningSwitch);
    await waitFor(() => {
      expect(mockMemoryApi.toggleAdaptiveLearning).toHaveBeenCalledWith({
        enabled: false,
      });
    });

    // Export persona
    await user.click(screen.getByRole('button', { name: /Export Persona/i }));
    await waitFor(() => {
      expect(mockMemoryApi.exportPersona).toHaveBeenCalled();
    });
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;

    // Reset persona
    await user.click(screen.getByRole('button', { name: /Reset Persona/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Reset/i }));
    await waitFor(() => {
      expect(mockMemoryApi.resetPersona).toHaveBeenCalled();
    });
  });

  it('normalizes string or non-array exportInstructions without crashing', async () => {
    mockMemoryApi.getImportProviders.mockResolvedValueOnce([
      {
        provider: 'openai',
        displayName: 'ChatGPT / OpenAI',
        exportInstructions: 'Step 1: Open Settings.\nStep 2: Export data.',
      },
    ]);

    const user = userEvent.setup();
    renderSettingsPage();

    await user.click(screen.getByRole('tab', { name: /Import Memories/i }));

    expect(await screen.findByText('Step 1: Open Settings.')).toBeInTheDocument();
    expect(screen.getByText('Step 2: Export data.')).toBeInTheDocument();
  });

  it('renders structured persona fields, interaction patterns, version, and attributeProvenance', async () => {
    mockMemoryApi.getPersona.mockResolvedValueOnce({
      userId: 'user_123',
      workspaceId: 'org_123',
      version: 59,
      communicationStyle: {
        preferredTerminology: ['AST'],
        explanationStyle: 'Direct and concise',
      },
      responsePreferences: {
        preferredFormat: ['implementation_plans', 'phased_prompts'],
        prefersCodeExamples: true,
      },
      workingStyle: {
        problemSolvingApproach: 'Iterative prototyping',
      },
      interests: [
        'Ubuntu Server 24.04 CPU-only home AI server for Ollama and Hermes',
      ],
      professionalContext: {
        role: 'Senior Frontend Engineer',
        technologies: ['Ollama', 'TypeScript', 'React'],
        currentFocusAreas: ['AI/ML Engineering'],
        expertiseAreas: ['You build AI-powered software and practical web products.'],
      },
      interactionPatterns: {
        commonRequestTypes: ['architecture_review'],
        frequentlyRequestedFormats: [],
      },
      attributeProvenance: {
        'professionalContext.technologies': {
          source: 'IMPORTED_CONFIRMED',
          confidence: 1,
          observationCount: 20,
          userConfirmed: true,
          sourceProvider: 'openai',
          updatedAt: '2026-12-15T09:03:16.687Z',
        },
      },
      adaptiveLearningEnabled: true,
    });

    const user = userEvent.setup();
    renderSettingsPage();

    await user.click(screen.getByRole('tab', { name: /My AI Persona & Privacy/i }));

    expect(await screen.findByText('v59')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Direct and concise')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Senior Frontend Engineer')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Iterative prototyping')).toBeInTheDocument();
    expect(screen.getByText('implementation plans')).toBeInTheDocument();
    expect(screen.getByText('phased prompts')).toBeInTheDocument();
    expect(screen.getByText('Ollama')).toBeInTheDocument();
    expect(screen.getByText('AI/ML Engineering')).toBeInTheDocument();
    expect(
      screen.getByText('You build AI-powered software and practical web products.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ubuntu Server 24.04 CPU-only home AI server for Ollama and Hermes')
    ).toBeInTheDocument();
    expect(screen.getByText('architecture review')).toBeInTheDocument();
    expect(screen.getByText('IMPORTED_CONFIRMED')).toBeInTheDocument();
    expect(screen.getByText('openai')).toBeInTheDocument();
    expect(screen.getByText('20 obs')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('[object Object]')).not.toBeInTheDocument();
  });
});
