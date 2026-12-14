import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Download,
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
import type { PersonaProvenanceEntry } from '../../../types';

function normalizeProvenance(
  provenance?: PersonaProvenanceEntry[] | Record<string, unknown>
): PersonaProvenanceEntry[] {
  if (!provenance) return [];
  if (Array.isArray(provenance)) return provenance;
  return Object.entries(provenance).map(([field, value]) => {
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      return {
        field,
        source: String(obj.source ?? 'persona'),
        summary: obj.summary ? String(obj.summary) : undefined,
        updatedAt: obj.updatedAt ? String(obj.updatedAt) : undefined,
        confidence: typeof obj.confidence === 'number' ? obj.confidence : undefined,
      };
    }
    return {
      field,
      source: String(value ?? 'unknown'),
    };
  });
}

export const PersonaPrivacyPanel: React.FC = () => {
  const { data: persona, isLoading } = useMemoryPersona();
  const updatePersonaMutation = useUpdateMemoryPersona();
  const toggleLearningMutation = useToggleAdaptiveLearning();
  const resetPersonaMutation = useResetMemoryPersona();

  const [communicationStyle, setCommunicationStyle] = useState('');
  const [responsePreferences, setResponsePreferences] = useState('');
  const [workingStyle, setWorkingStyle] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [interestInput, setInterestInput] = useState('');
  const [professionalContext, setProfessionalContext] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!persona) return;
    setCommunicationStyle(persona.communicationStyle ?? '');
    setResponsePreferences(persona.responsePreferences ?? '');
    setWorkingStyle(persona.workingStyle ?? '');
    setInterests(Array.isArray(persona.interests) ? persona.interests : []);
    setProfessionalContext(persona.professionalContext ?? '');
  }, [persona]);

  const provenanceEntries = useMemo(
    () => normalizeProvenance(persona?.provenance),
    [persona?.provenance]
  );

  const handleAddInterest = () => {
    const trimmed = interestInput.trim();
    if (!trimmed) return;
    if (!interests.includes(trimmed)) {
      setInterests((prev) => [...prev, trimmed]);
    }
    setInterestInput('');
  };

  const handleRemoveInterest = (item: string) => {
    setInterests((prev) => prev.filter((i) => i !== item));
  };

  const handleSavePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updatePersonaMutation.mutateAsync({
        communicationStyle,
        responsePreferences,
        workingStyle,
        interests,
        professionalContext,
      });
      toast.success('AI persona preferences saved.');
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to save persona.');
    }
  };

  const handleToggleLearning = async (enabled: boolean) => {
    try {
      await toggleLearningMutation.mutateAsync({ enabled });
      toast.success(
        enabled
          ? 'Adaptive learning enabled.'
          : 'Adaptive learning paused.'
      );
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
        <form onSubmit={handleSavePersona} className="space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  My AI Persona
                </h2>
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="persona-communication-style"
                className="text-xs font-medium text-foreground"
              >
                Communication Style
              </label>
              <Textarea
                id="persona-communication-style"
                rows={3}
                value={communicationStyle}
                onChange={(e) => setCommunicationStyle(e.target.value)}
                placeholder="e.g., Concise, direct, technical, prefers examples over theory"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="persona-response-preferences"
                className="text-xs font-medium text-foreground"
              >
                Response Preferences
              </label>
              <Textarea
                id="persona-response-preferences"
                rows={3}
                value={responsePreferences}
                onChange={(e) => setResponsePreferences(e.target.value)}
                placeholder="e.g., Bullet points, TypeScript code blocks, minimal boilerplate"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="persona-working-style"
                className="text-xs font-medium text-foreground"
              >
                Working Style
              </label>
              <Textarea
                id="persona-working-style"
                rows={3}
                value={workingStyle}
                onChange={(e) => setWorkingStyle(e.target.value)}
                placeholder="e.g., Iterative prototyping, test-driven, async collaboration"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="persona-professional-context"
                className="text-xs font-medium text-foreground"
              >
                Professional Context
              </label>
              <Textarea
                id="persona-professional-context"
                rows={3}
                value={professionalContext}
                onChange={(e) => setProfessionalContext(e.target.value)}
                placeholder="e.g., Senior Frontend Engineer working with Vite, React, TypeScript"
                className="text-xs"
              />
            </div>
          </div>

          {/* Interests */}
          <div className="space-y-2">
            <label
              htmlFor="persona-interests-input"
              className="text-xs font-medium text-foreground"
            >
              Interests & Focus Areas
            </label>
            <div className="flex gap-2">
              <Input
                id="persona-interests-input"
                value={interestInput}
                onChange={(e) => setInterestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddInterest();
                  }
                }}
                placeholder="Add an interest (e.g., Distributed Systems, UI Architecture)"
                className="h-9 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddInterest}
                className="gap-1 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>

            {interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {interests.map((interest) => (
                  <Badge
                    key={interest}
                    variant="secondary"
                    className="gap-1 pr-1.5 text-xs font-normal"
                  >
                    <span>{interest}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveInterest(interest)}
                      aria-label={`Remove interest ${interest}`}
                      className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </form>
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
                  {entry.field && (
                    <span className="font-medium text-foreground">{entry.field}</span>
                  )}
                  {entry.summary && (
                    <span className="text-muted-foreground">{entry.summary}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground shrink-0">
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
