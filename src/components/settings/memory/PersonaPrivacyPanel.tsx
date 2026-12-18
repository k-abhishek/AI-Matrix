import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Briefcase,
  CheckCircle2,
  Download,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import Card from '../../ui/Card';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { Input } from '../../ui/input';
import { Textarea } from '../../ui/textarea';
import LoadingSpinner from '../../ui/LoadingSpinner';
import { memoryApi } from '../../../api/memory';
import {
  useMemoryPersona,
  useResetMemoryPersona,
  useToggleAdaptiveLearning,
  useUpdateMemoryPersona,
} from '../../../hooks/useMemory';
import type {
  PersonaCommunicationStyle,
  PersonaProfessionalContext,
  PersonaProvenanceEntry,
  PersonaResponsePreferences,
  PersonaWorkingStyle,
} from '../../../types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function formatSnakeOrCamelLabel(key: string): string {
  return key
    .split('.')
    .map((segment) =>
      segment
        .replace(/_/g, ' ')
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/\b\w/g, (c) => c.toUpperCase())
    )
    .join(' · ');
}

function normalizeProvenance(
  provenance?: PersonaProvenanceEntry[] | Record<string, unknown>
): PersonaProvenanceEntry[] {
  if (!provenance) return [];
  if (Array.isArray(provenance)) return provenance;
  return Object.entries(provenance).map(([field, value]) => {
    if (isRecord(value)) {
      return {
        field,
        source: String(value.source ?? 'persona'),
        summary: value.summary ? String(value.summary) : undefined,
        updatedAt: value.updatedAt ? String(value.updatedAt) : undefined,
        confidence: typeof value.confidence === 'number' ? value.confidence : undefined,
        observationCount:
          typeof value.observationCount === 'number' ? value.observationCount : undefined,
        userConfirmed:
          typeof value.userConfirmed === 'boolean' ? value.userConfirmed : undefined,
        sourceProvider: value.sourceProvider ? String(value.sourceProvider) : undefined,
      };
    }
    return {
      field,
      source: String(value ?? 'unknown'),
    };
  });
}

interface ChipListEditorProps {
  id: string;
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  formatLabel?: (item: string) => string;
}

const ChipListEditor: React.FC<ChipListEditorProps> = ({
  id,
  label,
  items,
  onChange,
  placeholder,
  formatLabel,
}) => {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!items.includes(trimmed)) {
      onChange([...items, trimmed]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-xs font-medium text-foreground">
        {label}
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="h-9 text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          aria-label={`Add ${label}`}
          className="gap-1 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {items.map((item) => (
            <Badge
              key={item}
              variant="secondary"
              className="gap-1 pr-1.5 text-xs font-normal"
            >
              <span>{formatLabel ? formatLabel(item) : item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i !== item))}
                aria-label={`Remove ${label} ${item}`}
                className="rounded-full p-0.5 hover:bg-muted-foreground/20"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
};

interface SentenceListEditorProps {
  id: string;
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  emptyText: string;
}

const SentenceListEditor: React.FC<SentenceListEditorProps> = ({
  id,
  label,
  items,
  onChange,
  placeholder,
  emptyText,
}) => {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!items.includes(trimmed)) {
      onChange([...items, trimmed]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-foreground">
          {label}
        </label>
        <span className="text-[11px] text-muted-foreground">{items.length} items</span>
      </div>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="h-9 text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          aria-label={`Add ${label}`}
          className="gap-1 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5 pt-0.5">
          {items.map((item) => (
            <li
              key={item}
              className="flex items-start justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs text-foreground"
            >
              <span className="leading-relaxed break-words">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i !== item))}
                aria-label={`Remove ${label} ${item}`}
                className="mt-0.5 shrink-0 rounded-full p-0.5 text-muted-foreground hover:bg-muted-foreground/20 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const PersonaPrivacyPanel: React.FC = () => {
  const { data: persona, isLoading } = useMemoryPersona();
  const updatePersonaMutation = useUpdateMemoryPersona();
  const toggleLearningMutation = useToggleAdaptiveLearning();
  const resetPersonaMutation = useResetMemoryPersona();

  // Communication Style
  const [explanationStyle, setExplanationStyle] = useState('');
  const [preferredTerminology, setPreferredTerminology] = useState<string[]>([]);

  // Response Preferences
  const [preferredFormat, setPreferredFormat] = useState<string[]>([]);
  const [prefersCodeExamples, setPrefersCodeExamples] = useState<boolean>(false);

  // Working Style
  const [problemSolvingApproach, setProblemSolvingApproach] = useState('');
  const [decisionMakingStyle, setDecisionMakingStyle] = useState('');

  // Professional Context
  const [role, setRole] = useState('');
  const [technologies, setTechnologies] = useState<string[]>([]);
  const [currentFocusAreas, setCurrentFocusAreas] = useState<string[]>([]);
  const [expertiseAreas, setExpertiseAreas] = useState<string[]>([]);

  // Interests
  const [interests, setInterests] = useState<string[]>([]);

  const [isExporting, setIsExporting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!persona) return;

    if (typeof persona.communicationStyle === 'string') {
      setExplanationStyle(persona.communicationStyle);
      setPreferredTerminology([]);
    } else {
      const comm = (persona.communicationStyle ?? {}) as PersonaCommunicationStyle;
      setExplanationStyle(typeof comm.explanationStyle === 'string' ? comm.explanationStyle : '');
      setPreferredTerminology(toStringList(comm.preferredTerminology));
    }

    if (typeof persona.responsePreferences === 'string') {
      setPreferredFormat(
        persona.responsePreferences
          ? persona.responsePreferences.split(',').map((s) => s.trim()).filter(Boolean)
          : []
      );
      setPrefersCodeExamples(false);
    } else {
      const resp = (persona.responsePreferences ?? {}) as PersonaResponsePreferences;
      setPreferredFormat(toStringList(resp.preferredFormat));
      setPrefersCodeExamples(Boolean(resp.prefersCodeExamples));
    }

    if (typeof persona.workingStyle === 'string') {
      setProblemSolvingApproach(persona.workingStyle);
      setDecisionMakingStyle('');
    } else {
      const work = (persona.workingStyle ?? {}) as PersonaWorkingStyle;
      setProblemSolvingApproach(
        typeof work.problemSolvingApproach === 'string' ? work.problemSolvingApproach : ''
      );
      setDecisionMakingStyle(
        typeof work.decisionMakingStyle === 'string' ? work.decisionMakingStyle : ''
      );
    }

    if (typeof persona.professionalContext === 'string') {
      setRole(persona.professionalContext);
      setTechnologies([]);
      setCurrentFocusAreas([]);
      setExpertiseAreas([]);
    } else {
      const prof = (persona.professionalContext ?? {}) as PersonaProfessionalContext;
      setRole(typeof prof.role === 'string' ? prof.role : '');
      setTechnologies(toStringList(prof.technologies));
      setCurrentFocusAreas(toStringList(prof.currentFocusAreas));
      setExpertiseAreas(toStringList(prof.expertiseAreas));
    }

    setInterests(
      Array.isArray(persona.interests)
        ? persona.interests.map((item) => String(item).trim()).filter(Boolean)
        : []
    );
  }, [persona]);

  const provenanceEntries = useMemo(
    () => normalizeProvenance(persona?.attributeProvenance ?? persona?.provenance),
    [persona?.attributeProvenance, persona?.provenance]
  );

  const handleSavePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updatePersonaMutation.mutateAsync({
        communicationStyle: {
          preferredTerminology,
          ...(explanationStyle.trim() ? { explanationStyle: explanationStyle.trim() } : {}),
        },
        responsePreferences: {
          preferredFormat,
          prefersCodeExamples,
        },
        workingStyle: {
          ...(problemSolvingApproach.trim()
            ? { problemSolvingApproach: problemSolvingApproach.trim() }
            : {}),
          ...(decisionMakingStyle.trim()
            ? { decisionMakingStyle: decisionMakingStyle.trim() }
            : {}),
        },
        interests,
        professionalContext: {
          ...(role.trim() ? { role: role.trim() } : {}),
          expertiseAreas,
          technologies,
          currentFocusAreas,
        },
      });
      toast.success('AI persona preferences saved.');
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to save persona.');
    }
  };

  const handleToggleLearning = async (enabled: boolean) => {
    try {
      await toggleLearningMutation.mutateAsync({ enabled });
      toast.success(enabled ? 'Adaptive learning enabled.' : 'Adaptive learning paused.');
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to update adaptive learning setting.');
    }
  };

  const handleExportPersona = async () => {
    setIsExporting(true);
    try {
      const data = await memoryApi.exportPersona();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ai-matrix-persona-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Persona exported as JSON.');
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to export persona.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetPersona = async () => {
    try {
      await resetPersonaMutation.mutateAsync();
      setConfirmReset(false);
      toast.success('AI persona reset to defaults.');
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to reset persona.');
    }
  };

  if (isLoading) {
    return (
      <Card className="flex items-center justify-center py-12">
        <LoadingSpinner />
      </Card>
    );
  }

  const adaptiveEnabled = Boolean(persona?.adaptiveLearningEnabled);
  const commonRequestTypes = persona?.interactionPatterns?.commonRequestTypes ?? [];
  const frequentlyRequestedFormats =
    persona?.interactionPatterns?.frequentlyRequestedFormats ?? [];

  return (
    <div className="space-y-6">
      {/* Privacy & Adaptive Learning Controls */}
      <Card className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Privacy & Adaptive Learning Controls
              </h2>
              <p className="text-xs text-muted-foreground">
                Control whether AI Matrix learns from your conversations, export your persona, or reset it.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportPersona}
              disabled={isExporting}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting ? 'Exporting...' : 'Export Persona'}
            </Button>

            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={resetPersonaMutation.isPending}
                  onClick={handleResetPersona}
                >
                  Confirm Reset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmReset(true)}
                className="gap-1.5 text-destructive hover:text-destructive"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Persona
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                Adaptive Learning
              </span>
              <Badge
                variant={adaptiveEnabled ? 'default' : 'secondary'}
                className="text-[10px]"
              >
                {adaptiveEnabled ? 'Enabled' : 'Paused'}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              When enabled, AI Matrix refines your persona from your interactions and approved imports.
              Disable at any time to freeze your current persona.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
            <input
              type="checkbox"
              role="switch"
              aria-label="Toggle adaptive learning"
              checked={adaptiveEnabled}
              disabled={toggleLearningMutation.isPending}
              onChange={(e) => handleToggleLearning(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-muted rounded-full peer peer-checked:bg-primary transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-background after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4 border border-border" />
          </label>
        </div>
      </Card>

      {/* Persona Editor */}
      <Card>
        <form onSubmit={handleSavePersona} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    My AI Persona
                  </h2>
                  {typeof persona?.version === 'number' && (
                    <Badge variant="outline" className="text-[10px] font-mono">
                      v{persona.version}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Customize how AI Matrix understands your style, preferences, and background.
                </p>
              </div>
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={updatePersonaMutation.isPending}
              className="gap-1.5"
            >
              {updatePersonaMutation.isPending ? (
                <LoadingSpinner size="sm" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Persona
            </Button>
          </div>

          {/* Professional Context */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Briefcase className="h-3.5 w-3.5 text-primary" />
              <span>Professional Context</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="persona-role" className="text-xs font-medium text-foreground">
                  Role
                </label>
                <Input
                  id="persona-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g., Senior Frontend Engineer & Technical Lead"
                  className="h-9 text-xs"
                />
              </div>

              <ChipListEditor
                id="persona-focus-areas-input"
                label="Current Focus Areas"
                items={currentFocusAreas}
                onChange={setCurrentFocusAreas}
                placeholder="e.g., Technical Lead transition (1-3 years)"
              />
            </div>

            <ChipListEditor
              id="persona-technologies-input"
              label="Technologies"
              items={technologies}
              onChange={setTechnologies}
              placeholder="Add a technology (e.g., TypeScript, Ollama, Qdrant)"
            />

            <SentenceListEditor
              id="persona-expertise-input"
              label="Expertise Areas"
              items={expertiseAreas}
              onChange={setExpertiseAreas}
              placeholder="Add an expertise or career context note"
              emptyText="No expertise areas recorded yet."
            />
          </div>

          {/* Communication & Response Preferences */}
          <div className="space-y-4 border-t border-border/60 pt-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              <span>Communication & Response Preferences</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="persona-explanation-style"
                  className="text-xs font-medium text-foreground"
                >
                  Explanation Style
                </label>
                <Textarea
                  id="persona-explanation-style"
                  rows={2}
                  value={explanationStyle}
                  onChange={(e) => setExplanationStyle(e.target.value)}
                  placeholder="e.g., Concise, direct, technical, prefers examples over theory"
                  className="text-xs"
                />
              </div>

              <ChipListEditor
                id="persona-preferred-format-input"
                label="Preferred Response Formats"
                items={preferredFormat}
                onChange={setPreferredFormat}
                placeholder="e.g., implementation_plans, phased_prompts"
                formatLabel={(item) => item.replace(/_/g, ' ')}
              />

              <ChipListEditor
                id="persona-terminology-input"
                label="Preferred Terminology"
                items={preferredTerminology}
                onChange={setPreferredTerminology}
                placeholder="Add preferred terms or phrasing"
              />

              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 px-3 py-2.5 self-end">
                <label
                  htmlFor="persona-prefers-code-examples"
                  className="text-xs font-medium text-foreground cursor-pointer"
                >
                  Prefers Code Examples
                </label>
                <input
                  id="persona-prefers-code-examples"
                  type="checkbox"
                  checked={prefersCodeExamples}
                  onChange={(e) => setPrefersCodeExamples(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="persona-problem-solving"
                  className="text-xs font-medium text-foreground"
                >
                  Problem-Solving Approach
                </label>
                <Input
                  id="persona-problem-solving"
                  value={problemSolvingApproach}
                  onChange={(e) => setProblemSolvingApproach(e.target.value)}
                  placeholder="e.g., Iterative prototyping, test-driven"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="persona-decision-making"
                  className="text-xs font-medium text-foreground"
                >
                  Decision-Making Style
                </label>
                <Input
                  id="persona-decision-making"
                  value={decisionMakingStyle}
                  onChange={(e) => setDecisionMakingStyle(e.target.value)}
                  placeholder="e.g., Trade-off driven, pragmatic"
                  className="h-9 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Interests */}
          <div className="border-t border-border/60 pt-5">
            <SentenceListEditor
              id="persona-interests-input"
              label="Interests & Focus Areas"
              items={interests}
              onChange={setInterests}
              placeholder="Add an interest, project, or hardware/learning note"
              emptyText="No interests recorded yet."
            />
          </div>
        </form>
      </Card>

      {/* Interaction Patterns */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-border/60 pb-3">
          <Activity className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">
            Interaction Patterns
          </h3>
        </div>

        {commonRequestTypes.length === 0 && frequentlyRequestedFormats.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No interaction patterns detected yet. As you use AI Matrix, common request types and
            frequently requested formats will appear here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-foreground">Common Request Types</span>
              <div className="flex flex-wrap gap-1.5">
                {commonRequestTypes.length > 0 ? (
                  commonRequestTypes.map((type) => (
                    <Badge key={type} variant="secondary" className="text-xs font-normal">
                      {type.replace(/_/g, ' ')}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">None yet</span>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-foreground">
                Frequently Requested Formats
              </span>
              <div className="flex flex-wrap gap-1.5">
                {frequentlyRequestedFormats.length > 0 ? (
                  frequentlyRequestedFormats.map((fmt) => (
                    <Badge key={fmt} variant="secondary" className="text-xs font-normal">
                      {fmt.replace(/_/g, ' ')}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">None yet</span>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Provenance */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-border/60 pb-3">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">
            Persona Provenance
          </h3>
          {persona?.updatedAt && (
            <span className="ml-auto text-[11px] text-muted-foreground">
              Last updated {new Date(persona.updatedAt).toLocaleString()}
            </span>
          )}
        </div>

        {provenanceEntries.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No provenance records yet. Provenance tracks how your persona was built from approved
            imports, manual edits, and adaptive learning.
          </p>
        ) : (
          <div className="space-y-2">
            {provenanceEntries.map((entry, index) => (
              <div
                key={`${entry.source}-${entry.field ?? index}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="text-[10px]">
                    {entry.source}
                  </Badge>
                  {entry.sourceProvider && (
                    <Badge variant="secondary" className="text-[10px]">
                      {entry.sourceProvider}
                    </Badge>
                  )}
                  {entry.userConfirmed && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 className="h-3 w-3" />
                      Confirmed
                    </span>
                  )}
                  {entry.field && (
                    <span className="font-medium text-foreground">
                      {formatSnakeOrCamelLabel(entry.field)}
                    </span>
                  )}
                  {entry.summary && (
                    <span className="text-muted-foreground">{entry.summary}</span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground shrink-0">
                  {typeof entry.observationCount === 'number' && (
                    <span>{entry.observationCount} obs</span>
                  )}
                  {typeof entry.confidence === 'number' && (
                    <span>{Math.round(entry.confidence * 100)}%</span>
                  )}
                  {entry.updatedAt && (
                    <span>{new Date(entry.updatedAt).toLocaleDateString()}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export default PersonaPrivacyPanel;
